import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Interval } from '../availability/availability.engine';
import { BookingEvents, FullBooking } from '../bookings/booking-events';
import { describeWhen } from '../bookings/describe-when';
import { isRealValue, webUrl } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { SettingsService } from '../settings/settings.service';
import { decrypt, encrypt, encryptionKey } from './crypto';

const PROVIDER = 'google';
const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.freebusy',
];
const API = 'https://www.googleapis.com/calendar/v3';
const BUSY_CACHE_MS = 60_000;

/**
 * Set on every booking event, whatever the owner's calendar defaults are:
 * a phone alert 1 hour before and an email from Google the day before.
 */
export const EVENT_REMINDERS = {
  useDefault: false,
  overrides: [
    { method: 'popup', minutes: 60 },
    { method: 'email', minutes: 24 * 60 },
  ],
};

type Fetch = typeof fetch;

/**
 * Two-way link with the owner's Google Calendar:
 * paid bookings become events, and her busy times block booking.
 */
@Injectable()
export class GoogleCalendarService implements OnModuleInit {
  private readonly log = new Logger(GoogleCalendarService.name);
  private access?: { token: string; expires: number };
  private busyCache = new Map<string, { at: number; busy: Interval[] }>();
  /** Swappable in tests. */
  fetch: Fetch = (...args) => fetch(...args);

  constructor(
    private readonly prisma: PrismaService,
    private readonly events: BookingEvents,
    private readonly settings: SettingsService,
  ) {}

  onModuleInit() {
    this.events.on('confirmed', (b) => this.addEvent(b));
    this.events.on('cancelled', (b) => this.removeEvent(b));
  }

  /** Google app credentials and an encryption key are set on the server. */
  get configured(): boolean {
    return (
      isRealValue(process.env.GOOGLE_CLIENT_ID) &&
      isRealValue(process.env.GOOGLE_CLIENT_SECRET) &&
      encryptionKey() !== null
    );
  }

  async status() {
    const row = this.configured
      ? await this.prisma.integration.findUnique({
          where: { provider: PROVIDER },
        })
      : null;
    return {
      configured: this.configured,
      connected: !!row,
      calendarId: row?.calendarId ?? null,
    };
  }

  authUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID ?? '',
      redirect_uri: this.redirectUri(),
      response_type: 'code',
      scope: SCOPES.join(' '),
      access_type: 'offline',
      prompt: 'consent',
      include_granted_scopes: 'true',
      state,
    });
    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
  }

  /** Exchanges the OAuth code and stores the refresh token encrypted. */
  async connect(code: string): Promise<void> {
    const key = encryptionKey();
    if (!key) throw new Error('ENCRYPTION_KEY is not set');
    const tokens = await this.tokenRequest({
      grant_type: 'authorization_code',
      code,
      redirect_uri: this.redirectUri(),
    });
    if (!tokens.refresh_token) {
      throw new Error('Google did not return a refresh token');
    }
    const encryptedRefreshToken = encrypt(tokens.refresh_token, key);
    await this.prisma.integration.upsert({
      where: { provider: PROVIDER },
      update: { encryptedRefreshToken, calendarId: 'primary' },
      create: {
        provider: PROVIDER,
        encryptedRefreshToken,
        calendarId: 'primary',
      },
    });
    this.access = {
      token: tokens.access_token,
      expires: Date.now() + tokens.expires_in * 1000,
    };
    this.busyCache.clear();
  }

  async disconnect(): Promise<void> {
    await this.prisma.integration.deleteMany({ where: { provider: PROVIDER } });
    this.access = undefined;
    this.busyCache.clear();
  }

  /** Busy times in the owner's calendar. Empty if not connected or Google fails. */
  async busy(from: Date, to: Date): Promise<Interval[]> {
    const cal = await this.calendar();
    if (!cal) return [];
    const cacheKey = `${from.toISOString()}|${to.toISOString()}`;
    const hit = this.busyCache.get(cacheKey);
    if (hit && Date.now() - hit.at < BUSY_CACHE_MS) return hit.busy;

    try {
      const res = await this.api<{
        calendars: Record<string, { busy?: { start: string; end: string }[] }>;
      }>('/freeBusy', {
        method: 'POST',
        body: JSON.stringify({
          timeMin: from.toISOString(),
          timeMax: to.toISOString(),
          items: [{ id: cal.calendarId }],
        }),
      });
      const busy = (res.calendars[cal.calendarId]?.busy ?? []).map((b) => ({
        start: new Date(b.start),
        end: new Date(b.end),
      }));
      if (this.busyCache.size > 200) this.busyCache.clear();
      this.busyCache.set(cacheKey, { at: Date.now(), busy });
      return busy;
    } catch (e) {
      // Keep taking bookings; the owner sees the error in the logs.
      this.log.error(`Google free/busy failed: ${(e as Error).message}`);
      return [];
    }
  }

  /** Forget cached busy times, e.g. after we add an event ourselves. */
  invalidateBusy() {
    this.busyCache.clear();
  }

  async addEvent(b: FullBooking): Promise<void> {
    const cal = await this.calendar();
    if (!cal || b.googleEventId) return;
    const { timezone } = await this.settings.get();
    const lines = [
      `${b.customer.name}`,
      b.customer.email,
      b.customer.phone,
      ...b.addOns.map(
        (a) => `Add-on: ${a.name}${a.quantity > 1 ? ` × ${a.quantity}` : ''}`,
      ),
      b.serviceAddress ? `Address: ${b.serviceAddress}` : null,
      b.notes ? `Notes: ${b.notes}` : null,
      `Paid online. ${describeWhen(b.start, timezone)}.`,
      `${webUrl()}/admin/bookings/${b.id}`,
    ].filter(Boolean);
    const event = await this.api<{ id: string }>(
      `/calendars/${encodeURIComponent(cal.calendarId)}/events`,
      {
        method: 'POST',
        body: JSON.stringify({
          summary: `${b.service.name}: ${b.customer.name}`,
          location: b.serviceAddress ?? undefined,
          description: lines.join('\n'),
          start: { dateTime: b.start.toISOString(), timeZone: timezone },
          end: {
            dateTime: new Date(
              b.start.getTime() + b.service.durationMin * 60_000,
            ).toISOString(),
            timeZone: timezone,
          },
          reminders: EVENT_REMINDERS,
        }),
      },
    );
    await this.prisma.booking.update({
      where: { id: b.id },
      data: { googleEventId: event.id },
    });
    this.invalidateBusy();
  }

  async removeEvent(b: FullBooking): Promise<void> {
    const cal = await this.calendar();
    if (!cal || !b.googleEventId) return;
    try {
      await this.api(
        `/calendars/${encodeURIComponent(cal.calendarId)}/events/${encodeURIComponent(b.googleEventId)}`,
        { method: 'DELETE' },
      );
    } catch (e) {
      // Already deleted in Google: fine.
      if (!/\b(404|410)\b/.test((e as Error).message)) throw e;
    }
    await this.prisma.booking.update({
      where: { id: b.id },
      data: { googleEventId: null },
    });
    this.invalidateBusy();
  }

  // ---- internals ----

  private redirectUri(): string {
    return (
      process.env.GOOGLE_REDIRECT_URI ??
      'http://localhost:4000/admin/google/callback'
    );
  }

  private async calendar() {
    if (!this.configured) return null;
    return this.prisma.integration.findUnique({
      where: { provider: PROVIDER },
    });
  }

  private async tokenRequest(params: Record<string, string>) {
    const res = await this.fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID ?? '',
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? '',
        ...params,
      }),
    });
    const body = (await res.json()) as {
      access_token: string;
      expires_in: number;
      refresh_token?: string;
      error?: string;
    };
    if (!res.ok)
      throw new Error(`Google token ${res.status}: ${body.error ?? 'unknown'}`);
    return body;
  }

  private async accessToken(): Promise<string> {
    if (this.access && this.access.expires - 60_000 > Date.now())
      return this.access.token;
    const row = await this.calendar();
    const key = encryptionKey();
    if (!row || !key) throw new Error('Google Calendar is not connected');
    try {
      const t = await this.tokenRequest({
        grant_type: 'refresh_token',
        refresh_token: decrypt(row.encryptedRefreshToken, key),
      });
      this.access = {
        token: t.access_token,
        expires: Date.now() + t.expires_in * 1000,
      };
      return t.access_token;
    } catch (e) {
      if (/invalid_grant/.test((e as Error).message)) {
        // Access was revoked in Google; show it as disconnected so the owner reconnects.
        this.log.error(
          'Google access was revoked; disconnecting the calendar.',
        );
        await this.disconnect();
      }
      throw e;
    }
  }

  private async api<T>(path: string, init: RequestInit): Promise<T> {
    const res = await this.fetch(`${API}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${await this.accessToken()}`,
        'Content-Type': 'application/json',
      },
    });
    if (!res.ok)
      throw new Error(`Google Calendar ${res.status}: ${await res.text()}`);
    return (res.status === 204 ? undefined : await res.json()) as T;
  }
}
