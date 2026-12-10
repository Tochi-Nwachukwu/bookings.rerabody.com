import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import sharp from 'sharp';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';
import { configureApp } from '../src/setup';

const PASSWORD = 'correct horse battery';
const admin = {
  id: 'a1',
  email: 'owner@rerabody.com',
  passwordHash: bcrypt.hashSync(PASSWORD, 4),
};

const prisma = {
  adminUser: {
    findUnique: jest.fn(({ where }: { where: { email: string } }) =>
      Promise.resolve(where.email === admin.email ? admin : null),
    ),
  },
  businessHours: {
    findMany: jest.fn().mockResolvedValue([]),
    deleteMany: jest.fn(),
    createMany: jest.fn(),
  },
  booking: { findMany: jest.fn().mockResolvedValue([]) },
  service: {
    findUnique: jest.fn(({ where }: { where: { id: string } }) =>
      Promise.resolve(
        where.id === 'svc' ? { id: 'svc', photoVersion: 2 } : null,
      ),
    ),
    update: jest.fn(),
  },
  servicePhoto: { upsert: jest.fn() },
  $transaction: jest.fn().mockResolvedValue([]),
  $connect: jest.fn(),
};

describe('Admin API (e2e)', () => {
  let app: INestApplication<App>;
  let token: string;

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

  const login = (email: string, password: string) =>
    request(app.getHttpServer())
      .post('/admin/auth/login')
      .send({ email, password });

  it('logs in with the right password', async () => {
    const res = await login('Owner@ReraBody.com', PASSWORD).expect(200);
    token = (res.body as { token: string }).token;
    expect(token).toMatch(/^ey/);
  });

  it('rejects a wrong password or unknown email with the same message', async () => {
    const a = await login(admin.email, 'nope').expect(401);
    const b = await login('stranger@example.com', 'nope').expect(401);
    expect((a.body as { message: string }).message).toBe(
      (b.body as { message: string }).message,
    );
  });

  it('locks an email after 5 failures', async () => {
    for (let i = 0; i < 5; i++)
      await login('target@example.com', 'x').expect(401);
    await login('target@example.com', 'x').expect(429);
  });

  it('protects admin endpoints', async () => {
    await request(app.getHttpServer()).get('/admin/bookings').expect(401);
    await request(app.getHttpServer())
      .get('/admin/bookings')
      .set('Authorization', 'Bearer not.a.token')
      .expect(401);
    await request(app.getHttpServer())
      .get('/admin/bookings?view=upcoming')
      .set('Authorization', `Bearer ${token}`)
      .expect(200, []);
  });

  it('validates opening hours', async () => {
    await request(app.getHttpServer())
      .put('/admin/hours')
      .set('Authorization', `Bearer ${token}`)
      .send({ windows: [{ weekday: 2, openTime: '9am', closeTime: '18:00' }] })
      .expect(400);
    await request(app.getHttpServer())
      .put('/admin/hours')
      .set('Authorization', `Bearer ${token}`)
      .send({
        windows: [{ weekday: 2, openTime: '09:00', closeTime: '18:00' }],
      })
      .expect(200);
    expect(prisma.$transaction).toHaveBeenCalled();
  });

  describe('service photos', () => {
    const upload = (file: Buffer, id = 'svc') =>
      request(app.getHttpServer())
        .put(`/admin/services/${id}/photo`)
        .set('Authorization', `Bearer ${token}`)
        .attach('photo', file, 'photo.jpg');

    it('resizes to WebP and bumps the photo version', async () => {
      const big = await sharp({
        create: { width: 3000, height: 2000, channels: 3, background: '#c97' },
      })
        .jpeg()
        .toBuffer();
      await upload(big).expect(200);
      const calls = prisma.servicePhoto.upsert.mock.calls as unknown as [
        { create: { data: Uint8Array; contentType: string } },
      ][];
      const saved = calls[0][0];
      expect(saved.create.contentType).toBe('image/webp');
      const meta = await sharp(Buffer.from(saved.create.data)).metadata();
      expect([meta.format, meta.width, meta.height]).toEqual([
        'webp',
        1600,
        1067,
      ]);
      expect(prisma.service.update).toHaveBeenCalledWith({
        where: { id: 'svc' },
        data: { photoVersion: 3 },
      });
    });

    it('rejects files that are not images', () =>
      upload(Buffer.from('not a picture')).expect(400));

    it('returns 404 for an unknown service', () =>
      upload(Buffer.from('x'), 'nope').expect(404));
  });
});
