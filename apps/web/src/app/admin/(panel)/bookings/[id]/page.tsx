import Link from "next/link";
import { notFound } from "next/navigation";
import { StatusLabel } from "@/components/admin/StatusLabel";
import { ApiError } from "@/lib/api";
import { adminApi, AdminBookingDetail } from "@/lib/admin-api";
import { formatAppointment, formatDuration, formatPrice } from "@/lib/format";
import { BookingActions } from "./BookingActions";

export const dynamic = "force-dynamic";

export default async function BookingPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let b: AdminBookingDetail;
  try {
    b = await adminApi<AdminBookingDetail>(`/bookings/${id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }

  const rows: [string, React.ReactNode][] = [
    ["Status", <StatusLabel key="s" status={b.status} />],
    ["When", formatAppointment(b.start)],
    ["Service", `${b.service.name}, ${formatDuration(b.service.durationMin)}`],
    ...b.addOns.map(
      (a): [string, React.ReactNode] => [
        "Add-on",
        `${a.name}${a.quantity > 1 ? ` × ${a.quantity}` : ""}, ${formatPrice(a.unitPriceCents * a.quantity)}`,
      ],
    ),
    ...(b.offHoursFeeCents > 0
      ? [["Early/late fee", formatPrice(b.offHoursFeeCents)] as [string, React.ReactNode]]
      : []),
    ...(b.serviceAddress
      ? [
          [
            "Address",
            <a
              key="addr"
              href={`https://maps.google.com/?q=${encodeURIComponent(b.serviceAddress)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent underline underline-offset-4"
            >
              {b.serviceAddress}
            </a>,
          ] as [string, React.ReactNode],
        ]
      : []),
    [
      "Paid",
      `${formatPrice(b.priceCents)}${b.refundedCents ? `, ${formatPrice(b.refundedCents)} refunded` : ""}`,
    ],
    [
      "Email",
      <a key="e" href={`mailto:${b.customer.email}`} className="text-accent underline underline-offset-4">
        {b.customer.email}
      </a>,
    ],
  ];
  if (b.customer.phone) {
    rows.push([
      "Phone",
      <a key="p" href={`tel:${b.customer.phone}`} className="text-accent underline underline-offset-4">
        {b.customer.phone}
      </a>,
    ]);
  }
  if (b.notes) rows.push(["Notes", b.notes]);
  rows.push(["Booked", formatAppointment(b.createdAt)]);
  if (b.cancelledAt) rows.push(["Cancelled", formatAppointment(b.cancelledAt)]);

  return (
    <>
      <Link href="/admin" className="text-sm text-muted underline-offset-4 hover:underline">
        All bookings
      </Link>
      <h1 className="mt-2 font-serif text-3xl">{b.customer.name}</h1>
      <dl className="mt-6 grid max-w-2xl grid-cols-[auto_1fr] gap-x-8 gap-y-2 border-y border-line py-5">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="whitespace-pre-wrap">{v}</dd>
          </div>
        ))}
      </dl>
      <BookingActions booking={b} />
    </>
  );
}
