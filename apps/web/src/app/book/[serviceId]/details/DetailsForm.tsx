"use client";

import Link from "next/link";
import { useState } from "react";
import { Notice } from "@/components/Notice";
import { api, ApiError, BookingHold } from "@/lib/api";
import { formatTime } from "@/lib/format";

type State =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "taken"; message: string }
  | { kind: "error"; message: string }
  | { kind: "held"; hold: BookingHold };

const field =
  "mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none";

export function DetailsForm({ serviceId, start }: { serviceId: string; start: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "").trim();
    setState({ kind: "sending" });
    try {
      const hold = await api.hold({
        serviceId,
        start,
        name: text("name"),
        email: text("email"),
        phone: text("phone") || undefined,
        notes: text("notes") || undefined,
      });
      if (hold.checkoutUrl) {
        window.location.assign(hold.checkoutUrl);
        return;
      }
      setState({ kind: "held", hold });
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setState({ kind: "taken", message: err.message });
      } else if (err instanceof ApiError && err.status === 400) {
        setState({ kind: "error", message: err.message });
      } else {
        setState({
          kind: "error",
          message: "Your booking didn't go through. Check your connection and try again.",
        });
      }
    }
  }

  if (state.kind === "held") {
    // Shown until Stripe payment is connected (Phase 3), which will redirect instead.
    return (
      <div className="mt-8">
        <Notice tone="good">
          <p className="font-medium">Your time is held until {formatTime(state.hold.holdExpiresAt)}.</p>
          <p className="mt-1 text-ink">
            Online payment isn&apos;t connected yet, so this booking isn&apos;t confirmed.
          </p>
        </Notice>
      </div>
    );
  }

  if (state.kind === "taken") {
    return (
      <div className="mt-8 space-y-4">
        <Notice>{state.message}</Notice>
        <Link
          href={`/book/${serviceId}`}
          className="inline-block rounded-md bg-accent px-5 py-3 font-medium text-accent-ink hover:opacity-90"
        >
          Choose another time
        </Link>
      </div>
    );
  }

  const sending = state.kind === "sending";
  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-5">
      <div>
        <label htmlFor="name" className="text-sm font-medium">
          Full name
        </label>
        <input id="name" name="name" required maxLength={100} autoComplete="name" className={field} />
      </div>
      <div>
        <label htmlFor="email" className="text-sm font-medium">
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          maxLength={200}
          autoComplete="email"
          aria-describedby="email-help"
          className={field}
        />
        <p id="email-help" className="mt-1 text-sm text-muted">
          Your confirmation and cancellation link go here.
        </p>
      </div>
      <div>
        <label htmlFor="phone" className="text-sm font-medium">
          Phone <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="phone" name="phone" type="tel" maxLength={30} autoComplete="tel" className={field} />
      </div>
      <div>
        <label htmlFor="notes" className="text-sm font-medium">
          Anything we should know? <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea id="notes" name="notes" rows={3} maxLength={500} className={field} />
      </div>

      {state.kind === "error" && <Notice>{state.message}</Notice>}

      <button
        type="submit"
        disabled={sending}
        className="w-full rounded-md bg-accent px-5 py-3.5 font-medium text-accent-ink hover:opacity-90 disabled:opacity-60 sm:w-auto"
      >
        {sending ? "Holding your time…" : "Continue to payment"}
      </button>
      <p className="text-sm text-muted">
        Cancel at least 24 hours before your appointment for a full refund.
      </p>
    </form>
  );
}
