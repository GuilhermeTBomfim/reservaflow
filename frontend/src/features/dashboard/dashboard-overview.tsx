import { useQuery } from "@tanstack/react-query";
import {
  CalendarCheck,
  CalendarDays,
  MapPinHouse,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { lazy, Suspense } from "react";
import { Link, Navigate } from "react-router";
import { Card } from "@/components/ui/card";
import { api, responseStatus } from "@/features/auth/session";
import {
  bookingPeriod,
  reservationKey,
  reservationStaleTime,
  type ReservationStatus,
  type Slot,
} from "@/features/reservations/reservation-data";
import { ReservationStatusBadge } from "@/features/reservations/reservation-status";
import type { DailyReservation } from "./reservation-chart";

const ReservationChart = lazy(() => import("./reservation-chart"));

type Metrics = {
  active_resources: number;
  today_reservations: number;
  upcoming_reservations: number;
  active_collaborators: number;
};
type Upcoming = Slot & {
  id: number;
  resource_name: string;
  collaborator_name: string;
  display_status: ReservationStatus;
};
type DashboardData = {
  metrics: Metrics;
  daily_reservations: DailyReservation[];
  upcoming: Upcoming[];
};

const indicators: { key: keyof Metrics; label: string; icon: LucideIcon }[] = [
  { key: "active_resources", label: "Recursos ativos", icon: MapPinHouse },
  { key: "today_reservations", label: "Reservas de hoje", icon: CalendarCheck },
  {
    key: "upcoming_reservations",
    label: "Próximas reservas",
    icon: CalendarDays,
  },
  {
    key: "active_collaborators",
    label: "Colaboradores ativos",
    icon: UsersRound,
  },
];

export function DashboardOverview({ userId }: { userId: number | undefined }) {
  const dashboard = useQuery({
    queryKey: [...reservationKey(userId), "dashboard"],
    queryFn: async ({ signal }) =>
      (await api.get<DashboardData>("/admin/dashboard", { signal })).data,
    staleTime: reservationStaleTime,
  });

  if (responseStatus(dashboard.error) === 403)
    return <Navigate to="/acesso-negado" replace />;
  if (dashboard.isPending) {
    return (
      <div role="status" className="grid gap-3">
        <p className="text-muted-foreground text-sm">Carregando indicadores…</p>
        <div
          aria-hidden="true"
          className="bg-accent h-24 animate-pulse rounded-xl motion-reduce:animate-none"
        />
      </div>
    );
  }
  if (dashboard.isError) {
    return (
      <Card role="alert">
        <p>Não foi possível carregar os indicadores.</p>
        <button
          type="button"
          className="list-button w-fit"
          onClick={() => void dashboard.refetch()}
        >
          Tentar novamente
        </button>
      </Card>
    );
  }

  const { metrics, daily_reservations: days, upcoming } = dashboard.data;
  return (
    <div className="grid min-w-0 gap-4">
      <dl
        className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4"
        aria-label="Indicadores"
      >
        {indicators.map(({ key, label, icon: Icon }) => (
          <div
            key={key}
            className="border-border bg-card grid min-w-0 gap-3 rounded-xl border p-4 shadow-sm"
          >
            <dt className="text-muted-foreground flex items-start gap-2 text-sm font-medium">
              <Icon
                aria-hidden="true"
                className="text-primary mt-0.5 size-4 shrink-0"
              />
              {label}
            </dt>
            <dd className="text-3xl font-semibold tabular-nums">
              {metrics[key].toLocaleString("pt-BR")}
            </dd>
          </div>
        ))}
      </dl>
      <div className="grid min-w-0 gap-4 lg:grid-cols-2">
        <Card
          className="min-w-0 gap-3 p-4 sm:p-5"
          aria-labelledby="dashboard-daily"
        >
          <div>
            <h2 id="dashboard-daily" className="text-base font-semibold">
              Reservas nos últimos 7 dias
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">
              Por data de início em Salvador, Bahia.
            </p>
          </div>
          <Suspense fallback={<p role="status">Carregando gráfico…</p>}>
            <ReservationChart days={days} />
          </Suspense>
        </Card>
        <Card
          className="min-w-0 gap-3 p-4 sm:p-5"
          aria-labelledby="dashboard-upcoming"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="dashboard-upcoming" className="text-base font-semibold">
              Próximas reservas
            </h2>
            <Link
              to="/admin/reservas"
              className="text-primary text-sm font-medium underline"
            >
              Ver reservas
            </Link>
          </div>
          {upcoming.length ? (
            <ul className="divide-border divide-y">
              {upcoming.map((reservation) => (
                <li
                  className="flex flex-wrap items-start justify-between gap-2 py-3 first:pt-1"
                  key={reservation.id}
                >
                  <div className="min-w-0 text-sm break-words">
                    <p className="font-medium">{reservation.resource_name}</p>
                    <p>{reservation.collaborator_name}</p>
                    <p className="text-muted-foreground">
                      {bookingPeriod(reservation)}
                    </p>
                  </div>
                  <ReservationStatusBadge status={reservation.display_status} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground text-sm">
              Nenhuma reserva futura.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
