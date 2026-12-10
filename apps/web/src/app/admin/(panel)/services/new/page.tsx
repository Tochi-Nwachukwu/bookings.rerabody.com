import { adminApi, AdminService } from "@/lib/admin-api";
import { ServiceForm } from "../ServiceForm";

export const dynamic = "force-dynamic";

export default async function NewServicePage() {
  const services = await adminApi<AdminService[]>("/services");
  const categories = [...new Set(services.map((s) => s.category).filter((c): c is string => !!c))];
  return (
    <>
      <h1 className="font-serif text-3xl">Add a service</h1>
      <p className="mt-2 max-w-prose text-muted">You can add a photo after saving.</p>
      <ServiceForm categories={categories} />
    </>
  );
}
