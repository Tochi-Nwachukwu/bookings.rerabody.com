"use client";

import { useEffect, useState } from "react";
import { BookingSummary } from "@/components/BookingSummary";
import { ButtonLink } from "@/components/ButtonLink";
import { Notice } from "@/components/Notice";
import { api, CustomerBooking } from "@/lib/api";
import { formatPrice, googleCalendarUrl } from "@/lib/format";

/** Stripe redirects here before its webhook may have reached us, so poll briefly. */
const POLL_MS = 2000;
const MAX_POLLS = 30;

export function PaymentResult({ sessionId }: { sessionId: string }) {
  const [booking, setBooking] = useState<CustomerBooking | null>(null);
  const [failed, setFailed] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);

  useEffect(() => {
    let live = true;
    let polls = 0;
    let timer: ReturnType<typeof setTimeout>;

    const check = async () => {
      try {
        const b = await api.bySession(sessionId);
        if (!live) return;
        setBooking(b);
        const settled = b.status === "CONFIRMED" || b.status === "CANCELLED";
        if (settled) return;
      } catch {
        if (!live) return;
        if (polls === 0) {
          setFailed(true);
          return;
        }
      }
      if (++polls >= MAX_POLLS) {
        setGaveUp(true);
        return;
      }
      timer = setTimeout(check, POLL_MS);
    };
    void check();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [sessionId]);

  if (failed) {
    return (
      <Notice>
        We couldn&apos;t find this booking. If you were charged, your confirmation email has the
        details. Otherwise, reply to any Rera Beauty email and we&apos;ll sort it out.
      </Notice>
    );
  }

  if (!booking || booking.status === "PENDING" || booking.status === "EXPIRED") {
    return (
      <div aria-live="polite">
        <h1 className="font-serif text-4xl leading-tight">
          {gaveUp ? "Payment received" : "Confirming your payment…"}
        </h1>
        <p className="mt-3 max-w-prose text-muted">
          {gaveUp
            ? "We're still finishing your booking. You'll get a confirmation email within a few minutes."
            : "This usually takes a few seconds. Please keep this page open."}
        </p>
      </div>
    );
  }

  if (booking.status === "CANCELLED") {
    return (
      <>
        <h1 className="font-serif text-4xl leading-tight">That time was just taken</h1>
        <p className="mt-3 max-w-prose">
          Your payment came through after your 30-minute hold ended, and someone else booked the
          time in between. We&apos;ve refunded {formatPrice(booking.refundedCents)} to your card.
          It can take 5 to 10 business days to appear.
        </p>
        <div className="mt-8">
          <ButtonLink href="/">Choose another time</ButtonLink>
        </div>
      </>
    );
  }

  const firstName = booking.customerName.split(" ")[0];
  return (
    <>
      <h1 className="font-serif text-4xl leading-tight sm:text-5xl">
        You&apos;re booked, {firstName}
      </h1>
      <p className="mt-3 max-w-prose text-muted">
        A confirmation is on its way to your email, with a link to change or cancel.
      </p>
      <div className="mt-8">
        <BookingSummary booking={booking} />
      </div>
      <div className="mt-8 flex flex-wrap gap-3">
        <ButtonLink href={googleCalendarUrl(booking)} external>
          Add to Google Calendar
        </ButtonLink>
        <ButtonLink href={`/manage/${booking.manageToken}`} variant="secondary">
          Manage booking
        </ButtonLink>
      </div>
    </>
  );
}
