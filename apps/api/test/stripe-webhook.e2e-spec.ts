import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import Stripe from 'stripe';
import request from 'supertest';
import { App } from 'supertest/types';

const SECRET = 'whsec_test_secret_for_e2e';
process.env.STRIPE_SECRET_KEY = 'sk_test_e2e_dummy_key';
process.env.STRIPE_WEBHOOK_SECRET = SECRET;

// Imported after env is set so StripeService sees the keys.
/* eslint-disable @typescript-eslint/no-require-imports */
const { AppModule } =
  require('../src/app.module') as typeof import('../src/app.module');
const { LifecycleService } =
  require('../src/bookings/lifecycle.service') as typeof import('../src/bookings/lifecycle.service');
const { PrismaService } =
  require('../src/prisma/prisma.service') as typeof import('../src/prisma/prisma.service');
const { configureApp } =
  require('../src/setup') as typeof import('../src/setup');
/* eslint-enable @typescript-eslint/no-require-imports */

const lifecycle = {
  confirmPayment: jest.fn().mockResolvedValue(undefined),
  expireCheckout: jest.fn().mockResolvedValue(undefined),
};

function signed(payload: object) {
  const body = JSON.stringify(payload);
  const header = Stripe.webhooks.generateTestHeaderString({
    payload: body,
    secret: SECRET,
  });
  return { body, header };
}

describe('POST /stripe/webhook (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PrismaService)
      .useValue({ $connect: jest.fn() })
      .overrideProvider(LifecycleService)
      .useValue(lifecycle)
      .compile();
    app = moduleRef.createNestApplication({ rawBody: true });
    configureApp(app);
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const post = (body: string, header?: string) => {
    const r = request(app.getHttpServer())
      .post('/stripe/webhook')
      .set('Content-Type', 'application/json');
    if (header) r.set('Stripe-Signature', header);
    return r.send(body);
  };

  it('confirms a paid checkout', async () => {
    const { body, header } = signed({
      id: 'evt_1',
      type: 'checkout.session.completed',
      data: {
        object: { id: 'cs_1', payment_status: 'paid', payment_intent: 'pi_1' },
      },
    });
    await post(body, header).expect(200, { received: true });
    expect(lifecycle.confirmPayment).toHaveBeenCalledWith('cs_1', 'pi_1');
  });

  it('does not confirm an unpaid (delayed method) checkout yet', async () => {
    const { body, header } = signed({
      id: 'evt_2',
      type: 'checkout.session.completed',
      data: {
        object: {
          id: 'cs_1',
          payment_status: 'unpaid',
          payment_intent: 'pi_1',
        },
      },
    });
    await post(body, header).expect(200);
    expect(lifecycle.confirmPayment).not.toHaveBeenCalled();
  });

  it('expires a checkout that closed unpaid', async () => {
    const { body, header } = signed({
      id: 'evt_3',
      type: 'checkout.session.expired',
      data: { object: { id: 'cs_9' } },
    });
    await post(body, header).expect(200);
    expect(lifecycle.expireCheckout).toHaveBeenCalledWith('cs_9');
  });

  it('rejects a forged event', async () => {
    const body = JSON.stringify({
      type: 'checkout.session.completed',
      data: { object: {} },
    });
    await post(body, 't=1,v1=forged').expect(400);
    await post(body).expect(400);
    expect(lifecycle.confirmPayment).not.toHaveBeenCalled();
  });
});
