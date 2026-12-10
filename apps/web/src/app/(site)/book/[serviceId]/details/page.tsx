import Link from "next/link";
import { redirect } from "next/navigation";
import { Steps } from "@/components/Steps";
import { api, ApiError } from "@/lib/api";
import { formatAppointment, formatClock, formatDuration, formatPrice } from "@/lib/format";
import { loadService } from "@/lib/load-service";
import { DetailsForm } from "./DetailsForm";

export const dynamic = "force-dynamic";

export default async function DetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ serviceId: string }>;
  searchParams: Promise<{ start?: string }>;
}) {
  const { serviceId } = await params;
  const { start } = await searchParams;
  if (!start || Number.isNaN(Date.parse(start))) redirect(`/book/${serviceId}`);

  const service = await loadService(serviceId);
  if (service.bookingMode === "CONSULT") redirect(`/consult/${service.id}`);
  const [quote, policy] = await Promise.all([
    api.quote(service.id, start).catch((e) => {
      if (e instanceof ApiError && e.status === 400) redirect(`/book/${serviceId}`);
      throw e;
    }),
    api.policy(),
  ]);
  const fee = quote.lines.find((l) => l.kind === "offHours");

  return (
    <>
      <Steps current={2} />
      <Link
        href={`/book/${service.id}`}
        className="text-sm text-muted underline-offset-4 hover:underline"
      >
        Change time
      </Link>
      <h1 className="mt-2 font-serif text-4xl leading-tight">Your details</h1>

      <dl className="mt-6 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-y border-line py-5">
        <dt className="text-muted">Service</dt>
        <dd>
          {service.name}, {formatPrice(service.priceCents)}
        </dd>
        <dt className="text-muted">When</dt>
        <dd>{formatAppointment(start)}</dd>
        <dt className="text-muted">Length</dt>
        <dd>{formatDuration(service.durationMin)}</dd>
        {fee && (
          <>
            <dt className="text-muted">Early/late fee</dt>
            <dd>
              {formatPrice(fee.amountCents)}
              <span className="block text-sm text-muted">
                {formatPrice(policy.offHours.feeCents)} per hour before{" "}
                {formatClock(policy.offHours.start)} or after {formatClock(policy.offHours.end)}
              </span>
            </dd>
          </>
        )}
      </dl>

      <DetailsForm
        serviceId={service.id}
        start={start}
        addOns={service.addOns}
        baseCents={quote.totalCents}
        refundCutoffHours={policy.refundCutoffHours}
      />
    </>
  );
}
