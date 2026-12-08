import { ConflictException, Injectable } from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { AvailabilityService } from '../availability/availability.service';
import { localDateOf } from '../availability/timezone';
import { PrismaService } from '../prisma/prisma.service';
import { ServicesService } from '../services/services.service';
import { SettingsService } from '../settings/settings.service';
import { CreateBookingDto } from './bookings.dto';

const MIN = 60_000;
const SLOT_TAKEN = 'That time is no longer available. Please choose another.';

/** True when Postgres rejected the insert because of the overlap constraint. */
export function isOverlapViolation(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return msg.includes('Booking_no_overlap') || msg.includes('23P01');
}

@Injectable()
export class BookingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly services: ServicesService,
    private readonly settings: SettingsService,
    private readonly availability: AvailabilityService,
  ) {}

  /** Holds a slot as a PENDING booking until payment (Phase 3) confirms it. */
  async createHold(dto: CreateBookingDto, now = new Date()) {
    const [service, settings] = await Promise.all([
      this.services.getActive(dto.serviceId),
      this.settings.get(),
    ]);
    const start = new Date(dto.start);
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
    const holdExpiresAt = new Date(now.getTime() + settings.holdMinutes * MIN);

    try {
      const booking = await this.prisma.$transaction(async (tx) => {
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
            priceCents: service.priceCents,
            notes: dto.notes?.trim() || null,
          },
        });
      });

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
        // Phase 3 fills this with the Stripe Checkout URL.
        checkoutUrl: null as string | null,
      };
    } catch (e) {
      if (isOverlapViolation(e)) throw new ConflictException(SLOT_TAKEN);
      throw e;
    }
  }
}
