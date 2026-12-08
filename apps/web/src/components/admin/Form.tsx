"use client";

import { useFormStatus } from "react-dom";
import type { ActionState } from "@/app/admin/actions";

export const inputClass =
  "mt-1 block w-full rounded-md border border-line bg-surface px-3 py-2 text-ink focus:border-accent focus:outline-none";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="text-sm font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-muted">{hint}</span>}
    </label>
  );
}

export function SubmitButton({
  children,
  pending: pendingLabel,
  tone = "accent",
}: {
  children: React.ReactNode;
  pending: string;
  tone?: "accent" | "danger";
}) {
  const { pending } = useFormStatus();
  const color = tone === "danger" ? "bg-bad text-white" : "bg-accent text-accent-ink";
  return (
    <button
      type="submit"
      disabled={pending}
      className={`rounded-md px-5 py-2.5 font-medium hover:opacity-90 disabled:opacity-60 ${color}`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}

export function FormMessage({ state }: { state: ActionState }) {
  if (state.error) {
    return (
      <p role="alert" className="border-l-2 border-bad pl-3 text-bad">
        {state.error}
      </p>
    );
  }
  if (state.ok) {
    return (
      <p role="status" className="border-l-2 border-good pl-3 text-good">
        {state.ok}
      </p>
    );
  }
  return null;
}
