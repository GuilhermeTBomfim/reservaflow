import type { ReactNode, Ref } from "react";

export function PageHeader({
  title,
  description,
  actions,
  headingRef,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
  headingRef?: Ref<HTMLHeadingElement>;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h1 tabIndex={headingRef ? -1 : undefined} ref={headingRef}>
          {title}
        </h1>
        {description && (
          <p className="text-muted-foreground mt-1">{description}</p>
        )}
      </div>
      {actions}
    </div>
  );
}
