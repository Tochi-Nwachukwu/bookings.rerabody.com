import type { RequestStatus } from "@/lib/admin-api";

export const REQUEST_STATUS: Record<RequestStatus, { label: string; className: string }> = {
  NEW: { label: "New", className: "bg-accent text-accent-ink" },
  CONTACTED: { label: "Contacted", className: "bg-accent-soft text-accent" },
  BOOKED: { label: "Booked", className: "bg-good/15 text-good" },
  CLOSED: { label: "Closed", className: "bg-line text-muted" },
};

/** "Saturday, June 14, 2030" for "2030-06-14". */
export function formatEventDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}
