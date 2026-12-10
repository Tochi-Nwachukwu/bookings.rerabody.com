import Link from "next/link";
import { notFound } from "next/navigation";
import { ApiError } from "@/lib/api";
import { adminApi, ConsultationRequest } from "@/lib/admin-api";
import { formatAppointment } from "@/lib/format";
import { formatEventDate, REQUEST_STATUS } from "../labels";
import { RequestStatusForm } from "./RequestStatusForm";

export const dynamic = "force-dynamic";

const link = "text-accent underline underline-offset-4";

export default async function RequestPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let r: ConsultationRequest;
  try {
    r = await adminApi<ConsultationRequest>(`/requests/${id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }

  const rows: [string, React.ReactNode][] = [
    ["Status", REQUEST_STATUS[r.status].label],
    ["Service", r.serviceName],
    ["Phone", <a key="p" href={`tel:${r.phone}`} className={link}>{r.phone}</a>],
    ["Text", <a key="s" href={`sms:${r.phone}`} className={link}>Send a text</a>],
    ["Email", <a key="e" href={`mailto:${r.email}`} className={link}>{r.email}</a>],
  ];
  if (r.eventDate) rows.push(["Event date", formatEventDate(r.eventDate)]);
  if (r.location) rows.push(["Venue or city", r.location]);
  if (r.partySize) rows.push(["People", String(r.partySize)]);
  if (r.message) rows.push(["Message", r.message]);
  rows.push(["Sent", formatAppointment(r.createdAt)]);

  return (
    <>
      <Link href="/admin/requests" className="text-sm text-muted underline-offset-4 hover:underline">
        All requests
      </Link>
      <h1 className="mt-2 font-serif text-3xl">{r.name}</h1>
      <dl className="mt-6 grid max-w-2xl grid-cols-[auto_1fr] gap-x-8 gap-y-2 border-y border-line py-5">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="whitespace-pre-wrap">{v}</dd>
          </div>
        ))}
      </dl>
      <RequestStatusForm id={r.id} status={r.status} />
    </>
  );
}
