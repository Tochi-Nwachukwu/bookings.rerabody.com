"use client";

import { useActionState } from "react";
import { Field, FormMessage, inputClass, SubmitButton } from "@/components/admin/Form";
import type { AdminSettings } from "@/lib/admin-api";
import { formatClock } from "@/lib/format";
import { saveSettings } from "../../actions";

const narrow = `${inputClass} w-32`;

export function SettingsForm({ settings: s }: { settings: AdminSettings }) {
  const [state, action] = useActionState(saveSettings, {});
  return (
    <form action={action} className="mt-8 max-w-xl space-y-6">
      <fieldset className="space-y-5">
        <legend className="font-serif text-xl">Booking window</legend>
        <Field label="Minimum notice (hours)" hint="How soon a customer can book. 2 means no bookings within the next 2 hours.">
          <input name="minNoticeHours" type="number" min={0} max={168} required defaultValue={s.minNoticeHours} className={narrow} />
        </Field>
        <Field label="Book up to (days ahead)">
          <input name="maxAdvanceDays" type="number" min={1} max={365} required defaultValue={s.maxAdvanceDays} className={narrow} />
        </Field>
        <Field label="Start times every" hint="Customers see times at this spacing, e.g. 9:00, 9:15, 9:30.">
          <select name="slotIntervalMin" defaultValue={s.slotIntervalMin} className={narrow}>
            {[5, 10, 15, 20, 30, 60].map((m) => (
              <option key={m} value={m}>
                {m} minutes
              </option>
            ))}
          </select>
        </Field>
      </fieldset>

      <fieldset className="space-y-5 border-t border-line pt-6">
        <legend className="font-serif text-xl">Payment and cancellation</legend>
        <Field label="Hold a time while paying (minutes)" hint="At least 30, Stripe's minimum.">
          <input name="holdMinutes" type="number" min={30} max={120} required defaultValue={s.holdMinutes} className={narrow} />
        </Field>
        <Field label="Free cancellation until (hours before)" hint="Shown on the booking pages, policy page and emails.">
          <input name="refundCutoffHours" type="number" min={0} max={168} required defaultValue={s.refundCutoffHours} className={narrow} />
        </Field>
      </fieldset>

      <fieldset className="space-y-5 border-t border-line pt-6">
        <legend className="font-serif text-xl">Early and late appointments</legend>
        <p className="text-sm text-muted">
          Appointments outside these hours get an extra fee per started hour, added automatically
          at checkout. Set the fee to 0 to turn it off. Customers can only book these times if your
          opening hours include them.
        </p>
        <div className="flex flex-wrap gap-5">
          <Field label="Standard hours from">
            <input name="offHoursStart" type="time" required defaultValue={s.offHoursStart} className={narrow} />
          </Field>
          <Field label="to">
            <input name="offHoursEnd" type="time" required defaultValue={s.offHoursEnd} className={narrow} />
          </Field>
          <Field label="Fee per hour (USD)">
            <input
              name="offHoursFee"
              inputMode="decimal"
              pattern="\d+(\.\d{1,2})?"
              required
              defaultValue={(s.offHoursFeeCents / 100).toFixed(s.offHoursFeeCents % 100 ? 2 : 0)}
              className={narrow}
            />
          </Field>
        </div>
      </fieldset>

      <fieldset className="space-y-5 border-t border-line pt-6">
        <legend className="font-serif text-xl">Notifications</legend>
        <Field label="Send booking notices to" hint="New bookings, cancellations and consultation requests. Leave empty to use the address set on the server.">
          <input name="adminNotifyEmail" type="email" defaultValue={s.adminNotifyEmail ?? ""} className={inputClass} />
        </Field>
        <Field
          label="Email me tomorrow's schedule at"
          hint="A list of the next day's appointments, sent to the address above. Skipped when there are none."
        >
          <select
            name="ownerDigestHour"
            defaultValue={s.ownerDigestHour === null ? "off" : String(s.ownerDigestHour)}
            className={`${inputClass} w-48`}
          >
            <option value="off">Don&apos;t send</option>
            {Array.from({ length: 24 }, (_, h) => (
              <option key={h} value={h}>
                {formatClock(`${String(h).padStart(2, "0")}:00`)}
              </option>
            ))}
          </select>
        </Field>
      </fieldset>

      <FormMessage state={state} />
      <SubmitButton pending="Saving…">Save settings</SubmitButton>
    </form>
  );
}
