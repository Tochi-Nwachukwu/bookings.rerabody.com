import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureApp } from '../src/setup';

const service = {
  id: 'svc',
  name: 'Silk Press',
  description: null,
  durationMin: 60,
  bufferMin: 0,
  priceCents: 8500,
  active: true,
};

// In-memory stand-in for Prisma, so these tests need no database.
const prisma = {
  service: {
    findMany: jest.fn().mockResolvedValue([service]),
    findFirst: jest.fn(({ where }: { where: { id: string } }) =>
      Promise.resolve(where.id === 'svc' ? service : null),
    ),
  },
  settings: {
    upsert: jest.fn().mockResolvedValue({
      id: 1,
      timezone: 'America/New_York',
      minNoticeHours: 0,
      holdMinutes: 15,
      refundCutoffHours: 24,
      maxAdvanceDays: 36500,
      slotIntervalMin: 60,
    }),
  },
  businessHours: {
    findMany: jest
      .fn()
      .mockResolvedValue([
        { weekday: 2, openTime: '09:00', closeTime: '11:00' },
      ]),
  },
  booking: {
    findMany: jest.fn().mockResolvedValue([]),
    findUnique: jest.fn(),
    update: jest.fn(),
    updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    create: jest.fn((args: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: 'b1', ...args.data }),
    ),
  },
  customer: {
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({ id: 'c1' }),
  },
  $transaction: jest.fn(),
  blockedTime: { findMany: jest.fn().mockResolvedValue([]) },
  $queryRaw: jest.fn().mockResolvedValue([1]),
  $connect: jest.fn(),
};

prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
  fn(prisma),
);

describe('Public API (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(() => app.close());

  it('GET /health', () =>
    request(app.getHttpServer()).get('/health').expect(200, { status: 'ok' }));

  it('GET /services lists active services', async () => {
    const res = await request(app.getHttpServer()).get('/services').expect(200);
    expect(res.body).toEqual([service]);
  });

  it('GET /services/:id returns 404 for unknown service', () =>
    request(app.getHttpServer()).get('/services/nope').expect(404));

  it('GET /availability returns slots for a future Tuesday', async () => {
    const res = await request(app.getHttpServer())
      .get('/availability')
      .query({ serviceId: 'svc', date: '2030-01-08' })
      .expect(200);
    expect(res.body).toEqual({
      date: '2030-01-08',
      timezone: 'America/New_York',
      slots: [
        { start: '2030-01-08T14:00:00.000Z', label: '9:00 AM' },
        { start: '2030-01-08T15:00:00.000Z', label: '10:00 AM' },
      ],
    });
  });

  it('GET /availability rejects a malformed date', () =>
    request(app.getHttpServer())
      .get('/availability')
      .query({ serviceId: 'svc', date: '08-01-2030' })
      .expect(400));

  it('GET /availability rejects an impossible date', () =>
    request(app.getHttpServer())
      .get('/availability')
      .query({ serviceId: 'svc', date: '2030-02-30' })
      .expect(400));

  it('GET /availability rejects unknown query params', () =>
    request(app.getHttpServer())
      .get('/availability')
      .query({ serviceId: 'svc', date: '2030-01-08', foo: 'x' })
      .expect(400));

  it('GET /availability/days marks open days', async () => {
    const res = await request(app.getHttpServer())
      .get('/availability/days')
      .query({ serviceId: 'svc', month: '2030-01' })
      .expect(200);
    const body = res.body as { days: { date: string; available: boolean }[] };
    expect(body.days).toHaveLength(31);
    expect(body.days.filter((d) => d.available).map((d) => d.date)).toEqual([
      '2030-01-01',
      '2030-01-08',
      '2030-01-15',
      '2030-01-22',
      '2030-01-29',
    ]);
  });

  it('GET /availability/days rejects a bad month', () =>
    request(app.getHttpServer())
      .get('/availability/days')
      .query({ serviceId: 'svc', month: '2030-13' })
      .expect(400));

  describe('POST /bookings', () => {
    const valid = {
      serviceId: 'svc',
      start: '2030-01-08T14:00:00.000Z',
      name: 'Ada Obi',
      email: 'ada@example.com',
    };

    it('holds an offered slot', async () => {
      const res = await request(app.getHttpServer())
        .post('/bookings')
        .send(valid)
        .expect(201);
      expect(res.body).toMatchObject({
        id: 'b1',
        status: 'PENDING',
        start: valid.start,
        service: { name: 'Silk Press', priceCents: 8500 },
      });
    });

    it('returns 409 for a time that is not offered', () =>
      request(app.getHttpServer())
        .post('/bookings')
        .send({ ...valid, start: '2030-01-08T03:00:00.000Z' })
        .expect(409));

    it('rejects an invalid email', () =>
      request(app.getHttpServer())
        .post('/bookings')
        .send({ ...valid, email: 'not-an-email' })
        .expect(400));

    it('rejects a missing name', () =>
      request(app.getHttpServer())
        .post('/bookings')
        .send({ ...valid, name: '' })
        .expect(400));
  });

  describe('/manage/:token', () => {
    const HOUR = 3_600_000;
    const confirmed = (hoursAhead: number) => ({
      id: 'b9',
      status: 'CONFIRMED',
      start: new Date(Date.now() + hoursAhead * HOUR),
      priceCents: 8500,
      refundedCents: 0,
      manageToken: 'tok',
      stripePaymentIntentId: null,
      service: { name: 'Silk Press', durationMin: 60 },
      customer: { name: 'Ada Obi' },
    });

    it('returns 404 for an unknown link', async () => {
      prisma.booking.findUnique.mockResolvedValueOnce(null);
      await request(app.getHttpServer()).get('/manage/nope').expect(404);
    });

    it('shows refund eligibility', async () => {
      prisma.booking.findUnique.mockResolvedValueOnce(confirmed(48));
      const res = await request(app.getHttpServer())
        .get('/manage/tok')
        .expect(200);
      expect(res.body).toMatchObject({
        status: 'CONFIRMED',
        service: { name: 'Silk Press' },
        canCancel: true,
        refundable: true,
        refundCutoffHours: 24,
      });
    });

    it('refuses to cancel an appointment that has started', async () => {
      prisma.booking.findUnique.mockResolvedValueOnce(confirmed(-1));
      await request(app.getHttpServer()).post('/manage/tok/cancel').expect(400);
    });

    it('cancels inside the cutoff without a refund', async () => {
      const b = confirmed(5);
      prisma.booking.findUnique
        .mockResolvedValueOnce(b) // controller lookup
        .mockResolvedValueOnce(b); // lifecycle load
      prisma.booking.updateMany.mockResolvedValueOnce({ count: 1 });
      prisma.booking.update.mockResolvedValueOnce({
        ...b,
        status: 'CANCELLED',
      });
      const res = await request(app.getHttpServer())
        .post('/manage/tok/cancel')
        .expect(201);
      expect(res.body).toMatchObject({ status: 'CANCELLED', refundedCents: 0 });
      expect(prisma.booking.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: { refundedCents: { increment: 0 } } }),
      );
    });
  });
});
