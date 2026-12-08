"use client";

import Link from "next/link";
import { useState } from "react";
import { BookingSummary } from "@/components/BookingSummary";
import { ButtonLink } from "@/components/ButtonLink";
import { Notice } from "@/components/Notice";
import { api, ApiError, ManagedBooking } from "@/lib/api";
import { formatPrice, googleCalendarUrl } from "@/lib/format";

const HEADINGS: Record<ManagedBooking["status"], string> = {
  CONFIRMED: "Your appointment",
  COMPLETED: "Your past appointment",
  CANCELLED: "Booking cancelled",
  PENDING: "Booking not paid",
  EXPIRED: "Booking not paid",
};

export function ManageBooking({ token, initial }: { token: string; initial: ManagedBooking }) {
  const [booking, setBooking] = useState(initial);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justCancelled, setJustCancelled] = useState(false);

  async function cancel() {
    setSending(true);
    setError(null);
    try {
      setBooking(await api.cancel(token));
      setJustCancelled(true);
    } catch (e) {
      setError(
        e instanceof ApiError && e.status < 500
          ? e.message
          : "Your booking wasn't cancelled. Check your connection and try again.",
      );
    } finally {
      setSending(false);
      setConfirming(false);
    }
  }

  const unpaid = booking.status === "PENDING" || booking.status === "EXPIRED";

  return (
    <>
      <h1 className="font-serif text-4xl leading-tight">{HEADINGS[booking.status]}</h1>
      <div className="mt-8">
        <BookingSummary booking={booking} />
      </div>

      <div className="mt-8 space-y-6" aria-live="polite">
        {justCancelled && (
          <Notice tone="good">
            {booking.refundedCents > 0
              ? `Cancelled. ${formatPrice(booking.refundedCents)} is on its way back to your card and can take 5 to 10 business days to appear.`
              : "Cancelled. We've emailed you a confirmation."}
          </Notice>
        )}

        {unpaid && (
          <p>
            This time wasn&apos;t paid for, so it isn&apos;t booked.{" "}
            <Link href="/" className="text-accent underline underline-offset-4">
              Book a new time
            </Link>
          </p>
        )}

        {booking.status === "CONFIRMED" && (
          <div className="flex flex-wrap gap-3">
            <ButtonLink href={googleCalendarUrl(booking)} external>
              Add to Google Calendar
            </ButtonLink>
          </div>
        )}

        {booking.canCancel && !confirming && (
          <section className="border-t border-line pt-6">
            <h2 className="font-serif text-xl">Need to cancel?</h2>
            <p className="mt-2 max-w-prose text-muted">
              {booking.refundable
                ? `You'll get a full refund of ${formatPrice(booking.priceCents)}, because it's more than ${booking.refundCutoffHours} hours before your appointment.`
                : `It's less than ${booking.refundCutoffHours} hours before your appointment, so cancelling now won't be refunded.`}{" "}
              To move to a different time, cancel and book again.
            </p>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="mt-4 rounded-md border border-bad px-5 py-3 font-medium text-bad hover:bg-bad hover:text-white"
            >
              Cancel booking
            </button>
          </section>
        )}

        {confirming && (
          <section className="rounded-md border border-bad bg-surface p-5" role="alertdialog" aria-labelledby="confirm-cancel">
            <h2 id="confirm-cancel" className="font-medium">
              Cancel this appointment{booking.refundable ? " and get a refund" : " without a refund"}?
            </h2>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={cancel}
                disabled={sending}
                className="rounded-md bg-bad px-5 py-3 font-medium text-white hover:opacity-90 disabled:opacity-60"
              >
                {sending ? "Cancelling…" : "Yes, cancel"}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={sending}
                className="rounded-md border border-line px-5 py-3 font-medium hover:border-ink"
              >
                Keep my booking
              </button>
            </div>
          </section>
        )}

        {error && <Notice>{error}</Notice>}

        {booking.status === "CONFIRMED" && !booking.canCancel && (
          <p className="text-muted">This appointment has started and can&apos;t be cancelled online.</p>
        )}

        <p className="text-sm text-muted">
          <Link href="/policies" className="underline underline-offset-4">
            Cancellation policy
          </Link>
        </p>
      </div>
    </>
  );
}
