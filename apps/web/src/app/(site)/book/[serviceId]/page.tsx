import Link from "next/link";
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

  return (
    <>
      <Steps current={1} />
      <Link href="/" className="text-sm text-muted underline-offset-4 hover:underline">
        Change service
      </Link>
      <h1 className="mt-2 font-serif text-4xl leading-tight">{service.name}</h1>
      <p className="mt-1 text-muted">
        {formatDuration(service.durationMin)}, {formatPrice(service.priceCents)}
      </p>
      <TimePicker serviceId={service.id} />
    </>
  );
}
