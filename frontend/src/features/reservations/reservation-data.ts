import { isAxiosError } from "axios";
import { api } from "@/features/auth/session";

export const reservationEndpoint = "/admin/reservations";
export const reservationStaleTime = 30_000;
export const bookingTimeZone = "America/Bahia";

export type Slot = { start_at: string; end_at: string };
export type ReservationStatus =
  "reserved" | "in_progress" | "finished" | "canceled";
export type Reservation = Slot & {
  id: number;
  user_id: number;
  resource_id: number;
  resource_name: string;
  purpose: string;
  display_status: ReservationStatus;
  can_cancel: boolean;
};

export type Page<T> = { items: T[]; total: number };

export type CollaboratorOption = {
  id: number;
  name: string;
  last_name: string;
  email: string;
  is_active: boolean;
};

export type ResourceOption = {
  id: number;
  name: string;
  location: string;
  min_booking_minutes: number;
  max_booking_minutes: number;
  slot_interval_minutes: number;
};

export const statusLabel: Record<ReservationStatus, string> = {
  reserved: "Reservada",
  in_progress: "Em andamento",
  finished: "Concluída",
  canceled: "Cancelada",
};

const timeFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: bookingTimeZone,
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dateFormat = new Intl.DateTimeFormat("pt-BR", {
  timeZone: bookingTimeZone,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const inputDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: bookingTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function bookingDate(value = new Date()) {
  return inputDateFormat.format(value);
}

export function slotTime(slot: Slot) {
  return `${timeFormat.format(new Date(slot.start_at))}–${timeFormat.format(new Date(slot.end_at))}`;
}

export function reservationDate(slot: Slot) {
  return dateFormat.format(new Date(slot.start_at));
}

export function bookingPeriod(slot: Slot) {
  return `${reservationDate(slot)}, ${slotTime(slot)}`;
}

export function reservationKey(userId: number | undefined) {
  return ["private", userId, "reservations"] as const;
}

export function collaboratorOptionsKey(userId: number | undefined) {
  return ["private", userId, "collaborator-options"] as const;
}

export function positiveInteger(value: string | null) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 1 && parsed <= 2_147_483_647
    ? parsed
    : undefined;
}

export function apiMessage(error: unknown, fallback: string) {
  const detail = isAxiosError<{ detail?: unknown }>(error)
    ? error.response?.data?.detail
    : undefined;
  return typeof detail === "string" ? detail : fallback;
}

export async function loadAllOptions<T>(
  endpoint: string,
  signal: AbortSignal,
  active?: boolean,
): Promise<T[]> {
  const pageSize = 100;
  const items: T[] = [];
  for (let page = 1; ; page++) {
    const { data } = await api.get<Page<T>>(endpoint, {
      signal,
      params: { page, page_size: pageSize, active },
    });
    items.push(...data.items);
    if (data.items.length < pageSize || items.length >= data.total)
      return items;
  }
}
