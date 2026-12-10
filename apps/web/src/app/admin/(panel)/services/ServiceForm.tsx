"use client";

import Link from "next/link";
import { useActionState } from "react";
import { Field, FormMessage, inputClass, SubmitButton } from "@/components/admin/Form";
import type { AdminService } from "@/lib/admin-api";
import { saveService } from "../../actions";

export function ServiceForm({
  service,
  categories,
}: {
  service?: AdminService;
  /** Existing categories, suggested while typing. */
  categories: string[];
}) {
  const [state, action] = useActionState(saveService.bind(null, service?.id ?? null), {});
  return (
    <form action={action} className="mt-8 max-w-xl space-y-5">
      <Field label="Name">
        <input name="name" required maxLength={100} defaultValue={service?.name} className={inputClass} />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Category" hint="Customers can filter by category, e.g. Makeup, Gele, Bridal.">
          <input
            name="category"
            list="service-categories"
            maxLength={50}
            defaultValue={service?.category ?? ""}
            className={inputClass}
          />
          <datalist id="service-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </Field>
        <Field label="How customers book">
          <select name="bookingMode" defaultValue={service?.bookingMode ?? "BOOK"} className={inputClass}>
            <option value="BOOK">Pick a time and pay online</option>
            <option value="CONSULT">Send a consultation request</option>
          </select>
        </Field>
      </div>
      <Field label="Description" hint="Optional. Shown under the name on the booking page.">
        <textarea
          name="description"
          maxLength={500}
          rows={3}
          defaultValue={service?.description ?? ""}
          className={inputClass}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Price (USD)" hint="For consultations, the “from” price.">
          <input
            name="price"
            inputMode="decimal"
            required
            pattern="\d+(\.\d{1,2})?"
            defaultValue={service ? (service.priceCents / 100).toFixed(service.priceCents % 100 ? 2 : 0) : ""}
            className={inputClass}
          />
        </Field>
        <Field label="Length (minutes)">
          <input
            name="durationMin"
            type="number"
            min={5}
            max={720}
            step={5}
            required
            defaultValue={service?.durationMin ?? 60}
            className={inputClass}
          />
        </Field>
        <Field label="Cleanup after (minutes)" hint="Blocked, not shown to customers.">
          <input
            name="bufferMin"
            type="number"
            min={0}
            max={240}
            step={5}
            defaultValue={service?.bufferMin ?? 15}
            className={inputClass}
          />
        </Field>
      </div>
      <Field label="Position in list" hint="Lower numbers show first.">
        <input
          name="sortOrder"
          type="number"
          defaultValue={service?.sortOrder ?? 0}
          className={`${inputClass} sm:w-32`}
        />
      </Field>
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          name="active"
          defaultChecked={service?.active ?? true}
          className="h-4 w-4 accent-accent"
        />
        <span>Customers can book this service</span>
      </label>
      <FormMessage state={state} />
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pending="Saving…">{service ? "Save changes" : "Add service"}</SubmitButton>
        <Link href="/admin/services" className="text-muted hover:text-ink">
          Cancel
        </Link>
      </div>
    </form>
  );
}
