import { localDateOf, localToUtc, weekdayOf } from './timezone';

export interface Interval {
  start: Date;
  end: Date; // exclusive
}

export interface AvailabilityInput {
  /** Local salon date, "YYYY-MM-DD". */
  date: string;
  tz: string;
  now: Date;
  service: { durationMin: number; bufferMin: number };
  /** Opening windows, local "HH:mm". */
  hours: { weekday: number; openTime: string; closeTime: string }[];
  /** Everything that blocks time: held/paid bookings (end incl. buffer), blocked dates, Google busy. */
  busy: Interval[];
  slotIntervalMin: number;
  minNoticeHours: number;
  maxAdvanceDays: number;
}

const MIN = 60_000;

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Returns bookable slot start times (UTC) for one local date.
 * A slot is bookable when the service fits inside opening hours and
 * [start, start + duration + buffer) does not overlap anything busy.
 * The buffer may run past closing time (cleanup after the last client).
 */
export function computeSlots(input: AvailabilityInput): Date[] {
  const { date, tz, now, service, slotIntervalMin } = input;

  const earliest = new Date(now.getTime() + input.minNoticeHours * 60 * MIN);
  const lastDate = localDateOf(
    new Date(now.getTime() + input.maxAdvanceDays * 24 * 60 * MIN),
    tz,
  );
  if (date > lastDate || date < localDateOf(now, tz)) return [];

  const weekday = weekdayOf(date);
  const windows = input.hours.filter((h) => h.weekday === weekday);
  const slots: Date[] = [];

  for (const w of windows) {
    const open = localToUtc(date, w.openTime, tz).getTime();
    const close = localToUtc(date, w.closeTime, tz).getTime();

    for (
      let t = open;
      t + service.durationMin * MIN <= close;
      t += slotIntervalMin * MIN
    ) {
      const start = new Date(t);
      if (start < earliest) continue;
      const occupied: Interval = {
        start,
        end: new Date(t + (service.durationMin + service.bufferMin) * MIN),
      };
      if (input.busy.some((b) => overlaps(occupied, b))) continue;
      slots.push(start);
    }
  }
  return slots;
}
