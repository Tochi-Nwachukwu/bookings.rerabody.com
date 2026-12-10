import { BookingEvents, FullBooking } from '../bookings/booking-events';
import { EmailMessage } from './email.service';
import { buildIcs } from './ics';
import { NotificationsService } from './notifications.service';
import * as t from './templates';

const TZ = 'America/New_York';
const HOUR = 3_600_000;

function booking(overrides: Partial<FullBooking> = {}): FullBooking {
  return {
    id: 'b1',
    serviceId: 's1',
    customerId: 'c1',
    start: new Date('2030-01-08T14:00:00Z'),
    end: new Date('2030-01-08T15:15:00Z'),
    status: 'CONFIRMED',
    holdExpiresAt: null,
    priceCents: 9500,
    servicePriceCents: 9500,
    offHoursFeeCents: 0,
    serviceAddress: null,
    stripeSessionId: 'cs_1',
    stripePaymentIntentId: 'pi_1',
    refundedCents: 0,
    googleEventId: null,
    manageToken: 'tok',
    notes: '<b>allergic</b> to latex',
    cancelledAt: null,
    reminderSentAt: null,
    createdAt: new Date('2030-01-01T00:00:00Z'),
    updatedAt: new Date('2030-01-01T00:00:00Z'),
    service: {
      id: 's1',
      name: 'Silk Press',
      description: null,
      durationMin: 60,
      bufferMin: 15,
      priceCents: 9500,
      active: true,
      sortOrder: 0,
      category: null,
      bookingMode: 'BOOK',
      photoVersion: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    },
    customer: {
      id: 'c1',
      name: 'Bee & Co <Ada>',
      email: 'ada@example.com',
      phone: null,
      createdAt: new Date(),
    },
    addOns: [],
    ...overrides,
  };
}

describe('templates', () => {
  it('escapes customer input in HTML but not in plain text', () => {
    const m = t.confirmation(booking(), TZ, 24);
    expect(m.html).toContain('Hi Bee, you&#39;re booked.');
    const owner = t.ownerNotice('booked', booking(), TZ);
    expect(owner.html).toContain('Bee &#38; Co &#60;Ada&#62;');
    expect(owner.html).not.toContain('<Ada>');
    expect(owner.text).toContain('Bee & Co <Ada>');
    expect(m.text).toContain("Hi Bee, you're booked.");
    expect(m.text).not.toMatch(/&#\d+;/);
    expect(m.subject).toBe(
      'Booked: Silk Press, Tuesday, January 8 at 9:00 AM (EST)',
    );
    expect(m.text).toContain('/manage/tok');
  });

  it('lists add-ons, the early/late fee and the address', () => {
    const b = booking({
      priceCents: 21500,
      offHoursFeeCents: 3000,
      serviceAddress: '12 Elm St, Forney, TX',
      addOns: [
        {
          id: 'x',
          bookingId: 'b1',
          addOnId: 'a1',
          name: 'Gele tying',
          unitPriceCents: 3000,
          quantity: 2,
        },
      ],
    });
    const m = t.confirmation(b, TZ, 48);
    expect(m.text).toContain('Add-on: Gele tying × 2: $60');
    expect(m.text).toContain('Early/late fee: $30');
    expect(m.text).toContain('Address: 12 Elm St, Forney, TX');
    expect(m.text).toContain('Paid: $215');
    expect(t.ownerNotice('booked', b, TZ).text).toContain('Gele tying × 2');
  });

  it('owner notice escapes notes and flags failed refunds', () => {
    const m = t.ownerNotice('cancelled', booking(), TZ, {
      by: 'customer',
      refundedCents: 0,
      refundFailed: true,
    });
    expect(m.html).toContain('&#60;b&#62;allergic');
    expect(m.text).toContain('Action needed: the refund failed.');
  });

  it('cancellation states the refund outcome', () => {
    const refunded = t.cancellation(
      booking(),
      TZ,
      {
        by: 'customer',
        refundedCents: 9500,
        refundFailed: false,
      },
      48,
    );
    expect(refunded.text).toContain('$95 has been refunded');
    const late = t.cancellation(
      booking(),
      TZ,
      {
        by: 'customer',
        refundedCents: 0,
        refundFailed: false,
      },
      48,
    );
    expect(late.text).toContain('less than 48 hours');
    expect(late.text).toContain('not refunded');
    const bySalon = t.cancellation(
      booking(),
      TZ,
      {
        by: 'salon',
        refundedCents: 9500,
        refundFailed: false,
      },
      48,
    );
    expect(bySalon.text).toContain('Rera Beauty has had to cancel');
  });
});

describe('buildIcs', () => {
  it('produces a valid event with escaped text', () => {
    const ics = buildIcs({
      uid: 'b1',
      start: new Date('2030-01-08T14:00:00Z'),
      end: new Date('2030-01-08T15:00:00Z'),
      summary: 'Silk Press, at Rera; Beauty',
      description: 'line1\nline2',
      url: 'https://x/manage/tok',
    });
    expect(ics).toContain('DTSTART:20300108T140000Z');
    expect(ics).toContain('DTEND:20300108T150000Z');
    expect(ics).toContain('SUMMARY:Silk Press\\, at Rera\\; Beauty');
    expect(ics).toContain('DESCRIPTION:line1\\nline2');
    expect(ics.split('\r\n')[0]).toBe('BEGIN:VCALENDAR');
  });
});

function makeNotifier(rows: FullBooking[], opts: { failSend?: boolean } = {}) {
  const sent: EmailMessage[] = [];
  const email = {
    send: jest.fn((m: EmailMessage) => {
      if (opts.failSend) return Promise.reject(new Error('resend down'));
      sent.push(m);
      return Promise.resolve();
    }),
  };
  const claimed = new Set<string>();
  const prisma = {
    booking: {
      findMany: jest.fn().mockResolvedValue(rows),
      updateMany: jest.fn(({ where }: { where: { id: string } }) => {
        if (claimed.has(where.id)) return Promise.resolve({ count: 0 });
        claimed.add(where.id);
        return Promise.resolve({ count: 1 });
      }),
      update: jest.fn(({ where }: { where: { id: string } }) => {
        claimed.delete(where.id);
        return Promise.resolve({});
      }),
    },
  };
  const settings = {
    get: jest.fn().mockResolvedValue({
      timezone: TZ,
      refundCutoffHours: 24,
      adminNotifyEmail: 'owner@rerabody.com',
    }),
  };
  const events = new BookingEvents();
  const svc = new NotificationsService(
    email as never,
    events,
    settings as never,
    prisma as never,
  );
  svc.onModuleInit();
  return { svc, sent, events, prisma, claimed };
}

describe('NotificationsService', () => {
  it('emails customer (with calendar file) and owner on confirmation', async () => {
    const { events, sent } = makeNotifier([]);
    await events.emit('confirmed', booking());
    expect(sent.map((m) => m.to).sort()).toEqual([
      'ada@example.com',
      'owner@rerabody.com',
    ]);
    const customer = sent.find((m) => m.to === 'ada@example.com')!;
    expect(customer.attachments?.[0].filename).toBe('appointment.ics');
    expect(customer.replyTo).toBe('owner@rerabody.com');
  });

  it('sends a reminder once for a booking made well in advance', async () => {
    const now = new Date('2030-01-07T15:00:00Z'); // 23h before
    const { svc, sent } = makeNotifier([booking()]);
    expect(await svc.sendReminders(now)).toBe(1);
    expect(await svc.sendReminders(now)).toBe(0);
    expect(sent).toHaveLength(1);
    expect(sent[0].subject).toBe('Reminder: Silk Press tomorrow');
  });

  it('skips reminders for bookings made within 24 hours', async () => {
    const now = new Date('2030-01-08T10:00:00Z');
    const late = booking({ createdAt: new Date(now.getTime() - 2 * HOUR) });
    const { svc, sent, claimed } = makeNotifier([late]);
    expect(await svc.sendReminders(now)).toBe(0);
    expect(sent).toHaveLength(0);
    expect(claimed.has('b1')).toBe(true); // not checked again
  });

  it('releases the claim so a failed reminder is retried', async () => {
    const now = new Date('2030-01-07T15:00:00Z');
    const { svc, claimed } = makeNotifier([booking()], { failSend: true });
    expect(await svc.sendReminders(now)).toBe(0);
    expect(claimed.has('b1')).toBe(false);
  });
});

describe('NotificationsService.sendOwnerDigest', () => {
  // Studio on New York time; 6 PM there on Jan 7 2030 is 23:00 UTC.
  const SIX_PM = new Date('2030-01-07T23:00:00Z');

  function makeDigest(
    rows: FullBooking[],
    opts: { hour?: number | null; failSend?: boolean } = {},
  ) {
    const state = { sentOn: null as string | null };
    const sent: EmailMessage[] = [];
    const email = {
      send: jest.fn((m: EmailMessage) => {
        if (opts.failSend) return Promise.reject(new Error('resend down'));
        sent.push(m);
        return Promise.resolve();
      }),
    };
    const prisma = {
      booking: { findMany: jest.fn().mockResolvedValue(rows) },
      settings: {
        updateMany: jest.fn(
          ({ data }: { data: { ownerDigestSentOn: string } }) => {
            if (state.sentOn === data.ownerDigestSentOn)
              return Promise.resolve({ count: 0 });
            state.sentOn = data.ownerDigestSentOn;
            return Promise.resolve({ count: 1 });
          },
        ),
        update: jest.fn(
          ({ data }: { data: { ownerDigestSentOn: string | null } }) => {
            state.sentOn = data.ownerDigestSentOn;
            return Promise.resolve({});
          },
        ),
      },
    };
    const settings = {
      get: jest.fn(() =>
        Promise.resolve({
          timezone: TZ,
          adminNotifyEmail: 'owner@rerabody.com',
          ownerDigestHour: opts.hour === undefined ? 18 : opts.hour,
          ownerDigestSentOn: state.sentOn,
        }),
      ),
    };
    const svc = new NotificationsService(
      email as never,
      new BookingEvents(),
      settings as never,
      prisma as never,
    );
    return { svc, sent, prisma, state };
  }

  it("emails tomorrow's schedule once, at or after the chosen hour", async () => {
    const { svc, sent, prisma } = makeDigest([
      booking({
        notes: null,
        serviceAddress: '12 Elm St, Forney',
        customer: {
          id: 'c1',
          name: 'Ada Obi',
          email: 'ada@example.com',
          phone: '214-555-0100',
          createdAt: new Date(),
        },
      }),
    ]);
    const fivePm = new Date(SIX_PM.getTime() - HOUR);
    expect(await svc.sendOwnerDigest(fivePm)).toBeNull();
    expect(await svc.sendOwnerDigest(SIX_PM)).toBe(1);
    expect(
      await svc.sendOwnerDigest(new Date(SIX_PM.getTime() + HOUR)),
    ).toBeNull();

    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe('owner@rerabody.com');
    expect(sent[0].subject).toBe(
      'Tomorrow: 1 appointment (Tuesday, January 8)',
    );
    expect(sent[0].text).toContain(
      '9:00 AM: Ada Obi, Silk Press. At 12 Elm St, Forney. 214-555-0100',
    );
    expect(sent[0].text).toContain(
      '/admin?view=calendar&month=2030-01&day=2030-01-08',
    );
    // Looked up tomorrow, midnight to midnight studio time.
    expect(prisma.booking.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'CONFIRMED',
          start: {
            gte: new Date('2030-01-08T05:00:00Z'),
            lt: new Date('2030-01-09T05:00:00Z'),
          },
        },
      }),
    );
  });

  it('sends nothing on a quiet day, and nothing when turned off', async () => {
    const quiet = makeDigest([]);
    expect(await quiet.svc.sendOwnerDigest(SIX_PM)).toBe(0);
    expect(quiet.sent).toHaveLength(0);

    const off = makeDigest([booking()], { hour: null });
    expect(await off.svc.sendOwnerDigest(SIX_PM)).toBeNull();
    expect(off.sent).toHaveLength(0);
  });

  it('releases the day so a failed email is retried', async () => {
    const { svc, state } = makeDigest([booking()], { failSend: true });
    await expect(svc.sendOwnerDigest(SIX_PM)).rejects.toThrow('resend down');
    expect(state.sentOn).toBeNull();
  });
});
