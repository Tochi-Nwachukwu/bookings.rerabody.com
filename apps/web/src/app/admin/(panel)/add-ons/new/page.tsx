import { adminApi, AdminService } from "@/lib/admin-api";
import { AddOnForm } from "../AddOnForm";

export const dynamic = "force-dynamic";

export default async function NewAddOnPage() {
  const services = await adminApi<AdminService[]>("/services");
  return (
    <>
      <h1 className="font-serif text-3xl">Add an add-on</h1>
      <AddOnForm services={services} />
    </>
  );
}
