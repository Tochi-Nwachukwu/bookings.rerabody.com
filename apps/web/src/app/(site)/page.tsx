import Link from "next/link";
import { Notice } from "@/components/Notice";
import { Steps } from "@/components/Steps";
import { api, Service } from "@/lib/api";
import { formatDuration, formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function Home() {
  let services: Service[] | null = null;
  try {
    services = await api.services();
  } catch {
    services = null;
  }

  return (
    <>
      <Steps current={0} />
      <h1 className="font-serif text-4xl leading-tight sm:text-5xl">Book an appointment</h1>
      <p className="mt-3 max-w-prose text-muted">
        Choose a service to see open times. You pay in full when you book, and can cancel for a
        full refund up to 24 hours before your appointment.
      </p>

      <div className="mt-10">
        {services === null ? (
          <Notice>We couldn&apos;t load services. Refresh the page or try again in a few minutes.</Notice>
        ) : services.length === 0 ? (
          <p className="text-muted">No services are open for booking right now. Check back soon.</p>
        ) : (
          <ul className="divide-y divide-line border-y border-line">
            {services.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/book/${s.id}`}
                  className="group grid grid-cols-[1fr_auto] gap-x-6 gap-y-1 py-6 hover:bg-surface/60 sm:px-3"
                >
                  <span className="font-serif text-2xl group-hover:text-accent">{s.name}</span>
                  <span className="self-baseline text-lg">{formatPrice(s.priceCents)}</span>
                  {s.description && <span className="text-muted">{s.description}</span>}
                  <span className="col-start-2 row-start-2 text-right text-sm text-muted">
                    {formatDuration(s.durationMin)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}
