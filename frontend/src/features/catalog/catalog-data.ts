import { api } from "@/features/auth/session";
import { type Page, type Slot } from "@/features/reservations/reservation-data";
import type { Resource } from "@/features/resources/resource-data";

export const catalogPath = "/app/recursos";
export const catalogEndpoint = "/catalog";

export function catalogKey(userId: number | undefined) {
  return ["private", userId, "catalog"] as const;
}

export function readResources(params: URLSearchParams, signal: AbortSignal) {
  return api
    .get<Page<Resource>>(`${catalogEndpoint}/resources`, { params, signal })
    .then(({ data }) => data);
}

export function readSlots(
  resourceId: number,
  date: string,
  durationMinutes: number,
  signal: AbortSignal,
) {
  return api
    .get<{ slots: Slot[] }>(`${catalogEndpoint}/availability`, {
      signal,
      params: {
        resource_id: resourceId,
        date,
        duration_minutes: durationMinutes,
      },
    })
    .then(({ data }) => data.slots);
}
