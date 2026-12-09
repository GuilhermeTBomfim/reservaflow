import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, CalendarDays, MapPin, UsersRound } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useParams, useSearchParams } from "react-router";
import { z } from "zod";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "@/components/ui/card";
import { InputField } from "@/components/ui/input-field";
import { api, useSession } from "@/features/auth/session";
import {
  apiMessage,
  bookingDate,
  positiveInteger,
  reservationStaleTime,
  slotTime,
} from "@/features/reservations/reservation-data";
import { type Resource } from "@/features/resources/resource-data";
import {
  catalogEndpoint,
  catalogKey,
  catalogPath,
  readSlots,
} from "./catalog-data";
import { CatalogResourceImage } from "./catalog-page";

function validDuration(resource: Resource, value: string) {
  const minutes = positiveInteger(value);
  return minutes !== undefined &&
    minutes >= resource.min_booking_minutes &&
    minutes <= resource.max_booking_minutes &&
    minutes % resource.slot_interval_minutes === 0
    ? minutes
    : undefined;
}

function AvailabilityPicker({ resource }: { resource: Resource }) {
  const userId = useSession((state) => state.user?.id);
  const [params] = useSearchParams();
  const [date, setDate] = useState(() => params.get("date") ?? bookingDate());
  const [duration, setDuration] = useState(() =>
    String(
      validDuration(resource, params.get("duration_minutes") ?? "") ??
        resource.min_booking_minutes,
    ),
  );
  const [selected, setSelected] = useState("");
  const today = bookingDate();
  const minutes = validDuration(resource, duration);
  const validDate = z.iso.date().safeParse(date).success && date >= today;
  const slots = useQuery({
    enabled: validDate && minutes !== undefined,
    queryKey: [
      ...catalogKey(userId),
      "availability",
      resource.id,
      date,
      minutes,
    ],
    queryFn: ({ signal }) => readSlots(resource.id, date, minutes!, signal),
    staleTime: reservationStaleTime,
  });

  return (
    <Card aria-labelledby="availability-title" className="min-w-0">
      <h2
        id="availability-title"
        className="flex items-center gap-2 font-semibold"
      >
        <CalendarDays
          className="text-primary size-5 shrink-0"
          aria-hidden="true"
        />
        Disponibilidade
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <InputField
          type="date"
          label="Dia"
          required
          min={today}
          value={date}
          error={!validDate ? "Escolha hoje ou uma data futura." : undefined}
          onChange={(event) => {
            setDate(event.target.value);
            setSelected("");
          }}
        />
        <InputField
          type="number"
          label="Duração (minutos)"
          required
          min={resource.min_booking_minutes}
          max={resource.max_booking_minutes}
          step={resource.slot_interval_minutes}
          value={duration}
          hint={`De ${resource.min_booking_minutes} a ${resource.max_booking_minutes} min, em passos de ${resource.slot_interval_minutes} min.`}
          error={
            minutes === undefined
              ? "Informe uma duração permitida para este recurso."
              : undefined
          }
          onChange={(event) => {
            setDuration(event.target.value);
            setSelected("");
          }}
        />
      </div>
      {validDate && minutes !== undefined && (
        <div aria-busy={slots.isFetching} className="grid gap-3">
          {slots.isPending && <p role="status">Carregando horários…</p>}
          {slots.isError && (
            <div role="alert" className="grid gap-2">
              <p className="text-danger">
                {apiMessage(
                  slots.error,
                  "Não foi possível carregar os horários.",
                )}
              </p>
              <button
                type="button"
                className="text-primary w-fit underline"
                onClick={() => void slots.refetch()}
              >
                Tentar novamente
              </button>
            </div>
          )}
          {slots.isSuccess && slots.data.length === 0 && (
            <p role="status" className="text-muted-foreground">
              Não há horários disponíveis para este dia e duração.
            </p>
          )}
          {slots.isSuccess && slots.data.length > 0 && (
            <fieldset className="min-w-0">
              <legend className="mb-3 text-sm font-medium">
                Horários disponíveis · Bahia
              </legend>
              <div className="flex flex-wrap gap-2">
                {slots.data.map((slot) => (
                  <label key={slot.start_at} className="cursor-pointer">
                    <input
                      className="peer sr-only"
                      type="radio"
                      name="slot"
                      checked={selected === slot.start_at}
                      value={slot.start_at}
                      onChange={() => setSelected(slot.start_at)}
                    />
                    <span className="border-input hover:bg-accent peer-checked:border-primary peer-checked:bg-accent peer-checked:text-accent-foreground peer-checked:font-semibold peer-focus-visible:outline-primary inline-flex min-h-11 items-center rounded-lg border px-3 text-sm peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2">
                      {slotTime(slot)}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </div>
      )}
    </Card>
  );
}

export function CatalogDetail() {
  const { resourceId } = useParams();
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
        <Link
          to={{ pathname: catalogPath, search: catalogSearch }}
          className="text-primary inline-flex min-h-11 w-fit items-center gap-2 rounded text-sm font-semibold hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" /> Voltar ao catálogo
        </Link>
        {id === undefined && (
          <h1 className="text-2xl font-semibold">Recurso não encontrado</h1>
        )}
        {id !== undefined && resource.isPending && (
          <p role="status">Carregando recurso…</p>
        )}
        {resource.isError && (
          <div role="alert" className="grid gap-2">
            <h1 className="text-2xl font-semibold">
              {apiMessage(
                resource.error,
                "Não foi possível carregar o recurso.",
              )}
            </h1>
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
                <p className="text-primary text-sm font-medium break-words">
                  {resource.data.category.name}
                </p>
                <h1 className="text-3xl font-semibold tracking-tight break-words">
                  {resource.data.name}
                </h1>
                <p className="text-muted-foreground flex items-start gap-2 text-sm break-words">
                  <MapPin aria-hidden="true" className="size-4 shrink-0" />
                  <span className="min-w-0">{resource.data.location}</span>
                </p>
                <p className="text-muted-foreground flex items-center gap-2 text-sm">
                  <UsersRound aria-hidden="true" className="size-4 shrink-0" />
                  {resource.data.capacity}{" "}
                  {resource.data.capacity === 1 ? "pessoa" : "pessoas"}
                </p>
              </div>
            </Card>
            <AvailabilityPicker
              key={resource.data.id}
              resource={resource.data}
            />
          </div>
        )}
      </div>
    </AppShell>
  );
}
