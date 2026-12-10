import { Injectable, Logger } from '@nestjs/common';
import Stripe from 'stripe';
import { isRealValue, webUrl } from '../config/env';
import type { LineItem } from '../pricing/pricing';

export interface CheckoutInput {
  bookingId: string;
  manageToken: string;
  /** e.g. "Tuesday, December 8 at 9:00 AM (CST)" */
  when: string;
  /** Service first, then add-ons and fees. */
  lines: LineItem[];
  email: string;
  expiresAt: Date;
}

/** Thin wrapper so the rest of the app never touches the Stripe SDK directly. */
@Injectable()
export class StripeService {
  private readonly log = new Logger(StripeService.name);
  private readonly client: Stripe | null;

  constructor() {
    const key = process.env.STRIPE_SECRET_KEY;
    this.client = isRealValue(key) ? new Stripe(key) : null;
    if (!this.client) {
      this.log.warn(
        'STRIPE_SECRET_KEY not set: bookings are held without payment.',
      );
    }
  }

  get enabled(): boolean {
    return this.client !== null;
  }

  private get stripe(): Stripe {
    if (!this.client) throw new Error('Stripe is not configured');
    return this.client;
  }

  async createCheckout(
    input: CheckoutInput,
  ): Promise<{ id: string; url: string }> {
    const session = await this.stripe.checkout.sessions.create({
      mode: 'payment',
      customer_email: input.email,
      client_reference_id: input.bookingId,
      line_items: input.lines.map((l) => ({
        quantity: l.quantity,
        price_data: {
          currency: (process.env.CURRENCY ?? 'usd').toLowerCase(),
          unit_amount: l.unitCents,
          product_data:
            l.kind === 'service'
              ? { name: l.label, description: input.when }
              : { name: l.label },
        },
      })),
      metadata: { bookingId: input.bookingId },
      payment_intent_data: { metadata: { bookingId: input.bookingId } },
      expires_at: Math.floor(input.expiresAt.getTime() / 1000),
      success_url: `${webUrl()}/booking/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${webUrl()}/booking/cancelled?token=${input.manageToken}`,
    });
    if (!session.url) throw new Error('Stripe returned no checkout URL');
    return { id: session.id, url: session.url };
  }

  /** Full or partial refund; idempotent per booking so retries never double-refund. */
  async refund(
    paymentIntentId: string,
    amountCents: number,
    bookingId: string,
  ) {
    return this.stripe.refunds.create(
      {
        payment_intent: paymentIntentId,
        amount: amountCents,
        metadata: { bookingId },
      },
      { idempotencyKey: `refund-${bookingId}` },
    );
  }

  /** Closes an unpaid checkout so it can't be paid after the hold is released. */
  async expireSession(sessionId: string): Promise<void> {
    try {
      await this.stripe.checkout.sessions.expire(sessionId);
    } catch (e) {
      // Already expired or completed; nothing to do.
      this.log.debug(`expire ${sessionId}: ${(e as Error).message}`);
    }
  }

  parseWebhook(rawBody: Buffer, signature: string): Stripe.Event {
    const secret = process.env.STRIPE_WEBHOOK_SECRET;
    if (!isRealValue(secret))
      throw new Error('STRIPE_WEBHOOK_SECRET is not set');
    return this.stripe.webhooks.constructEvent(rawBody, signature, secret);
  }
}
