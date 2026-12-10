import Link from "next/link";
import { adminApi, ConsultationRequest } from "@/lib/admin-api";
import { formatShortDate } from "@/lib/format";
import { formatEventDate, REQUEST_STATUS } from "./labels";

export const dynamic = "force-dynamic";

export default async function RequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string }>;
}) {
  const { view } = await searchParams;
  const all = view === "all";
  const requests = await adminApi<ConsultationRequest[]>(`/requests?view=${all ? "all" : "open"}`);

  return (
    <>
      <h1 className="font-serif text-3xl">Consultation requests</h1>
      <p className="mt-2 max-w-prose text-muted">
        Bridal and other custom requests. Call or text the customer, then mark the request so you
        know where it stands.
      </p>
      <div className="mt-6 flex gap-5 text-sm">
        <Link
          href="/admin/requests"
          aria-current={!all ? "page" : undefined}
          className={!all ? "border-b-2 border-accent font-medium" : "text-muted hover:text-ink"}
        >
          Open
        </Link>
        <Link
          href="/admin/requests?view=all"
          aria-current={all ? "page" : undefined}
          className={all ? "border-b-2 border-accent font-medium" : "text-muted hover:text-ink"}
        >
          All
        </Link>
      </div>
      {requests.length === 0 ? (
        <p className="mt-10 text-muted">
          {all ? "No requests yet." : "No open requests. New ones show up here and in your email."}
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line border-y border-line bg-surface">
          {requests.map((r) => {
            const status = REQUEST_STATUS[r.status];
            return (
              <li key={r.id}>
                <Link
                  href={`/admin/requests/${r.id}`}
                  className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 px-3 py-3 hover:bg-accent-soft"
                >
                  <span className="font-medium">{r.name}</span>
                  <span className={`justify-self-end rounded-full px-2.5 py-0.5 text-xs ${status.className}`}>
                    {status.label}
                  </span>
                  <span className="text-sm text-muted">
                    {r.serviceName}
                    {r.eventDate && ` · event ${formatEventDate(r.eventDate)}`}
                  </span>
                  <span className="text-right text-sm text-muted">
                    Sent {formatShortDate(r.createdAt)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
