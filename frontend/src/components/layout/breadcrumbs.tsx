import { ChevronRight } from "lucide-react";
import { Link } from "react-router";

type Breadcrumb = { label: string; to: string };

export function Breadcrumbs({
  ancestors = [],
  current,
}: {
  ancestors?: Breadcrumb[];
  current: string;
}) {
  return (
    <nav aria-label="Localização" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-2 text-sm">
        {ancestors.map((ancestor) => (
          <li className="flex items-center gap-2" key={ancestor.to}>
            <Link
              to={ancestor.to}
              className="text-muted-foreground hover:text-foreground rounded-sm"
            >
              {ancestor.label}
            </Link>
            <ChevronRight
              aria-hidden="true"
              className="text-muted-foreground size-4"
            />
          </li>
        ))}
        <li aria-current="page" className="truncate font-medium">
          {current}
        </li>
      </ol>
    </nav>
  );
}
