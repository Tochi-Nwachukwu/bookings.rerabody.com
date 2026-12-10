import { notFound } from "next/navigation";
import { Notice } from "@/components/Notice";
import { ApiError } from "@/lib/api";
import { adminApi, adminPhotoPath, AdminService } from "@/lib/admin-api";
import { PhotoUploader } from "../PhotoUploader";
import { ServiceForm } from "../ServiceForm";

export const dynamic = "force-dynamic";

export default async function EditServicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ added?: string }>;
}) {
  const [{ id }, { added }] = await Promise.all([params, searchParams]);
  let service: AdminService;
  let all: AdminService[];
  try {
    [service, all] = await Promise.all([
      adminApi<AdminService>(`/services/${id}`),
      adminApi<AdminService[]>("/services"),
    ]);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  const categories = [...new Set(all.map((s) => s.category).filter((c): c is string => !!c))];
  return (
    <>
      <h1 className="font-serif text-3xl">Edit {service.name}</h1>
      {added && (
        <div className="mt-4 max-w-xl">
          <Notice tone="good">Service added. Now add a photo so customers can see the look.</Notice>
        </div>
      )}
      <section className="mt-8 max-w-xl">
        <h2 className="font-serif text-xl">Photo</h2>
        <PhotoUploader serviceId={service.id} name={service.name} photoPath={adminPhotoPath(service)} />
      </section>
      <section className="mt-12 border-t border-line pt-8">
        <h2 className="font-serif text-xl">Details</h2>
        <p className="mt-1 max-w-prose text-sm text-muted">
          Price and length changes apply to new bookings only.
        </p>
        <ServiceForm service={service} categories={categories} />
      </section>
    </>
  );
}
