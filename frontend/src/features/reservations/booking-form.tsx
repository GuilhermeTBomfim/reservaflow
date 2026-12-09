import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { DateField, displayDate, parseDate } from "@/components/ui/date-field";
import { TimeSlotGrid } from "./time-slot-grid";
import { FormDialog } from "@/components/ui/form-dialog";
import { InputField } from "@/components/ui/input-field";
import { api, responseStatus } from "@/features/auth/session";
import {
  apiMessage,
  bookingDate,
  loadAllOptions,
  positiveInteger,
  reservationEndpoint,
  reservationKey,
  reservationStaleTime,
  type CollaboratorOption,
  type Reservation,
  type ResourceOption,
  type Slot,
} from "./reservation-data";

const selectClass =
  "border-input bg-card min-h-11 min-w-0 w-full rounded-lg border px-3 text-sm";
const formSchema = z.object({
  user_id: z.string().min(1, "Selecione um colaborador ativo."),
  purpose: z
    .string()
    .trim()
    .min(1, "Informe a finalidade.")
    .max(1000, "Use até 1.000 caracteres."),
});
type Fields = z.infer<typeof formSchema>;

export function BookingForm({
  userId,
  selected,
  collaborators,
  onClose,
  onSaved,
}: {
  userId: number | undefined;
  selected: number | undefined;
  collaborators: CollaboratorOption[];
  onClose: () => void;
  onSaved: (reservation: Reservation) => void;
}) {
  const client = useQueryClient();
  const active = collaborators.filter((person) => person.is_active);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Fields>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      user_id: active.some((person) => person.id === selected)
        ? String(selected)
        : "",
      purpose: "",
    },
  });
  const [resourceId, setResourceId] = useState<number>();
  const [dateInput, setDateInput] = useState(() => displayDate(bookingDate()));
  const date = parseDate(dateInput);
  const [person, purpose] = useWatch({ control, name: ["user_id", "purpose"] });
  const [durationInput, setDurationInput] = useState("");
  const [start, setStart] = useState<string>();
  const [slotError, setSlotError] = useState(false);
  const [conflict, setConflict] = useState(false);

  const resources = useQuery({
    queryKey: ["private", userId, "resources", "booking-options"],
    queryFn: ({ signal }) =>
      loadAllOptions<ResourceOption>("/admin/resources", signal, true),
  });
  const resource = resources.data?.find((option) => option.id === resourceId);
  const duration = positiveInteger(durationInput);
  const validDuration =
    resource &&
    duration !== undefined &&
    duration >= resource.min_booking_minutes &&
    duration <= resource.max_booking_minutes &&
    duration % resource.slot_interval_minutes === 0;
  const today = bookingDate();
  const canQuery = Boolean(resource && date && date >= today && validDuration);
  const key = reservationKey(userId);
  const availability = useQuery({
    enabled: canQuery,
    queryKey: [...key, "availability", resourceId, date, duration],
    queryFn: async ({ signal }) =>
      (
        await api.get<{ slots: Slot[] }>(
          `${reservationEndpoint}/availability`,
          {
            signal,
            params: {
              resource_id: resourceId,
              date,
              duration_minutes: duration,
            },
          },
        )
      ).data,
    staleTime: reservationStaleTime,
  });
  const slots = availability.data?.slots ?? [];
  const chosen = slots.find((slot) => slot.start_at === start);

  const mutation = useMutation({
    mutationFn: async (booking: Fields & { resource_id: number; slot: Slot }) =>
      (
        await api.post<Reservation>(reservationEndpoint, {
          user_id: Number(booking.user_id),
          resource_id: booking.resource_id,
          purpose: booking.purpose,
          ...booking.slot,
        })
      ).data,
    async onError(error) {
      const status = responseStatus(error);
      if (status === 409 || status === 422) {
        setConflict(status === 409);
        setStart(undefined);
        await Promise.all([
          client.invalidateQueries({
            queryKey: [...key, "availability", resourceId],
          }),
          client.invalidateQueries({
            queryKey: ["private", userId, "resources", "booking-options"],
          }),
        ]);
      }
    },
    onSuccess(reservation) {
      void client.invalidateQueries({ queryKey: key });
      onSaved(reservation);
    },
  });

  function clearSelection() {
    setStart(undefined);
    setSlotError(false);
    setConflict(false);
    mutation.reset();
  }

  const busy = mutation.isPending;
  const formId = useId();
  return (
    <FormDialog
      title="Nova reserva"
      description="Escolha o colaborador, o recurso e um horário disponível."
      busy={busy}
      onClose={onClose}
      className="w-[min(760px,calc(100%-2rem))]"
      footer={
        <>
          <button
            type="button"
            className="list-button"
            disabled={busy}
            onClick={onClose}
          >
            Cancelar
          </button>
          <button
            type="submit"
            form={formId}
            className="primary-button"
            disabled={
              busy ||
              availability.isFetching ||
              !canQuery ||
              !chosen ||
              availability.isError ||
              !active.some(({ id }) => String(id) === person) ||
              !formSchema.shape.purpose.safeParse(purpose).success
            }
          >
            {busy ? "Salvando…" : "Criar reserva"}
          </button>
        </>
      }
    >
      <form
        id={formId}
        className="grid gap-4"
        noValidate
        onSubmit={handleSubmit((values) => {
          if (
            !resource ||
            !chosen ||
            !canQuery ||
            availability.isFetching ||
            availability.isError
          ) {
            setSlotError(true);
            return;
          }
          mutation.mutate({
            ...values,
            resource_id: resource.id,
            slot: chosen,
          });
        })}
      >
        <fieldset
          disabled={busy}
          className="grid min-w-0 items-start gap-4 sm:grid-cols-2"
        >
          <label className="grid min-w-0 gap-2 text-sm font-medium">
            <span>
              Colaborador{" "}
              <span aria-hidden="true" className="text-danger">
                *
              </span>
            </span>
            <select
              className={selectClass}
              required
              aria-describedby={
                errors.user_id ? "booking-person-error" : undefined
              }
              aria-invalid={Boolean(errors.user_id)}
              {...register("user_id")}
            >
              <option value="">Selecione</option>
              {active.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.name} {person.last_name} ({person.email})
                </option>
              ))}
            </select>
            {errors.user_id && (
              <span id="booking-person-error" className="text-danger">
                {errors.user_id.message}
              </span>
            )}
          </label>
          <label className="grid min-w-0 gap-2 text-sm font-medium">
            <span>
              Recurso{" "}
              <span aria-hidden="true" className="text-danger">
                *
              </span>
            </span>
            <select
              className={selectClass}
              required
              disabled={resources.isPending || resources.isError}
              value={resourceId ?? ""}
              onChange={(event) => {
                const next = positiveInteger(event.target.value);
                setResourceId(next);
                const option = resources.data?.find((item) => item.id === next);
                setDurationInput(
                  option ? String(option.min_booking_minutes) : "",
                );
                clearSelection();
              }}
            >
              <option value="">Selecione</option>
              {resources.data?.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name} · {option.location}
                </option>
              ))}
            </select>
          </label>
          {active.length === 0 && (
            <p className="text-muted-foreground text-sm sm:col-span-2">
              Cadastre um colaborador ativo para fazer uma reserva.
            </p>
          )}
          {resources.isPending && (
            <p role="status" className="text-sm sm:col-span-2">
              Carregando recursos…
            </p>
          )}
          {resources.isSuccess && resources.data.length === 0 && (
            <p className="text-muted-foreground text-sm sm:col-span-2">
              Cadastre um recurso ativo para fazer uma reserva.
            </p>
          )}
          {resources.isError && (
            <div
              role="alert"
              className="grid justify-items-start gap-2 text-sm sm:col-span-2"
            >
              <p>Não foi possível carregar os recursos.</p>
              <button
                type="button"
                className="list-button"
                onClick={() => void resources.refetch()}
              >
                Tentar novamente
              </button>
            </div>
          )}
          <DateField
            label="Data"
            required
            value={dateInput}
            onChange={(event) => {
              setDateInput(event.target.value);
              clearSelection();
            }}
            error={
              dateInput && (!date || date < today)
                ? "Informe uma data válida a partir de hoje (dd/mm/aaaa)."
                : undefined
            }
          />
          <InputField
            label="Duração (min)"
            type="number"
            required
            disabled={!resource}
            value={durationInput}
            min={resource?.min_booking_minutes}
            max={resource?.max_booking_minutes}
            step={resource?.slot_interval_minutes}
            onChange={(event) => {
              setDurationInput(event.target.value);
              clearSelection();
            }}
            hint={
              resource
                ? `${resource.min_booking_minutes} a ${resource.max_booking_minutes} min, em passos de ${resource.slot_interval_minutes}.`
                : undefined
            }
            error={
              resource && !validDuration
                ? "Informe uma duração válida para este recurso."
                : undefined
            }
          />
        </fieldset>

        <fieldset
          className="border-border grid min-w-0 gap-2 border-t pt-3"
          disabled={busy || availability.isFetching}
        >
          <legend className="text-sm font-semibold">
            Horários disponíveis{" "}
            <span className="text-danger" aria-hidden="true">
              *
            </span>
          </legend>
          <p className="text-muted-foreground text-sm">
            Horário de Salvador, Bahia.
          </p>
          {conflict && (
            <p role="alert" className="text-danger text-sm">
              Esse horário acabou de ser ocupado. Escolha outro horário
              disponível.
            </p>
          )}
          {!canQuery && (
            <p className="text-muted-foreground text-sm">
              Selecione um recurso, uma data e uma duração para consultar os
              horários.
            </p>
          )}
          {canQuery && availability.isFetching && (
            <p role="status" className="text-sm">
              Atualizando horários…
            </p>
          )}
          {canQuery && availability.isError && (
            <div
              role="alert"
              className="grid justify-items-start gap-2 text-sm"
            >
              <p>
                {apiMessage(
                  availability.error,
                  "Não foi possível consultar os horários.",
                )}
              </p>
              <button
                type="button"
                className="list-button"
                onClick={() => void availability.refetch()}
              >
                Atualizar horários
              </button>
            </div>
          )}
          {canQuery &&
            !availability.isFetching &&
            availability.isSuccess &&
            slots.length === 0 && (
              <p className="text-muted-foreground text-sm">
                Nenhum horário disponível para a data e a duração escolhidas.
              </p>
            )}
          {canQuery && availability.isSuccess && slots.length > 0 && (
            <TimeSlotGrid
              slots={slots}
              selected={start}
              disabled={availability.isFetching || busy}
              onSelect={(value) => {
                setStart(value);
                setSlotError(false);
                setConflict(false);
                mutation.reset();
              }}
            />
          )}
          {slotError && (
            <p className="text-danger text-sm" role="alert">
              Selecione um horário disponível.
            </p>
          )}
        </fieldset>

        <label className="grid gap-2 text-sm font-medium">
          <span>
            Finalidade{" "}
            <span aria-hidden="true" className="text-danger">
              *
            </span>
          </span>
          <textarea
            className="border-input bg-card min-h-20 rounded-lg border p-3 text-sm"
            required
            disabled={busy}
            maxLength={1000}
            aria-invalid={Boolean(errors.purpose)}
            aria-describedby={
              errors.purpose ? "booking-purpose-error" : undefined
            }
            {...register("purpose")}
          />
          {errors.purpose && (
            <span className="text-danger" id="booking-purpose-error">
              {errors.purpose.message}
            </span>
          )}
        </label>
        {mutation.isError && responseStatus(mutation.error) !== 409 && (
          <p role="alert" className="text-danger text-sm">
            {apiMessage(mutation.error, "Não foi possível criar a reserva.")}
          </p>
        )}
      </form>
    </FormDialog>
  );
}
