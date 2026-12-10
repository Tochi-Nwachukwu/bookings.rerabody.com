"use server";

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { API_URL, ApiError } from "@/lib/api";
import {
  ADMIN_COOKIE,
  adminApi,
  AdminBooking,
  AdminService,
  HoursWindow,
  RequestStatus,
} from "@/lib/admin-api";

export interface ActionState {
  error?: string;
  ok?: string;
}

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const int = (f: FormData, k: string) => Number.parseInt(str(f, k), 10);

/** Turns API failures into a message for the form; lets Next redirects through. */
async function attempt(fn: () => Promise<string | void>): Promise<ActionState> {
  try {
    const ok = await fn();
    return ok ? { ok } : {};
  } catch (e) {
    if (e instanceof ApiError) return { error: e.message };
    throw e;
  }
}

// ---- Session ----

export async function login(_: ActionState, form: FormData): Promise<ActionState> {
  const res = await fetch(`${API_URL}/admin/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: str(form, "email"),
      password: String(form.get("password") ?? ""),
    }),
    cache: "no-store",
  }).catch(() => null);
  if (!res) return { error: "The booking server isn't responding. Try again in a minute." };
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { message?: string } | null;
    return {
      error:
        res.status === 400
          ? "Enter your email and password."
          : (body?.message ?? "Sign-in failed."),
    };
  }
  const { token } = (await res.json()) as { token: string };
  (await cookies()).set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 12 * 60 * 60,
  });
  redirect("/admin");
}

export async function logout() {
  (await cookies()).delete(ADMIN_COOKIE);
  redirect("/admin/login");
}

// ---- Bookings ----

export async function cancelBooking(
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const refund = form.get("refund") === "on";
  return attempt(async () => {
    const b = await adminApi<AdminBooking>(`/bookings/${id}/cancel`, {
      method: "POST",
      body: JSON.stringify({ refund }),
    });
    revalidatePath("/admin", "layout");
    return b.refundedCents > 0 || !refund
      ? "Booking cancelled. The customer has been emailed."
      : "Booking cancelled, but the refund failed. Refund it from the Stripe dashboard.";
  });
}

export async function completeBooking(id: string): Promise<ActionState> {
  return attempt(async () => {
    await adminApi(`/bookings/${id}/complete`, { method: "POST" });
    revalidatePath("/admin", "layout");
    return "Marked as completed.";
  });
}

// ---- Services ----

export async function saveService(
  id: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const price = Number.parseFloat(str(form, "price"));
  const body = {
    name: str(form, "name"),
    description: str(form, "description") || null,
    durationMin: int(form, "durationMin"),
    bufferMin: int(form, "bufferMin") || 0,
    priceCents: Number.isFinite(price) ? Math.round(price * 100) : -1,
    active: form.get("active") === "on",
    sortOrder: int(form, "sortOrder") || 0,
    category: str(form, "category") || null,
    bookingMode: str(form, "bookingMode") === "CONSULT" ? "CONSULT" : "BOOK",
  };
  if (!body.name) return { error: "Give the service a name." };
  if (!Number.isFinite(body.durationMin)) return { error: "Enter how long the service takes." };
  if (body.priceCents < 0) return { error: "Enter a price, like 85 or 85.50." };

  let saved: AdminService | null = null;
  const result = await attempt(async () => {
    saved = await adminApi<AdminService>(id ? `/services/${id}` : "/services", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(body),
    });
    revalidatePath("/admin/services");
    revalidatePath("/");
  });
  if (result.error) return result;
  // New services go straight to their edit page so a photo can be added.
  redirect(id || !saved ? "/admin/services" : `/admin/services/${(saved as AdminService).id}?added=1`);
}

const MAX_PHOTO_BYTES = 15 * 1024 * 1024;

export async function uploadServicePhoto(
  id: string,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const file = form.get("photo");
  if (!(file instanceof File) || file.size === 0) return { error: "Choose a photo first." };
  if (file.size > MAX_PHOTO_BYTES) return { error: "That photo is over 15 MB. Choose a smaller one." };
  const body = new FormData();
  body.append("photo", file, file.name || "photo");
  return attempt(async () => {
    await adminApi(`/services/${id}/photo`, { method: "PUT", body });
    revalidatePath(`/admin/services/${id}`);
    revalidatePath("/admin/services");
    revalidatePath("/");
    return "Photo saved. Customers see it now.";
  });
}

export async function removeServicePhoto(id: string): Promise<ActionState> {
  return attempt(async () => {
    await adminApi(`/services/${id}/photo`, { method: "DELETE" });
    revalidatePath(`/admin/services/${id}`);
    revalidatePath("/admin/services");
    revalidatePath("/");
    return "Photo removed.";
  });
}

// ---- Add-ons ----

export async function saveAddOn(
  id: string | null,
  _: ActionState,
  form: FormData,
): Promise<ActionState> {
  const price = Number.parseFloat(str(form, "price"));
  const allServices = str(form, "allServices") !== "some";
  const body = {
    name: str(form, "name"),
    description: str(form, "description") || null,
    priceCents: Number.isFinite(price) ? Math.round(price * 100) : -1,
    maxQuantity: int(form, "maxQuantity") || 1,
    needsAddress: form.get("needsAddress") === "on",
    allServices,
    serviceIds: allServices ? [] : form.getAll("serviceIds").map(String),
    active: form.get("active") === "on",
    sortOrder: int(form, "sortOrder") || 0,
  };
  if (!body.name) return { error: "Give the add-on a name." };
  if (body.priceCents < 0) return { error: "Enter a price, like 30 or 30.50." };
  if (!allServices && body.serviceIds.length === 0) {
    return { error: "Tick at least one service, or offer it with every service." };
  }
  const result = await attempt(async () => {
    await adminApi(id ? `/add-ons/${id}` : "/add-ons", {
      method: id ? "PATCH" : "POST",
      body: JSON.stringify(body),
    });
    revalidatePath("/admin/add-ons");
  });
  if (result.error) return result;
  redirect("/admin/add-ons");
}

// ---- Consultation requests ----

export async function setRequestStatus(id: string, status: RequestStatus): Promise<ActionState> {
  return attempt(async () => {
    await adminApi(`/requests/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    revalidatePath("/admin/requests", "layout");
    return "Status updated.";
  });
}

// ---- Hours and time off ----

export async function saveHours(_: ActionState, form: FormData): Promise<ActionState> {
  const windows: HoursWindow[] = [];
  for (let day = 0; day < 7; day++) {
    if (form.get(`open-${day}`) !== "on") continue;
    windows.push({
      weekday: day,
      openTime: str(form, `from-${day}`),
      closeTime: str(form, `to-${day}`),
    });
  }
  return attempt(async () => {
    await adminApi("/hours", { method: "PUT", body: JSON.stringify({ windows }) });
    revalidatePath("/admin/hours");
    return "Opening hours saved.";
  });
}

export async function addTimeOff(_: ActionState, form: FormData): Promise<ActionState> {
  const allDay = form.get("allDay") === "on";
  const body = {
    date: str(form, "date"),
    endDate: str(form, "endDate") || undefined,
    startTime: allDay ? undefined : str(form, "startTime") || undefined,
    endTime: allDay ? undefined : str(form, "endTime") || undefined,
    reason: str(form, "reason") || undefined,
  };
  if (!body.date) return { error: "Choose the first day off." };
  if (!allDay && (!body.startTime || !body.endTime)) {
    return { error: "Enter a start and end time, or tick “Whole day”." };
  }
  return attempt(async () => {
    const res = await adminApi<{ conflicts: AdminBooking[] }>("/blocked-times", {
      method: "POST",
      body: JSON.stringify(body),
    });
    revalidatePath("/admin/hours");
    const n = res.conflicts.length;
    if (!n) return "Time off added.";
    return n === 1
      ? "Time off added. One paid booking falls inside it: open it from Bookings to cancel and refund."
      : `Time off added. ${n} paid bookings fall inside it: open them from Bookings to cancel and refund.`;
  });
}

export async function removeTimeOff(id: string): Promise<void> {
  await adminApi(`/blocked-times/${id}`, { method: "DELETE" });
  revalidatePath("/admin/hours");
}

// ---- Settings ----

export async function saveSettings(_: ActionState, form: FormData): Promise<ActionState> {
  const body = {
    minNoticeHours: int(form, "minNoticeHours"),
    maxAdvanceDays: int(form, "maxAdvanceDays"),
    holdMinutes: int(form, "holdMinutes"),
    refundCutoffHours: int(form, "refundCutoffHours"),
    slotIntervalMin: int(form, "slotIntervalMin"),
    adminNotifyEmail: str(form, "adminNotifyEmail") || null,
    offHoursFeeCents: Math.round((Number.parseFloat(str(form, "offHoursFee")) || 0) * 100),
    offHoursStart: str(form, "offHoursStart"),
    offHoursEnd: str(form, "offHoursEnd"),
    ownerDigestHour: str(form, "ownerDigestHour") === "off" ? null : int(form, "ownerDigestHour"),
  };
  return attempt(async () => {
    await adminApi("/settings", { method: "PUT", body: JSON.stringify(body) });
    revalidatePath("/admin/settings");
    return "Settings saved.";
  });
}

// ---- Google Calendar ----

export async function connectGoogle(): Promise<ActionState> {
  const res = await attempt(async () => {
    const { url, error } = await adminApi<{ url: string | null; error?: string }>(
      "/google/connect",
      { method: "POST" },
    );
    if (!url) throw new ApiError(400, error ?? "Google Calendar isn't available.");
    redirect(url);
  });
  return res;
}

export async function disconnectGoogle(): Promise<ActionState> {
  return attempt(async () => {
    await adminApi("/google/disconnect", { method: "POST" });
    revalidatePath("/admin/settings");
    return "Google Calendar disconnected. New bookings won't be added to it.";
  });
}
