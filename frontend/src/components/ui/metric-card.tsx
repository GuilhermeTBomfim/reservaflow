import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function MetricCard({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: LucideIcon;
  tone?: "success" | "neutral";
}) {
  return (
    <div className="page-card relative grid min-w-0 gap-2 p-5">
      <dt className="text-muted-foreground pr-11 text-sm font-medium">
        {label}
        <span
          className={cn(
            "bg-accent text-primary absolute top-4 right-4 grid size-9 place-items-center rounded-[9px]",
            tone === "success" && "bg-success-soft text-success",
            tone === "neutral" && "bg-background text-muted-foreground",
          )}
        >
          <Icon aria-hidden className="size-[18px]" />
        </span>
      </dt>
      <dd className="text-3xl font-bold tabular-nums">
        {value.toLocaleString("pt-BR")}
      </dd>
    </div>
  );
}
