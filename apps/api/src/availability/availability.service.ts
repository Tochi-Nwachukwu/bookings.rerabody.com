import { BadRequestException, Injectable, Optional } from '@nestjs/common';
import { BookingMode, BookingStatus, Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ServicesService } from '../services/services.service';
import { SettingsService } from '../settings/settings.service';
import { GoogleCalendarService } from '../calendar/google-calendar.service';
import { computeSlots, Interval } from './availability.engine';
import { localToUtc } from './timezone';

const DAY = 24 * 60 * 60_000;

/**
 * Bookings that occupy the calendar: paid ones, and holds that haven't lapsed.
 * Lapsed holds are marked EXPIRED by BookingsService before inserting, so the
 * Booking_no_overlap constraint agrees with this filter.
 */
export function occupyingBookings(now: Date): Prisma.BookingWhereInput {
  return {
    OR: [
      { status: BookingStatus.CONFIRMED },
      { status: BookingStatus.PENDING, holdExpiresAt: { gt: now } },
    ],
  };
}

export function isRealDate(date: string): boolean {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function datesOfMonth(month: string): string[] {
  const [y, m] = month.split('-').map(Number);
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from(
    { length: count },
    (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`,
  );
}

export interface Slot {
  start: string; // ISO UTC
  label: string; // "9:00 AM" in salon time
}

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly services: ServicesService,
    private readonly settings: SettingsService,
    @Optional() private readonly google?: GoogleCalendarService,
  ) {}

  async slotsForDate(serviceId: string, date: string, now = new Date()) {
    if (!isRealDate(date))
      throw new BadRequestException('date is not a real calendar date');
    const ctx = await this.load(serviceId, [date], now);
    const slots = this.compute(ctx, date, now).map((start) => ({
      start: start.toISOString(),
      label: ctx.formatTime.format(start),
    }));
    return { date, timezone: ctx.tz, slots };
  }

  /** Every date in the month with whether it has at least one open slot. */
  async daysForMonth(serviceId: string, month: string, now = new Date()) {
    const dates = datesOfMonth(month);
    const ctx = await this.load(serviceId, dates, now);
    return {
      month,
      timezone: ctx.tz,
      days: dates.map((date) => ({
        date,
        available: this.compute(ctx, date, now).length > 0,
      })),
    };
  }

  private compute(
    ctx: Awaited<ReturnType<AvailabilityService['load']>>,
    date: string,
    now: Date,
  ) {
    return computeSlots({
      date,
      tz: ctx.tz,
      now,
      service: ctx.service,
      hours: ctx.hours,
      busy: ctx.busy,
      slotIntervalMin: ctx.settings.slotIntervalMin,
      minNoticeHours: ctx.settings.minNoticeHours,
      maxAdvanceDays: ctx.settings.maxAdvanceDays,
    });
  }

  /** Loads everything needed to compute slots for the given (consecutive) local dates. */
  private async load(serviceId: string, dates: string[], now: Date) {
    const [service, settings] = await Promise.all([
      // Consultation-only services have no online times.
      this.services.getActive(serviceId, BookingMode.BOOK),
      this.settings.get(),
    ]);
    const tz = settings.timezone;

    // Pad a day each side: a slot's buffer can run past midnight, and DST shifts offsets.
    const from = new Date(localToUtc(dates[0], '00:00', tz).getTime() - DAY);
    const to = new Date(
      localToUtc(dates[dates.length - 1], '00:00', tz).getTime() + 2 * DAY,
    );

    const [hours, bookings, blocked, googleBusy] = await Promise.all([
      this.prisma.businessHours.findMany(),
      this.prisma.booking.findMany({
        where: {
          ...occupyingBookings(now),
          start: { lt: to },
          end: { gt: from },
        },
        select: { start: true, end: true },
      }),
      this.prisma.blockedTime.findMany({
        where: { start: { lt: to }, end: { gt: from } },
        select: { start: true, end: true },
      }),
      this.google?.busy(from, to) ?? Promise.resolve([]),
    ]);

    const busy: Interval[] = [...bookings, ...blocked, ...googleBusy];
    const formatTime = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: 'numeric',
      minute: '2-digit',
    });

    return { service, settings, tz, hours, busy, formatTime };
  }
}
