import { Check } from "lucide-react";
import { slotTime, type Slot } from "./reservation-data";
import { cn } from "@/lib/utils";

export function TimeSlotGrid({
  slots,
  selected,
  onSelect,
  disabled,
}: {
  slots: Slot[];
  selected?: string;
  onSelect: (start: string) => void;
  disabled?: boolean;
}) {
  return (
    <div className="grid max-h-52 grid-cols-[repeat(auto-fill,minmax(7rem,1fr))] gap-2 overflow-y-auto p-1">
      {slots.map((slot) => {
        const active = selected === slot.start_at;
        return (
          <button
            key={slot.start_at}
            type="button"
            aria-pressed={active}
            disabled={disabled}
            onClick={() => onSelect(slot.start_at)}
            className={cn(
              "list-button min-h-11 gap-1 px-2 text-xs tabular-nums",
              active && "border-primary bg-accent text-accent-foreground",
            )}
          >
            {active && <Check size={13} aria-hidden />}
            {slotTime(slot)}
          </button>
        );
      })}
    </div>
  );
}
