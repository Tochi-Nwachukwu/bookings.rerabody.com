import { redirect } from "next/navigation";
import { PaymentResult } from "./PaymentResult";

export const metadata = { title: "Booking confirmed | Rera Beauty" };

export default async function SuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id } = await searchParams;
  if (!session_id) redirect("/");
  return <PaymentResult sessionId={session_id} />;
}
