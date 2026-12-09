import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Image, Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { DataTable, Pagination } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form-dialog";
import { InputField } from "@/components/ui/input-field";
import { api, responseStatus, useSession } from "@/features/auth/session";
import { reservationKey } from "@/features/reservations/reservation-data";
import {
  listCategoryOptions,
  readImageBase64,
  resourceEndpoint,
  type Resource,
  type ResourceData,
} from "./resource-data";
import { ResourceForm } from "./resource-form";
import { StoredResourceImage } from "./resource-image";

type ResourcePage = { items: Resource[]; total: number };
type EditAction =
  { type: "create" } | { type: "edit" | "deactivate"; resource: Resource };
type Change = { action: EditAction; data?: ResourceData; image?: File };
const pageSize = 20;
const titles = {
  create: "Novo recurso",
  edit: "Editar recurso",
  deactivate: "Desativar recurso",
};
const notices = {
  create: "Recurso cadastrado.",
  edit: "Recurso atualizado.",
  deactivate: "Recurso desativado.",
};

function positiveParam(value: string | null) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 2_147_483_647
    ? number
    : undefined;
}

async function saveResource({ action, data, image }: Change) {
  if (action.type === "deactivate")
    return (
      await api.post<Resource>(
        `${resourceEndpoint}/${action.resource.id}/deactivate`,
      )
    ).data;
  const payload = {
    ...data,
    image_upload: image ? await readImageBase64(image) : undefined,
  };
  if (action.type === "create")
    return (await api.post<Resource>(resourceEndpoint, payload)).data;
  return (
    await api.put<Resource>(
      `${resourceEndpoint}/${action.resource.id}`,
      payload,
    )
  ).data;
}

function Thumbnail({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="bg-accent text-muted-foreground relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-lg">
      <Image aria-hidden="true" className="size-4" />
      {!failed && (
        <StoredResourceImage
          src={src}
          alt=""
          onError={() => setFailed(true)}
          className="absolute inset-0 size-full object-cover"
        />
      )}
    </span>
  );
}

export function ResourcesPage() {
  const [params, setParams] = useSearchParams();
  const [action, setAction] = useState<EditAction>();
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const userId = useSession((state) => state.user?.id);
  const client = useQueryClient();
  const search = (params.get("search") ?? "").slice(0, 255);
  const status = params.get("status");
  const active =
    status === "active" ? true : status === "inactive" ? false : undefined;
  const page = positiveParam(params.get("page")) ?? 1;
  const categoryId = positiveParam(params.get("category"));
  const key = ["private", userId, "resources"];
  const pageKey = [...key, search, status, categoryId, page];
  const resources = useQuery({
    queryKey: pageKey,
    queryFn: async ({ signal }) =>
      (
        await api.get<ResourcePage>(resourceEndpoint, {
          signal,
          params: {
            search,
            active,
            category_id: categoryId,
            page,
            page_size: pageSize,
          },
        })
      ).data,
  });
  const categories = useQuery({
    queryKey: ["private", userId, "categories", "resource-options"],
    queryFn: ({ signal }) => listCategoryOptions(signal),
  });

  function close() {
    setAction(undefined);
    requestAnimationFrame(() => {
      if (opener.current?.isConnected && !opener.current.matches(":disabled")) {
        opener.current.focus();
      } else {
        heading.current?.focus();
      }
    });
  }

  const mutation = useMutation({
    mutationFn: saveResource,
    async onSuccess(updated, { action: completed }) {
      client.setQueryData<ResourcePage>(
        pageKey,
        (list) =>
          list && {
            ...list,
            items: list.items.map((item) => {
              if (item.id !== updated.id) return item;
              const samePosition =
                item.name === updated.name &&
                item.location === updated.location &&
                item.category_id === updated.category_id &&
                item.category.name === updated.category.name &&
                (active === undefined || item.is_active === updated.is_active);
              return samePosition ? updated : item;
            }),
          },
      );
      void client.invalidateQueries({
        queryKey: [...reservationKey(userId), "dashboard"],
      });
      await client.invalidateQueries({ queryKey: key });
      setNotice(notices[completed.type]);
      close();
    },
  });

  function open(next: EditAction, source: HTMLElement) {
    opener.current = source;
    mutation.reset();
    setNotice("");
    setAction(next);
  }

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();
    for (const key of ["search", "status", "category"]) {
      const value = String(form.get(key) ?? "").trim();
      if (value) next.set(key, value);
    }
    setParams(next);
  }

  function changePage(nextPage: number) {
    const next = new URLSearchParams(params);
    if (nextPage > 1) next.set("page", String(nextPage));
    else next.delete("page");
    setParams(next);
  }

  if (responseStatus(resources.error) === 403)
    return <Navigate to="/acesso-negado" replace />;
  const statusCode = responseStatus(mutation.error);
  const detail = isAxiosError<{ detail?: unknown }>(mutation.error)
    ? mutation.error.response?.data?.detail
    : undefined;
  const error = mutation.isError
    ? statusCode === 409
      ? typeof detail === "string"
        ? detail
        : "O estado do recurso mudou. Atualize a lista e tente novamente."
      : statusCode === 404
        ? "O recurso ou a categoria não está mais disponível. Atualize a lista."
        : "Não foi possível salvar o recurso. Verifique os campos e tente novamente."
    : undefined;

  const result = resources.data;
  return (
    <AppShell currentPage="Recursos">
      <div className="grid gap-5">
        <Link to="/admin" className="text-primary w-fit text-sm underline">
          Voltar para a área administrativa
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-3xl font-semibold tracking-tight"
          >
            Recursos
          </h1>
          <button
            type="button"
            className="primary-button"
            onClick={(event) => open({ type: "create" }, event.currentTarget)}
          >
            <Plus aria-hidden="true" className="size-4" /> Novo recurso
          </button>
        </div>
        <section
          className="bg-card border-border min-w-0 rounded-xl border"
          aria-label="Lista de recursos"
        >
          <form
            key={JSON.stringify([search, status, categoryId])}
            onSubmit={filter}
            className="flex flex-wrap items-end gap-3 p-4"
          >
            <div className="min-w-0 flex-[1_1_14rem]">
              <InputField
                label="Buscar por nome, localização ou categoria"
                name="search"
                type="search"
                maxLength={255}
                defaultValue={search}
              />
            </div>
            <label className="grid min-w-0 max-w-full flex-[1_1_9rem] gap-2 text-sm font-medium sm:flex-none">
              Categoria
              <select
                name="category"
                defaultValue={categoryId ?? ""}
                className="border-input bg-card min-h-11 min-w-0 max-w-52 rounded-lg border px-3"
              >
                <option value="">Todas</option>
                {categoryId &&
                  !categories.data?.some(({ id }) => id === categoryId) && (
                    <option value={categoryId}>Categoria selecionada</option>
                  )}
                {categories.data?.map((category) => (
                  <option value={category.id} key={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-2 text-sm font-medium">
              Situação
              <select
                name="status"
                defaultValue={status ?? ""}
                className="border-input bg-card min-h-11 rounded-lg border px-3"
              >
                <option value="">Todos</option>
                <option value="active">Ativos</option>
                <option value="inactive">Inativos</option>
              </select>
            </label>
            <button type="submit" className="list-button min-h-11">
              Aplicar filtros
            </button>
          </form>
          {resources.isPending && (
            <div role="status" className="px-4 pb-4">
              <p>Carregando recursos…</p>
              <div
                aria-hidden="true"
                className="bg-accent mt-3 h-12 animate-pulse rounded-lg motion-reduce:animate-none"
              />
            </div>
          )}
          {resources.isError && (
            <div
              role="alert"
              className="grid justify-items-start gap-2 px-4 pb-4"
            >
              <p>Não foi possível carregar os recursos.</p>
              <button
                className="list-button"
                type="button"
                onClick={() => void resources.refetch()}
              >
                Tentar novamente
              </button>
            </div>
          )}
          {result && (
            <>
              {result.items.length ? (
                <DataTable
                  label="Recursos cadastrados"
                  rows={result.items}
                  columns={[
                    {
                      label: "Recurso",
                      cell: (resource) => (
                        <div className="flex items-center gap-3">
                          <Thumbnail
                            key={resource.image_url}
                            src={resource.image_url}
                          />
                          <div className="min-w-28">
                            <p className="font-medium">{resource.name}</p>
                            <p className="text-muted-foreground">
                              {resource.location}
                            </p>
                          </div>
                        </div>
                      ),
                    },
                    {
                      label: "Categoria",
                      cell: (resource) => resource.category.name,
                    },
                    {
                      label: "Capacidade",
                      cell: (resource) => resource.capacity,
                    },
                    {
                      label: "Situação",
                      cell: (resource) => (
                        <span
                          className={
                            resource.is_active
                              ? "text-success"
                              : "text-muted-foreground"
                          }
                        >
                          {resource.is_active ? "Ativo" : "Inativo"}
                        </span>
                      ),
                    },
                    {
                      label: "Ações",
                      cell: (resource) => (
                        <div className="flex gap-2">
                          <button
                            className="list-button"
                            type="button"
                            aria-label={`Editar ${resource.name}`}
                            onClick={(event) =>
                              open(
                                { type: "edit", resource },
                                event.currentTarget,
                              )
                            }
                          >
                            Editar
                          </button>
                          {resource.is_active && (
                            <button
                              className="list-button text-danger"
                              type="button"
                              aria-label={`Desativar ${resource.name}`}
                              onClick={(event) =>
                                open(
                                  { type: "deactivate", resource },
                                  event.currentTarget,
                                )
                              }
                            >
                              Desativar
                            </button>
                          )}
                        </div>
                      ),
                    },
                  ]}
                />
              ) : (
                <p className="text-muted-foreground border-border border-t px-4 py-6">
                  Nenhum recurso encontrado nesta página.
                </p>
              )}
              {(result.total > pageSize || page > 1) && (
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  total={result.total}
                  onPage={changePage}
                />
              )}
            </>
          )}
        </section>
        {notice && (
          <p role="status" className="text-success text-sm">
            {notice}
          </p>
        )}
      </div>
      {action && (
        <FormDialog
          title={titles[action.type]}
          description={
            action.type === "deactivate"
              ? `${action.resource.name} ficará inativo.`
              : "Informe os dados, a política de reserva e os horários semanais."
          }
          busy={mutation.isPending}
          onClose={close}
          className={
            action.type === "deactivate"
              ? undefined
              : "w-[min(44rem,calc(100%-2rem))]"
          }
        >
          {action.type === "deactivate" ? (
            <div className="grid gap-4">
              {error && (
                <p role="alert" className="text-danger text-sm">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  className="list-button"
                  type="button"
                  disabled={mutation.isPending}
                  onClick={close}
                >
                  Cancelar
                </button>
                <button
                  className="list-button text-danger"
                  type="button"
                  disabled={mutation.isPending}
                  onClick={() => mutation.mutate({ action })}
                >
                  {mutation.isPending
                    ? "Desativando…"
                    : "Confirmar desativação"}
                </button>
              </div>
            </div>
          ) : (
            <ResourceForm
              resource={action.type === "edit" ? action.resource : undefined}
              categories={categories.data}
              categoriesPending={categories.isPending}
              categoriesError={categories.isError}
              retryCategories={() => void categories.refetch()}
              busy={mutation.isPending}
              error={error}
              onClose={close}
              onSave={(data, image) => mutation.mutate({ action, data, image })}
            />
          )}
        </FormDialog>
      )}
    </AppShell>
  );
}
