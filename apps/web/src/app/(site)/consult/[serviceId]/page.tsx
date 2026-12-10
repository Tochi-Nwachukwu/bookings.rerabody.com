import Link from "next/link";
import { redirect } from "next/navigation";
import { ServicePhoto } from "@/components/ServicePhoto";
import { formatPrice } from "@/lib/format";
import { loadService } from "@/lib/load-service";
import { ConsultForm } from "./ConsultForm";

export const dynamic = "force-dynamic";

export default async function ConsultPage({
  params,
}: {
  params: Promise<{ serviceId: string }>;
}) {
  const { serviceId } = await params;
  const service = await loadService(serviceId);
  if (service.bookingMode !== "CONSULT") redirect(`/book/${service.id}`);

  return (
    <>
      <Link href="/" className="text-sm text-muted underline-offset-4 hover:underline">
        All services
      </Link>
      <div className="mt-3 flex items-center gap-4">
        <ServicePhoto name={service.name} photoPath={service.photoPath} priority className="w-20 shrink-0" />
        <div>
          <h1 className="font-serif text-3xl leading-tight sm:text-4xl">{service.name}</h1>
          <p className="mt-1 text-muted">From {formatPrice(service.priceCents)}</p>
        </div>
      </div>
      {service.description && <p className="mt-6 max-w-prose">{service.description}</p>}
      <p className="mt-4 max-w-prose text-muted">
        Tell us about your day. Fade will call or text you within 2 business days to plan your
        look and send a custom quote. Nothing is charged now.
      </p>
      <ConsultForm serviceId={service.id} />
    </>
  );
}
