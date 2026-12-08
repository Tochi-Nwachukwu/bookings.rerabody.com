export const metadata = {
  title: "Booking & cancellation policy | Rera Beauty",
  description: "How payment, cancellations and refunds work for Rera Beauty appointments.",
};

export default function PoliciesPage() {
  return (
    <article className="max-w-prose">
      <h1 className="font-serif text-4xl leading-tight">Booking and cancellation policy</h1>

      <h2 className="mt-10 font-serif text-2xl">Payment</h2>
      <p className="mt-2">
        You pay the full price when you book, by card through Stripe. Your time is held for 30
        minutes while you pay, and your booking is confirmed once payment goes through.
      </p>

      <h2 className="mt-8 font-serif text-2xl">Cancelling</h2>
      <p className="mt-2">
        Use the link in your confirmation email to cancel. If you cancel at least 24 hours before
        your appointment, you get a full refund to the card you paid with. Refunds usually appear
        within 5 to 10 business days.
      </p>
      <p className="mt-2">
        Cancellations less than 24 hours before your appointment, and missed appointments, are not
        refunded.
      </p>

      <h2 className="mt-8 font-serif text-2xl">Changing your time</h2>
      <p className="mt-2">
        To move your appointment, cancel it and book a new time. Moves made at least 24 hours ahead
        are fully refunded.
      </p>

      <h2 className="mt-8 font-serif text-2xl">If we need to cancel</h2>
      <p className="mt-2">
        If Rera Beauty has to cancel your appointment, you get a full refund, whatever the timing.
      </p>
    </article>
  );
}
