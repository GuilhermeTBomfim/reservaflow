import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { DataTable, Pagination } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form-dialog";
import { InputField } from "@/components/ui/input-field";
import { api, responseStatus, useSession } from "@/features/auth/session";
import { CategoryForm } from "./category-form";

type Category = { id: number; name: string; is_active: boolean };
type CategoryList = { items: Category[]; total: number };
type Action =
  { type: "create" } | { type: "edit" | "deactivate"; category: Category };
type Change = { action: Action; name?: string };

const endpoint = "/admin/categories";
const pageSize = 20;
const title = {
  create: "Nova categoria",
  edit: "Editar categoria",
  deactivate: "Desativar categoria",
};
const success = {
  create: "Categoria cadastrada.",
  edit: "Categoria atualizada.",
  deactivate: "Categoria desativada.",
};

async function saveCategory({ action, name }: Change) {
  if (action.type === "create")
    return (await api.post<Category>(endpoint, { name })).data;
  const url = `${endpoint}/${action.category.id}`;
  if (action.type === "edit")
    return (await api.put<Category>(url, { name })).data;
  return (await api.post<Category>(`${url}/deactivate`)).data;
}

export function CategoriesPage() {
  const [params, setParams] = useSearchParams();
  const [action, setAction] = useState<Action>();
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const userId = useSession((state) => state.user?.id);
  const client = useQueryClient();
  const key = ["private", userId, "categories"];
  const search = (params.get("search") ?? "").slice(0, 255);
  const status = params.get("status");
  const requestedPage = Number(params.get("page"));
  const page =
    Number.isInteger(requestedPage) &&
    requestedPage > 0 &&
    requestedPage <= 2_147_483_647
      ? requestedPage
      : 1;
  const active =
    status === "active" ? true : status === "inactive" ? false : undefined;
  const categories = useQuery({
    queryKey: [...key, search, status, page],
    queryFn: async ({ signal }) =>
      (
        await api.get<CategoryList>(endpoint, {
          signal,
          params: { search, active, page, page_size: pageSize },
        })
      ).data,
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
    mutationFn: saveCategory,
    onSuccess(updated, { action: completed }) {
      if (completed.type === "deactivate" && active === undefined) {
        client.setQueryData<CategoryList>(
          [...key, search, status, page],
          (list) =>
            list && {
              ...list,
              items: list.items.map((item) =>
                item.id === updated.id ? updated : item,
              ),
            },
        );
      }
      void client.invalidateQueries({ queryKey: key });
      void client.invalidateQueries({
        queryKey: ["private", userId, "resources"],
      });
      setNotice(success[completed.type]);
      close();
    },
  });

  function open(next: Action, source: HTMLElement) {
    opener.current = source;
    mutation.reset();
    setNotice("");
    setAction(next);
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const search = String(data.get("search") ?? "").trim();
    const status = String(data.get("status") ?? "");
    const next = new URLSearchParams();
    if (search) next.set("search", search);
    if (status) next.set("status", status);
    setParams(next);
  }

  function goToPage(page: number) {
    const next = new URLSearchParams(params);
    if (page > 1) next.set("page", String(page));
    else next.delete("page");
    setParams(next);
  }

  if (responseStatus(categories.error) === 403)
    return <Navigate to="/acesso-negado" replace />;
  const error = mutation.isError
    ? responseStatus(mutation.error) === 409
      ? action?.type === "deactivate"
        ? "A categoria possui recursos ativos."
        : "Já existe uma categoria com esse nome."
      : "Não foi possível salvar a categoria. Tente novamente."
    : undefined;
  const result = categories.data;

  return (
    <AppShell currentPage="Categorias">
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
            Categorias
          </h1>
          <button
            type="button"
            className="primary-button"
            onClick={(event) => open({ type: "create" }, event.currentTarget)}
          >
            <Plus aria-hidden="true" className="size-4" /> Nova categoria
          </button>
        </div>
        <section
          className="bg-card border-border min-w-0 rounded-xl border"
          aria-label="Lista de categorias"
        >
          <form
            key={JSON.stringify([search, status])}
            onSubmit={applyFilters}
            className="flex flex-wrap items-end gap-3 p-4"
          >
            <div className="min-w-0 flex-[1_1_14rem]">
              <InputField
                label="Buscar por nome"
                name="search"
                type="search"
                maxLength={255}
                defaultValue={search}
              />
            </div>
            <label className="grid gap-2 text-sm font-medium">
              Situação
              <select
                name="status"
                defaultValue={status ?? ""}
                className="border-input bg-card min-h-11 rounded-lg border px-3"
              >
                <option value="">Todas</option>
                <option value="active">Ativas</option>
                <option value="inactive">Inativas</option>
              </select>
            </label>
            <button className="list-button min-h-11" type="submit">
              Aplicar filtros
            </button>
          </form>
          {categories.isPending && (
            <div role="status" className="px-4 pb-4">
              <p>Carregando categorias…</p>
              <div
                aria-hidden="true"
                className="bg-accent mt-3 h-12 animate-pulse rounded-lg motion-reduce:animate-none"
              />
            </div>
          )}
          {categories.isError && (
            <div
              role="alert"
              className="grid justify-items-start gap-2 px-4 pb-4"
            >
              <p>Não foi possível carregar as categorias.</p>
              <button
                className="list-button"
                type="button"
                onClick={() => void categories.refetch()}
              >
                Tentar novamente
              </button>
            </div>
          )}
          {result && (
            <>
              {result.items.length ? (
                <DataTable
                  label="Categorias cadastradas"
                  rows={result.items}
                  columns={[
                    {
                      label: "Nome",
                      cell: (category) => (
                        <span className="font-medium">{category.name}</span>
                      ),
                    },
                    {
                      label: "Situação",
                      cell: (category) => (
                        <span
                          className={
                            category.is_active
                              ? "text-success"
                              : "text-muted-foreground"
                          }
                        >
                          {category.is_active ? "Ativa" : "Inativa"}
                        </span>
                      ),
                    },
                    {
                      label: "Ações",
                      cell: (category) => (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="list-button"
                            aria-label={`Editar ${category.name}`}
                            onClick={(event) =>
                              open(
                                { type: "edit", category },
                                event.currentTarget,
                              )
                            }
                          >
                            Editar
                          </button>
                          {category.is_active && (
                            <button
                              type="button"
                              className="list-button text-danger"
                              aria-label={`Desativar ${category.name}`}
                              onClick={(event) =>
                                open(
                                  { type: "deactivate", category },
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
                  Nenhuma categoria encontrada nesta página.
                </p>
              )}
              {(result.total > pageSize || page > 1) && (
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  total={result.total}
                  onPage={goToPage}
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
          title={title[action.type]}
          description={
            action.type === "deactivate"
              ? `${action.category.name} ficará inativa.`
              : "Informe o nome da categoria."
          }
          busy={mutation.isPending}
          onClose={close}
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
                  type="button"
                  className="list-button"
                  disabled={mutation.isPending}
                  onClick={close}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="list-button text-danger"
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
            <CategoryForm
              name={action.type === "edit" ? action.category.name : ""}
              busy={mutation.isPending}
              error={error}
              onCancel={close}
              onSave={(name) => mutation.mutate({ action, name })}
            />
          )}
        </FormDialog>
      )}
    </AppShell>
  );
}
