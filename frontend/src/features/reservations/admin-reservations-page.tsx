import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { DataTable, Pagination } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form-dialog";
import { api, responseStatus, useSession } from "@/features/auth/session";
import { BookingForm } from "./booking-form";
import {
  apiMessage,
  bookingPeriod,
  loadAllOptions,
  positiveInteger,
  reservationEndpoint,
  reservationKey,
  reservationStaleTime,
  type CollaboratorOption,
  type Page,
  type Reservation,
} from "./reservation-data";
import { ReservationStatusBadge } from "./reservation-status";

const pageSize = 20;
type Dialog = { type: "create" } | { type: "cancel"; reservation: Reservation };

export function AdminReservationsPage() {
  const [params, setParams] = useSearchParams();
  const [dialog, setDialog] = useState<Dialog>();
  const [notice, setNotice] = useState("");
  const opener = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const userId = useSession((state) => state.user?.id);
  const client = useQueryClient();
  const selected = positiveInteger(params.get("colaborador"));
  const page = positiveInteger(params.get("page")) ?? 1;
  const key = reservationKey(userId);
  const historyKey = [...key, "history", selected, page];
  const collaborators = useQuery({
    queryKey: ["private", userId, "/admin/collaborators", "booking-options"],
    queryFn: ({ signal }) =>
      loadAllOptions<CollaboratorOption>("/admin/collaborators", signal),
  });
  const history = useQuery({
    enabled: selected !== undefined,
    queryKey: historyKey,
    queryFn: async ({ signal }) =>
      (
        await api.get<Page<Reservation>>(reservationEndpoint, {
          signal,
          params: { user_id: selected, page, page_size: pageSize },
        })
      ).data,
    staleTime: reservationStaleTime,
  });

  function selectCollaborator(id: string) {
    setParams(id ? { colaborador: id } : {});
  }

  function close() {
    setDialog(undefined);
    requestAnimationFrame(() => {
      if (opener.current?.isConnected) opener.current.focus();
      else heading.current?.focus();
    });
  }

  const cancellation = useMutation({
    mutationFn: async (reservationId: number) =>
      (
        await api.post<Reservation>(
          `${reservationEndpoint}/${reservationId}/cancel`,
        )
      ).data,
    onSuccess(reservation) {
      client.setQueriesData<Page<Reservation>>(
        { queryKey: [...key, "history", reservation.user_id] },
        (data) =>
          data && {
            ...data,
            items: data.items.map((item) =>
              item.id === reservation.id ? reservation : item,
            ),
          },
      );
      void client.invalidateQueries({ queryKey: key });
      setNotice("Reserva cancelada.");
      close();
    },
    onError(error) {
      if (responseStatus(error) === 409)
        void client.invalidateQueries({ queryKey: key });
    },
  });

  function open(next: Dialog, target: HTMLElement) {
    opener.current = target;
    setNotice("");
    cancellation.reset();
    setDialog(next);
  }

  if (
    responseStatus(history.error) === 403 ||
    responseStatus(collaborators.error) === 403
  ) {
    return <Navigate to="/acesso-negado" replace />;
  }

  return (
    <AppShell currentPage="Reservas">
      <div className="grid gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1
            ref={heading}
            tabIndex={-1}
            className="text-3xl font-semibold tracking-tight"
          >
            Reservas
          </h1>
          <button
            type="button"
            className="primary-button"
            disabled={collaborators.isPending || collaborators.isError}
            onClick={(event) => open({ type: "create" }, event.currentTarget)}
          >
            <Plus aria-hidden="true" className="size-4" /> Nova reserva
          </button>
        </div>
        {notice && (
          <p role="status" className="text-success text-sm">
            {notice}
          </p>
        )}
        <section
          className="bg-card border-border min-w-0 rounded-xl border"
          aria-label="Histórico de reservas"
        >
          <div className="grid gap-3 p-4">
            <label className="grid max-w-md min-w-0 gap-2 text-sm font-medium">
              Histórico por colaborador
              <select
                className="border-input bg-card min-h-11 min-w-0 rounded-lg border px-3"
                value={selected ?? ""}
                disabled={collaborators.isPending || collaborators.isError}
                onChange={(event) => selectCollaborator(event.target.value)}
              >
                <option value="">Selecione um colaborador</option>
                {selected &&
                  !collaborators.data?.some(({ id }) => id === selected) && (
                    <option value={selected}>Colaborador selecionado</option>
                  )}
                {collaborators.data?.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name} {person.last_name} ({person.email})
                    {person.is_active ? "" : " · Inativo"}
                  </option>
                ))}
              </select>
            </label>
            {collaborators.isPending && (
              <p role="status" className="text-sm">
                Carregando colaboradores…
              </p>
            )}
            {collaborators.isError && (
              <div
                role="alert"
                className="grid justify-items-start gap-2 text-sm"
              >
                <p>Não foi possível carregar os colaboradores.</p>
                <button
                  type="button"
                  className="list-button"
                  onClick={() => void collaborators.refetch()}
                >
                  Tentar novamente
                </button>
              </div>
            )}
            {collaborators.isSuccess && selected === undefined && (
              <p className="text-muted-foreground text-sm">
                {collaborators.data.length
                  ? "Selecione um colaborador para consultar suas reservas."
                  : "Nenhum colaborador cadastrado."}
              </p>
            )}
            {selected !== undefined && history.isPending && (
              <p role="status" className="text-sm">
                Carregando reservas…
              </p>
            )}
            {history.isError && (
              <div
                role="alert"
                className="grid justify-items-start gap-2 text-sm"
              >
                <p>
                  {apiMessage(
                    history.error,
                    "Não foi possível consultar as reservas.",
                  )}
                </p>
                <button
                  type="button"
                  className="list-button"
                  onClick={() => void history.refetch()}
                >
                  Tentar novamente
                </button>
              </div>
            )}
          </div>
          {history.data && (
            <>
              {history.data.items.length ? (
                <DataTable
                  label="Reservas do colaborador"
                  rows={history.data.items}
                  columns={[
                    {
                      label: "Recurso",
                      cell: (item) => (
                        <span className="font-medium">
                          {item.resource_name}
                        </span>
                      ),
                    },
                    {
                      label: "Período",
                      cell: (item) => (
                        <span className="whitespace-nowrap">
                          {bookingPeriod(item)}
                        </span>
                      ),
                    },
                    {
                      label: "Finalidade",
                      cell: (item) => (
                        <span className="block min-w-28 break-words">
                          {item.purpose}
                        </span>
                      ),
                    },
                    {
                      label: "Situação",
                      cell: (item) => (
                        <ReservationStatusBadge status={item.display_status} />
                      ),
                    },
                    {
                      label: "Ações",
                      cell: (item) =>
                        item.can_cancel && (
                          <button
                            type="button"
                            className="list-button text-danger whitespace-nowrap"
                            onClick={(event) =>
                              open(
                                { type: "cancel", reservation: item },
                                event.currentTarget,
                              )
                            }
                          >
                            Cancelar reserva
                          </button>
                        ),
                    },
                  ]}
                />
              ) : (
                <p className="text-muted-foreground border-border border-t px-4 py-6 text-sm">
                  Nenhuma reserva encontrada nesta página.
                </p>
              )}
              {(history.data.total > pageSize || page > 1) && (
                <Pagination
                  page={page}
                  pageSize={pageSize}
                  total={history.data.total}
                  onPage={(next) =>
                    setParams({
                      colaborador: String(selected),
                      page: String(next),
                    })
                  }
                />
              )}
            </>
          )}
        </section>
      </div>
      {dialog?.type === "create" && (
        <BookingForm
          userId={userId}
          selected={selected}
          collaborators={collaborators.data ?? []}
          onClose={close}
          onSaved={(item) => {
            selectCollaborator(String(item.user_id));
            setNotice("Reserva criada.");
            close();
          }}
        />
      )}
      {dialog?.type === "cancel" && (
        <FormDialog
          title="Cancelar reserva"
          description={`${dialog.reservation.resource_name} · ${bookingPeriod(dialog.reservation)}`}
          busy={cancellation.isPending}
          onClose={close}
        >
          <div className="grid gap-4">
            {cancellation.isError && (
              <p role="alert" className="text-danger text-sm">
                {apiMessage(
                  cancellation.error,
                  "Não foi possível cancelar a reserva.",
                )}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="list-button"
                disabled={cancellation.isPending}
                onClick={close}
              >
                Voltar
              </button>
              <button
                type="button"
                className="list-button text-danger"
                disabled={cancellation.isPending}
                onClick={() => cancellation.mutate(dialog.reservation.id)}
              >
                {cancellation.isPending
                  ? "Cancelando…"
                  : "Confirmar cancelamento"}
              </button>
            </div>
          </div>
        </FormDialog>
      )}
    </AppShell>
  );
}
