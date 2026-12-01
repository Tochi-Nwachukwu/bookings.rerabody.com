-- Database-level guarantee against double booking (single stylist).
-- Any two bookings that are PENDING (slot held) or CONFIRMED (paid) may not
-- overlap in time. "end" already includes the service's cleanup buffer.
-- Half-open ranges '[)' let one booking end exactly when the next starts.
ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_no_overlap"
  EXCLUDE USING gist (tsrange("start", "end", '[)') WITH &&)
  WHERE (status IN ('PENDING', 'CONFIRMED'));

ALTER TABLE "Booking"
  ADD CONSTRAINT "Booking_end_after_start" CHECK ("end" > "start");
