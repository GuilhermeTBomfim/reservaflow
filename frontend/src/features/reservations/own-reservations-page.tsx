import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus } from "lucide-react";
import { useRef, useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "@/components/ui/card";
import { DataTable, Pagination } from "@/components/ui/data-table";
import { FormDialog } from "@/components/ui/form-dialog";
import { api, responseStatus, useSession } from "@/features/auth/session";
import {
  catalogEndpoint,
  catalogKey,
  catalogPath,
} from "@/features/catalog/catalog-data";
import { CollaboratorBookingForm } from "./collaborator-booking-form";
import {
  ownReservationEndpoint,
  ownReservationKey,
  ownReservationsPath,
  refreshOwnReservations,
} from "./own-reservation-data";
import {
  apiMessage,
  bookingDate,
  bookingPeriod,
  positiveInteger,
  reservationStaleTime,
  type Page,
  type Reservation,
  type ResourceOption,
} from "./reservation-data";
import { ReservationStatusBadge } from "./reservation-status";

const pageSize = 20;

export function OwnReservationsPage() {
  const userId = useSession((state) => state.user?.id);
  const [params, setParams] = useSearchParams();
  const page = positiveInteger(params.get("page")) ?? 1;
  const reservations = useQuery({
    queryKey: [...ownReservationKey(userId), "list", page],
    queryFn: async ({ signal }) =>
      (
        await api.get<Page<Reservation>>(ownReservationEndpoint, {
          signal,
          params: { page, page_size: pageSize },
        })
      ).data,
    staleTime: reservationStaleTime,
  });

  return (
    <AppShell currentPage="Minhas reservas">
      <div className="grid gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">
            Minhas reservas
          </h1>
          <Link to={catalogPath} className="primary-button">
            <Plus className="size-4" aria-hidden="true" /> Nova reserva
          </Link>
        </div>
        {reservations.isPending && <p role="status">Carregando reservas…</p>}
        {reservations.isError && (
          <div role="alert" className="grid justify-items-start gap-2">
            <p className="text-danger">
              {apiMessage(
                reservations.error,
                "Não foi possível consultar as reservas.",
              )}
            </p>
            <button
              type="button"
              className="list-button"
              onClick={() => void reservations.refetch()}
            >
              Tentar novamente
            </button>
          </div>
        )}
        {reservations.isSuccess && (
          <Card className="min-w-0 overflow-hidden p-0">
            {reservations.data.items.length > 0 ? (
              <DataTable
                label="Minhas reservas"
                rows={reservations.data.items}
                columns={[
                  {
                    label: "Recurso",
                    cell: (item) => (
                      <Link
                        className="text-primary whitespace-nowrap font-medium underline"
                        to={`${ownReservationsPath}/${item.id}`}
                      >
                        {item.resource_name}
                      </Link>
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
                ]}
              />
            ) : (
              <p className="text-muted-foreground p-5 text-sm">
                {page > 1
                  ? "Nenhuma reserva nesta página."
                  : "Você ainda não fez reservas."}
              </p>
            )}
            {(page > 1 || reservations.data.total > pageSize) && (
              <Pagination
                page={page}
                pageSize={pageSize}
                total={reservations.data.total}
                onPage={(next) =>
                  setParams(next > 1 ? { page: String(next) } : {})
                }
              />
            )}
          </Card>
        )}
      </div>
    </AppShell>
  );
}

export function OwnReservationDetail() {
  const { reservationId } = useParams();
  const id = positiveInteger(reservationId ?? null);
  const userId = useSession((state) => state.user?.id);
  const client = useQueryClient();
  const { state } = useLocation();
  const [notice, setNotice] = useState(() =>
    typeof state?.notice === "string" ? state.notice : "",
  );
  const [editor, setEditor] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const editButton = useRef<HTMLButtonElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const detail = useQuery({
    enabled: id !== undefined,
    queryKey: [...ownReservationKey(userId), "detail", id],
    queryFn: async ({ signal }) =>
      (
        await api.get<Reservation>(`${ownReservationEndpoint}/${id}`, {
          signal,
        })
      ).data,
    staleTime: reservationStaleTime,
  });
  const item = detail.data;
  const resource = useQuery({
    enabled: editor && Boolean(item?.can_cancel),
    queryKey: [...catalogKey(userId), "detail", item?.resource_id],
    queryFn: async ({ signal }) =>
      (
        await api.get<ResourceOption>(
          `${catalogEndpoint}/resources/${item?.resource_id}`,
          { signal },
        )
      ).data,
  });

  function closeCancel() {
    setCancelOpen(false);
    requestAnimationFrame(() => {
      if (cancelButton.current) cancelButton.current.focus();
      else heading.current?.focus();
    });
  }

  function closeEditor() {
    setEditor(false);
    requestAnimationFrame(() => editButton.current?.focus());
  }

  const cancellation = useMutation({
    mutationFn: async (reservationId: number) =>
      (
        await api.post<Reservation>(
          `${ownReservationEndpoint}/${reservationId}/cancel`,
        )
      ).data,
    onSuccess(saved) {
      void refreshOwnReservations(client, userId, saved);
      setEditor(false);
      setNotice("Reserva cancelada.");
      closeCancel();
    },
    async onError(error) {
      if (responseStatus(error) === 409)
        await refreshOwnReservations(client, userId);
    },
  });

  return (
    <AppShell currentPage="Detalhe da reserva">
      <div className="grid gap-5">
        <Link
          className="text-primary inline-flex min-h-11 w-fit items-center gap-2 text-sm font-semibold hover:underline"
          to={ownReservationsPath}
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Voltar às minhas
          reservas
        </Link>
        <h1
          ref={heading}
          tabIndex={-1}
          className="text-3xl font-semibold tracking-tight"
        >
          Detalhe da reserva
        </h1>
        {notice && (
          <p role="status" className="text-success text-sm">
            {notice}
          </p>
        )}
        {id === undefined && <p role="alert">Reserva não encontrada.</p>}
        {id !== undefined && detail.isPending && (
          <p role="status">Carregando reserva…</p>
        )}
        {detail.isError && (
          <div role="alert" className="grid justify-items-start gap-2">
            <p className="text-danger">
              {apiMessage(
                detail.error,
                "Não foi possível consultar a reserva.",
              )}
            </p>
            {responseStatus(detail.error) !== 404 && (
              <button
                type="button"
                className="list-button"
                onClick={() => void detail.refetch()}
              >
                Tentar novamente
              </button>
            )}
          </div>
        )}
        {item && detail.isSuccess && (
          <Card className="min-w-0">
            <div className="flex flex-wrap items-start gap-3">
              <h2 className="text-xl font-semibold break-words min-w-0 max-w-full">
                {item.resource_name}
              </h2>
              <ReservationStatusBadge status={item.display_status} />
            </div>
            <dl className="grid min-w-0 gap-3 text-sm">
              <div>
                <dt className="text-muted-foreground">Período · Bahia</dt>
                <dd>{bookingPeriod(item)}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Finalidade</dt>
                <dd className="break-words whitespace-pre-line">
                  {item.purpose}
                </dd>
              </div>
            </dl>
            {item.can_cancel && (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  ref={editButton}
                  aria-expanded={editor}
                  className="primary-button"
                  onClick={() => {
                    setNotice("");
                    setEditor(!editor);
                  }}
                >
                  Reagendar
                </button>
                <button
                  type="button"
                  ref={cancelButton}
                  className="list-button text-danger"
                  onClick={() => {
                    setNotice("");
                    cancellation.reset();
                    setCancelOpen(true);
                  }}
                >
                  Cancelar reserva
                </button>
              </div>
            )}
          </Card>
        )}
        {editor && item && (
          <Card className="min-w-0">
            {item.can_cancel ? (
              <>
                {resource.isPending && (
                  <p role="status">Carregando disponibilidade…</p>
                )}
                {resource.isError && (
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
                {resource.isSuccess && (
                  <CollaboratorBookingForm
                    key={item.id}
                    reservation={item}
                    resource={resource.data}
                    initialDate={bookingDate(new Date(item.start_at))}
                    initialDuration={String(
                      (Date.parse(item.end_at) - Date.parse(item.start_at)) /
                        60_000,
                    )}
                    onSaved={() => {
                      setNotice("Reserva reagendada.");
                      closeEditor();
                    }}
                    onCancel={closeEditor}
                  />
                )}
              </>
            ) : (
              <p role="alert">
                A reserva só pode ser reagendada antes do início.
              </p>
            )}
          </Card>
        )}
      </div>
      {cancelOpen && item && (
        <FormDialog
          title="Cancelar reserva"
          description={`Confirme o cancelamento de ${item.resource_name}, ${bookingPeriod(item)}.`}
          busy={cancellation.isPending}
          onClose={closeCancel}
        >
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
              onClick={closeCancel}
              disabled={cancellation.isPending}
            >
              Voltar
            </button>
            <button
              type="button"
              className="primary-button"
              disabled={cancellation.isPending || !item.can_cancel}
              onClick={() => cancellation.mutate(item.id)}
            >
              {cancellation.isPending
                ? "Cancelando…"
                : "Confirmar cancelamento"}
            </button>
          </div>
        </FormDialog>
      )}
    </AppShell>
  );
}
