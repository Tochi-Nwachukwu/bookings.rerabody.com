import { notFound } from "next/navigation";
import { ApiError } from "@/lib/api";
import { adminApi, AdminService } from "@/lib/admin-api";
import { ServiceForm } from "../ServiceForm";

export const dynamic = "force-dynamic";

export default async function EditServicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let service: AdminService;
  try {
    service = await adminApi<AdminService>(`/services/${id}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  return (
    <>
      <h1 className="font-serif text-3xl">Edit {service.name}</h1>
      <p className="mt-2 max-w-prose text-muted">
        Price and length changes apply to new bookings only.
      </p>
      <ServiceForm service={service} />
    </>
  );
}
