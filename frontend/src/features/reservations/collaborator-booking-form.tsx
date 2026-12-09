import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { type FormEvent, useId, useState } from "react";
import { DateField, displayDate, parseDate } from "@/components/ui/date-field";
import { TimeSlotGrid } from "./time-slot-grid";
import { z } from "zod";
import { InputField } from "@/components/ui/input-field";
import { api, responseStatus, useSession } from "@/features/auth/session";
import { catalogKey, readSlots } from "@/features/catalog/catalog-data";
import {
  apiMessage,
  bookingDate,
  positiveInteger,
  reservationStaleTime,
  bookingPeriod,
  type Reservation,
  type ResourceOption,
  type Slot,
} from "./reservation-data";
import {
  ownReservationEndpoint,
  refreshOwnReservations,
} from "./own-reservation-data";

function validDuration(resource: ResourceOption, value: string) {
  const minutes = positiveInteger(value);
  return minutes !== undefined &&
    minutes >= resource.min_booking_minutes &&
    minutes <= resource.max_booking_minutes &&
    minutes % resource.slot_interval_minutes === 0
    ? minutes
    : undefined;
}

const purposeSchema = z
  .string()
  .trim()
  .min(1, "Informe a finalidade.")
  .max(1000);

export function CollaboratorBookingForm({
  resource,
  reservation,
  initialDate,
  initialDuration,
  onSaved,
}: {
  resource: ResourceOption;
  reservation?: Reservation;
  initialDate?: string;
  initialDuration?: string;
  onSaved: (reservation: Reservation) => void;
}) {
  const userId = useSession((state) => state.user?.id);
  const client = useQueryClient();
  const [dateInput, setDateInput] = useState(() =>
    displayDate(initialDate ?? bookingDate()),
  );
  const date = parseDate(dateInput);
  const [purpose, setPurpose] = useState("");
  const [purposeError, setPurposeError] = useState("");
  const [slotError, setSlotError] = useState(false);
  const [duration, setDuration] = useState(() =>
    String(
      validDuration(resource, initialDuration ?? "") ??
        resource.min_booking_minutes,
    ),
  );
  const [selected, setSelected] = useState("");
  const today = bookingDate();
  const minutes = validDuration(resource, duration);
  const validDate = date >= today;
  const reservationPath = reservation
    ? `${ownReservationEndpoint}/${reservation.id}`
    : undefined;
  const slots = useQuery({
    enabled: validDate && minutes !== undefined,
    queryKey: [
      ...catalogKey(userId),
      "availability",
      resource.id,
      date,
      minutes,
      reservation?.id,
    ],
    queryFn: async ({ signal }) =>
      reservationPath
        ? (
            await api.get<{ slots: Slot[] }>(
              `${reservationPath}/availability`,
              {
                signal,
                params: { date, duration_minutes: minutes },
              },
            )
          ).data.slots
        : readSlots(resource.id, date, minutes!, signal),
    staleTime: reservationStaleTime,
  });

  const chosen = slots.data?.find((slot) => slot.start_at === selected);
  const mutation = useMutation({
    mutationFn: async ({ slot, purpose }: { slot: Slot; purpose: string }) =>
      reservationPath
        ? (await api.put<Reservation>(reservationPath, slot)).data
        : (
            await api.post<Reservation>(ownReservationEndpoint, {
              resource_id: resource.id,
              purpose,
              ...slot,
            })
          ).data,
    onSuccess(saved) {
      refreshOwnReservations(client, userId, saved);
      onSaved(saved);
    },
    async onError(error) {
      if (responseStatus(error) === 409) {
        setSelected("");
        await refreshOwnReservations(client, userId);
      }
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    if (
      !chosen ||
      !validDate ||
      minutes === undefined ||
      slots.isFetching ||
      slots.isError
    ) {
      setSlotError(true);
      return;
    }
    const parsed = purposeSchema.safeParse(purpose);
    if (!reservation && !parsed.success) {
      setPurposeError(
        parsed.error.issues[0]?.message ?? "Informe a finalidade.",
      );
      document.getElementById(purposeId)?.focus();
      return;
    }
    mutation.mutate({ slot: chosen, purpose: parsed.data ?? "" });
  }

  const purposeId = useId();
  return (
    <form className="grid min-w-0 gap-5" noValidate onSubmit={submit}>
      <fieldset disabled={mutation.isPending} className="grid min-w-0 gap-5">
        <h2
          id="availability-title"
          className="flex items-center gap-2 font-semibold"
        >
          <CalendarDays
            className="text-primary size-5 shrink-0"
            aria-hidden="true"
          />
          {reservation ? "Escolher novo horário" : "Disponibilidade"}
        </h2>
        <div className="grid items-start gap-4 sm:grid-cols-2">
          <DateField
            label="Dia"
            required
            value={dateInput}
            error={
              !validDate
                ? "Informe uma data válida a partir de hoje (dd/mm/aaaa)."
                : undefined
            }
            onChange={(event) => {
              setDateInput(event.target.value);
              setSelected("");
              setSlotError(false);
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
              setSlotError(false);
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
                <TimeSlotGrid
                  slots={slots.data}
                  selected={selected}
                  disabled={slots.isFetching}
                  onSelect={(start) => {
                    setSelected(start);
                    setSlotError(false);
                  }}
                />
              </fieldset>
            )}
          </div>
        )}
        {slotError && (
          <p role="alert" className="text-danger text-sm">
            Selecione um horário disponível.
          </p>
        )}
        {!reservation && (
          <div className="grid gap-2">
            <label htmlFor={purposeId} className="text-sm font-medium">
              Finalidade{" "}
              <span aria-hidden="true" className="text-danger">
                *
              </span>
            </label>
            <textarea
              id={purposeId}
              rows={3}
              maxLength={1000}
              required
              value={purpose}
              aria-invalid={Boolean(purposeError)}
              aria-describedby={purposeError ? `${purposeId}-error` : undefined}
              className="border-input bg-card min-w-0 w-full rounded-lg border p-3 text-sm"
              onChange={(event) => {
                setPurpose(event.target.value);
                setPurposeError("");
              }}
            />
            {purposeError && (
              <p
                id={`${purposeId}-error`}
                role="alert"
                className="text-danger text-sm"
              >
                {purposeError}
              </p>
            )}
          </div>
        )}
        {mutation.isError && (
          <p role="alert" className="text-danger text-sm">
            {apiMessage(mutation.error, "Não foi possível salvar a reserva.")}
          </p>
        )}
        {chosen && (
          <div className="bg-surface-muted border-border grid gap-1 rounded-lg border p-3 text-sm">
            <strong>
              {reservation ? "Comparação de horários" : "Horário selecionado"}
            </strong>
            {reservation && <p>Atual · {bookingPeriod(reservation)}</p>}
            <p>
              {reservation && "Novo · "}
              {bookingPeriod(chosen)}
            </p>
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="submit"
            className="primary-button"
            disabled={!chosen || slots.isFetching || slots.isError}
          >
            {mutation.isPending
              ? "Salvando…"
              : reservation
                ? "Confirmar reagendamento"
                : "Reservar"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
