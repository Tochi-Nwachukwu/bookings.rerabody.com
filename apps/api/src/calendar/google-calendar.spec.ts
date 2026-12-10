import { randomBytes } from 'crypto';
import { BookingEvents, FullBooking } from '../bookings/booking-events';
import { decrypt, encrypt } from './crypto';
import { GoogleCalendarService } from './google-calendar.service';

const KEY_HEX = randomBytes(32).toString('hex');

describe('crypto', () => {
  const key = Buffer.from(KEY_HEX, 'hex');
  it('round-trips and uses a fresh IV each time', () => {
    const a = encrypt('refresh-token', key);
    expect(decrypt(a, key)).toBe('refresh-token');
    expect(encrypt('refresh-token', key)).not.toBe(a);
  });
  it('rejects tampered ciphertext', () => {
    const [iv, tag, data] = encrypt('secret', key).split('.');
    const flipped = Buffer.from(data, 'base64url');
    flipped[0] ^= 1;
    expect(() =>
      decrypt([iv, tag, flipped.toString('base64url')].join('.'), key),
    ).toThrow();
  });
});

type Call = { url: string; method: string; body?: string };

function make(
  opts: {
    connected?: boolean;
    failFreeBusy?: boolean;
    tokenError?: string;
  } = {},
) {
  process.env.GOOGLE_CLIENT_ID = 'client-123.apps.googleusercontent.com';
  process.env.GOOGLE_CLIENT_SECRET = 'secret-abc';
  process.env.ENCRYPTION_KEY = KEY_HEX;

  let row: { calendarId: string; encryptedRefreshToken: string } | null =
    opts.connected
      ? {
          calendarId: 'primary',
          encryptedRefreshToken: encrypt('rt-1', Buffer.from(KEY_HEX, 'hex')),
        }
      : null;
  const prisma = {
    integration: {
      findUnique: jest.fn(() => Promise.resolve(row)),
      upsert: jest.fn(({ create }: { create: typeof row }) => {
        row = create;
        return Promise.resolve(row);
      }),
      deleteMany: jest.fn(() => {
        row = null;
        return Promise.resolve({ count: 1 });
      }),
    },
    booking: { update: jest.fn().mockResolvedValue({}) },
  };
  const settings = {
    get: jest.fn().mockResolvedValue({ timezone: 'America/New_York' }),
  };
  const svc = new GoogleCalendarService(
    prisma as never,
    new BookingEvents(),
    settings as never,
  );

  const calls: Call[] = [];
  const json = (status: number, body: unknown) =>
    Promise.resolve(new Response(JSON.stringify(body), { status }));
  svc.fetch = (input, init = {}) => {
    const url =
      typeof input === 'string'
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    const call = {
      url,
      method: init.method ?? 'GET',
      body:
        typeof init.body === 'string'
          ? init.body
          : String(init.body as URLSearchParams),
    };
    calls.push(call);
    if (url.includes('oauth2.googleapis.com/token')) {
      if (opts.tokenError) return json(400, { error: opts.tokenError });
      return json(200, {
        access_token: 'at-1',
        expires_in: 3600,
        refresh_token: 'rt-new',
      });
    }
    if (url.endsWith('/freeBusy')) {
      if (opts.failFreeBusy) return json(500, { error: 'boom' });
      return json(200, {
        calendars: {
          primary: {
            busy: [
              { start: '2030-01-08T15:00:00Z', end: '2030-01-08T16:00:00Z' },
            ],
          },
        },
      });
    }
    if (url.includes('/events/') && call.method === 'DELETE') {
      return Promise.resolve(new Response('', { status: 410 }));
    }
    if (url.includes('/events')) return json(200, { id: 'evt-9' });
    return json(404, {});
  };
  return { svc, calls, prisma, getRow: () => row };
}

const booking = {
  id: 'b1',
  start: new Date('2030-01-08T14:00:00Z'),
  googleEventId: null,
  notes: null,
  service: { name: 'Silk Press', durationMin: 120 },
  customer: { name: 'Ada Obi', email: 'ada@example.com', phone: null },
  addOns: [],
  serviceAddress: null,
} as unknown as FullBooking;

const from = new Date('2030-01-08T00:00:00Z');
const to = new Date('2030-01-09T00:00:00Z');

describe('GoogleCalendarService', () => {
  it('does nothing when not connected', async () => {
    const { svc, calls } = make();
    expect(await svc.busy(from, to)).toEqual([]);
    await svc.addEvent(booking);
    expect(calls).toHaveLength(0);
  });

  it('stores the refresh token encrypted on connect', async () => {
    const { svc, getRow, calls } = make();
    await svc.connect('auth-code');
    expect(calls[0].body).toContain('grant_type=authorization_code');
    const row = getRow()!;
    expect(row.encryptedRefreshToken).not.toContain('rt-new');
    expect(
      decrypt(row.encryptedRefreshToken, Buffer.from(KEY_HEX, 'hex')),
    ).toBe('rt-new');
  });

  it('reads busy times and caches them briefly', async () => {
    const { svc, calls } = make({ connected: true });
    const busy = await svc.busy(from, to);
    expect(busy).toEqual([
      {
        start: new Date('2030-01-08T15:00:00Z'),
        end: new Date('2030-01-08T16:00:00Z'),
      },
    ]);
    await svc.busy(from, to);
    expect(calls.filter((c) => c.url.endsWith('/freeBusy'))).toHaveLength(1);
  });

  it('keeps bookings open if Google is down', async () => {
    const { svc } = make({ connected: true, failFreeBusy: true });
    expect(await svc.busy(from, to)).toEqual([]);
  });

  it('adds an event for a paid booking and saves its id', async () => {
    const { svc, calls, prisma } = make({ connected: true });
    await svc.addEvent(booking);
    const post = calls.find((c) =>
      c.url.endsWith('/calendars/primary/events'),
    )!;
    expect(JSON.parse(post.body!)).toMatchObject({
      summary: 'Silk Press: Ada Obi',
      start: { dateTime: '2030-01-08T14:00:00.000Z' },
      end: { dateTime: '2030-01-08T16:00:00.000Z' },
      reminders: {
        useDefault: false,
        overrides: [
          { method: 'popup', minutes: 60 },
          { method: 'email', minutes: 1440 },
        ],
      },
    });
    expect(prisma.booking.update).toHaveBeenCalledWith({
      where: { id: 'b1' },
      data: { googleEventId: 'evt-9' },
    });
  });

  it('treats an already-deleted event as removed', async () => {
    const { svc, prisma } = make({ connected: true });
    await svc.removeEvent({ ...booking, googleEventId: 'evt-9' });
    expect(prisma.booking.update).toHaveBeenCalledWith({
      where: { id: 'b1' },
      data: { googleEventId: null },
    });
  });

  it('disconnects itself when Google access was revoked', async () => {
    const { svc, getRow } = make({
      connected: true,
      tokenError: 'invalid_grant',
    });
    expect(await svc.busy(from, to)).toEqual([]);
    expect(getRow()).toBeNull();
  });
});
