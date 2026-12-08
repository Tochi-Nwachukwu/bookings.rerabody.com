export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/** Salon time zone; all times are shown in Atlanta time. */
export const SALON_TZ = "America/New_York";

export interface Service {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  priceCents: number;
}

export interface Slot {
  start: string;
  label: string;
}

export interface DayAvailability {
  date: string;
  available: boolean;
}

export interface BookingHold {
  id: string;
  status: string;
  start: string;
  holdExpiresAt: string;
  timezone: string;
  service: { name: string; durationMin: number; priceCents: number };
  checkoutUrl: string | null;
}

export type BookingStatus = "PENDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED" | "COMPLETED";

export interface CustomerBooking {
  status: BookingStatus;
  start: string;
  timezone: string;
  service: { name: string; durationMin: number };
  customerName: string;
  priceCents: number;
  refundedCents: number;
  manageToken: string;
}

export interface ManagedBooking extends CustomerBooking {
  canCancel: boolean;
  refundable: boolean;
  refundCutoffHours: number;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    cache: "no-store",
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string | string[] } | null;
    const msg = Array.isArray(body?.message) ? body.message.join(" ") : body?.message;
    throw new ApiError(res.status, msg ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  services: () => call<Service[]>("/services"),
  service: (id: string) => call<Service>(`/services/${encodeURIComponent(id)}`),
  days: (serviceId: string, month: string) =>
    call<{ days: DayAvailability[] }>(
      `/availability/days?serviceId=${encodeURIComponent(serviceId)}&month=${month}`,
    ),
  slots: (serviceId: string, date: string) =>
    call<{ slots: Slot[] }>(
      `/availability?serviceId=${encodeURIComponent(serviceId)}&date=${date}`,
    ),
  hold: (body: {
    serviceId: string;
    start: string;
    name: string;
    email: string;
    phone?: string;
    notes?: string;
  }) => call<BookingHold>("/bookings", { method: "POST", body: JSON.stringify(body) }),
  bySession: (sessionId: string) =>
    call<CustomerBooking>(`/bookings/by-session/${encodeURIComponent(sessionId)}`),
  manage: (token: string) => call<ManagedBooking>(`/manage/${encodeURIComponent(token)}`),
  cancel: (token: string) =>
    call<ManagedBooking>(`/manage/${encodeURIComponent(token)}/cancel`, { method: "POST" }),
  release: (token: string) =>
    call<{ released: boolean }>(`/manage/${encodeURIComponent(token)}/release`, {
      method: "POST",
    }),
};
