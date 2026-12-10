"use client";

import { useState } from "react";
import { ButtonLink } from "@/components/ButtonLink";
import { Notice } from "@/components/Notice";
import { api, ApiError } from "@/lib/api";
import { salonToday } from "@/lib/format";

type State = { kind: "idle" } | { kind: "sending" } | { kind: "sent" } | { kind: "error"; message: string };

const field =
  "mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2.5 text-ink placeholder:text-muted/60 focus:border-accent focus:outline-none";

export function ConsultForm({ serviceId }: { serviceId: string }) {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? "").trim();
    const party = Number.parseInt(text("partySize"), 10);
    setState({ kind: "sending" });
    try {
      await api.requestConsultation({
        serviceId,
        name: text("name"),
        email: text("email"),
        phone: text("phone"),
        eventDate: text("eventDate") || undefined,
        location: text("location") || undefined,
        partySize: Number.isFinite(party) ? party : undefined,
        message: text("message") || undefined,
      });
      setState({ kind: "sent" });
    } catch (err) {
      setState({
        kind: "error",
        message:
          err instanceof ApiError && (err.status === 400 || err.status === 429)
            ? err.message
            : "Your request didn't go through. Check your connection and try again.",
      });
    }
  }

  if (state.kind === "sent") {
    return (
      <div className="mt-8 space-y-6">
        <Notice tone="good">
          <p className="font-medium">Thank you, your request is in.</p>
          <p className="mt-1 text-ink">
            We&apos;ve emailed you a copy. Fade will be in touch within 2 business days.
          </p>
        </Notice>
        <ButtonLink href="/" variant="secondary">
          Back to services
        </ButtonLink>
      </div>
    );
  }

  const sending = state.kind === "sending";
  return (
    <form onSubmit={onSubmit} className="mt-8 space-y-5">
      <div>
        <label htmlFor="name" className="text-sm font-medium">Full name</label>
        <input id="name" name="name" required maxLength={100} autoComplete="name" className={field} />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="email" className="text-sm font-medium">Email</label>
          <input id="email" name="email" type="email" required maxLength={200} autoComplete="email" className={field} />
        </div>
        <div>
          <label htmlFor="phone" className="text-sm font-medium">Phone</label>
          <input id="phone" name="phone" type="tel" required maxLength={30} autoComplete="tel" className={field} />
        </div>
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="eventDate" className="text-sm font-medium">
            Event date <span className="font-normal text-muted">(if known)</span>
          </label>
          <input id="eventDate" name="eventDate" type="date" min={salonToday()} className={field} />
        </div>
        <div>
          <label htmlFor="partySize" className="text-sm font-medium">
            How many people? <span className="font-normal text-muted">(including you)</span>
          </label>
          <input id="partySize" name="partySize" type="number" min={1} max={100} inputMode="numeric" className={field} />
        </div>
      </div>
      <div>
        <label htmlFor="location" className="text-sm font-medium">
          Venue or city <span className="font-normal text-muted">(optional)</span>
        </label>
        <input id="location" name="location" maxLength={200} className={field} />
      </div>
      <div>
        <label htmlFor="message" className="text-sm font-medium">
          Tell us about your look <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="message"
          name="message"
          rows={4}
          maxLength={2000}
          placeholder="Your style, ceremony times, gele needs, skin concerns or allergies…"
          className={field}
        />
      </div>

      {state.kind === "error" && <Notice>{state.message}</Notice>}

      <button
        type="submit"
        disabled={sending}
        className="w-full rounded-md bg-accent px-5 py-3.5 font-medium text-accent-ink hover:opacity-90 disabled:opacity-60 sm:w-auto"
      >
        {sending ? "Sending…" : "Send request"}
      </button>
    </form>
  );
}
