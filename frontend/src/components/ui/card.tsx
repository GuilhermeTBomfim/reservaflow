import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-slot="card"
      className={cn(
        "bg-card text-card-foreground border-border flex flex-col gap-5 rounded-xl border p-6 shadow-sm sm:p-8",
        className,
      )}
      {...props}
    />
  );
}
