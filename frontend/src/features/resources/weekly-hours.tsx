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
    <fieldset className="border-border grid min-w-0 gap-4 border-t pt-4">
      <legend className="pr-3 text-sm font-semibold">
        Horários semanais{" "}
        <span className="text-danger" aria-hidden="true">
          *
        </span>
      </legend>
      <p className="text-muted-foreground text-sm">
        Selecione ao menos um dia. Horários no fuso America/Bahia.
      </p>

      <div className="bg-background grid items-end gap-3 rounded-lg p-3 sm:grid-cols-2">
        <InputField
          type="time"
          label="Início para os dias selecionados"
          value={start}
          onChange={(event) => setStart(event.target.value)}
        />
        <InputField
          type="time"
          label="Fim para os dias selecionados"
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

      <ul className="border-border divide-border divide-y rounded-lg border px-3">
        {weekdays.map((day, index) => (
          <li
            key={day}
            className="grid gap-2 py-3 sm:grid-cols-[minmax(8rem,0.85fr)_minmax(0,1.65fr)] sm:items-start"
          >
            <label className="flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                className="accent-primary size-4"
                {...register(`week.${index}.selected`)}
              />
              {day}
            </label>
            {week[index].selected && (
              <div className="grid grid-cols-2 gap-2">
                <InputField
                  label="Início"
                  aria-label={`Início de ${day}`}
                  type="time"
                  required
                  error={errors.week?.[index]?.start_time?.message}
                  {...register(`week.${index}.start_time`)}
                />
                <InputField
                  label="Fim"
                  aria-label={`Fim de ${day}`}
                  type="time"
                  required
                  error={errors.week?.[index]?.end_time?.message}
                  {...register(`week.${index}.end_time`)}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
      {errors.week?.root && (
        <p role="alert" className="text-danger text-sm">
          {errors.week.root.message}
        </p>
      )}
    </fieldset>
  );
}
