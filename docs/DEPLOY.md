# Going live

Plan: website on **Vercel**, API on **Render**, database on **Neon**. All three
have free or low-cost tiers. Any Node host works for the API (Railway, Fly.io);
the commands below are the same.

Addresses used below (change if you prefer others):

| What | Address |
|---|---|
| Booking site | `https://bookings.rerabody.com` |
| API | `https://api.bookings.rerabody.com` |

## 1. Database (Neon)

1. In Neon, use the `main` branch for production and copy its connection string.
2. Nothing else: the API applies migrations itself each time it starts.

## 2. API (Render)

Create a **Web Service** from the Git repository:

| Setting | Value |
|---|---|
| Root directory | *(repository root)* |
| Build command | `corepack enable && pnpm install --frozen-lockfile --prod=false && pnpm --filter api exec prisma generate && pnpm --filter api build` |
| Start command | `pnpm --filter api start:migrate` |
| Health check path | `/health` |

`--prod=false` matters: with `NODE_ENV=production` pnpm would otherwise skip the
build tools and the Prisma CLI that runs migrations on start.

Environment variables (see `.env.example` for what each one is):

```
NODE_ENV=production
DATABASE_URL=<Neon main branch string>
WEB_URL=https://bookings.rerabody.com
CURRENCY=usd
JWT_SECRET=<openssl rand -hex 32>
ENCRYPTION_KEY=<openssl rand -hex 32>
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...        (step 5)
RESEND_API_KEY=re_...
EMAIL_FROM=Rera Beauty <bookings@rerabody.com>
ADMIN_NOTIFY_EMAIL=<owner's email>
GOOGLE_CLIENT_ID=...                   (step 7, optional)
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=https://api.bookings.rerabody.com/admin/google/callback
```

With `NODE_ENV=production` the API refuses to start if a required key is
missing or still a placeholder, so a bad deploy fails loudly instead of losing
bookings.

Run **one** instance. Reminder emails are claimed per booking so they won't
double-send, but the booking rate limit is per instance.

Then in Render's shell, create the owner's login once:

```sh
pnpm --filter api exec prisma db seed   # only if the database is empty
pnpm --filter api admin:create owner@rerabody.com 'a-long-password'
```

## 3. Website (Vercel)

Import the repository and set:

| Setting | Value |
|---|---|
| Root directory | `apps/web` |
| Framework | Next.js (detected) |

Environment variables:

```
NEXT_PUBLIC_API_URL=https://api.bookings.rerabody.com
NEXT_PUBLIC_SITE_URL=https://bookings.rerabody.com
```

## 4. DNS (where rerabody.com is registered)

| Type | Name | Value |
|---|---|---|
| CNAME | `bookings` | the target Vercel shows under Domains |
| CNAME | `api.bookings` | the `…onrender.com` host Render shows under Custom Domains |

Add each domain in Vercel and Render first; they issue HTTPS certificates
automatically once DNS resolves.

## 5. Stripe

1. Finish account activation (business details, bank account).
2. **Developers → API keys**: copy the live secret key into `STRIPE_SECRET_KEY`.
3. **Developers → Webhooks → Add endpoint**:
   - URL: `https://api.bookings.rerabody.com/stripe/webhook`
   - Events: `checkout.session.completed`, `checkout.session.expired`,
     `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`
   - Copy the signing secret into `STRIPE_WEBHOOK_SECRET` and redeploy the API.
4. **Settings → Branding**: add the logo and colour so Checkout matches the site.

## 6. Email (Resend)

1. Add the domain `rerabody.com` in Resend and create the DNS records it lists
   (SPF and DKIM). Emails land in spam until these verify.
2. Create an API key and set `RESEND_API_KEY`.

## 7. Google Calendar (optional)

1. In Google Cloud Console, create a project, enable the **Google Calendar API**.
2. **OAuth consent screen**: External, app name "Rera Beauty Bookings", add the
   owner's Google account as a test user, then **Publish app** (set to "In
   production"). In "Testing" mode Google expires the connection after 7 days.
   Google shows an "unverified app" warning to the owner on connect. That's
   expected for a private app and safe to continue past.
3. **Credentials → Create OAuth client ID → Web application**, authorised
   redirect URI: `https://api.bookings.rerabody.com/admin/google/callback`.
4. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, redeploy.
5. The owner signs in at `/admin/settings` and clicks **Connect Google Calendar**.

## 8. Before announcing the link

In the dashboard:

- [ ] Replace the sample service with real services and prices (**Services**).
- [ ] Set opening hours and any upcoming time off (**Hours & time off**).
- [ ] Check the notice period, booking window and notification email (**Settings**).

Smoke test with a real card (refund yourself afterwards):

- [ ] Book a service, pay, land on "You're booked".
- [ ] Confirmation email arrives with the calendar invite; owner notice arrives.
- [ ] The booking shows in the dashboard (and Google Calendar if connected).
- [ ] Open "View or cancel booking" from the email and cancel; refund appears
      in Stripe, cancellation emails arrive, calendar event disappears.
- [ ] Start a booking and press back on the Stripe page: the time is offered again.
- [ ] Submit the sitemap `https://bookings.rerabody.com/sitemap.xml` in Google
      Search Console.
