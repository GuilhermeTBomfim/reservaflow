import { cn } from "@/lib/utils";

export function Avatar({
  name,
  lastName,
  className,
}: {
  name: string;
  lastName: string;
  className?: string;
}) {
  const initials = [name, lastName]
    .map((part) => Array.from(part.trim())[0] ?? "")
    .join("")
    .toLocaleUpperCase("pt-BR");

  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-accent text-accent-foreground grid size-8 shrink-0 place-items-center rounded-full text-xs font-bold",
        className,
      )}
    >
      {initials}
    </span>
  );
}
