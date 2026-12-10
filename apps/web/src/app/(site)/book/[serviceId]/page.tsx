import Link from "next/link";
import { redirect } from "next/navigation";
import { ServicePhoto } from "@/components/ServicePhoto";
import { Steps } from "@/components/Steps";
import { formatDuration, formatPrice } from "@/lib/format";
import { loadService } from "@/lib/load-service";
import { TimePicker } from "./TimePicker";

export const dynamic = "force-dynamic";

export default async function PickTimePage({
  params,
}: {
  params: Promise<{ serviceId: string }>;
}) {
  const { serviceId } = await params;
  const service = await loadService(serviceId);
  if (service.bookingMode === "CONSULT") redirect(`/consult/${service.id}`);

  return (
    <>
      <Steps current={1} />
      <Link href="/" className="text-sm text-muted underline-offset-4 hover:underline">
        Change service
      </Link>
      <div className="mt-3 flex items-center gap-4">
        <ServicePhoto name={service.name} photoPath={service.photoPath} priority className="w-20 shrink-0" />
        <div>
          <h1 className="font-serif text-3xl leading-tight sm:text-4xl">{service.name}</h1>
          <p className="mt-1 text-muted">
            {formatDuration(service.durationMin)}, {formatPrice(service.priceCents)}
          </p>
        </div>
      </div>
      <TimePicker serviceId={service.id} />
    </>
  );
}
