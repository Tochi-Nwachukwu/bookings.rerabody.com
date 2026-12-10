# Rera Beauty — Bookings

Online booking for Rera Beauty at **bookings.rerabody.com**.

- `apps/web` — Next.js customer booking site (`/`) and owner dashboard (`/admin`)
- `apps/api` — NestJS API: availability, bookings, Stripe, email, Google Calendar

Business rules: one makeup artist (Fade) in Heartland, TX, serving Dallas–Fort
Worth. Full payment upfront (USD, Stripe Checkout) including any add-ons and the
early/late fee; full refund if cancelled 48h+ before (set in Admin > Settings);
all times in America/Chicago. Bridal services take a consultation request
instead of an online booking. The main site, fadeerosbeauty.com, links its
"Get in touch" and "Book now" buttons here.

See [docs/BUILD_PLAN.md](docs/BUILD_PLAN.md) for the site map and booking flow,
and [docs/DEPLOY.md](docs/DEPLOY.md) to put it live.

## Local setup

1. **Install dependencies**

   ```sh
   pnpm install
   ```

2. **Database.** Create a free Postgres at <https://neon.tech> (region US East)
   and copy the connection string, or use any local Postgres.

3. **Environment variables**
   - Copy `.env.example` → `apps/api/.env` and set `DATABASE_URL`.
   - Create `apps/web/.env.local` with the two `NEXT_PUBLIC_…` lines from `.env.example`.
   - Stripe, Resend and Google keys are optional locally:
     - no Stripe key: bookings are held without payment;
     - no Resend key: emails are printed in the API log;
     - no Google keys: Calendar sync is hidden.

4. **Create tables, starter data and your admin login**

   ```sh
   pnpm db:migrate
   pnpm db:seed
   pnpm --filter api admin:create you@example.com 'a-long-password'
   ```

5. **Run**

   ```sh
   pnpm dev
   ```

   - Booking site: <http://localhost:3000>
   - Dashboard: <http://localhost:3000/admin>
   - API health check: <http://localhost:4000/health>

### Testing payments locally

With `STRIPE_SECRET_KEY=sk_test_…` set, install the [Stripe CLI](https://stripe.com/docs/stripe-cli) and run:

```sh
stripe listen --forward-to localhost:4000/stripe/webhook
```

Put the `whsec_…` it prints into `STRIPE_WEBHOOK_SECRET`, restart the API, and
pay with card `4242 4242 4242 4242`, any future date, any CVC.

## Tests

```sh
pnpm --filter api test       # unit tests
pnpm --filter api test:e2e   # HTTP tests (no database needed)
```
