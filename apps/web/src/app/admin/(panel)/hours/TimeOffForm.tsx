"use client";

import { useActionState, useState } from "react";
import { Field, FormMessage, inputClass, SubmitButton } from "@/components/admin/Form";
import { addTimeOff } from "../../actions";

export function TimeOffForm() {
  const [state, action] = useActionState(addTimeOff, {});
  const [allDay, setAllDay] = useState(true);
  return (
    <form action={action} className="mt-8 space-y-4 rounded-md border border-line bg-surface p-5">
      <h3 className="font-medium">Add time off</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="From">
          <input type="date" name="date" required className={inputClass} />
        </Field>
        <Field label="To" hint="Leave empty for one day.">
          <input type="date" name="endDate" className={inputClass} />
        </Field>
      </div>
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          name="allDay"
          checked={allDay}
          onChange={(e) => setAllDay(e.target.checked)}
          className="h-4 w-4 accent-accent"
        />
        <span>Whole day</span>
      </label>
      {!allDay && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start time">
            <input type="time" name="startTime" required step={900} className={inputClass} />
          </Field>
          <Field label="End time">
            <input type="time" name="endTime" required step={900} className={inputClass} />
          </Field>
        </div>
      )}
      <Field label="Note" hint="Optional, only you see this.">
        <input name="reason" maxLength={200} className={inputClass} />
      </Field>
      <FormMessage state={state} />
      <SubmitButton pending="Adding…">Add time off</SubmitButton>
    </form>
  );
}
