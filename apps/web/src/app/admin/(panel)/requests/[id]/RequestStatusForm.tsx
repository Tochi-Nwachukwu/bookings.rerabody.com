"use client";

import { useState, useTransition } from "react";
import { FormMessage } from "@/components/admin/Form";
import type { RequestStatus } from "@/lib/admin-api";
import { ActionState, setRequestStatus } from "../../../actions";
import { REQUEST_STATUS } from "../labels";

const ORDER: RequestStatus[] = ["NEW", "CONTACTED", "BOOKED", "CLOSED"];

export function RequestStatusForm({ id, status }: { id: string; status: RequestStatus }) {
  const [pending, start] = useTransition();
  const [state, setState] = useState<ActionState>({});
  return (
    <div className="mt-8 max-w-2xl">
      <h2 className="font-serif text-xl">Mark as</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        {ORDER.map((s) => (
          <button
            key={s}
            type="button"
            disabled={pending || s === status}
            aria-pressed={s === status}
            onClick={() => start(async () => setState(await setRequestStatus(id, s)))}
            className={`rounded-md border px-4 py-2 text-sm ${
              s === status
                ? "border-accent bg-accent text-accent-ink"
                : "border-line bg-surface hover:border-accent hover:text-accent disabled:opacity-60"
            }`}
          >
            {REQUEST_STATUS[s].label}
          </button>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">
        Once you&apos;ve agreed a date, add the appointment to your calendar, or block the time in
        Hours &amp; time off so it can&apos;t be booked online.
      </p>
      <div className="mt-3">
        <FormMessage state={state} />
      </div>
    </div>
  );
}
