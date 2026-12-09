import { useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { InputField } from "@/components/ui/input-field";
import { validTime, weekdays, type ResourceFormValues } from "./resource-data";

export function WeeklyHours() {
  const {
    control,
    register,
    setValue,
    formState: { errors },
  } = useFormContext<ResourceFormValues>();
  const week = useWatch({ control, name: "week" });
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("18:00");
  const [notice, setNotice] = useState<{ text: string; invalid: boolean }>();
  const applied = week.filter((window) => window.selected).length;

  function applyHours() {
    if (!applied) {
      setNotice({
        text: "Selecione os dias que receberão o horário.",
        invalid: true,
      });
      return;
    }
    if (!validTime.test(start) || !validTime.test(end) || start >= end) {
      setNotice({
        text: "Informe um início anterior ao fim no mesmo dia.",
        invalid: true,
      });
      return;
    }
    setValue(
      "week",
      week.map((window) =>
        window.selected
          ? { ...window, start_time: start, end_time: end }
          : window,
      ),
      { shouldValidate: true, shouldDirty: true },
    );
    setNotice({
      text: "Horário aplicado aos dias selecionados.",
      invalid: false,
    });
  }

  return (
    <section
      className="page-card grid min-w-0 gap-4 p-5"
      aria-labelledby="weekly-hours-title"
    >
      <h2 id="weekly-hours-title">
        Horários semanais{" "}
        <span className="text-danger" aria-hidden="true">
          *
        </span>
      </h2>
      <p className="text-muted-foreground text-sm">
        Selecione ao menos um dia. Horários no fuso America/Bahia.
      </p>

      <div className="bg-background grid items-start gap-3 rounded-lg p-3 sm:grid-cols-2">
        <InputField
          type="text"
          placeholder="HH:mm"
          maxLength={5}
          label="Início"
          aria-label="Início para os dias selecionados"
          value={start}
          onChange={(event) => setStart(event.target.value)}
        />
        <InputField
          type="text"
          placeholder="HH:mm"
          maxLength={5}
          label="Fim"
          aria-label="Fim para os dias selecionados"
          value={end}
          onChange={(event) => setEnd(event.target.value)}
        />
        <button
          type="button"
          className="list-button justify-self-start sm:col-span-2"
          onClick={applyHours}
        >
          Aplicar aos dias selecionados
        </button>
        {notice && (
          <p
            className={
              notice.invalid
                ? "text-danger text-sm sm:col-span-2"
                : "text-success text-sm sm:col-span-2"
            }
            role={notice.invalid ? "alert" : "status"}
          >
            {notice.text}
          </p>
        )}
      </div>

      <ul className="border-border divide-border divide-y rounded-lg border px-2">
        <li
          aria-hidden
          className="text-muted-foreground grid grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)] gap-2 px-1 py-2 text-xs font-semibold"
        >
          <span>Dia</span>
          <div className="grid grid-cols-2 gap-2">
            <span>Início</span>
            <span>Fim</span>
          </div>
        </li>
        {weekdays.map((day, index) => (
          <li
            key={day}
            className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)] items-start gap-2 py-1"
          >
            <label className="flex min-h-11 cursor-pointer items-center gap-1.5 text-xs font-medium break-words">
              <input
                type="checkbox"
                className="accent-primary size-4 shrink-0"
                {...register(`week.${index}.selected`)}
              />
              <span className="min-w-0">{day}</span>
            </label>
            <div className="grid grid-cols-2 gap-2">
              <InputField
                label={`Início de ${day}`}
                hideLabel
                className="px-1.5 text-center text-sm tabular-nums"
                type="text"
                placeholder="HH:mm"
                maxLength={5}
                disabled={!week[index].selected}
                required={week[index].selected}
                error={errors.week?.[index]?.start_time?.message}
                {...register(`week.${index}.start_time`)}
              />
              <InputField
                label={`Fim de ${day}`}
                hideLabel
                className="px-1.5 text-center text-sm tabular-nums"
                type="text"
                placeholder="HH:mm"
                maxLength={5}
                disabled={!week[index].selected}
                required={week[index].selected}
                error={errors.week?.[index]?.end_time?.message}
                {...register(`week.${index}.end_time`)}
              />
            </div>
          </li>
        ))}
      </ul>
      {errors.week?.root && (
        <p role="alert" className="text-danger text-sm">
          {errors.week.root.message}
        </p>
      )}
    </section>
  );
}
