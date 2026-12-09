import { StatusBadge } from "@/components/ui/status-badge";
import { statusLabel, type ReservationStatus } from "./reservation-data";

const tones = {
  reserved: "reserved",
  in_progress: "warning",
  finished: "success",
  canceled: "neutral",
} as const;

export function ReservationStatusBadge({
  status,
}: {
  status: ReservationStatus;
}) {
  return <StatusBadge tone={tones[status]}>{statusLabel[status]}</StatusBadge>;
}
