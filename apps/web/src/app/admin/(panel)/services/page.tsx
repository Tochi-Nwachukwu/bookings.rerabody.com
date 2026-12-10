import Link from "next/link";
import { ServicePhoto } from "@/components/ServicePhoto";
import { adminApi, adminPhotoPath, AdminService } from "@/lib/admin-api";
import { formatDuration, formatPrice } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function ServicesPage() {
  const services = await adminApi<AdminService[]>("/services");
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-serif text-3xl">Services</h1>
        <Link
          href="/admin/services/new"
          className="rounded-md bg-accent px-5 py-2.5 font-medium text-accent-ink hover:opacity-90"
        >
          Add service
        </Link>
      </div>
      <p className="mt-2 max-w-prose text-muted">
        Customers see active services in this order. Open a service to change its photo, price or
        category. Hide a service to stop new bookings; existing bookings aren&apos;t affected.
      </p>
      {services.length === 0 ? (
        <p className="mt-10 text-muted">No services yet. Add one so customers can book.</p>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line bg-surface">
          {services.map((s) => (
            <li key={s.id}>
              <Link
                href={`/admin/services/${s.id}`}
                className="grid grid-cols-[3.5rem_1fr_auto] items-center gap-x-4 px-3 py-3 hover:bg-accent-soft"
              >
                <ServicePhoto name={s.name} photoPath={adminPhotoPath(s)} className="w-14 text-xl" />
                <span className="min-w-0">
                  <span className={`block ${s.active ? "font-medium" : "text-muted"}`}>
                    {s.name}
                    {!s.active && <span className="ml-2 text-sm">(hidden)</span>}
                  </span>
                  <span className="block text-sm text-muted">
                    {[
                      s.category,
                      s.bookingMode === "CONSULT"
                        ? "Consultation request"
                        : `${formatDuration(s.durationMin)}${s.bufferMin > 0 ? ` + ${s.bufferMin} min cleanup` : ""}`,
                      s.photoVersion === null ? "No photo" : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
                <span className="text-right">
                  {s.bookingMode === "CONSULT" && <span className="text-sm text-muted">from </span>}
                  {formatPrice(s.priceCents)}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
