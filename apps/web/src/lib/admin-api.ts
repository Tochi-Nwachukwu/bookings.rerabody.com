import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL, ApiError, BookingStatus } from "./api";

export const ADMIN_COOKIE = "rera_admin";

export interface AdminBooking {
  id: string;
  status: BookingStatus;
  start: string;
  end: string;
  priceCents: number;
  refundedCents: number;
  notes: string | null;
  createdAt: string;
  cancelledAt: string | null;
  stripePaymentIntentId: string | null;
  googleEventId: string | null;
  service: { id: string; name: string; durationMin: number };
  customer: { name: string; email: string; phone: string | null };
}

export interface AdminBookingDetail extends AdminBooking {
  canCancel: boolean;
  refundable: boolean;
}

export interface AdminService {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  bufferMin: number;
  priceCents: number;
  active: boolean;
  sortOrder: number;
}

export interface HoursWindow {
  weekday: number;
  openTime: string;
  closeTime: string;
}

export interface BlockedTime {
  id: string;
  start: string;
  end: string;
  reason: string | null;
}

export interface AdminSettings {
  timezone: string;
  minNoticeHours: number;
  maxAdvanceDays: number;
  holdMinutes: number;
  refundCutoffHours: number;
  slotIntervalMin: number;
  adminNotifyEmail: string | null;
}

export interface GoogleStatus {
  configured: boolean;
  connected: boolean;
  calendarId: string | null;
}

/** Calls the admin API with the signed-in owner's token; sends them to login if it lapsed. */
export async function adminApi<T>(path: string, init?: RequestInit): Promise<T> {
  const token = (await cookies()).get(ADMIN_COOKIE)?.value;
  if (!token) redirect("/admin/login");
  const res = await fetch(`${API_URL}/admin${path}`, {
    cache: "no-store",
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      ...init?.headers,
    },
  });
  if (res.status === 401) redirect("/admin/login?expired=1");
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const msg = Array.isArray(body?.message) ? body.message.join(". ") : body?.message;
    throw new ApiError(res.status, msg ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}
