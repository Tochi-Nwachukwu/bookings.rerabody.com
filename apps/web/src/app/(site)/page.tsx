import { Notice } from "@/components/Notice";
import { Steps } from "@/components/Steps";
import { api, Policy, Service } from "@/lib/api";
import { ServiceMenu } from "./_components/ServiceMenu";

export const dynamic = "force-dynamic";

export default async function Home() {
  let services: Service[] | null = null;
  let policy: Policy | null = null;
  try {
    [services, policy] = await Promise.all([api.services(), api.policy()]);
  } catch {
    services = null;
  }

  return (
    <>
      <Steps current={0} />
      <h1 className="font-serif text-4xl leading-tight sm:text-5xl">Book an appointment</h1>
      <p className="mt-3 max-w-prose text-muted">
        Makeup and gele in Heartland, TX and across Dallas–Fort Worth. Choose a service to see
        open times and pay online
        {policy && (
          <>
            . Cancel at least {policy.refundCutoffHours} hours ahead for a full refund
          </>
        )}
        . For bridal, send a consultation request and Fade will call you.
      </p>

      <div className="mt-8">
        {services === null ? (
          <Notice>We couldn&apos;t load services. Refresh the page or try again in a few minutes.</Notice>
        ) : services.length === 0 ? (
          <p className="text-muted">No services are open for booking right now. Check back soon.</p>
        ) : (
          <ServiceMenu services={services} />
        )}
      </div>
    </>
  );
}
