"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton } from "@/components/admin/Form";
import type { HoursWindow } from "@/lib/admin-api";
import { saveHours } from "../../actions";

// Monday first, as salons usually think of the week.
const DAYS = [
  [1, "Monday"],
  [2, "Tuesday"],
  [3, "Wednesday"],
  [4, "Thursday"],
  [5, "Friday"],
  [6, "Saturday"],
  [0, "Sunday"],
] as const;

const timeInput =
  "rounded-md border border-line bg-surface px-2 py-1.5 text-ink focus:border-accent focus:outline-none disabled:opacity-40";

export function HoursForm({ hours }: { hours: HoursWindow[] }) {
  const [state, action] = useActionState(saveHours, {});
  return (
    <form action={action} className="mt-6 space-y-5">
      <fieldset>
        <legend className="sr-only">Weekly hours</legend>
        <div className="divide-y divide-line border-y border-line bg-surface">
          {DAYS.map(([day, name]) => {
            const w = hours.find((h) => h.weekday === day);
            return (
              <div key={day} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-3">
                <label className="flex w-36 items-center gap-3">
                  <input
                    type="checkbox"
                    name={`open-${day}`}
                    defaultChecked={!!w}
                    className="peer h-4 w-4 accent-accent"
                  />
                  <span>{name}</span>
                </label>
                <span className="flex items-center gap-2 text-sm">
                  <input
                    type="time"
                    name={`from-${day}`}
                    aria-label={`${name} opening time`}
                    defaultValue={w?.openTime ?? "09:00"}
                    step={900}
                    className={timeInput}
                  />
                  <span className="text-muted">to</span>
                  <input
                    type="time"
                    name={`to-${day}`}
                    aria-label={`${name} closing time`}
                    defaultValue={w?.closeTime ?? "18:00"}
                    step={900}
                    className={timeInput}
                  />
                </span>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-sm text-muted">Unticked days are closed.</p>
      </fieldset>
      <FormMessage state={state} />
      <SubmitButton pending="Saving…">Save hours</SubmitButton>
    </form>
  );
}
