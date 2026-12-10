import { notFound } from "next/navigation";
import { ApiError } from "@/lib/api";
import { adminApi, AdminAddOn, AdminService } from "@/lib/admin-api";
import { AddOnForm } from "../AddOnForm";

export const dynamic = "force-dynamic";

export default async function EditAddOnPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  let addOn: AdminAddOn;
  let services: AdminService[];
  try {
    [addOn, services] = await Promise.all([
      adminApi<AdminAddOn>(`/add-ons/${id}`),
      adminApi<AdminService[]>("/services"),
    ]);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  return (
    <>
      <h1 className="font-serif text-3xl">Edit {addOn.name}</h1>
      <p className="mt-2 max-w-prose text-muted">Price changes apply to new bookings only.</p>
      <AddOnForm addOn={addOn} services={services} />
    </>
  );
}
