import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { BookingsService, isOverlapViolation } from './bookings.service';

const NOW = new Date('2026-12-01T12:00:00Z');
const SLOT = '2026-12-08T14:00:00.000Z';
const service = {
  id: 'svc',
  name: 'Silk Press',
  durationMin: 60,
  bufferMin: 15,
  priceCents: 8500,
};
const settings = {
  timezone: 'America/New_York',
  holdMinutes: 15,
  offHoursFeeCents: 3000,
  offHoursStart: '07:00',
  offHoursEnd: '19:00',
};
const addOns = [
  {
    id: 'gele',
    name: 'Gele tying',
    priceCents: 3000,
    maxQuantity: 5,
    needsAddress: false,
  },
  {
    id: 'travel',
    name: 'Travel',
    priceCents: 10000,
    maxQuantity: 1,
    needsAddress: true,
  },
];
const MANAGE = 'tok123';
const dto = {
  serviceId: 'svc',
  start: SLOT,
  name: ' Ada Obi ',
  email: 'Ada@Example.com',
  phone: '404-555-0100',
};

function make(
  opts: {
    slots?: string[];
    existingCustomer?: object;
    createError?: Error;
    stripe?: 'off' | 'ok' | 'fail';
  } = {},
) {
  const tx = {
    booking: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn((args: { data: Record<string, unknown> }) =>
        opts.createError
          ? Promise.reject(opts.createError)
          : Promise.resolve({ id: 'b1', manageToken: MANAGE, ...args.data }),
      ),
    },
    customer: {
      findFirst: jest.fn().mockResolvedValue(opts.existingCustomer ?? null),
      update: jest.fn().mockResolvedValue({ id: 'c-old' }),
      create: jest.fn().mockResolvedValue({ id: 'c-new' }),
    },
  };
  const prisma = {
    booking: { update: jest.fn().mockResolvedValue({}) },
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  };
  const availability = {
    slotsForDate: jest.fn().mockResolvedValue({
      slots: (opts.slots ?? [SLOT]).map((start) => ({ start, label: '' })),
    }),
  };
  const mode = opts.stripe ?? 'off';
  const stripe = {
    enabled: mode !== 'off',
    createCheckout: jest.fn(() =>
      mode === 'fail'
        ? Promise.reject(new Error('stripe down'))
        : Promise.resolve({
            id: 'cs_1',
            url: 'https://checkout.stripe.test/cs_1',
          }),
    ),
  };
  const svc = new BookingsService(
    prisma as never,
    {
      getActive: jest.fn().mockResolvedValue(service),
      availableAddOns: jest.fn().mockResolvedValue(addOns),
    } as never,
    { get: jest.fn().mockResolvedValue(settings) } as never,
    availability as never,
    stripe as never,
  );
  return { svc, tx, availability, prisma, stripe };
}

describe('BookingsService.createHold', () => {
  it('creates a PENDING hold covering duration + buffer, held at least 30 min', async () => {
    const { svc, tx, availability } = make();
    const res = await svc.createHold(dto, NOW);

    expect(availability.slotsForDate).toHaveBeenCalledWith(
      'svc',
      '2026-12-08',
      NOW,
    );
    expect(tx.customer.create).toHaveBeenCalledWith({
      data: {
        name: 'Ada Obi',
        email: 'ada@example.com',
        phone: '404-555-0100',
      },
    });
    expect(tx.booking.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: 'PENDING',
        customerId: 'c-new',
        start: new Date(SLOT),
        end: new Date('2026-12-08T15:15:00.000Z'),
        holdExpiresAt: new Date('2026-12-01T12:30:00.000Z'),
        priceCents: 8500,
      }) as unknown,
    });
    expect(res).toMatchObject({
      id: 'b1',
      status: 'PENDING',
      start: SLOT,
      holdExpiresAt: '2026-12-01T12:30:00.000Z',
      checkoutUrl: null,
    });
  });

  it('expires lapsed holds before inserting', async () => {
    const { svc, tx } = make();
    await svc.createHold(dto, NOW);
    expect(tx.booking.updateMany).toHaveBeenCalledWith({
      where: { status: 'PENDING', holdExpiresAt: { lte: NOW } },
      data: { status: 'EXPIRED' },
    });
  });

  it('reuses an existing customer with the same email', async () => {
    const { svc, tx } = make({
      existingCustomer: { id: 'c-old', phone: null },
    });
    await svc.createHold(dto, NOW);
    expect(tx.customer.create).not.toHaveBeenCalled();
    expect(tx.booking.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ customerId: 'c-old' }) as unknown,
    });
  });

  it('rejects a time that is not currently offered', async () => {
    const { svc, tx } = make({ slots: [] });
    await expect(svc.createHold(dto, NOW)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(tx.booking.create).not.toHaveBeenCalled();
  });

  it('turns a database overlap rejection into 409', async () => {
    const { svc } = make({
      createError: new Error(
        'violates exclusion constraint "Booking_no_overlap"',
      ),
    });
    await expect(svc.createHold(dto, NOW)).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('passes other database errors through', async () => {
    const { svc } = make({ createError: new Error('connection lost') });
    await expect(svc.createHold(dto, NOW)).rejects.toThrow('connection lost');
  });
});

describe('BookingsService.createHold add-ons and fees', () => {
  it('charges and records chosen add-ons and the early fee', async () => {
    const early = '2026-12-08T11:00:00.000Z'; // 6:00 AM Eastern
    const { svc, tx } = make({ slots: [early] });
    const res = await svc.createHold(
      {
        ...dto,
        start: early,
        addOns: [
          { id: 'gele', quantity: 2 },
          { id: 'travel', quantity: 1 },
        ],
        serviceAddress: ' 12 Elm St, Forney ',
      },
      NOW,
    );
    expect(res.totalCents).toBe(8500 + 6000 + 10000 + 3000);
    expect(tx.booking.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        priceCents: 27500,
        servicePriceCents: 8500,
        offHoursFeeCents: 3000,
        serviceAddress: '12 Elm St, Forney',
        addOns: {
          create: [
            {
              addOnId: 'gele',
              name: 'Gele tying',
              unitPriceCents: 3000,
              quantity: 2,
            },
            {
              addOnId: 'travel',
              name: 'Travel',
              unitPriceCents: 10000,
              quantity: 1,
            },
          ],
        },
      }) as unknown,
    });
  });

  it('needs an address for travel, and rejects unknown add-ons', async () => {
    const { svc, tx } = make();
    await expect(
      svc.createHold({ ...dto, addOns: [{ id: 'travel', quantity: 1 }] }, NOW),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      svc.createHold({ ...dto, addOns: [{ id: 'lashes', quantity: 1 }] }, NOW),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(tx.booking.create).not.toHaveBeenCalled();
  });
});

describe('BookingsService.createHold with Stripe', () => {
  it('opens a checkout for the hold and returns its URL', async () => {
    const { svc, prisma, stripe } = make({ stripe: 'ok' });
    const res = await svc.createHold(dto, NOW);
    expect(stripe.createCheckout).toHaveBeenCalledWith({
      bookingId: 'b1',
      manageToken: expect.stringMatching(/^[\w-]{32}$/) as unknown,
      when: 'Tuesday, December 8 at 9:00 AM (EST)',
      lines: [
        {
          kind: 'service',
          label: 'Silk Press',
          unitCents: 8500,
          quantity: 1,
          amountCents: 8500,
        },
      ],
      email: 'ada@example.com',
      expiresAt: new Date('2026-12-01T12:30:00.000Z'),
    });
    expect(prisma.booking.update).toHaveBeenCalledWith({
      where: { id: 'b1' },
      data: { stripeSessionId: 'cs_1' },
    });
    expect(res.checkoutUrl).toBe('https://checkout.stripe.test/cs_1');
  });

  it('releases the slot and returns 503 if Stripe fails', async () => {
    const { svc, prisma } = make({ stripe: 'fail' });
    await expect(svc.createHold(dto, NOW)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(prisma.booking.update).toHaveBeenCalledWith({
      where: { id: 'b1' },
      data: { status: 'EXPIRED' },
    });
  });
});

describe('isOverlapViolation', () => {
  it('detects the constraint by name or SQLSTATE', () => {
    expect(isOverlapViolation(new Error('... Booking_no_overlap ...'))).toBe(
      true,
    );
    expect(isOverlapViolation(new Error('code: 23P01'))).toBe(true);
    expect(isOverlapViolation(new Error('other'))).toBe(false);
  });
});
