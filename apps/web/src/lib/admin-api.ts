import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL, ApiError, BookingMode, BookingStatus } from "./api";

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
  addOns: { id: string; name: string; unitPriceCents: number; quantity: number }[];
  servicePriceCents: number;
  offHoursFeeCents: number;
  serviceAddress: string | null;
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
  category: string | null;
  bookingMode: BookingMode;
  photoVersion: number | null;
}

/** API path of an admin service photo, or null. */
export function adminPhotoPath(s: Pick<AdminService, "id" | "photoVersion">): string | null {
  return s.photoVersion === null ? null : `/services/${s.id}/photo?v=${s.photoVersion}`;
}

export interface AdminAddOn {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  maxQuantity: number;
  needsAddress: boolean;
  allServices: boolean;
  services: { id: string; name: string }[];
  active: boolean;
  sortOrder: number;
}

export type RequestStatus = "NEW" | "CONTACTED" | "BOOKED" | "CLOSED";

export interface ConsultationRequest {
  id: string;
  serviceName: string;
  name: string;
  email: string;
  phone: string;
  eventDate: string | null;
  location: string | null;
  partySize: number | null;
  message: string | null;
  status: RequestStatus;
  createdAt: string;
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
  offHoursFeeCents: number;
  offHoursStart: string;
  offHoursEnd: string;
  ownerDigestHour: number | null;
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
  // FormData bodies (photo uploads) set their own multipart Content-Type.
  const json = !(init?.body instanceof FormData);
  const res = await fetch(`${API_URL}/admin${path}`, {
    cache: "no-store",
    ...init,
    headers: {
      ...(json ? { "Content-Type": "application/json" } : {}),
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
