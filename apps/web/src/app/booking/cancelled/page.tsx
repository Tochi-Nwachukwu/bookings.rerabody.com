import { ReleaseHold } from "./ReleaseHold";

export const metadata = { title: "Payment cancelled | Rera Beauty" };

export default async function PaymentCancelledPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <ReleaseHold token={token ?? null} />;
}
