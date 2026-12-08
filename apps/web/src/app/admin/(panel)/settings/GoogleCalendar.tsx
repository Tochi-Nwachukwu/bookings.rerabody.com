"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/admin/Form";
import type { GoogleStatus } from "@/lib/admin-api";
import { connectGoogle, disconnectGoogle } from "../../actions";

const RESULT: Record<string, { ok?: string; error?: string }> = {
  connected: { ok: "Google Calendar connected. Paid bookings will appear there." },
  denied: { error: "Google access wasn't granted, so nothing was connected." },
  expired: { error: "That link expired. Click Connect again." },
  failed: { error: "Google didn't finish connecting. Try again in a minute." },
};

export function GoogleCalendar({ status, result }: { status: GoogleStatus; result?: string }) {
  const [connectState, connect] = useActionState(connectGoogle, {});
  const [disconnectState, disconnect] = useActionState(disconnectGoogle, {});
  const fromGoogle = result ? RESULT[result] : undefined;

  return (
    <section aria-labelledby="gcal" className="max-w-xl space-y-4 border-t border-line pt-6">
      <h2 id="gcal" className="font-serif text-xl">
        Google Calendar
      </h2>
      {fromGoogle && <FormMessage state={fromGoogle} />}
      <FormMessage state={connectState} />
      <FormMessage state={disconnectState} />

      {!status.configured ? (
        <p className="text-muted">
          Not set up on the server yet. Your developer needs to add Google sign-in keys before
          you can connect.
        </p>
      ) : status.connected ? (
        <>
          <p>
            Connected. Paid bookings are added to your calendar, and anything already in your
            calendar blocks those times for customers.
          </p>
          <form action={disconnect}>
            <SubmitButton pending="Disconnecting…" tone="danger">
              Disconnect
            </SubmitButton>
          </form>
        </>
      ) : (
        <>
          <p className="text-muted">
            Connect your Google Calendar so paid bookings appear there, and your personal
            appointments block those times for customers.
          </p>
          <form action={connect}>
            <SubmitButton pending="Opening Google…">Connect Google Calendar</SubmitButton>
          </form>
        </>
      )}
    </section>
  );
}
