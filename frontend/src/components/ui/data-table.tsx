import type { ReactNode } from "react";

type Column<T> = { label: string; cell: (row: T) => ReactNode };

export function DataTable<T extends { id: number }>({
  label,
  columns,
  rows,
}: {
  label: string;
  columns: Column<T>[];
  rows: T[];
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="overflow-x-auto"
    >
      <table className="w-full min-w-[36rem] text-left text-sm">
        <thead className="bg-surface-muted text-muted-foreground">
          <tr>
            {columns.map(({ label }) => (
              <th
                key={label}
                scope="col"
                className="px-4 py-3 text-xs font-semibold"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              className="border-border hover:bg-surface-muted border-t"
            >
              {columns.map(({ label, cell }) => (
                <td key={label} className="px-4 py-3">
                  {cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}) {
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  return (
    <nav
      aria-label="Paginação"
      className="border-border flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm"
    >
      <p className="text-muted-foreground">
        Página {page} de {lastPage} · {total} registros
      </p>
      <div className="flex gap-2">
        <button
          type="button"
          className="list-button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
        >
          Anterior
        </button>
        <button
          type="button"
          className="list-button"
          disabled={page >= lastPage}
          onClick={() => onPage(page + 1)}
        >
          Próxima
        </button>
      </div>
    </nav>
  );
}
