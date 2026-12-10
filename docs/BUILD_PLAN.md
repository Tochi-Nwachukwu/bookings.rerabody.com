# Rera Beauty Bookings — Build Plan

Site: **bookings.rerabody.com**, linked from the main site fadeerosbeauty.com.
One makeup artist, full payment upfront (USD, Stripe), refund if cancelled 48h+
before (adjustable), all times in America/Chicago.

Stack: Next.js web (`apps/web`), NestJS API (`apps/api`), Postgres via Prisma
(Neon), Stripe Checkout, Resend email, Google Calendar.

---

## 1. Site map

### Customer site (public)

| Route | Page | What it does |
|---|---|---|
| `/` | Services | Service cards with photo, price, duration, description; filter by category. "Book" or "Request a consultation" on each. |
| `/consult/[serviceId]` | Consultation request | For bridal and other custom services: contact details, event date, party size, message. Emails Fade and the customer. |
| `/book/[serviceId]` | Pick a time | Calendar of the next 60 days; pick a date, see open slots, pick one. |
| `/book/[serviceId]/details` | Your details | Add-ons (e.g. gele, travel with address), name, email, phone, notes, live total including any early/late fee. Submitting holds the slot and redirects to Stripe. |
| *(Stripe Checkout)* | Payment | Hosted by Stripe. |
| `/booking/success` | Confirmed | Shown after payment. Booking summary, "add to calendar" link. |
| `/booking/cancelled` | Payment cancelled | Customer left Stripe. Slot released, link to try again. |
| `/manage/[token]` | Manage booking | Link from the confirmation email. View booking, cancel (refund if 24h+ away). |
| `/policies` | Policies | Cancellation and refund rules. |

### Admin dashboard (login required)

| Route | Page | What it does |
|---|---|---|
| `/admin/login` | Login | Email and password. |
| `/admin` | Bookings | Upcoming / past / cancelled lists, and a month **Calendar** view with time off (`?view=calendar&month=YYYY-MM`). |
| `/admin/bookings/[id]` | Booking detail | Customer info, payment, cancel/refund, mark completed. |
| `/admin/requests` | Requests | Consultation requests; mark New / Contacted / Booked / Closed. |
| `/admin/services` | Services | Add, edit, hide, reorder services; category, booking mode (online or consultation), photo upload. |
| `/admin/add-ons` | Add-ons | Extras offered at checkout, for all or selected services. |
| `/admin/hours` | Hours & time off | Weekly opening hours, blocked dates/times. |
| `/admin/settings` | Settings | Notice period, booking window, hold time, cancellation window, early/late fee and standard hours, notification email, evening schedule email hour, connect Google Calendar. |

### API endpoints (`apps/api`)

Public:
- `GET /services`
- `GET /availability?serviceId=&date=YYYY-MM-DD` → open slot times
- `GET /availability/days?serviceId=&month=YYYY-MM` → which days have any slots
- `GET /services/:id/photo` → service photo (WebP, resized on upload)
- `GET /policy` → cancellation window, hold time, early/late fee
- `GET /bookings/quote?serviceId=&start=` → service price plus early/late fee
- `POST /bookings` → prices service + add-ons + fee on the server, creates PENDING hold, returns Stripe Checkout URL
- `POST /consultations` → saves a consultation request and emails both sides
- `GET /bookings/by-session/:sessionId` → success page data
- `GET /manage/:token`, `POST /manage/:token/cancel`
- `POST /stripe/webhook`

Admin (JWT): `/admin/auth/login`, `/admin/bookings`, `/admin/services`,
`/admin/hours`, `/admin/blocked-times`, `/admin/settings`,
`/admin/google/connect` + `/admin/google/callback`.

---

## 2. Booking flow

1. Customer picks service → date → slot (API computes slots with the availability engine).
2. Customer enters details → `POST /bookings` creates a **PENDING** booking with
   `holdExpiresAt = now + 30 min` (Stripe's minimum checkout lifetime). The database overlap constraint rejects it if
   someone else grabbed the slot.
3. API creates a Stripe Checkout Session and returns its URL.
4. Stripe webhook `checkout.session.completed` → booking **CONFIRMED** →
   confirmation email to customer, notification to owner, Google Calendar event.
5. Unpaid holds lapse on their own: availability ignores holds past
   `holdExpiresAt`, and creating a booking first marks lapsed holds **EXPIRED**
   so the overlap constraint frees the slot. No background job or Redis needed.
6. Cancel from `/manage/[token]` or admin: **CANCELLED**; Stripe refund if 24h+
   before start; calendar event deleted; emails sent.

---

## 3. Phases

Each phase ends with something runnable and is committed separately.

| # | Phase | Status |
|---|---|---|
| 0 | Monorepo, database schema, overlap guard, availability engine + tests | ✅ Done |
| 1 | **Public API**: services, availability (days + slots) using hours, blocked times and bookings; settings loader; input validation; CORS | ✅ Done |
| 2 | **Customer pages (no payment yet)**: layout and branding, services list, date/slot picker, details form; booking creates a PENDING hold | ✅ Done |
| 3 | **Stripe payment**: Checkout session, webhook, success/cancelled pages, handle payment arriving after a hold lapsed | ✅ Done |
| 4 | **Emails** (Resend): confirmation, owner notification, cancellation, reminder 24h before | ✅ Done |
| 5 | **Manage & cancel**: `/manage/[token]`, refund rule, policies page | ✅ Done |
| 6 | **Admin dashboard**: login, bookings list/detail, services, hours & blocked times, settings | ✅ Done |
| 7 | **Google Calendar**: connect via OAuth, create/delete events, treat Google busy times as unavailable | ✅ Done |
| 8 | **Launch**: deploy web (Vercel) and API (Render/Railway/Fly), Neon production branch, live Stripe keys, DNS for bookings.rerabody.com, `sitemap.ts` + `robots.ts` (public pages only), smoke test a real booking | 🟡 Code ready; deploy steps in [DEPLOY.md](DEPLOY.md) |

---

## 4. Testing approach

- Unit tests for slot calculation, refund rule and hold expiry (Jest, `apps/api`).
- API e2e tests for create booking → webhook → confirmed, and double-booking rejection.
- Stripe CLI (`stripe listen`) for webhooks locally.
- Manual pass on phone width for every customer page before launch.

## 5. Open questions

- Brand assets: logo, colours, fonts, photos for the customer site.
- Service list and prices to seed for launch.
- Opening hours.
- Where the API will be hosted (affects Phase 8 only).

## Reminders

- **Customer:** email 24 hours before (skipped if they booked within 24 hours).
- **Owner:** at the chosen hour (default 6 PM Central), an email listing the next day's appointments; nothing is sent on empty days. Set or turn off in Admin > Settings.
- **Google Calendar:** each booking event carries its own reminders: a phone alert 1 hour before and a Google email the day before.

