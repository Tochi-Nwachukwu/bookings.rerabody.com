"use client";

import Link from "next/link";
import { useState } from "react";
import { Notice } from "@/components/Notice";
import { AddOn, api, ApiError, BookingHold } from "@/lib/api";
import { formatPrice, formatTime } from "@/lib/format";

type State =
  | { kind: "idle" }
  | { kind: "sending" }
  | { kind: "taken"; message: string }
  | { kind: "error"; message: string }
  | { kind: "held"; hold: BookingHold };

const field =
  "mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none";

export function DetailsForm({
  serviceId,
  start,
  addOns,
  baseCents,
  refundCutoffHours,
}: {
  serviceId: string;
  start: string;
  addOns: AddOn[];
  /** Service price plus any early/late fee. */
  baseCents: number;
  refundCutoffHours: number;
}) {
  const [state, setState] = useState<State>({ kind: "idle" });
  /** Chosen quantity per add-on id; 0 = not chosen. */
  const [chosen, setChosen] = useState<Record<string, number>>({});
  const picked = addOns.filter((a) => (chosen[a.id] ?? 0) > 0);
  const needsAddress = picked.some((a) => a.needsAddress);
  const totalCents =
    baseCents + picked.reduce((sum, a) => sum + a.priceCents * chosen[a.id], 0);
  const choose = (id: string, quantity: number) =>
    setChosen((c) => ({ ...c, [id]: quantity }));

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
        addOns: picked.map((a) => ({ id: a.id, quantity: chosen[a.id] })),
        serviceAddress: needsAddress ? text("serviceAddress") : undefined,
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
      {addOns.length > 0 && (
        <fieldset className="space-y-3">
          <legend className="font-serif text-2xl">Add-ons</legend>
          <p className="text-sm text-muted">Optional. Added to your total.</p>
          {addOns.map((a) => {
            const qty = chosen[a.id] ?? 0;
            return (
              <div
                key={a.id}
                className={`rounded-md border bg-surface p-4 ${qty ? "border-accent" : "border-line"}`}
              >
                <label className="flex cursor-pointer items-start gap-3">
                  <input
                    type="checkbox"
                    checked={qty > 0}
                    onChange={(e) => choose(a.id, e.target.checked ? 1 : 0)}
                    className="mt-1 h-4 w-4 shrink-0 accent-accent"
                  />
                  <span className="flex-1">
                    <span className="flex flex-wrap justify-between gap-x-4">
                      <span className="font-medium">{a.name}</span>
                      <span>
                        +{formatPrice(a.priceCents)}
                        {a.maxQuantity > 1 && <span className="text-muted"> each</span>}
                      </span>
                    </span>
                    {a.description && (
                      <span className="mt-0.5 block text-sm text-muted">{a.description}</span>
                    )}
                  </span>
                </label>
                {qty > 0 && a.maxQuantity > 1 && (
                  <label className="mt-3 ml-7 flex items-center gap-2 text-sm">
                    How many?
                    <select
                      value={qty}
                      onChange={(e) => choose(a.id, Number(e.target.value))}
                      className="rounded-md border border-line bg-surface px-2 py-1"
                    >
                      {Array.from({ length: a.maxQuantity }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            );
          })}
        </fieldset>
      )}

      {needsAddress && (
        <div>
          <label htmlFor="serviceAddress" className="text-sm font-medium">
            Where should Fade come to?
          </label>
          <input
            id="serviceAddress"
            name="serviceAddress"
            required
            maxLength={300}
            autoComplete="street-address"
            placeholder="Street address, city"
            className={field}
          />
        </div>
      )}

      <h2 className="pt-2 font-serif text-2xl">Contact details</h2>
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

      <p className="flex justify-between border-t border-line pt-4 text-lg">
        <span>Total</span>
        <span className="font-medium" aria-live="polite">
          {formatPrice(totalCents)}
        </span>
      </p>

      <button
        type="submit"
        disabled={sending}
        className="w-full rounded-md bg-accent px-5 py-3.5 font-medium text-accent-ink hover:opacity-90 disabled:opacity-60 sm:w-auto"
      >
        {sending ? "Holding your time…" : `Pay ${formatPrice(totalCents)}`}
      </button>
      <p className="text-sm text-muted">
        Paid in full by card. Cancel at least {refundCutoffHours} hours before your appointment for
        a full refund.
      </p>
    </form>
  );
}
