import { FullBooking } from './booking-events';

/** What a customer may see about their own booking. */
export function publicBooking(b: FullBooking, timezone: string) {
  return {
    status: b.status,
    start: b.start.toISOString(),
    timezone,
    service: {
      name: b.service.name,
      durationMin: b.service.durationMin,
    },
    customerName: b.customer.name,
    priceCents: b.priceCents,
    refundedCents: b.refundedCents,
    manageToken: b.manageToken,
    addOns: b.addOns.map((a) => ({
      name: a.name,
      quantity: a.quantity,
      amountCents: a.unitPriceCents * a.quantity,
    })),
    offHoursFeeCents: b.offHoursFeeCents,
    serviceAddress: b.serviceAddress,
  };
}
