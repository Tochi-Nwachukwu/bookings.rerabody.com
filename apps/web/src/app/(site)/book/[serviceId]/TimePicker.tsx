"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Notice } from "@/components/Notice";
import { api, DayAvailability, Slot } from "@/lib/api";
import { formatDate, formatMonth, salonToday, shiftMonth } from "@/lib/format";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
/** Matches the 60-day booking window: this month plus the next two. */
const MONTHS_AHEAD = 2;

type Load<T> = { state: "loading" } | { state: "error" } | { state: "ok"; data: T };

export function TimePicker({ serviceId }: { serviceId: string }) {
  const thisMonth = salonToday().slice(0, 7);
  const [month, setMonth] = useState(thisMonth);
  const [days, setDays] = useState<Load<DayAvailability[]>>({ state: "loading" });
  const [date, setDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<Load<Slot[]>>({ state: "loading" });

  useEffect(() => {
    let live = true;
    setDays({ state: "loading" });
    api
      .days(serviceId, month)
      .then((r) => {
        if (!live) return;
        setDays({ state: "ok", data: r.days });
        // Start on the first open day so times show without an extra tap.
        setDate((cur) =>
          cur?.startsWith(month) ? cur : (r.days.find((d) => d.available)?.date ?? null),
        );
      })
      .catch(() => live && setDays({ state: "error" }));
    return () => {
      live = false;
    };
  }, [serviceId, month]);

  useEffect(() => {
    if (!date) return;
    let live = true;
    setSlots({ state: "loading" });
    api
      .slots(serviceId, date)
      .then((r) => live && setSlots({ state: "ok", data: r.slots }))
      .catch(() => live && setSlots({ state: "error" }));
    return () => {
      live = false;
    };
  }, [serviceId, date]);

  const canGoBack = month > thisMonth;
  const canGoForward = month < shiftMonth(thisMonth, MONTHS_AHEAD);
  const firstWeekday = new Date(`${month}-01T00:00:00Z`).getUTCDay();
  const anyOpen = days.state === "ok" && days.data.some((d) => d.available);

  return (
    <div className="mt-10 grid gap-10 md:grid-cols-[minmax(0,20rem)_1fr]">
      <section aria-labelledby="cal-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="cal-heading" className="font-serif text-xl">
            {formatMonth(month)}
          </h2>
          <div className="flex gap-1">
            <MonthButton
              label="Previous month"
              disabled={!canGoBack}
              onClick={() => setMonth(shiftMonth(month, -1))}
            >
              ‹
            </MonthButton>
            <MonthButton
              label="Next month"
              disabled={!canGoForward}
              onClick={() => setMonth(shiftMonth(month, 1))}
            >
              ›
            </MonthButton>
          </div>
        </div>

        <div className="grid grid-cols-7 text-center text-xs text-muted" aria-hidden>
          {WEEKDAYS.map((w) => (
            <span key={w} className="pb-2">
              {w}
            </span>
          ))}
        </div>

        {days.state === "error" ? (
          <Notice>Open days couldn&apos;t be loaded. Refresh the page to try again.</Notice>
        ) : (
          <div
            className={`grid grid-cols-7 gap-1 ${days.state === "loading" ? "opacity-40" : ""}`}
            aria-busy={days.state === "loading"}
          >
            {Array.from({ length: firstWeekday }, (_, i) => (
              <span key={`pad-${i}`} />
            ))}
            {(days.state === "ok" ? days.data : placeholderDays(month)).map((d) => {
              const selected = d.date === date;
              return (
                <button
                  key={d.date}
                  type="button"
                  disabled={!d.available}
                  onClick={() => setDate(d.date)}
                  aria-pressed={selected}
                  aria-label={`${formatDate(d.date)}${d.available ? "" : ", no open times"}`}
                  className={`aspect-square rounded-full text-sm transition-colors ${
                    selected
                      ? "bg-accent text-accent-ink"
                      : d.available
                        ? "font-medium text-ink hover:bg-accent-soft"
                        : "text-muted/50 cursor-default"
                  }`}
                >
                  {Number(d.date.slice(8))}
                </button>
              );
            })}
          </div>
        )}

        {days.state === "ok" && !anyOpen && (
          <p className="mt-4 text-sm text-muted">
            No open times in {formatMonth(month).split(" ")[0]}.
            {canGoForward && (
              <>
                {" "}
                <button
                  type="button"
                  onClick={() => setMonth(shiftMonth(month, 1))}
                  className="text-accent underline underline-offset-4"
                >
                  See next month
                </button>
              </>
            )}
          </p>
        )}
      </section>

      <section aria-labelledby="times-heading" aria-live="polite">
        {date ? (
          <>
            <h2 id="times-heading" className="mb-4 font-serif text-xl">
              {formatDate(date)}
            </h2>
            {slots.state === "loading" && <p className="text-muted">Finding open times…</p>}
            {slots.state === "error" && (
              <Notice>Times couldn&apos;t be loaded. Pick the day again to retry.</Notice>
            )}
            {slots.state === "ok" &&
              (slots.data.length === 0 ? (
                <p className="text-muted">This day just filled up. Choose another day.</p>
              ) : (
                <ul className="grid grid-cols-[repeat(auto-fill,minmax(7.5rem,1fr))] gap-2">
                  {slots.data.map((s) => (
                    <li key={s.start}>
                      <Link
                        href={`/book/${serviceId}/details?start=${encodeURIComponent(s.start)}`}
                        className="block whitespace-nowrap rounded-md border border-line bg-surface px-3 py-3 text-center font-serif text-xl transition-colors hover:border-accent hover:text-accent"
                      >
                        {s.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              ))}
          </>
        ) : (
          days.state === "ok" && (
            <h2 id="times-heading" className="text-muted">
              Choose a day to see open times.
            </h2>
          )
        )}
      </section>
    </div>
  );
}

function MonthButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="h-9 w-9 rounded-full text-xl leading-none text-ink hover:bg-accent-soft disabled:text-line disabled:hover:bg-transparent"
    >
      {children}
    </button>
  );
}

function placeholderDays(month: string): DayAvailability[] {
  const [y, m] = month.split("-").map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: count }, (_, i) => ({
    date: `${month}-${String(i + 1).padStart(2, "0")}`,
    available: false,
  }));
}
