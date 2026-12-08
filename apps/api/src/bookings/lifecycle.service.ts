import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import { StripeService } from '../payments/stripe.service';
import { PrismaService } from '../prisma/prisma.service';
import { isOverlapViolation } from './bookings.service';
import { bookingInclude, BookingEvents, FullBooking } from './booking-events';

const HOUR = 60 * 60_000;

export interface CancelPolicy {
  canCancel: boolean;
  refundable: boolean;
}

/** Whether a booking can be cancelled now, and whether that earns a refund. */
export function cancelPolicy(
  b: { status: BookingStatus; start: Date },
  now: Date,
  refundCutoffHours: number,
): CancelPolicy {
  const canCancel = b.status === BookingStatus.CONFIRMED && b.start > now;
  return {
    canCancel,
    refundable:
      canCancel &&
      b.start.getTime() - now.getTime() >= refundCutoffHours * HOUR,
  };
}

@Injectable()
export class LifecycleService {
  private readonly log = new Logger(LifecycleService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly stripe: StripeService,
    private readonly events: BookingEvents,
  ) {}

  /**
   * Stripe says the checkout was paid. Confirms the booking, even if the hold
   * lapsed, as long as the slot is still free; otherwise refunds in full.
   * Safe to call repeatedly (Stripe retries webhooks).
   */
  async confirmPayment(
    sessionId: string,
    paymentIntentId: string | null,
  ): Promise<void> {
    const booking = await this.prisma.booking.findUnique({
      where: { stripeSessionId: sessionId },
    });
    if (!booking) {
      this.log.warn(`Payment for unknown checkout session ${sessionId}`);
      return;
    }

    try {
      const { count } = await this.prisma.booking.updateMany({
        where: {
          id: booking.id,
          status: { in: [BookingStatus.PENDING, BookingStatus.EXPIRED] },
        },
        data: {
          status: BookingStatus.CONFIRMED,
          holdExpiresAt: null,
          stripePaymentIntentId: paymentIntentId,
        },
      });
      if (count === 1) {
        await this.events.emit('confirmed', await this.load(booking.id));
        return;
      }
    } catch (e) {
      if (!isOverlapViolation(e)) throw e;
      // Someone else booked the slot after this hold lapsed.
    }

    // Paid but not confirmable: slot lost, or the hold was cancelled.
    const fresh = await this.load(booking.id);
    if (
      fresh.status === BookingStatus.CONFIRMED ||
      fresh.status === BookingStatus.COMPLETED
    ) {
      return; // Another delivery of this webhook already confirmed it.
    }
    if (fresh.refundedCents > 0 || !paymentIntentId) return;

    await this.stripe.refund(paymentIntentId, fresh.priceCents, fresh.id);
    const refunded = await this.prisma.booking.update({
      where: { id: fresh.id },
      data: {
        status: BookingStatus.CANCELLED,
        cancelledAt: new Date(),
        refundedCents: fresh.priceCents,
        stripePaymentIntentId: paymentIntentId,
        holdExpiresAt: null,
      },
      include: bookingInclude,
    });
    await this.events.emit('lostSlotRefunded', refunded);
  }

  /** Stripe closed the checkout unpaid. */
  async expireCheckout(sessionId: string): Promise<void> {
    await this.prisma.booking.updateMany({
      where: { stripeSessionId: sessionId, status: BookingStatus.PENDING },
      data: { status: BookingStatus.EXPIRED },
    });
  }

  /** Customer backed out of payment: free the slot right away. */
  async releaseHold(manageToken: string): Promise<void> {
    const booking = await this.prisma.booking.findUnique({
      where: { manageToken },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    const { count } = await this.prisma.booking.updateMany({
      where: { id: booking.id, status: BookingStatus.PENDING },
      data: { status: BookingStatus.EXPIRED },
    });
    if (count && booking.stripeSessionId && this.stripe.enabled) {
      await this.stripe.expireSession(booking.stripeSessionId);
    }
  }

  /**
   * Cancels a confirmed booking. Customers get a refund only outside the cutoff;
   * the salon may choose (`refund` param) since it's their call.
   */
  async cancel(
    bookingId: string,
    opts: { by: 'customer' | 'salon'; refund: boolean },
  ): Promise<FullBooking> {
    const booking = await this.load(bookingId);
    if (booking.status !== BookingStatus.CONFIRMED) {
      throw new BadRequestException('Only confirmed bookings can be cancelled');
    }

    // Claim the cancellation first so two clicks can't refund twice.
    const { count } = await this.prisma.booking.updateMany({
      where: { id: booking.id, status: BookingStatus.CONFIRMED },
      data: { status: BookingStatus.CANCELLED, cancelledAt: new Date() },
    });
    if (count === 0)
      throw new BadRequestException('This booking was already cancelled');

    let refundedCents = 0;
    let refundFailed = false;
    const amount = booking.priceCents - booking.refundedCents;
    if (opts.refund && amount > 0 && booking.stripePaymentIntentId) {
      try {
        await this.stripe.refund(
          booking.stripePaymentIntentId,
          amount,
          booking.id,
        );
        refundedCents = amount;
      } catch (e) {
        refundFailed = true;
        // Keep it cancelled; the salon can refund from the Stripe dashboard.
        this.log.error(
          `Refund failed for booking ${booking.id}: ${(e as Error).message}`,
        );
      }
    }

    const cancelled = await this.prisma.booking.update({
      where: { id: booking.id },
      data: { refundedCents: { increment: refundedCents } },
      include: bookingInclude,
    });
    await this.events.emit('cancelled', cancelled, {
      by: opts.by,
      refundedCents,
      refundFailed,
    });
    return cancelled;
  }

  async markCompleted(bookingId: string): Promise<FullBooking> {
    const { count } = await this.prisma.booking.updateMany({
      where: {
        id: bookingId,
        status: BookingStatus.CONFIRMED,
        start: { lte: new Date() },
      },
      data: { status: BookingStatus.COMPLETED },
    });
    if (!count) {
      throw new BadRequestException(
        'Only confirmed bookings that have started can be completed',
      );
    }
    return this.load(bookingId);
  }

  private async load(id: string): Promise<FullBooking> {
    const b = await this.prisma.booking.findUnique({
      where: { id },
      include: bookingInclude,
    });
    if (!b) throw new NotFoundException('Booking not found');
    return b;
  }
}
