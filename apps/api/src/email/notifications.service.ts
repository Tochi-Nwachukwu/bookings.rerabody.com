import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { BookingStatus } from '@prisma/client';
import {
  bookingInclude,
  BookingEvents,
  FullBooking,
} from '../bookings/booking-events';
import { localDateOf, localToUtc } from '../availability/timezone';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { EmailService } from './email.service';
import { buildIcs } from './ics';
import * as t from './templates';

const HOUR = 60 * 60_000;
const REMINDER_CHECK_MS = 10 * 60_000;

@Injectable()
export class NotificationsService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private readonly log = new Logger(NotificationsService.name);

  constructor(
    private readonly email: EmailService,
    private readonly events: BookingEvents,
    private readonly settings: SettingsService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit() {
    this.events.on('confirmed', (b) => this.onConfirmed(b));
    this.events.on('cancelled', (b, info) => this.onCancelled(b, info));
    this.events.on('lostSlotRefunded', (b) => this.onLostSlot(b));
    if (process.env.NODE_ENV !== 'test') {
      this.timer = setInterval(() => {
        this.sendReminders().catch((e: Error) =>
          this.log.error(`Reminder run failed: ${e.message}`),
        );
        this.sendOwnerDigest().catch((e: Error) =>
          this.log.error(`Owner schedule email failed: ${e.message}`),
        );
      }, REMINDER_CHECK_MS);
      this.timer.unref();
    }
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  private async ownerEmail(): Promise<string | null> {
    const s = await this.settings.get();
    return s.adminNotifyEmail || process.env.ADMIN_NOTIFY_EMAIL || null;
  }

  /** Sends both messages; one failing doesn't stop the other. */
  private async sendAll(
    ...msgs: (Parameters<EmailService['send']>[0] | null)[]
  ) {
    const results = await Promise.allSettled(
      msgs.filter((m) => m !== null).map((m) => this.email.send(m)),
    );
    const failed = results.filter(
      (r): r is PromiseRejectedResult => r.status === 'rejected',
    );
    if (failed.length) {
      throw new Error(failed.map((f) => String(f.reason)).join('; '));
    }
  }

  async onConfirmed(b: FullBooking) {
    const s = await this.settings.get();
    const owner = await this.ownerEmail();
    const customerMsg = t.confirmation(b, s.timezone, s.refundCutoffHours);
    const ics = buildIcs({
      uid: b.id,
      start: b.start,
      end: new Date(b.start.getTime() + b.service.durationMin * 60_000),
      summary: `${b.service.name} at Rera Beauty`,
      description: `Manage or cancel: ${t.manageUrl(b)}`,
      url: t.manageUrl(b),
    });
    await this.sendAll(
      {
        to: b.customer.email,
        ...customerMsg,
        replyTo: owner ?? undefined,
        attachments: [
          {
            filename: 'appointment.ics',
            content: ics,
            contentType: 'text/calendar',
          },
        ],
      },
      owner
        ? {
            to: owner,
            ...t.ownerNotice('booked', b, s.timezone),
            replyTo: b.customer.email,
          }
        : null,
    );
  }

  async onCancelled(
    b: FullBooking,
    info: {
      by: 'customer' | 'salon';
      refundedCents: number;
      refundFailed: boolean;
    },
  ) {
    const s = await this.settings.get();
    const owner = await this.ownerEmail();
    await this.sendAll(
      {
        to: b.customer.email,
        ...t.cancellation(b, s.timezone, info, s.refundCutoffHours),
        replyTo: owner ?? undefined,
      },
      owner
        ? {
            to: owner,
            ...t.ownerNotice('cancelled', b, s.timezone, info),
            replyTo: b.customer.email,
          }
        : null,
    );
  }

  async onLostSlot(b: FullBooking) {
    const s = await this.settings.get();
    const owner = await this.ownerEmail();
    await this.sendAll(
      {
        to: b.customer.email,
        ...t.lostSlot(b, s.timezone),
        replyTo: owner ?? undefined,
      },
      owner ? { to: owner, ...t.ownerNotice('lostSlot', b, s.timezone) } : null,
    );
  }

  /**
   * Every 10 minutes: remind customers whose appointment is within 24 hours.
   * Skips bookings made less than 24 hours ahead (they just got a confirmation).
   * Each booking is claimed before sending, so it's emailed at most once even
   * if several API instances run this.
   */
  async sendReminders(now = new Date()): Promise<number> {
    const s = await this.settings.get();
    const due = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.CONFIRMED,
        reminderSentAt: null,
        start: { gt: now, lte: new Date(now.getTime() + 24 * HOUR) },
      },
      include: bookingInclude,
    });

    let sent = 0;
    for (const b of due) {
      const { count } = await this.prisma.booking.updateMany({
        where: { id: b.id, reminderSentAt: null },
        data: { reminderSentAt: now },
      });
      if (!count) continue;
      const bookedLate = b.start.getTime() - b.createdAt.getTime() < 24 * HOUR;
      if (bookedLate) continue;
      try {
        await this.email.send({
          to: b.customer.email,
          ...t.reminder(b, s.timezone),
        });
        sent++;
      } catch (e) {
        this.log.error(`Reminder for ${b.id} failed: ${(e as Error).message}`);
        // Release the claim so the next run retries.
        await this.prisma.booking.update({
          where: { id: b.id },
          data: { reminderSentAt: null },
        });
      }
    }
    return sent;
  }

  /**
   * Once a day, at or after the owner's chosen hour (studio time): email the
   * owner tomorrow's appointments. Nothing is sent when tomorrow is empty.
   * The day is claimed first, so it's sent at most once even with several
   * API instances; a failed send releases the claim to retry next run.
   * Returns the number of appointments emailed, or null if nothing was due.
   */
  async sendOwnerDigest(now = new Date()): Promise<number | null> {
    const s = await this.settings.get();
    if (s.ownerDigestHour === null) return null;
    const owner = await this.ownerEmail();
    if (!owner) return null;

    const today = localDateOf(now, s.timezone);
    const hour = Number(
      new Intl.DateTimeFormat('en-US', {
        timeZone: s.timezone,
        hour: 'numeric',
        hourCycle: 'h23',
      }).format(now),
    );
    if (hour < s.ownerDigestHour || s.ownerDigestSentOn === today) return null;

    const { count } = await this.prisma.settings.updateMany({
      where: {
        id: 1,
        OR: [
          { ownerDigestSentOn: null },
          { ownerDigestSentOn: { not: today } },
        ],
      },
      data: { ownerDigestSentOn: today },
    });
    if (!count) return null;

    const tomorrow = addDays(today, 1);
    const bookings = await this.prisma.booking.findMany({
      where: {
        status: BookingStatus.CONFIRMED,
        start: {
          gte: localToUtc(tomorrow, '00:00', s.timezone),
          lt: localToUtc(addDays(tomorrow, 1), '00:00', s.timezone),
        },
      },
      include: bookingInclude,
      orderBy: { start: 'asc' },
    });
    if (!bookings.length) return 0;

    try {
      await this.email.send({
        to: owner,
        ...t.ownerDigest(bookings, s.timezone, tomorrow),
      });
      return bookings.length;
    } catch (e) {
      await this.prisma.settings.update({
        where: { id: 1 },
        data: { ownerDigestSentOn: s.ownerDigestSentOn },
      });
      throw e;
    }
  }
}

function addDays(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}
