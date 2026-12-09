import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, CalendarDays, CalendarX, Plus } from "lucide-react";
import { Link } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { MetricCard } from "@/components/ui/metric-card";
import { Card } from "@/components/ui/card";
import { api, useSession } from "@/features/auth/session";
import { catalogPath } from "@/features/catalog/catalog-data";
import {
  ownReservationKey,
  ownReservationsPath,
} from "@/features/reservations/own-reservation-data";
import {
  apiMessage,
  bookingPeriod,
  bookingTimeZone,
  slotTime,
  reservationStaleTime,
  type ReservationStatus,
  type Slot,
} from "@/features/reservations/reservation-data";
import { ReservationStatusBadge } from "@/features/reservations/reservation-status";

type Summary = Slot & {
  id: number;
  resource_name: string;
  display_status: ReservationStatus;
};
type DashboardData = {
  metrics: { upcoming: number; finished: number; canceled: number };
  next_reservation: Summary | null;
  recent: Summary[];
};

const indicators = [
  { key: "upcoming", label: "Próximas reservas", icon: CalendarDays },
  { key: "finished", label: "Reservas concluídas", icon: CalendarCheck },
  { key: "canceled", label: "Reservas canceladas", icon: CalendarX },
] as const;

function ReservationSummary({ reservation }: { reservation: Summary }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="grid min-w-0 max-w-full gap-1">
        <Link
          to={`${ownReservationsPath}/${reservation.id}`}
          className="text-primary font-semibold break-words underline-offset-4 hover:underline"
        >
          {reservation.resource_name}
        </Link>
        <p className="text-muted-foreground text-sm">
          {bookingPeriod(reservation)}
        </p>
      </div>
      <ReservationStatusBadge status={reservation.display_status} />
    </div>
  );
}

const dateBlock = new Intl.DateTimeFormat("pt-BR", {
  timeZone: bookingTimeZone,
  month: "short",
  day: "2-digit",
});

function NextReservation({ reservation }: { reservation: Summary }) {
  const parts = dateBlock.formatToParts(new Date(reservation.start_at));
  const day = parts.find(({ type }) => type === "day")?.value;
  const month = parts.find(({ type }) => type === "month")?.value;
  return (
    <>
      <div className="bg-accent flex flex-wrap items-center gap-3 rounded-xl p-3">
        <div
          className="bg-card text-accent-foreground flex size-14 shrink-0 flex-col items-center justify-center rounded-[9px]"
          aria-label={dateBlock.format(new Date(reservation.start_at))}
        >
          <span className="text-xs font-semibold uppercase">{month}</span>
          <strong className="text-2xl leading-none">{day}</strong>
        </div>
        <div className="min-w-0 flex-1">
          <p className="break-words font-semibold">
            {reservation.resource_name}
          </p>
          <p className="text-muted-foreground text-xs">
            {slotTime(reservation)}
          </p>
        </div>
        <ReservationStatusBadge status={reservation.display_status} />
      </div>
      <Link
        className="list-button w-fit"
        to={`${ownReservationsPath}/${reservation.id}`}
      >
        Ver detalhes
      </Link>
    </>
  );
}

export function CollaboratorDashboard() {
  const userId = useSession((state) => state.user?.id);
  const dashboard = useQuery({
    queryKey: [...ownReservationKey(userId), "dashboard"],
    queryFn: async ({ signal }) =>
      (await api.get<DashboardData>("/dashboard", { signal })).data,
    staleTime: reservationStaleTime,
  });

  return (
    <AppShell currentPage="Meu painel">
      <div className="grid min-w-0 gap-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1>Meu painel</h1>
            <p className="text-muted-foreground mt-1">
              Acompanhe e gerencie suas reservas.
            </p>
          </div>
          <Link className="primary-button" to={catalogPath}>
            <Plus aria-hidden="true" className="size-4" /> Nova reserva
          </Link>
        </div>
        {dashboard.isPending && <p role="status">Carregando indicadores…</p>}
        {dashboard.isError && (
          <Card role="alert">
            <p>
              {apiMessage(
                dashboard.error,
                "Não foi possível carregar os indicadores.",
              )}
            </p>
            <button
              className="list-button w-fit"
              type="button"
              onClick={() => void dashboard.refetch()}
            >
              Tentar novamente
            </button>
          </Card>
        )}
        {dashboard.isSuccess && (
          <>
            <dl
              aria-label="Indicadores de reservas"
              className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
            >
              {indicators.map(({ key, label, icon }) => (
                <MetricCard
                  key={key}
                  label={label}
                  icon={icon}
                  value={dashboard.data.metrics[key]}
                  tone={
                    key === "finished"
                      ? "success"
                      : key === "canceled"
                        ? "neutral"
                        : undefined
                  }
                />
              ))}
            </dl>
            <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
              <Card
                aria-labelledby="next-reservation-title"
                className="min-w-0 gap-4 p-5"
              >
                <h2 id="next-reservation-title" className="font-semibold">
                  Próxima reserva
                </h2>
                {dashboard.data.next_reservation ? (
                  <NextReservation
                    reservation={dashboard.data.next_reservation}
                  />
                ) : (
                  <p className="text-muted-foreground text-sm">
                    Nenhuma reserva futura.
                  </p>
                )}
              </Card>
              <Card
                aria-labelledby="recent-reservations-title"
                className="min-w-0 gap-4 p-5"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="recent-reservations-title" className="font-semibold">
                    Reservas recentes
                  </h2>
                  <Link
                    className="text-primary text-sm font-medium underline"
                    to={ownReservationsPath}
                  >
                    Ver minhas reservas
                  </Link>
                </div>
                {dashboard.data.recent.length ? (
                  <ul className="divide-border min-w-0 divide-y">
                    {dashboard.data.recent.map((reservation) => (
                      <li
                        className="py-3 first:pt-0 last:pb-0"
                        key={reservation.id}
                      >
                        <ReservationSummary reservation={reservation} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground text-sm">
                    Nenhuma reserva recente.
                  </p>
                )}
              </Card>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
