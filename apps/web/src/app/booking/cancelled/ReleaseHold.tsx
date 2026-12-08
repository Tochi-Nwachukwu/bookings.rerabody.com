"use client";

import { useEffect } from "react";
import { ButtonLink } from "@/components/ButtonLink";
import { api } from "@/lib/api";

export function ReleaseHold({ token }: { token: string | null }) {
  // Free the slot straight away instead of waiting for the hold to lapse.
  useEffect(() => {
    if (token) api.release(token).catch(() => undefined);
  }, [token]);

  return (
    <>
      <h1 className="font-serif text-4xl leading-tight">Payment cancelled</h1>
      <p className="mt-3 max-w-prose text-muted">
        You haven&apos;t been charged, and the time you picked is open again. Your booking
        isn&apos;t confirmed until you pay.
      </p>
      <div className="mt-8">
        <ButtonLink href="/">Start again</ButtonLink>
      </div>
    </>
  );
}
