"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton } from "@/components/admin/Form";
import type { AdminBookingDetail } from "@/lib/admin-api";
import { formatPrice } from "@/lib/format";
import { cancelBooking, completeBooking } from "../../../actions";

export function BookingActions({ booking: b }: { booking: AdminBookingDetail }) {
  const [cancelState, cancelAction] = useActionState(cancelBooking.bind(null, b.id), {});
  const [doneState, doneAction] = useActionState(completeBooking.bind(null, b.id), {});
  const [confirming, setConfirming] = useState(false);
  const started = new Date(b.start) <= new Date();
  const refundable = b.priceCents - b.refundedCents;

  return (
    <div className="mt-8 max-w-2xl space-y-6">
      <FormMessage state={cancelState} />
      <FormMessage state={doneState} />

      {b.status === "CONFIRMED" && started && (
        <form action={doneAction}>
          <SubmitButton pending="Saving…">Mark as completed</SubmitButton>
        </form>
      )}

      {b.status === "CONFIRMED" && !started && !confirming && (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          className="rounded-md border border-bad px-5 py-2.5 font-medium text-bad hover:bg-bad hover:text-white"
        >
          Cancel booking
        </button>
      )}

      {confirming && b.status === "CONFIRMED" && (
        <form action={cancelAction} className="space-y-4 rounded-md border border-bad bg-surface p-5">
          <h2 className="font-medium">Cancel {b.customer.name}&apos;s booking?</h2>
          <label className="flex items-start gap-3">
            <input type="checkbox" name="refund" defaultChecked className="mt-1 h-4 w-4 accent-accent" />
            <span>
              Refund {formatPrice(refundable)} to their card
              <span className="block text-sm text-muted">
                {b.refundable
                  ? "They're outside the free-cancellation window, so they'd get this if they cancelled themselves."
                  : "They're inside the free-cancellation window. Policy says you must refund if you cancel."}
              </span>
            </span>
          </label>
          <p className="text-sm text-muted">The customer gets an email either way.</p>
          <div className="flex flex-wrap gap-3">
            <SubmitButton pending="Cancelling…" tone="danger">
              Cancel booking
            </SubmitButton>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              className="rounded-md border border-line px-5 py-2.5 font-medium hover:border-ink"
            >
              Keep it
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
