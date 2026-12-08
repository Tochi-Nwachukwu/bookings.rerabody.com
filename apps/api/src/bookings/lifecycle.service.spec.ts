import { BadRequestException } from '@nestjs/common';
import { BookingEvents } from './booking-events';
import { cancelPolicy, LifecycleService } from './lifecycle.service';

type Row = {
  id: string;
  status: string;
  start: Date;
  priceCents: number;
  refundedCents: number;
  stripeSessionId: string | null;
  stripePaymentIntentId: string | null;
  manageToken: string;
};

const base: Row = {
  id: 'b1',
  status: 'PENDING',
  start: new Date('2030-01-08T14:00:00Z'),
  priceCents: 9500,
  refundedCents: 0,
  stripeSessionId: 'cs_1',
  stripePaymentIntentId: null,
  manageToken: 'tok',
};

/** A tiny in-memory booking table with the operations LifecycleService uses. */
function make(
  row: Partial<Row> = {},
  opts: { overlap?: boolean; refundFails?: boolean } = {},
) {
  const db: Row = { ...base, ...row };
  const matches = (where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => {
      const val = db[k as keyof Row];
      if (v && typeof v === 'object' && 'in' in v)
        return (v.in as unknown[]).includes(val);
      if (v && typeof v === 'object' && 'lte' in v)
        return (val as Date) <= (v.lte as Date);
      return val === v;
    });
  const prisma = {
    booking: {
      findUnique: jest.fn(() =>
        Promise.resolve({ ...db, service: {}, customer: {} }),
      ),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Partial<Row>;
        }) => {
          if (!matches(where)) return Promise.resolve({ count: 0 });
          if (opts.overlap && data.status === 'CONFIRMED') {
            return Promise.reject(new Error('violates "Booking_no_overlap"'));
          }
          Object.assign(db, data);
          return Promise.resolve({ count: 1 });
        },
      ),
      update: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        for (const [k, v] of Object.entries(data)) {
          (db as Record<string, unknown>)[k] =
            v && typeof v === 'object' && 'increment' in v
              ? db.refundedCents + (v.increment as number)
              : v;
        }
        return Promise.resolve({ ...db });
      }),
    },
  };
  const stripe = {
    enabled: true,
    refund: jest.fn(() =>
      opts.refundFails
        ? Promise.reject(new Error('card closed'))
        : Promise.resolve({}),
    ),
    expireSession: jest.fn().mockResolvedValue(undefined),
  };
  const events = new BookingEvents();
  const seen: string[] = [];
  events.on('confirmed', () => Promise.resolve(seen.push('confirmed')));
  events.on('cancelled', (_b, info) =>
    Promise.resolve(
      seen.push(`cancelled:${info.refundedCents}:${info.refundFailed}`),
    ),
  );
  events.on('lostSlotRefunded', () =>
    Promise.resolve(seen.push('lostSlotRefunded')),
  );
  const svc = new LifecycleService(prisma as never, stripe as never, events);
  return { svc, db, stripe, seen };
}

describe('confirmPayment', () => {
  it('confirms a held booking and announces it once', async () => {
    const { svc, db, seen } = make();
    await svc.confirmPayment('cs_1', 'pi_1');
    expect(db.status).toBe('CONFIRMED');
    expect(db.stripePaymentIntentId).toBe('pi_1');
    await svc.confirmPayment('cs_1', 'pi_1'); // Stripe retry
    expect(seen).toEqual(['confirmed']);
  });

  it('still confirms when the hold lapsed but the slot is free', async () => {
    const { svc, db } = make({ status: 'EXPIRED' });
    await svc.confirmPayment('cs_1', 'pi_1');
    expect(db.status).toBe('CONFIRMED');
  });

  it('refunds in full when the slot was taken after the hold lapsed', async () => {
    const { svc, db, stripe, seen } = make(
      { status: 'EXPIRED' },
      { overlap: true },
    );
    await svc.confirmPayment('cs_1', 'pi_1');
    expect(stripe.refund).toHaveBeenCalledWith('pi_1', 9500, 'b1');
    expect(db.status).toBe('CANCELLED');
    expect(db.refundedCents).toBe(9500);
    expect(seen).toEqual(['lostSlotRefunded']);
  });

  it('refunds a payment for a hold the customer already released', async () => {
    const { svc, stripe } = make({ status: 'CANCELLED' });
    await svc.confirmPayment('cs_1', 'pi_1');
    expect(stripe.refund).toHaveBeenCalledTimes(1);
  });
});

describe('releaseHold', () => {
  it('frees a pending hold and closes its checkout', async () => {
    const { svc, db, stripe } = make();
    await svc.releaseHold('tok');
    expect(db.status).toBe('EXPIRED');
    expect(stripe.expireSession).toHaveBeenCalledWith('cs_1');
  });

  it('leaves a paid booking alone', async () => {
    const { svc, db, stripe } = make({ status: 'CONFIRMED' });
    await svc.releaseHold('tok');
    expect(db.status).toBe('CONFIRMED');
    expect(stripe.expireSession).not.toHaveBeenCalled();
  });
});

describe('cancel', () => {
  const paid = { status: 'CONFIRMED', stripePaymentIntentId: 'pi_1' };

  it('cancels with a full refund', async () => {
    const { svc, db, stripe, seen } = make(paid);
    await svc.cancel('b1', { by: 'customer', refund: true });
    expect(stripe.refund).toHaveBeenCalledWith('pi_1', 9500, 'b1');
    expect(db).toMatchObject({ status: 'CANCELLED', refundedCents: 9500 });
    expect(seen).toEqual(['cancelled:9500:false']);
  });

  it('cancels without refund when not refundable', async () => {
    const { svc, db, stripe } = make(paid);
    await svc.cancel('b1', { by: 'customer', refund: false });
    expect(stripe.refund).not.toHaveBeenCalled();
    expect(db).toMatchObject({ status: 'CANCELLED', refundedCents: 0 });
  });

  it('stays cancelled and flags it when the refund fails', async () => {
    const { svc, db, seen } = make(paid, { refundFails: true });
    await svc.cancel('b1', { by: 'customer', refund: true });
    expect(db.status).toBe('CANCELLED');
    expect(seen).toEqual(['cancelled:0:true']);
  });

  it('refuses to cancel twice', async () => {
    const { svc } = make({ ...paid, status: 'CANCELLED' });
    await expect(
      svc.cancel('b1', { by: 'customer', refund: true }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('cancelPolicy', () => {
  const now = new Date('2030-01-07T12:00:00Z');
  const at = (iso: string, status = 'CONFIRMED') =>
    cancelPolicy({ status: status as never, start: new Date(iso) }, now, 24);

  it('refunds 24h or more ahead', () => {
    expect(at('2030-01-08T12:00:00Z')).toEqual({
      canCancel: true,
      refundable: true,
    });
  });
  it('allows cancelling without refund inside 24h', () => {
    expect(at('2030-01-08T11:59:00Z')).toEqual({
      canCancel: true,
      refundable: false,
    });
  });
  it('blocks past or unpaid bookings', () => {
    expect(at('2030-01-07T11:00:00Z').canCancel).toBe(false);
    expect(at('2030-01-09T12:00:00Z', 'PENDING').canCancel).toBe(false);
  });
});
