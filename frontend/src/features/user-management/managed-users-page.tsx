import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { DataTable, Pagination } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form-dialog";
import { InputField } from "@/components/ui/input-field";
import {
  api,
  responseStatus,
  useSession,
  type SessionUser,
} from "@/features/auth/session";
import {
  collaboratorOptionsKey,
  reservationKey,
} from "@/features/reservations/reservation-data";
import { ManagedUserForm, type ManagedUserFields } from "./managed-user-form";

type ManagedUser = SessionUser & { is_active: boolean };
type ManagedUserList = { items: ManagedUser[]; total: number };
type Action =
  { type: "create" } | { type: "edit" | "deactivate"; user: ManagedUser };
type Change = { action: Action; values?: ManagedUserFields };

const accountTypes = {
  administrator: {
    endpoint: "/admin/administrators",
    singular: "administrador",
    title: "Administradores",
  },
  collaborator: {
    endpoint: "/admin/collaborators",
    singular: "colaborador",
    title: "Colaboradores",
  },
};
const pageSize = 20;

async function saveManagedUser(endpoint: string, { action, values }: Change) {
  if (action.type === "deactivate") {
    return (
      await api.post<ManagedUser>(`${endpoint}/${action.user.id}/deactivate`)
    ).data;
  }
  if (!values) throw new Error("Dados da conta ausentes.");
  const { password, ...identity } = values;
  const response =
    action.type === "create"
      ? await api.post<ManagedUser>(endpoint, { ...identity, password })
      : await api.put<ManagedUser>(`${endpoint}/${action.user.id}`, identity);
  return response.data;
}

export function ManagedUsersPage({
  type,
}: {
  type: keyof typeof accountTypes;
}) {
  const { endpoint, singular, title } = accountTypes[type];
  const plural = title.toLowerCase();
  const accountLabel = singular[0].toUpperCase() + singular.slice(1);
  const [params, setParams] = useSearchParams();
  const [action, setAction] = useState<Action>();
  const [message, setMessage] = useState("");
  const opener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const userId = useSession((state) => state.user?.id);
  const client = useQueryClient();
  const key = ["private", userId, endpoint];
  const search = (params.get("search") ?? "").slice(0, 255);
  const status = params.get("status");
  const pageParam = Number(params.get("page"));
  const page =
    Number.isInteger(pageParam) && pageParam >= 1 && pageParam <= 2_147_483_647
      ? pageParam
      : 1;
  const users = useQuery({
    queryKey: [...key, search, status, page],
    queryFn: async ({ signal }) =>
      (
        await api.get<ManagedUserList>(endpoint, {
          signal,
          params: {
            search,
            active:
              status === "active"
                ? true
                : status === "inactive"
                  ? false
                  : undefined,
            page,
            page_size: pageSize,
          },
        })
      ).data,
  });

  function closeDialog() {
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
    mutationFn: (change: Change) => saveManagedUser(endpoint, change),
    onSuccess(updated, { action: completed }) {
      client.setQueriesData<ManagedUserList>(
        { queryKey: key },
        (list) =>
          list && {
            ...list,
            items: list.items.map((item) =>
              item.id === updated.id ? updated : item,
            ),
          },
      );
      void client.invalidateQueries({ queryKey: key });
      if (endpoint === "/admin/collaborators") {
        void client.invalidateQueries({
          queryKey: collaboratorOptionsKey(userId),
        });
        void client.invalidateQueries({
          queryKey: [...reservationKey(userId), "dashboard"],
        });
      }
      setMessage(
        completed.type === "deactivate"
          ? `${accountLabel} desativado.`
          : completed.type === "create"
            ? `${accountLabel} cadastrado.`
            : `${accountLabel} atualizado.`,
      );
      closeDialog();
    },
  });

  function openDialog(next: Action, source: HTMLElement) {
    opener.current = source;
    mutation.reset();
    setMessage("");
    setAction(next);
  }

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const query = String(data.get("search") ?? "").trim();
    const state = String(data.get("status") ?? "");
    const next = new URLSearchParams();
    if (query) next.set("search", query);
    if (state) next.set("status", state);
    setParams(next);
  }

  function goToPage(next: number) {
    const updated = new URLSearchParams(params);
    if (next > 1) updated.set("page", String(next));
    else updated.delete("page");
    setParams(updated);
  }

  if (responseStatus(users.error) === 403) {
    return <Navigate to="/acesso-negado" replace />;
  }

  const error = mutation.isError
    ? responseStatus(mutation.error) === 409
      ? "Já existe uma conta com esse e-mail."
      : "Não foi possível salvar. Verifique os dados e tente novamente."
    : undefined;
  const result = users.data;

  return (
    <AppShell currentPage={title}>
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
            {title}
          </h1>
          <button
            type="button"
            className="primary-button"
            onClick={(event) =>
              openDialog({ type: "create" }, event.currentTarget)
            }
          >
            <Plus aria-hidden="true" className="size-4" /> Novo {singular}
          </button>
        </div>
        <section
          className="bg-card border-border min-w-0 rounded-xl border"
          aria-label={`Lista de ${plural}`}
        >
          <form
            key={JSON.stringify([search, status])}
            onSubmit={filter}
            className="flex flex-wrap items-end gap-3 p-4"
          >
            <div className="min-w-0 flex-[1_1_14rem]">
              <InputField
                label="Buscar por nome ou e-mail"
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
                <option value="">Todos</option>
                <option value="active">Ativos</option>
                <option value="inactive">Inativos</option>
              </select>
            </label>
            <button className="list-button min-h-11" type="submit">
              Aplicar filtros
            </button>
          </form>
          {users.isPending && (
            <div role="status" className="px-4 pb-4">
              <p>Carregando {plural}…</p>
              <div
                aria-hidden="true"
                className="bg-accent mt-3 h-12 animate-pulse rounded-lg motion-reduce:animate-none"
              />
            </div>
          )}
          {users.isError && (
            <div
              role="alert"
              className="grid justify-items-start gap-2 px-4 pb-4"
            >
              <p>Não foi possível carregar os {plural}.</p>
              <button
                className="list-button"
                type="button"
                onClick={() => void users.refetch()}
              >
                Tentar novamente
              </button>
            </div>
          )}
          {result && (
            <>
              {result.items.length ? (
                <DataTable
                  label={`${title} cadastrados`}
                  rows={result.items}
                  columns={[
                    {
                      label: "Nome",
                      cell: (row) => (
                        <span className="font-medium">
                          {row.name} {row.last_name}
                        </span>
                      ),
                    },
                    { label: "E-mail", cell: (row) => row.email },
                    {
                      label: "Situação",
                      cell: (row) => (
                        <span
                          className={
                            row.is_active
                              ? "text-success"
                              : "text-muted-foreground"
                          }
                        >
                          {row.is_active ? "Ativo" : "Inativo"}
                        </span>
                      ),
                    },
                    {
                      label: "Ações",
                      cell: (row) => (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            className="list-button"
                            aria-label={`Editar ${row.name} ${row.last_name}`}
                            onClick={(event) =>
                              openDialog(
                                { type: "edit", user: row },
                                event.currentTarget,
                              )
                            }
                          >
                            Editar
                          </button>
                          {row.is_active && (
                            <button
                              type="button"
                              className="list-button text-danger"
                              aria-label={`Desativar ${row.name} ${row.last_name}`}
                              onClick={(event) =>
                                openDialog(
                                  { type: "deactivate", user: row },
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
                  Nenhum {singular} encontrado nesta página.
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
        {message && (
          <p role="status" className="text-success text-sm">
            {message}
          </p>
        )}
      </div>
      {action && (
        <FormDialog
          busy={mutation.isPending}
          onClose={closeDialog}
          title={
            action.type === "create"
              ? `Novo ${singular}`
              : action.type === "edit"
                ? `Editar ${singular}`
                : `Desativar ${singular}`
          }
          description={
            action.type === "deactivate"
              ? `${action.user.name} ${action.user.last_name} perderá o acesso ao ReservaFlow.`
              : "Preencha os dados da conta."
          }
        >
          {action.type === "deactivate" ? (
            <div className="grid gap-4">
              {error && (
                <p className="text-danger text-sm" role="alert">
                  {error}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  className="list-button"
                  disabled={mutation.isPending}
                  onClick={closeDialog}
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
            <ManagedUserForm
              user={action.type === "edit" ? action.user : undefined}
              busy={mutation.isPending}
              error={error}
              onCancel={closeDialog}
              onSubmit={(values) => mutation.mutate({ action, values })}
            />
          )}
        </FormDialog>
      )}
    </AppShell>
  );
}
