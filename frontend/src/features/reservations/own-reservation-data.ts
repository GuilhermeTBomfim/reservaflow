import type { QueryClient } from "@tanstack/react-query";
import { catalogKey } from "@/features/catalog/catalog-data";
import {
  reservationKey,
  type Page,
  type Reservation,
} from "./reservation-data";

export const ownReservationEndpoint = "/reservations";
export const ownReservationsPath = "/app/reservas";

export function ownReservationKey(userId: number | undefined) {
  return [...reservationKey(userId), "own"] as const;
}

export function refreshOwnReservations(
  client: QueryClient,
  userId: number | undefined,
  saved?: Reservation,
) {
  const key = ownReservationKey(userId);
  if (saved) {
    client.setQueryData([...key, "detail", saved.id], saved);
    client.setQueriesData<Page<Reservation>>(
      { queryKey: [...key, "list"] },
      (data) =>
        data && {
          ...data,
          items: data.items.map((item) =>
            item.id === saved.id ? saved : item,
          ),
        },
    );
  }
  return Promise.all([
    client.invalidateQueries({ queryKey: key }),
    client.invalidateQueries({
      queryKey: [...catalogKey(userId), "availability"],
    }),
    client.invalidateQueries({
      queryKey: [...catalogKey(userId), "resources"],
    }),
  ]);
}
