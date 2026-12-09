import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  reserved: "bg-accent text-accent-foreground",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  neutral: "bg-background text-muted-foreground",
};

export function StatusBadge({
  tone,
  children,
}: {
  tone: keyof typeof tones;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-xs leading-[18px] font-semibold",
        tones[tone],
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {children}
    </span>
  );
}

export function ActiveBadge({
  active,
  feminine = false,
}: {
  active: boolean;
  feminine?: boolean;
}) {
  return (
    <StatusBadge tone={active ? "success" : "neutral"}>
      {active
        ? feminine
          ? "Ativa"
          : "Ativo"
        : feminine
          ? "Inativa"
          : "Inativo"}
    </StatusBadge>
  );
}
