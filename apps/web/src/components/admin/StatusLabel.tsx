import type { BookingStatus } from "@/lib/api";

const LABELS: Record<BookingStatus, { text: string; className: string }> = {
  CONFIRMED: { text: "Paid", className: "text-good" },
  COMPLETED: { text: "Completed", className: "text-muted" },
  CANCELLED: { text: "Cancelled", className: "text-bad" },
  PENDING: { text: "Awaiting payment", className: "text-muted" },
  EXPIRED: { text: "Not paid", className: "text-muted" },
};

export function StatusLabel({ status }: { status: BookingStatus }) {
  const l = LABELS[status];
  return <span className={`text-sm font-medium ${l.className}`}>{l.text}</span>;
}
