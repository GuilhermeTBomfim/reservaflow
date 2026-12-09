import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Card({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-slot="card"
      className={cn(
        "page-card text-card-foreground flex flex-col gap-5 p-5",
        className,
      )}
      {...props}
    />
  );
}
