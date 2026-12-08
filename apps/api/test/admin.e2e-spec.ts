import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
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
});
