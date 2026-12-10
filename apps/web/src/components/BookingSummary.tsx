import type { CustomerBooking } from "@/lib/api";
import { formatAppointment, formatDuration, formatPrice } from "@/lib/format";

export function BookingSummary({ booking }: { booking: CustomerBooking }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-y border-line py-5">
      <dt className="text-muted">Service</dt>
      <dd>{booking.service.name}</dd>
      <dt className="text-muted">When</dt>
      <dd>{formatAppointment(booking.start)}</dd>
      <dt className="text-muted">Length</dt>
      <dd>{formatDuration(booking.service.durationMin)}</dd>
      {booking.addOns.map((a) => (
        <div key={a.name} className="contents">
          <dt className="text-muted">Add-on</dt>
          <dd>
            {a.name}
            {a.quantity > 1 && ` × ${a.quantity}`}, {formatPrice(a.amountCents)}
          </dd>
        </div>
      ))}
      {booking.offHoursFeeCents > 0 && (
        <>
          <dt className="text-muted">Early/late fee</dt>
          <dd>{formatPrice(booking.offHoursFeeCents)}</dd>
        </>
      )}
      {booking.serviceAddress && (
        <>
          <dt className="text-muted">Address</dt>
          <dd>{booking.serviceAddress}</dd>
        </>
      )}
      <dt className="text-muted">Paid</dt>
      <dd>
        {formatPrice(booking.priceCents)}
        {booking.refundedCents > 0 && `, ${formatPrice(booking.refundedCents)} refunded`}
      </dd>
    </dl>
  );
}
