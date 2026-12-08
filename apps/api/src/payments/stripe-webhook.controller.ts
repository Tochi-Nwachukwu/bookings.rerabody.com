import {
  BadRequestException,
  Controller,
  Headers,
  HttpCode,
  Logger,
  Post,
  Req,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import Stripe from 'stripe';
import { LifecycleService } from '../bookings/lifecycle.service';
import { StripeService } from './stripe.service';

@Controller('stripe')
export class StripeWebhookController {
  private readonly log = new Logger(StripeWebhookController.name);

  constructor(
    private readonly stripe: StripeService,
    private readonly lifecycle: LifecycleService,
  ) {}

  @Post('webhook')
  @HttpCode(200)
  async handle(
    @Req() req: RawBodyRequest<Request>,
    @Headers('stripe-signature') signature: string | undefined,
  ) {
    let event: Stripe.Event;
    try {
      if (!req.rawBody || !signature)
        throw new Error('missing body or signature');
      event = this.stripe.parseWebhook(req.rawBody, signature);
    } catch (e) {
      this.log.warn(`Rejected webhook: ${(e as Error).message}`);
      throw new BadRequestException('Invalid webhook signature');
    }

    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded': {
        const session = event.data.object;
        if (session.payment_status === 'paid') {
          const pi = session.payment_intent;
          await this.lifecycle.confirmPayment(
            session.id,
            typeof pi === 'string' ? pi : (pi?.id ?? null),
          );
        }
        break;
      }
      case 'checkout.session.expired':
      case 'checkout.session.async_payment_failed':
        await this.lifecycle.expireCheckout(event.data.object.id);
        break;
    }
    return { received: true };
  }
}
