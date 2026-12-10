import { notFound } from "next/navigation";
import { api, ApiError, ServiceDetail } from "./api";

/** Fetches a bookable service for a page, showing the 404 page if it's gone. */
export async function loadService(serviceId: string): Promise<ServiceDetail> {
  try {
    return await api.service(serviceId);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}
