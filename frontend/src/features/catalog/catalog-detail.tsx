import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, MapPin, UsersRound } from "lucide-react";
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "@/components/ui/card";
import { api, useSession } from "@/features/auth/session";
import {
  apiMessage,
  positiveInteger,
} from "@/features/reservations/reservation-data";
import { type Resource } from "@/features/resources/resource-data";
import { catalogEndpoint, catalogKey, catalogPath } from "./catalog-data";
import { CollaboratorBookingForm } from "@/features/reservations/collaborator-booking-form";
import { ownReservationsPath } from "@/features/reservations/own-reservation-data";
import { CatalogResourceImage } from "./catalog-page";

export function CatalogDetail() {
  const { resourceId } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const id = positiveInteger(resourceId ?? null);
  const userId = useSession((state) => state.user?.id);
  const { state } = useLocation();
  const catalogSearch =
    typeof state?.catalogSearch === "string" ? state.catalogSearch : "";
  const resource = useQuery({
    enabled: id !== undefined,
    queryKey: [...catalogKey(userId), "detail", id],
    queryFn: async ({ signal }) =>
      (
        await api.get<Resource>(`${catalogEndpoint}/resources/${id}`, {
          signal,
        })
      ).data,
  });

  return (
    <AppShell currentPage="Detalhe do recurso">
      <div className="grid gap-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1>Detalhe do recurso</h1>
            <p className="text-muted-foreground mt-1">
              Consulte a disponibilidade e faça sua reserva.
            </p>
          </div>
          <Link
            to={{ pathname: catalogPath, search: catalogSearch }}
            className="list-button"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Voltar ao
            catálogo
          </Link>
        </div>
        {id === undefined && (
          <p className="text-2xl font-semibold" role="alert">
            Recurso não encontrado
          </p>
        )}
        {id !== undefined && resource.isPending && (
          <p role="status">Carregando recurso…</p>
        )}
        {resource.isError && (
          <div role="alert" className="grid gap-2">
            <p className="text-2xl font-semibold">
              {apiMessage(
                resource.error,
                "Não foi possível carregar o recurso.",
              )}
            </p>
            <button
              type="button"
              className="text-primary w-fit underline"
              onClick={() => void resource.refetch()}
            >
              Tentar novamente
            </button>
          </div>
        )}
        {resource.isSuccess && (
          <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <Card className="min-w-0 gap-0 overflow-hidden p-0">
              <CatalogResourceImage resource={resource.data} />
              <div className="grid min-w-0 gap-3 p-5">
                <p className="bg-accent text-accent-foreground w-fit rounded-md px-2 py-0.5 text-xs font-semibold break-words">
                  {resource.data.category.name}
                </p>
                <h2 className="break-words">{resource.data.name}</h2>
                <p className="text-muted-foreground flex items-start gap-2 text-sm break-words">
                  <MapPin aria-hidden="true" className="size-4 shrink-0" />
                  <span className="min-w-0">{resource.data.location}</span>
                </p>
                <p className="text-muted-foreground flex items-center gap-2 text-sm">
                  <UsersRound aria-hidden="true" className="size-4 shrink-0" />
                  {resource.data.capacity}{" "}
                  {resource.data.capacity === 1 ? "pessoa" : "pessoas"}
                </p>
                <div className="border-border border-t pt-3">
                  <h3 className="font-semibold">Política de reserva</h3>
                  <p className="text-muted-foreground text-sm">
                    De {resource.data.min_booking_minutes} a{" "}
                    {resource.data.max_booking_minutes} min, com intervalos de{" "}
                    {resource.data.slot_interval_minutes} min.
                  </p>
                </div>
              </div>
            </Card>
            <Card aria-labelledby="availability-title" className="min-w-0">
              <CollaboratorBookingForm
                key={resource.data.id}
                resource={resource.data}
                initialDate={params.get("date") ?? undefined}
                initialDuration={params.get("duration_minutes") ?? undefined}
                onSaved={(item) => {
                  void navigate(`${ownReservationsPath}/${item.id}`, {
                    state: { notice: "Reserva criada." },
                  });
                }}
              />
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
