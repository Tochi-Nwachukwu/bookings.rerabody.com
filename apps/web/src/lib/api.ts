export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000";

/** Studio time zone (Heartland, TX); all times are shown in Central time. */
export const SALON_TZ = "America/Chicago";
export const TZ_LABEL = "Central time (Dallas–Fort Worth)";

export type BookingMode = "BOOK" | "CONSULT";

export interface Service {
  id: string;
  name: string;
  description: string | null;
  durationMin: number;
  /** For consultation services, the "from" price. */
  priceCents: number;
  category: string | null;
  bookingMode: BookingMode;
  /** API path of the photo, e.g. "/services/abc/photo?v=2"; null if none. */
  photoPath: string | null;
}

export interface AddOn {
  id: string;
  name: string;
  description: string | null;
  priceCents: number;
  maxQuantity: number;
  needsAddress: boolean;
}

export interface ServiceDetail extends Service {
  addOns: AddOn[];
}

export interface LineItem {
  kind: "service" | "addOn" | "offHours";
  label: string;
  unitCents: number;
  quantity: number;
  amountCents: number;
}

export interface Quote {
  lines: LineItem[];
  totalCents: number;
}

export interface Policy {
  timezone: string;
  refundCutoffHours: number;
  holdMinutes: number;
  offHours: { feeCents: number; start: string; end: string };
}

/** Absolute URL of a service photo. */
export function photoUrl(path: string | null): string | null {
  return path ? `${API_URL}${path}` : null;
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
  lines: LineItem[];
  totalCents: number;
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
  addOns: { name: string; quantity: number; amountCents: number }[];
  offHoursFeeCents: number;
  serviceAddress: string | null;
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
  service: (id: string) => call<ServiceDetail>(`/services/${encodeURIComponent(id)}`),
  policy: () => call<Policy>("/policy"),
  quote: (serviceId: string, start: string) =>
    call<Quote>(
      `/bookings/quote?serviceId=${encodeURIComponent(serviceId)}&start=${encodeURIComponent(start)}`,
    ),
  requestConsultation: (body: {
    serviceId: string;
    name: string;
    email: string;
    phone: string;
    eventDate?: string;
    location?: string;
    partySize?: number;
    message?: string;
  }) =>
    call<{ id: string; received: boolean }>("/consultations", {
      method: "POST",
      body: JSON.stringify(body),
    }),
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
    addOns?: { id: string; quantity: number }[];
    serviceAddress?: string;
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
