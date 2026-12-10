import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BookingMode, BookingStatus } from '@prisma/client';
import { randomBytes } from 'crypto';
import { AvailabilityService } from '../availability/availability.service';
import { localDateOf } from '../availability/timezone';
import { StripeService } from '../payments/stripe.service';
import { quoteBooking } from '../pricing/pricing';
import { PrismaService } from '../prisma/prisma.service';
import { ServicesService } from '../services/services.service';
import { offHoursRule, SettingsService } from '../settings/settings.service';
import { bookingInclude } from './booking-events';
import { describeWhen } from './describe-when';
import { publicBooking } from './booking-view';
import { CreateBookingDto } from './bookings.dto';

const MIN = 60_000;
const SLOT_TAKEN = 'That time is no longer available. Please choose another.';
/** Stripe Checkout sessions can't expire sooner than 30 minutes. */
export const MIN_HOLD_MINUTES = 30;

/** True when Postgres rejected the insert because of the overlap constraint. */
export function isOverlapViolation(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.includes('Booking_no_overlap') || msg.includes('23P01');
}

@Injectable()
export class BookingsService {
  private readonly log = new Logger(BookingsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly services: ServicesService,
    private readonly settings: SettingsService,
    private readonly availability: AvailabilityService,
    private readonly stripe: StripeService,
  ) {}

  /**
   * Price of a booking before add-ons: the service plus any early/late fee
   * for that start time. The booking page adds the add-ons the customer picks.
   */
  async quote(serviceId: string, startIso: string) {
    const [service, settings] = await Promise.all([
      this.services.getActive(serviceId, BookingMode.BOOK),
      this.settings.get(),
    ]);
    const rule = offHoursRule(settings);
    const q = quoteBooking({
      service,
      start: new Date(startIso),
      tz: settings.timezone,
      offHours: rule,
      available: [],
      choices: [],
    });
    return {
      lines: q.lines,
      totalCents: q.totalCents,
      offHours: { ...rule, timezone: settings.timezone },
    };
  }

  /** Holds a slot as a PENDING booking and opens a Stripe Checkout for it. */
  async createHold(dto: CreateBookingDto, now = new Date()) {
    const [service, settings, available] = await Promise.all([
      this.services.getActive(dto.serviceId, BookingMode.BOOK),
      this.settings.get(),
      this.services.availableAddOns(dto.serviceId),
    ]);
    const start = new Date(dto.start);

    // Server-side price: never trust totals from the browser.
    const quote = quoteBooking({
      service,
      start,
      tz: settings.timezone,
      offHours: offHoursRule(settings),
      available,
      choices: dto.addOns ?? [],
    });
    const serviceAddress = dto.serviceAddress?.trim() || null;
    if (quote.needsAddress && !serviceAddress) {
      throw new BadRequestException(
        'Enter the address where you would like your appointment.',
      );
    }
    const date = localDateOf(start, settings.timezone);

    // The requested time must be one we'd actually offer right now.
    const { slots } = await this.availability.slotsForDate(
      service.id,
      date,
      now,
    );
    if (!slots.some((s) => s.start === start.toISOString())) {
      throw new ConflictException(SLOT_TAKEN);
    }

    const email = dto.email.trim().toLowerCase();
    const end = new Date(
      start.getTime() + (service.durationMin + service.bufferMin) * MIN,
    );
    const holdMinutes = Math.max(settings.holdMinutes, MIN_HOLD_MINUTES);
    const holdExpiresAt = new Date(now.getTime() + holdMinutes * MIN);

    let booking;
    try {
      booking = await this.prisma.$transaction(async (tx) => {
        // Free lapsed holds first so the overlap constraint ignores them.
        await tx.booking.updateMany({
          where: { status: BookingStatus.PENDING, holdExpiresAt: { lte: now } },
          data: { status: BookingStatus.EXPIRED },
        });

        const existing = await tx.customer.findFirst({
          where: { email },
          orderBy: { createdAt: 'desc' },
        });
        const customer = existing
          ? await tx.customer.update({
              where: { id: existing.id },
              data: {
                name: dto.name.trim(),
                phone: dto.phone?.trim() || existing.phone,
              },
            })
          : await tx.customer.create({
              data: {
                name: dto.name.trim(),
                email,
                phone: dto.phone?.trim() || null,
              },
            });

        return tx.booking.create({
          data: {
            serviceId: service.id,
            customerId: customer.id,
            start,
            end,
            status: BookingStatus.PENDING,
            holdExpiresAt,
            priceCents: quote.totalCents,
            servicePriceCents: quote.servicePriceCents,
            offHoursFeeCents: quote.offHoursFeeCents,
            serviceAddress: quote.needsAddress ? serviceAddress : null,
            addOns: {
              create: quote.lines
                .filter((l) => l.kind === 'addOn')
                .map((l) => ({
                  addOnId: l.addOnId,
                  name: l.label,
                  unitPriceCents: l.unitCents,
                  quantity: l.quantity,
                })),
            },
            notes: dto.notes?.trim() || null,
            // Unguessable: this token alone lets the holder cancel.
            manageToken: randomBytes(24).toString('base64url'),
          },
        });
      });
    } catch (e) {
      if (isOverlapViolation(e)) throw new ConflictException(SLOT_TAKEN);
      throw e;
    }

    let checkoutUrl: string | null = null;
    if (this.stripe.enabled) {
      try {
        const session = await this.stripe.createCheckout({
          bookingId: booking.id,
          manageToken: booking.manageToken,
          when: describeWhen(start, settings.timezone),
          lines: quote.lines,
          email,
          expiresAt: holdExpiresAt,
        });
        await this.prisma.booking.update({
          where: { id: booking.id },
          data: { stripeSessionId: session.id },
        });
        checkoutUrl = session.url;
      } catch (e) {
        this.log.error(
          `Checkout failed for booking ${booking.id}: ${(e as Error).message}`,
        );
        await this.prisma.booking.update({
          where: { id: booking.id },
          data: { status: BookingStatus.EXPIRED },
        });
        throw new ServiceUnavailableException(
          "Payment couldn't be started, so your time wasn't held. Please try again.",
        );
      }
    }

    return {
      id: booking.id,
      status: booking.status,
      start: booking.start.toISOString(),
      holdExpiresAt: holdExpiresAt.toISOString(),
      timezone: settings.timezone,
      service: {
        name: service.name,
        durationMin: service.durationMin,
        priceCents: service.priceCents,
      },
      lines: quote.lines,
      totalCents: quote.totalCents,
      checkoutUrl,
    };
  }

  /** For the payment success page. */
  async bySession(sessionId: string) {
    const [booking, settings] = await Promise.all([
      this.prisma.booking.findUnique({
        where: { stripeSessionId: sessionId },
        include: bookingInclude,
      }),
      this.settings.get(),
    ]);
    if (!booking) throw new NotFoundException('Booking not found');
    return publicBooking(booking, settings.timezone);
  }
}
