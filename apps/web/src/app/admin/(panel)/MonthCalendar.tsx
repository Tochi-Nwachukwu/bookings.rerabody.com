import Link from "next/link";
import type { AdminBooking, BlockedTime } from "@/lib/admin-api";
import {
  formatDate,
  formatMonth,
  formatPrice,
  formatTime,
  salonDateOf,
  salonToday,
  shiftMonth,
} from "@/lib/format";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MAX_IN_CELL = 3;

function datesOf(month: string): string[] {
  const [y, m] = month.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`);
}

const weekdayOf = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();
const isMidnight = (iso: string) => formatTime(iso) === "12:00 AM";

/** Label for time off on a given day: "Time off" or "Off 2:00 PM–4:00 PM". */
function timeOffLabel(t: BlockedTime, day: string): string {
  const startsToday = salonDateOf(t.start) === day;
  const endsToday = salonDateOf(new Date(Date.parse(t.end) - 1).toISOString()) === day;
  const from = startsToday && !isMidnight(t.start) ? formatTime(t.start) : null;
  const to = endsToday && !isMidnight(t.end) ? formatTime(t.end) : null;
  if (!from && !to) return "Time off";
  return `Off ${from ?? "start of day"}–${to ?? "end of day"}`;
}

/** Days ("YYYY-MM-DD") that a time-off range touches. */
function daysOfTimeOff(t: BlockedTime): string[] {
  const first = salonDateOf(t.start);
  const last = salonDateOf(new Date(Date.parse(t.end) - 1).toISOString());
  const out: string[] = [];
  for (let d = first, i = 0; d <= last && i < 400; i++) {
    out.push(d);
    d = new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
  }
  return out;
}

export function MonthCalendar({
  month,
  day,
  bookings,
  blocked,
}: {
  month: string;
  /** Selected day, listed under the grid. */
  day: string | null;
  bookings: AdminBooking[];
  blocked: BlockedTime[];
}) {
  const today = salonToday();
  const dates = datesOf(month);
  const byDay = new Map<string, AdminBooking[]>();
  for (const b of bookings) {
    const key = salonDateOf(b.start);
    byDay.set(key, [...(byDay.get(key) ?? []), b]);
  }
  const offByDay = new Map<string, string[]>();
  for (const t of blocked) {
    for (const d of daysOfTimeOff(t)) offByDay.set(d, [...(offByDay.get(d) ?? []), timeOffLabel(t, d)]);
  }

  const selected =
    day && day.startsWith(month)
      ? day
      : today.startsWith(month)
        ? today
        : (dates.find((d) => byDay.has(d)) ?? dates[0]);
  const href = (m: string, d?: string) => `/admin?view=calendar&month=${m}${d ? `&day=${d}` : ""}`;
  const total = bookings.reduce((sum, b) => sum + b.priceCents - b.refundedCents, 0);
  const selectedList = byDay.get(selected) ?? [];
  const selectedOff = offByDay.get(selected) ?? [];

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Link
            href={href(shiftMonth(month, -1))}
            aria-label="Previous month"
            className="rounded-md border border-line bg-surface px-3 py-1.5 hover:border-accent"
          >
            ‹
          </Link>
          <h2 className="min-w-44 text-center font-serif text-2xl">{formatMonth(month)}</h2>
          <Link
            href={href(shiftMonth(month, 1))}
            aria-label="Next month"
            className="rounded-md border border-line bg-surface px-3 py-1.5 hover:border-accent"
          >
            ›
          </Link>
          {!today.startsWith(month) && (
            <Link href={href(today.slice(0, 7))} className="ml-2 text-sm text-accent underline underline-offset-4">
              This month
            </Link>
          )}
        </div>
        <p className="text-sm text-muted">
          {bookings.length} {bookings.length === 1 ? "booking" : "bookings"} · {formatPrice(total)} booked
        </p>
      </div>

      <div className="mt-4 grid grid-cols-7 border-t border-l border-line bg-surface text-sm">
        {WEEKDAYS.map((w) => (
          <div key={w} className="border-r border-b border-line bg-paper px-2 py-1.5 text-center text-xs text-muted">
            {w}
          </div>
        ))}
        {Array.from({ length: weekdayOf(dates[0]) }, (_, i) => (
          <div key={`pad-${i}`} className="border-r border-b border-line bg-paper/60" />
        ))}
        {dates.map((d) => {
          const list = byDay.get(d) ?? [];
          const off = offByDay.get(d) ?? [];
          const isToday = d === today;
          const isSelected = d === selected;
          return (
            <div
              key={d}
              className={`min-h-16 border-r border-b border-line p-1 sm:min-h-28 sm:p-1.5 ${
                isSelected ? "bg-accent-soft" : off.length ? "bg-paper" : ""
              }`}
            >
              <Link
                href={href(month, d)}
                aria-label={`${formatDate(d)}: ${list.length} ${list.length === 1 ? "booking" : "bookings"}`}
                aria-current={isSelected ? "date" : undefined}
                className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs hover:bg-accent hover:text-accent-ink ${
                  isToday ? "bg-accent font-medium text-accent-ink" : ""
                }`}
              >
                {Number(d.slice(8))}
              </Link>
              {/* Phones: a count; wider screens: the bookings themselves. */}
              {list.length > 0 && (
                <Link href={href(month, d)} className="mt-0.5 block text-center sm:hidden" tabIndex={-1}>
                  <span className="inline-block min-w-5 rounded-full bg-accent px-1.5 text-xs text-accent-ink">
                    {list.length}
                  </span>
                </Link>
              )}
              <ul className="mt-1 hidden space-y-0.5 sm:block">
                {off.slice(0, 1).map((label) => (
                  <li key={label} className="truncate rounded bg-line/70 px-1.5 py-0.5 text-xs text-muted">
                    {label}
                  </li>
                ))}
                {list.slice(0, MAX_IN_CELL).map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`/admin/bookings/${b.id}`}
                      title={`${formatTime(b.start)} ${b.customer.name}, ${b.service.name}`}
                      className={`block truncate rounded px-1.5 py-0.5 text-xs hover:bg-accent hover:text-accent-ink ${
                        b.status === "COMPLETED" ? "bg-line/60 text-muted" : "bg-accent-soft text-accent"
                      }`}
                    >
                      <span className="font-medium">{formatTime(b.start).replace(":00", "")}</span>{" "}
                      {b.customer.name}
                    </Link>
                  </li>
                ))}
                {list.length > MAX_IN_CELL && (
                  <li>
                    <Link href={href(month, d)} className="block px-1.5 text-xs text-muted hover:text-ink">
                      +{list.length - MAX_IN_CELL} more
                    </Link>
                  </li>
                )}
              </ul>
            </div>
          );
        })}
        {Array.from({ length: (7 - ((weekdayOf(dates[0]) + dates.length) % 7)) % 7 }, (_, i) => (
          <div key={`end-${i}`} className="border-r border-b border-line bg-paper/60" />
        ))}
      </div>

      <section aria-labelledby="day-heading" className="mt-8">
        <h3 id="day-heading" className="font-serif text-xl">
          {selected === today ? "Today, " : ""}
          {formatDate(selected)}
        </h3>
        {selectedOff.map((label) => (
          <p key={label} className="mt-2 text-sm text-muted">
            {label}
          </p>
        ))}
        {selectedList.length === 0 ? (
          <p className="mt-2 text-muted">No bookings this day.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line border-y border-line bg-surface">
            {selectedList.map((b) => (
              <li key={b.id}>
                <Link
                  href={`/admin/bookings/${b.id}`}
                  className="grid grid-cols-[5.5rem_1fr_auto] items-baseline gap-x-4 px-3 py-3 hover:bg-accent-soft"
                >
                  <span className="font-serif text-lg">{formatTime(b.start)}</span>
                  <span>
                    <span className="font-medium">{b.customer.name}</span>
                    <span className="block text-sm text-muted">
                      {b.service.name}
                      {b.addOns.length > 0 && ` + ${b.addOns.map((a) => a.name).join(", ")}`}
                      {b.serviceAddress && ` · at ${b.serviceAddress}`}
                    </span>
                  </span>
                  <span className="text-right">{formatPrice(b.priceCents)}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
