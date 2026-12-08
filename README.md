# Rera Beauty — Bookings

Online booking for Rera Beauty at **bookings.rerabody.com**.

- `apps/web` — Next.js customer booking site + admin dashboard
- `apps/api` — NestJS API (availability, bookings, Stripe, email, Google Calendar)

Business rules: one stylist, full payment upfront (USD, Stripe), refunds if
cancelled 24h+ before the appointment, all times in America/New_York.

## Local setup

1. **Install dependencies**

   ```sh
   pnpm install
   ```

2. **Create a database (Neon, free)**
   - Sign up at <https://neon.tech> and create a project (region: US East).
   - Copy the connection string (starts with `postgresql://...`, ends with `?sslmode=require`).
   - Tip: create a `dev` branch in Neon for local work and keep `main` for production.

   *(Alternative: install Docker Desktop and run `pnpm db:up` to use the local
   Postgres in `docker-compose.yml`.)*

3. **Environment variables**
   - Copy `.env.example` → `apps/api/.env` and set `DATABASE_URL` to your Neon string.
   - Create `apps/web/.env.local` with `NEXT_PUBLIC_API_URL=http://localhost:4000`.
   - Stripe / email / Google keys can stay as placeholders until those phases.

4. **Create tables and starter data**

   ```sh
   pnpm db:migrate
   pnpm db:seed
   ```

5. **Run**

   ```sh
   pnpm dev
   ```

   - Web: <http://localhost:3000>
   - API health check: <http://localhost:4000/health>

## Tests

```sh
pnpm --filter api test       # unit tests
pnpm --filter api test:e2e   # HTTP tests (no database needed)
```
