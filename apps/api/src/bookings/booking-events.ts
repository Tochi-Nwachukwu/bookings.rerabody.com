import { Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export const bookingInclude = {
  service: true,
  customer: true,
  addOns: true,
} as const;
export type FullBooking = Prisma.BookingGetPayload<{
  include: typeof bookingInclude;
}>;

export interface CancelInfo {
  by: 'customer' | 'salon';
  refundedCents: number;
  /** A refund was due but Stripe rejected it; the salon must refund manually. */
  refundFailed: boolean;
}

export interface BookingEventMap {
  /** Payment received and the slot is confirmed. */
  confirmed: [FullBooking];
  /** A confirmed booking was cancelled (with or without refund). */
  cancelled: [FullBooking, CancelInfo];
  /** Payment arrived after the hold lapsed and the slot was gone; refunded in full. */
  lostSlotRefunded: [FullBooking];
}

type Handler<K extends keyof BookingEventMap> = (
  ...args: BookingEventMap[K]
) => Promise<unknown>;

/**
 * In-process event hub for side effects (email, Google Calendar).
 * A failing listener is logged and never undoes or blocks the booking change.
 */
@Injectable()
export class BookingEvents {
  private readonly log = new Logger(BookingEvents.name);
  private readonly handlers: { [K in keyof BookingEventMap]?: Handler<K>[] } =
    {};

  on<K extends keyof BookingEventMap>(event: K, handler: Handler<K>): void {
    (this.handlers[event] ??= [] as never).push(handler);
  }

  async emit<K extends keyof BookingEventMap>(
    event: K,
    ...args: BookingEventMap[K]
  ): Promise<void> {
    const list = this.handlers[event] ?? [];
    const results = await Promise.allSettled(list.map((h) => h(...args)));
    for (const r of results) {
      if (r.status === 'rejected') {
        this.log.error(`"${event}" listener failed: ${String(r.reason)}`);
      }
    }
  }
}
