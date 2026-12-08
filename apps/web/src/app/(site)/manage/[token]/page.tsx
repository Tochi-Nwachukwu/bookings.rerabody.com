import { notFound } from "next/navigation";
import { api, ApiError, ManagedBooking } from "@/lib/api";
import { ManageBooking } from "./ManageBooking";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your booking | Rera Beauty", robots: { index: false } };

export default async function ManagePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  let booking: ManagedBooking;
  try {
    booking = await api.manage(token);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
  return <ManageBooking token={token} initial={booking} />;
}
