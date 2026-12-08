import Link from "next/link";
import { StatusLabel } from "@/components/admin/StatusLabel";
import { adminApi, AdminBooking } from "@/lib/admin-api";
import { formatPrice, formatShortDate, formatTime, salonDateOf, salonToday } from "@/lib/format";

export const dynamic = "force-dynamic";

const VIEWS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "past", label: "Past" },
  { key: "cancelled", label: "Cancelled" },
] as const;
type View = (typeof VIEWS)[number]["key"];

export default async function BookingsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view: raw } = await searchParams;
  const view: View = VIEWS.some((v) => v.key === raw) ? (raw as View) : "upcoming";
  const bookings = await adminApi<AdminBooking[]>(`/bookings?view=${view}`);

  // Group by salon-local day.
  const days = new Map<string, AdminBooking[]>();
  for (const b of bookings) {
    const key = salonDateOf(b.start);
    days.set(key, [...(days.get(key) ?? []), b]);
  }
  const today = salonToday();

  return (
    <>
      <h1 className="font-serif text-3xl">Bookings</h1>
      <nav aria-label="Booking views" className="mt-6 flex gap-2">
        {VIEWS.map((v) => (
          <Link
            key={v.key}
            href={v.key === "upcoming" ? "/admin" : `/admin?view=${v.key}`}
            aria-current={v.key === view ? "page" : undefined}
            className={`rounded-full px-4 py-1.5 text-sm ${
              v.key === view ? "bg-ink text-paper" : "border border-line text-muted hover:text-ink"
            }`}
          >
            {v.label}
          </Link>
        ))}
      </nav>

      {bookings.length === 0 ? (
        <p className="mt-10 text-muted">
          {view === "upcoming"
            ? "No upcoming bookings yet. New bookings appear here as soon as they're paid."
            : view === "past"
              ? "No past appointments yet."
              : "No cancelled bookings."}
        </p>
      ) : (
        <div className="mt-8 space-y-8">
          {[...days.entries()].map(([day, list]) => (
            <section key={day} aria-labelledby={`d-${day}`}>
              <h2 id={`d-${day}`} className="mb-2 font-serif text-xl">
                {day === today ? "Today" : formatShortDate(list[0].start)}
              </h2>
              <ul className="divide-y divide-line border-y border-line bg-surface">
                {list.map((b) => (
                  <li key={b.id}>
                    <Link
                      href={`/admin/bookings/${b.id}`}
                      className="grid grid-cols-[5.5rem_1fr_auto] items-baseline gap-x-4 gap-y-0.5 px-3 py-3 hover:bg-accent-soft sm:grid-cols-[6rem_1fr_1fr_auto]"
                    >
                      <span className="font-serif text-lg">{formatTime(b.start)}</span>
                      <span className="font-medium">{b.customer.name}</span>
                      <span className="col-start-2 text-sm text-muted sm:col-start-auto sm:text-base sm:text-ink">
                        {b.service.name}
                      </span>
                      <span className="col-start-3 row-start-1 text-right sm:col-start-4 sm:row-start-1">
                        <StatusLabel status={b.status} />
                        <span className="block text-sm text-muted">{formatPrice(b.priceCents)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  );
}
