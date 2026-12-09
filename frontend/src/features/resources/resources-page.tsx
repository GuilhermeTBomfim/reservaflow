import { isAxiosError } from "axios";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Image, Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import { PageHeader } from "@/components/ui/page-header";
import { AppShell } from "@/components/layout/app-shell";
import { ActiveBadge } from "@/components/ui/status-badge";
import { DataTable, Pagination } from "@/components/ui/data-table";
import { DialogFooter, FormDialog } from "@/components/ui/form-dialog";
import { InputField } from "@/components/ui/input-field";
import { api, responseStatus, useSession } from "@/features/auth/session";
import {
  apiMessage,
  positiveInteger,
  reservationKey,
} from "@/features/reservations/reservation-data";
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
const pageSize = 20;
const resourcesPath = "/admin/recursos";

function positiveParam(value: string | null) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 2_147_483_647
    ? number
    : undefined;
}

async function saveResource(data: ResourceData, image?: File, id?: number) {
  const payload = {
    ...data,
    image_upload: image ? await readImageBase64(image) : undefined,
  };
  return id === undefined
    ? (await api.post<Resource>(resourceEndpoint, payload)).data
    : (await api.put<Resource>(`${resourceEndpoint}/${id}`, payload)).data;
}

async function findResource(id: number, signal: AbortSignal, name?: string) {
  const pageSize = 100;
  for (const search of name ? [name, undefined] : [undefined]) {
    for (let page = 1; ; page++) {
      const { data } = await api.get<ResourcePage>(resourceEndpoint, {
        signal,
        params: { page, page_size: pageSize, search },
      });
      const resource = data.items.find((item) => item.id === id);
      if (resource) return resource;
      if (data.items.length < pageSize || page * pageSize >= data.total) break;
    }
  }
  return null;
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
  const [action, setAction] = useState<Resource>();
  const { state } = useLocation();
  const [notice, setNotice] = useState(() =>
    typeof state?.notice === "string" ? state.notice : "",
  );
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
    mutationFn: async (resource: Resource) =>
      (
        await api.post<Resource>(
          `${resourceEndpoint}/${resource.id}/deactivate`,
        )
      ).data,
    async onSuccess(updated) {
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
      setNotice("Recurso desativado.");
      close();
    },
  });

  function open(next: Resource, source: HTMLElement) {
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
        <PageHeader
          title="Recursos"
          description="Gerencie o inventário, as políticas e a disponibilidade semanal."
          headingRef={heading}
          actions={
            <Link
              to={`${resourcesPath}/novo`}
              state={{ listSearch: params.toString() }}
              className="primary-button"
            >
              <Plus aria-hidden="true" className="size-4" /> Novo recurso
            </Link>
          }
        />
        <section className="page-card min-w-0" aria-label="Lista de recursos">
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
                        <ActiveBadge active={resource.is_active} />
                      ),
                    },
                    {
                      label: "Ações",
                      cell: (resource) => (
                        <div className="flex gap-2">
                          <Link
                            className="list-button"
                            aria-label={`Editar ${resource.name}`}
                            to={`${resourcesPath}/${resource.id}/editar`}
                            state={{
                              listSearch: params.toString(),
                              resourceName: resource.name,
                            }}
                          >
                            Editar
                          </Link>
                          {resource.is_active && (
                            <button
                              className="list-button text-danger"
                              type="button"
                              aria-label={`Desativar ${resource.name}`}
                              onClick={(event) =>
                                open(resource, event.currentTarget)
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
          title="Desativar recurso"
          description={`${action.name} ficará inativo e deixará de aceitar novas reservas.`}
          destructive
          busy={mutation.isPending}
          onClose={close}
        >
          <div className="grid gap-4">
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
            <DialogFooter>
              <button
                className="list-button"
                type="button"
                disabled={mutation.isPending}
                onClick={close}
              >
                Voltar
              </button>
              <button
                className="danger-button"
                type="button"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate(action)}
              >
                {mutation.isPending ? "Desativando…" : "Confirmar desativação"}
              </button>
            </DialogFooter>
          </div>
        </FormDialog>
      )}
    </AppShell>
  );
}

export function ResourceEditor({ editing = false }: { editing?: boolean }) {
  const { resourceId } = useParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const client = useQueryClient();
  const userId = useSession((session) => session.user?.id);
  const id = positiveInteger(resourceId ?? null);
  const resourceName =
    typeof state?.resourceName === "string" ? state.resourceName : undefined;
  const listSearch =
    typeof state?.listSearch === "string" ? state.listSearch : "";
  const list = { pathname: resourcesPath, search: listSearch };
  const resource = useQuery({
    enabled: editing && id !== undefined,
    queryKey: ["private", userId, "resources", "detail", id],
    queryFn: ({ signal }) => findResource(id!, signal, resourceName),
  });
  const categories = useQuery({
    queryKey: ["private", userId, "categories", "resource-options"],
    queryFn: ({ signal }) => listCategoryOptions(signal),
  });
  const mutation = useMutation({
    mutationFn: ({ data, image }: { data: ResourceData; image?: File }) =>
      saveResource(data, image, id),
    async onSuccess(updated) {
      client.setQueryData(
        ["private", userId, "resources", "detail", updated.id],
        updated,
      );
      await Promise.all([
        client.invalidateQueries({
          queryKey: ["private", userId, "resources"],
          refetchType: "none",
        }),
        client.invalidateQueries({
          queryKey: [...reservationKey(userId), "dashboard"],
        }),
      ]);
      void navigate(list, {
        replace: true,
        state: {
          notice: editing ? "Recurso atualizado." : "Recurso cadastrado.",
        },
      });
    },
  });
  const title = editing ? "Editar recurso" : "Novo recurso";
  if (
    responseStatus(resource.error) === 403 ||
    responseStatus(categories.error) === 403
  ) {
    return <Navigate to="/acesso-negado" replace />;
  }

  return (
    <AppShell
      currentPage={title}
      ancestors={[
        { to: "/admin", label: "Administração" },
        { to: resourcesPath, label: "Recursos" },
      ]}
    >
      <div className="grid gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1>{title}</h1>
            <p className="text-muted-foreground mt-1">
              Defina os dados, a política e os horários semanais.
            </p>
          </div>
          {!mutation.isPending && (
            <Link to={list} className="list-button">
              <ArrowLeft size={16} aria-hidden /> Voltar aos recursos
            </Link>
          )}
        </div>
        {editing && (id === undefined || resource.data === null) && (
          <p role="alert">Recurso não encontrado.</p>
        )}
        {editing && id !== undefined && resource.isPending && (
          <p role="status">Carregando recurso…</p>
        )}
        {editing && resource.isError && (
          <div role="alert" className="grid justify-items-start gap-2">
            <p className="text-danger">
              {apiMessage(
                resource.error,
                "Não foi possível carregar o recurso.",
              )}
            </p>
            <button
              type="button"
              className="list-button"
              onClick={() => void resource.refetch()}
            >
              Tentar novamente
            </button>
          </div>
        )}
        {(!editing || resource.data) && (
          <ResourceForm
            key={id ?? "new"}
            resource={resource.data ?? undefined}
            categories={categories.data}
            categoriesPending={categories.isPending}
            categoriesError={categories.isError}
            retryCategories={() => void categories.refetch()}
            busy={mutation.isPending}
            error={
              mutation.isError
                ? apiMessage(
                    mutation.error,
                    "Não foi possível salvar o recurso. Verifique os campos e tente novamente.",
                  )
                : undefined
            }
            onClose={() => void navigate(list)}
            onSave={(data, image) => {
              if (!mutation.isPending) mutation.mutate({ data, image });
            }}
          />
        )}
      </div>
    </AppShell>
  );
}
