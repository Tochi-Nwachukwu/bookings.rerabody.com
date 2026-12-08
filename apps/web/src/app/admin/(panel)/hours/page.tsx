import { adminApi, BlockedTime, HoursWindow } from "@/lib/admin-api";
import { formatShortDate, formatTime, salonDateOf } from "@/lib/format";
import { removeTimeOff } from "../../actions";
import { HoursForm } from "./HoursForm";
import { TimeOffForm } from "./TimeOffForm";

export const dynamic = "force-dynamic";

/** "Dec 24 to Dec 26", "Tue, Dec 8, 12:00 PM to 2:30 PM", etc. */
function describe(b: BlockedTime): string {
  const startDay = salonDateOf(b.start);
  const endInstant = new Date(new Date(b.end).getTime() - 1).toISOString();
  const endDay = salonDateOf(endInstant);
  const wholeDays = formatTime(b.start) === "12:00 AM" && formatTime(b.end) === "12:00 AM";
  if (wholeDays) {
    return startDay === endDay
      ? `${formatShortDate(b.start)}, all day`
      : `${formatShortDate(b.start)} to ${formatShortDate(endInstant)}`;
  }
  return startDay === salonDateOf(b.end)
    ? `${formatShortDate(b.start)}, ${formatTime(b.start)} to ${formatTime(b.end)}`
    : `${formatShortDate(b.start)} ${formatTime(b.start)} to ${formatShortDate(b.end)} ${formatTime(b.end)}`;
}

export default async function HoursPage() {
  const [hours, blocked] = await Promise.all([
    adminApi<HoursWindow[]>("/hours"),
    adminApi<BlockedTime[]>("/blocked-times"),
  ]);

  return (
    <div className="grid gap-12 lg:grid-cols-2">
      <section aria-labelledby="hours-h">
        <h1 id="hours-h" className="font-serif text-3xl">
          Opening hours
        </h1>
        <p className="mt-2 max-w-prose text-muted">
          Customers can book appointments that finish by closing time. Atlanta time.
        </p>
        <HoursForm hours={hours} />
      </section>

      <section aria-labelledby="off-h">
        <h2 id="off-h" className="font-serif text-3xl">
          Time off
        </h2>
        <p className="mt-2 max-w-prose text-muted">
          Holidays, appointments elsewhere, breaks. Nobody can book during these times.
        </p>
        {blocked.length > 0 ? (
          <ul className="mt-6 divide-y divide-line border-y border-line bg-surface">
            {blocked.map((b) => (
              <li key={b.id} className="flex items-center justify-between gap-4 px-3 py-3">
                <span>
                  {describe(b)}
                  {b.reason && <span className="block text-sm text-muted">{b.reason}</span>}
                </span>
                <form action={removeTimeOff.bind(null, b.id)}>
                  <button type="submit" className="text-sm text-bad hover:underline">
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-6 text-muted">No upcoming time off.</p>
        )}
        <TimeOffForm />
      </section>
    </div>
  );
}
