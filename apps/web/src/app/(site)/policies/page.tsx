import { api, Policy } from "@/lib/api";
import { formatClock, formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Booking & cancellation policy | Rera Beauty",
  description: "How payment, cancellations, refunds and extra fees work for Rera Beauty appointments.",
};

const FALLBACK: Policy = {
  timezone: "America/Chicago",
  refundCutoffHours: 48,
  holdMinutes: 30,
  offHours: { feeCents: 3000, start: "07:00", end: "19:00" },
};

export default async function PoliciesPage() {
  const p = await api.policy().catch(() => FALLBACK);
  const h = p.refundCutoffHours;

  return (
    <article className="max-w-prose">
      <h1 className="font-serif text-4xl leading-tight">Booking and cancellation policy</h1>

      <h2 className="mt-10 font-serif text-2xl">Payment</h2>
      <p className="mt-2">
        You pay the full price when you book, by card through Stripe. Your time is held for{" "}
        {p.holdMinutes} minutes while you pay, and your booking is confirmed once payment goes
        through.
      </p>

      <h2 className="mt-8 font-serif text-2xl">Extra fees</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {p.offHours.feeCents > 0 && (
          <li>
            Appointments before {formatClock(p.offHours.start)} or after{" "}
            {formatClock(p.offHours.end)}: {formatPrice(p.offHours.feeCents)} per hour, added
            automatically when you choose that time.
          </li>
        )}
        <li>
          Travel to your location within Dallas–Fort Worth can be added at checkout. Travel further
          out is quoted separately.
        </li>
      </ul>

      <h2 className="mt-8 font-serif text-2xl">Cancelling</h2>
      <p className="mt-2">
        Use the link in your confirmation email to cancel. If you cancel at least {h} hours before
        your appointment, you get a full refund to the card you paid with. Refunds usually appear
        within 5 to 10 business days.
      </p>
      <p className="mt-2">
        Cancellations less than {h} hours before your appointment, and missed appointments, are not
        refunded.
      </p>

      <h2 className="mt-8 font-serif text-2xl">Changing your time</h2>
      <p className="mt-2">
        To move your appointment, cancel it and book a new time. Moves made at least {h} hours ahead
        are fully refunded.
      </p>

      <h2 className="mt-8 font-serif text-2xl">Arriving late</h2>
      <p className="mt-2">
        Arriving more than 15 minutes late may mean a shortened service or rescheduling.
      </p>

      <h2 className="mt-8 font-serif text-2xl">Allergies</h2>
      <p className="mt-2">
        Please tell us about any allergies or skin sensitivities in the notes when you book.
      </p>

      <h2 className="mt-8 font-serif text-2xl">If we need to cancel</h2>
      <p className="mt-2">
        If Rera Beauty has to cancel your appointment, you get a full refund, whatever the timing.
      </p>
    </article>
  );
}
