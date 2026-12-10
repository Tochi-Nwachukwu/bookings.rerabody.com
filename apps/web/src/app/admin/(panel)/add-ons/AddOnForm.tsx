"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field, FormMessage, inputClass, SubmitButton } from "@/components/admin/Form";
import type { AdminAddOn, AdminService } from "@/lib/admin-api";
import { saveAddOn } from "../../actions";

export function AddOnForm({
  addOn,
  services,
}: {
  addOn?: AdminAddOn;
  services: Pick<AdminService, "id" | "name" | "bookingMode">[];
}) {
  const [state, action] = useActionState(saveAddOn.bind(null, addOn?.id ?? null), {});
  const [scope, setScope] = useState(addOn && !addOn.allServices ? "some" : "all");
  const linked = new Set(addOn?.services.map((s) => s.id));
  const bookable = services.filter((s) => s.bookingMode === "BOOK");

  return (
    <form action={action} className="mt-8 max-w-xl space-y-5">
      <Field label="Name">
        <input name="name" required maxLength={100} defaultValue={addOn?.name} className={inputClass} />
      </Field>
      <Field label="Description" hint="Optional. Shown to customers under the name.">
        <textarea
          name="description"
          rows={2}
          maxLength={300}
          defaultValue={addOn?.description ?? ""}
          className={inputClass}
        />
      </Field>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Price (USD)">
          <input
            name="price"
            inputMode="decimal"
            required
            pattern="\d+(\.\d{1,2})?"
            defaultValue={addOn ? (addOn.priceCents / 100).toFixed(addOn.priceCents % 100 ? 2 : 0) : ""}
            className={inputClass}
          />
        </Field>
        <Field label="Most a customer can choose" hint="1 = yes or no. More shows a quantity picker.">
          <input
            name="maxQuantity"
            type="number"
            min={1}
            max={50}
            required
            defaultValue={addOn?.maxQuantity ?? 1}
            className={`${inputClass} sm:w-32`}
          />
        </Field>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Offer with</legend>
        <label className="flex items-center gap-3">
          <input
            type="radio"
            name="allServices"
            value="all"
            checked={scope === "all"}
            onChange={() => setScope("all")}
            className="h-4 w-4 accent-accent"
          />
          Every service booked online
        </label>
        <label className="flex items-center gap-3">
          <input
            type="radio"
            name="allServices"
            value="some"
            checked={scope === "some"}
            onChange={() => setScope("some")}
            className="h-4 w-4 accent-accent"
          />
          Only these services
        </label>
        {scope === "some" && (
          <div className="ml-7 grid gap-1 sm:grid-cols-2">
            {bookable.map((s) => (
              <label key={s.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="serviceIds"
                  value={s.id}
                  defaultChecked={linked.has(s.id)}
                  className="h-4 w-4 accent-accent"
                />
                {s.name}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          name="needsAddress"
          defaultChecked={addOn?.needsAddress ?? false}
          className="h-4 w-4 accent-accent"
        />
        <span>Ask for the customer&apos;s address (for travel)</span>
      </label>
      <Field label="Position in list" hint="Lower numbers show first.">
        <input name="sortOrder" type="number" defaultValue={addOn?.sortOrder ?? 0} className={`${inputClass} sm:w-32`} />
      </Field>
      <label className="flex items-center gap-3">
        <input
          type="checkbox"
          name="active"
          defaultChecked={addOn?.active ?? true}
          className="h-4 w-4 accent-accent"
        />
        <span>Customers can choose this add-on</span>
      </label>
      <FormMessage state={state} />
      <div className="flex flex-wrap items-center gap-4">
        <SubmitButton pending="Saving…">{addOn ? "Save changes" : "Add add-on"}</SubmitButton>
        <Link href="/admin/add-ons" className="text-muted hover:text-ink">
          Cancel
        </Link>
      </div>
    </form>
  );
}
