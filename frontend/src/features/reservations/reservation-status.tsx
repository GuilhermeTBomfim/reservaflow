import { cn } from "@/lib/utils";
import { statusLabel, type ReservationStatus } from "./reservation-data";

const statusStyle: Record<ReservationStatus, string> = {
  reserved: "bg-accent text-primary",
  in_progress: "bg-amber-50 text-amber-800",
  finished: "bg-emerald-50 text-emerald-800",
  canceled: "bg-background text-muted-foreground",
};

export function ReservationStatusBadge({
  status,
}: {
  status: ReservationStatus;
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded-md px-2 py-1 text-xs font-medium whitespace-nowrap",
        statusStyle[status],
      )}
    >
      {statusLabel[status]}
    </span>
  );
}
