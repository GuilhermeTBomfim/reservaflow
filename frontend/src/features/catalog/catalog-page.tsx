import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ImageIcon, MapPin, UsersRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "@/components/ui/card";
import { DateField, displayDate, parseDate } from "@/components/ui/date-field";
import { InputField } from "@/components/ui/input-field";
import { useSession } from "@/features/auth/session";
import {
  apiMessage,
  bookingDate,
  loadAllOptions,
  positiveInteger,
  reservationStaleTime,
} from "@/features/reservations/reservation-data";
import {
  validTime,
  type CategoryOption,
  type Resource,
} from "@/features/resources/resource-data";
import { StoredResourceImage } from "@/features/resources/resource-image";
import {
  catalogEndpoint,
  catalogKey,
  catalogPath,
  readResources,
} from "./catalog-data";

const pageSize = 12;
const button =
  "border-input hover:bg-accent inline-flex min-h-11 items-center justify-center rounded-lg border px-4 text-sm font-medium disabled:opacity-50";

export function CatalogResourceImage({ resource }: { resource: Resource }) {
  return (
    <div className="bg-accent text-accent-foreground relative grid aspect-video place-items-center overflow-hidden">
      <ImageIcon className="size-9" aria-hidden="true" />
      <StoredResourceImage
        key={resource.image_url}
        src={resource.image_url}
        alt=""
        className="absolute inset-0 size-full object-cover"
        onError={(event) => event.currentTarget.setAttribute("hidden", "")}
      />
    </div>
  );
}

function normalizeStartTime(value: string) {
  const match =
    /^(\d{1,2})(?:[:h](\d{2})|h)?$/i.exec(value) ??
    /^(\d{2})(\d{2})$/.exec(value);
  if (!match) return null;
  const [, hour, minutes = "00"] = match;
  const normalized = `${hour.padStart(2, "0")}:${minutes}`;
  return validTime.test(normalized) ? normalized : null;
}

function CatalogFilters({
  params,
  apply,
  categories,
  categoriesFailed,
  retryCategories,
}: {
  params: URLSearchParams;
  apply: (value: URLSearchParams) => void;
  categories: CategoryOption[];
  categoriesFailed: boolean;
  retryCategories: () => void;
}) {
  const [error, setError] = useState("");
  const [timeError, setTimeError] = useState("");
  const [startTime, setStartTime] = useState(params.get("start_time") ?? "");
  const [categoryId, setCategoryId] = useState(params.get("category_id") ?? "");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const filters = new URLSearchParams();
    for (const [name, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string" && value.trim())
        filters.set(name, value.trim());
    }
    const dateValue = filters.get("date");
    if (dateValue) {
      const parsed = parseDate(dateValue);
      if (!parsed || parsed < bookingDate()) {
        setError("Informe uma data válida a partir de hoje (dd/mm/aaaa).");
        return;
      }
      filters.set("date", parsed);
    }
    if (
      !filters.has("date") &&
      (filters.has("start_time") || filters.has("duration_minutes"))
    ) {
      setError("Informe o dia para filtrar por disponibilidade.");
      return;
    }
    setError("");
    const time = filters.get("start_time");
    if (time) {
      const normalized = normalizeStartTime(time);
      if (!normalized) {
        setTimeError("Informe um horário entre 00:00 e 23:59.");
        return;
      }
      filters.set("start_time", normalized);
      setStartTime(normalized);
    }
    setTimeError("");
    apply(filters);
  }

  return (
    <Card>
      <form
        className="grid gap-4"
        onSubmit={submit}
        onReset={() => {
          setError("");
          setTimeError("");
          setStartTime("");
          setCategoryId("");
          apply(new URLSearchParams());
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <InputField
            label="Nome do recurso"
            name="search"
            type="search"
            maxLength={255}
            defaultValue={params.get("search") ?? ""}
          />
          <div className="grid min-w-0 gap-2 text-sm font-medium">
            <label htmlFor="catalog-category">Categoria</label>
            <select
              id="catalog-category"
              name="category_id"
              value={categoryId}
              onChange={(event) => setCategoryId(event.target.value)}
              className="border-input bg-card min-h-11 w-full min-w-0 rounded-lg border px-3"
            >
              <option value="">Todas as categorias</option>
              {params.has("category_id") &&
                !categories.some(
                  ({ id }) => String(id) === params.get("category_id"),
                ) && (
                  <option value={params.get("category_id") ?? ""}>
                    Categoria selecionada
                  </option>
                )}
              {categories.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </select>
          </div>
        </div>
        {categoriesFailed && (
          <p role="alert" className="text-danger text-sm">
            Não foi possível carregar as categorias.{" "}
            <button
              type="button"
              className="underline"
              onClick={retryCategories}
            >
              Tentar novamente
            </button>
          </p>
        )}
        <fieldset className="border-border grid min-w-0 gap-3 border-t pt-4">
          <legend className="pr-2 text-sm font-medium">Disponibilidade</legend>
          <div className="grid items-start gap-4 md:grid-cols-3">
            <DateField
              label="Dia"
              name="date"
              defaultValue={displayDate(params.get("date") ?? "")}
              error={error || undefined}
              onChange={() => setError("")}
            />
            <InputField
              label="Horário de início"
              name="start_time"
              type="text"
              placeholder="09:00"
              autoComplete="off"
              hint="Formato de 24 horas. Ex.: 09:00 ou 14:30."
              value={startTime}
              error={timeError || undefined}
              onChange={(event) => {
                setStartTime(event.target.value);
                setTimeError("");
              }}
            />
            <InputField
              label="Duração (minutos)"
              name="duration_minutes"
              type="number"
              min={1}
              max={2_147_483_647}
              step={1}
              defaultValue={params.get("duration_minutes") ?? ""}
            />
          </div>
          <p className="text-muted-foreground text-sm">
            Horário da Bahia. Deixe o horário em branco para buscar qualquer
            vaga no dia. Se a duração ficar em branco, a busca usa o mínimo de
            cada recurso.
          </p>
        </fieldset>
        <div className="flex flex-wrap justify-end gap-3">
          <button className={button} type="reset">
            Limpar filtros
          </button>
          <button className="primary-button">Aplicar filtros</button>
        </div>
      </form>
    </Card>
  );
}

export function CatalogPage() {
  const userId = useSession((state) => state.user?.id);
  const [params, setParams] = useSearchParams();
  const filters = new URLSearchParams(params);
  filters.delete("page");
  const page = positiveInteger(params.get("page")) ?? 1;
  const request = new URLSearchParams(filters);
  request.set("page", String(page));
  request.set("page_size", String(pageSize));
  const key = catalogKey(userId);

  const categories = useQuery({
    queryKey: [...key, "categories"],
    queryFn: ({ signal }) =>
      loadAllOptions<CategoryOption>(`${catalogEndpoint}/categories`, signal),
  });
  const resources = useQuery({
    queryKey: [...key, "resources", request.toString()],
    queryFn: ({ signal }) => readResources(request, signal),
    staleTime: filters.has("date") ? reservationStaleTime : undefined,
  });

  function applyFilters(next: URLSearchParams) {
    if (next.toString() === params.toString()) void resources.refetch();
    else setParams(next);
  }

  function changePage(next: number) {
    const value = new URLSearchParams(filters);
    if (next > 1) value.set("page", String(next));
    setParams(value);
  }

  return (
    <AppShell currentPage="Catálogo de recursos">
      <div className="grid gap-6">
        <div>
          <h1>Catálogo de recursos</h1>
          <p className="text-muted-foreground mt-1">
            Encontre o recurso ideal e consulte os horários disponíveis.
          </p>
        </div>
        <CatalogFilters
          key={filters.toString()}
          params={filters}
          apply={applyFilters}
          categories={categories.data ?? []}
          categoriesFailed={categories.isError}
          retryCategories={() => void categories.refetch()}
        />
        {resources.isPending && <p role="status">Carregando recursos…</p>}
        {resources.isError && (
          <div role="alert" className="grid justify-items-start gap-2">
            <p className="text-danger">
              {apiMessage(
                resources.error,
                "Não foi possível carregar os recursos.",
              )}
            </p>
            <button className={button} onClick={() => void resources.refetch()}>
              Tentar novamente
            </button>
          </div>
        )}
        {resources.isSuccess && (
          <>
            <p role="status" className="text-muted-foreground text-sm">
              {resources.data.total === 1
                ? "1 recurso encontrado"
                : `${resources.data.total} recursos encontrados`}
            </p>
            {resources.data.items.length === 0 && (
              <Card>
                <p>
                  {page > 1
                    ? "Nenhum recurso nesta página."
                    : "Nenhum recurso corresponde aos filtros."}
                </p>
              </Card>
            )}
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {resources.data.items.map((resource) => {
                const selection = new URLSearchParams();
                for (const name of ["date", "duration_minutes"]) {
                  const value = filters.get(name);
                  if (value) selection.set(name, value);
                }
                return (
                  <li key={resource.id} className="min-w-0">
                    <Card className="h-full gap-0 overflow-hidden p-0">
                      <CatalogResourceImage resource={resource} />
                      <div className="flex flex-1 flex-col items-start gap-3 p-5">
                        <p className="bg-accent text-accent-foreground rounded-md px-2 py-0.5 text-xs font-semibold break-words min-w-0 max-w-full">
                          {resource.category.name}
                        </p>
                        <h2 className="text-lg font-semibold break-words min-w-0 max-w-full">
                          {resource.name}
                        </h2>
                        <p className="text-muted-foreground flex items-start gap-2 text-sm max-w-full break-words">
                          <MapPin
                            className="size-4 shrink-0"
                            aria-hidden="true"
                          />
                          <span className="min-w-0">{resource.location}</span>
                        </p>
                        <p className="text-muted-foreground flex items-center gap-2 text-sm">
                          <UsersRound
                            className="size-4 shrink-0"
                            aria-hidden="true"
                          />
                          {resource.capacity}{" "}
                          {resource.capacity === 1 ? "pessoa" : "pessoas"}
                        </p>
                        <Link
                          to={{
                            pathname: `${catalogPath}/${resource.id}`,
                            search: selection.toString(),
                          }}
                          state={{ catalogSearch: params.toString() }}
                          aria-label={`Ver horários de ${resource.name}`}
                          className="primary-button mt-auto w-full"
                        >
                          Ver horários{" "}
                          <ArrowRight className="size-4" aria-hidden="true" />
                        </Link>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
            {(page > 1 || resources.data.total > pageSize) && (
              <nav
                className="flex flex-wrap items-center gap-3"
                aria-label="Páginas do catálogo"
              >
                <button
                  className={button}
                  disabled={page <= 1}
                  onClick={() => changePage(page - 1)}
                >
                  Anterior
                </button>
                <span className="text-sm">Página {page}</span>
                <button
                  className={button}
                  disabled={page * pageSize >= resources.data.total}
                  onClick={() => changePage(page + 1)}
                >
                  Próxima
                </button>
              </nav>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
