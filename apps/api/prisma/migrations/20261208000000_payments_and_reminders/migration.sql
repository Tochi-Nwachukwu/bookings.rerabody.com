-- Stripe Checkout sessions last at least 30 minutes, so holds must too.
ALTER TABLE "Settings" ALTER COLUMN "holdMinutes" SET DEFAULT 30;
UPDATE "Settings" SET "holdMinutes" = 30 WHERE "holdMinutes" < 30;

-- Set when the 24-hour reminder email has been sent.
ALTER TABLE "Booking" ADD COLUMN "reminderSentAt" TIMESTAMP(3);
