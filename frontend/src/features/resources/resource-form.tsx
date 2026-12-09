import { zodResolver } from "@hookform/resolvers/zod";
import { ImagePlus } from "lucide-react";
import { Link } from "react-router";
import { useId, useRef, useState, type ChangeEvent } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { InputField } from "@/components/ui/input-field";
import {
  imageTypes,
  intervals,
  maxImageBytes,
  resourceSchema,
  toResourceData,
  weekdays,
  type CategoryOption,
  type Resource,
  type ResourceData,
  type ResourceFormValues,
} from "./resource-data";
import { BlobImage, StoredResourceImage } from "./resource-image";
import { WeeklyHours } from "./weekly-hours";

const selectClass =
  "border-input bg-card min-h-11 min-w-0 rounded-lg border px-3";

function defaults(resource?: Resource): ResourceFormValues {
  return {
    name: resource?.name ?? "",
    location: resource?.location ?? "",
    capacity: resource?.capacity ?? 1,
    category_id: resource?.category_id ?? 0,
    min_booking_minutes: resource?.min_booking_minutes ?? 30,
    max_booking_minutes: resource?.max_booking_minutes ?? 60,
    slot_interval_minutes: resource?.slot_interval_minutes ?? 30,
    week: weekdays.map((_, index) => {
      const window = resource?.availability.find(
        (window) => window.day_of_week === index,
      );
      return {
        selected: Boolean(window),
        start_time: window?.start_time.slice(0, 5) ?? "09:00",
        end_time: window?.end_time.slice(0, 5) ?? "18:00",
      };
    }),
  };
}

export function ResourceForm({
  resource,
  categories,
  categoriesPending,
  categoriesError,
  retryCategories,
  busy,
  error,
  onClose,
  onSave,
}: {
  resource?: Resource;
  categories?: CategoryOption[];
  categoriesPending: boolean;
  categoriesError: boolean;
  retryCategories: () => void;
  busy: boolean;
  error?: string;
  onClose: () => void;
  onSave: (data: ResourceData, image?: File) => void;
}) {
  const form = useForm<ResourceFormValues>({
    resolver: zodResolver(resourceSchema),
    defaultValues: defaults(resource),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = form;
  const active = categories?.filter((category) => category.is_active) ?? [];
  const existingInactive =
    resource && !resource.category.is_active ? resource.category : undefined;
  const allowed = active.length > 0 || Boolean(existingInactive);
  const imageInput = useRef<HTMLInputElement>(null);
  const imageId = useId();
  const [image, setImage] = useState<File>();
  const [imageError, setImageError] = useState<string>();
  const previewClass =
    "border-border bg-background max-h-56 w-full rounded-lg border object-contain";

  function selectImage(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    setImageError(undefined);
    if (
      file &&
      (!imageTypes.includes(file.type) ||
        file.size === 0 ||
        file.size > maxImageBytes)
    ) {
      event.target.value = "";
      setImage(undefined);
      setImageError("Selecione um JPEG, PNG ou WebP de até 4 MB.");
      return;
    }
    setImage(file);
  }

  function submit(values: ResourceFormValues) {
    if (imageError || (!resource && !image)) {
      if (!imageError) setImageError("Selecione uma imagem.");
      imageInput.current?.focus();
      return;
    }
    onSave(toResourceData(values), image);
  }

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="grid gap-4"
        onSubmit={(event) => void handleSubmit(submit)(event)}
      >
        <fieldset
          disabled={busy}
          className="grid min-w-0 items-start gap-4 min-[1180px]:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
        >
          <div className="grid min-w-0 gap-4">
            <section
              className="page-card grid min-w-0 gap-4 p-5"
              aria-labelledby="resource-details-title"
            >
              <h2 id="resource-details-title">Dados do recurso</h2>
              <div className="grid items-start gap-4 sm:grid-cols-2">
                <InputField
                  label="Nome"
                  required
                  error={errors.name?.message}
                  {...register("name")}
                />
                <InputField
                  label="Localização"
                  required
                  error={errors.location?.message}
                  {...register("location")}
                />
                <label className="grid min-w-0 gap-2 text-sm font-medium">
                  <span>
                    Categoria{" "}
                    <span aria-hidden="true" className="text-danger">
                      *
                    </span>
                  </span>
                  <select
                    className={selectClass}
                    required
                    disabled={categoriesPending || categoriesError}
                    aria-invalid={Boolean(errors.category_id)}
                    aria-describedby={
                      errors.category_id ? "resource-category-error" : undefined
                    }
                    {...register("category_id", { valueAsNumber: true })}
                  >
                    <option value={0} disabled>
                      Selecione
                    </option>
                    {existingInactive && (
                      <option value={existingInactive.id}>
                        {existingInactive.name} (inativa)
                      </option>
                    )}
                    {active.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                  {errors.category_id && (
                    <span id="resource-category-error" className="text-danger">
                      {errors.category_id.message}
                    </span>
                  )}
                </label>
                <InputField
                  label="Capacidade"
                  type="number"
                  min={1}
                  step={1}
                  required
                  error={errors.capacity?.message}
                  {...register("capacity", { valueAsNumber: true })}
                />
                <div className="grid min-w-0 gap-2 sm:col-span-2">
                  <div className="flex items-baseline gap-1">
                    <label className="field-label" htmlFor={imageId}>
                      Imagem do recurso
                    </label>
                    {!resource && (
                      <span className="text-danger" aria-hidden>
                        *
                      </span>
                    )}
                  </div>
                  <div className="bg-surface-muted border-input grid min-w-0 justify-items-center gap-2 rounded-[9px] border border-dashed p-4 text-center">
                    <ImagePlus className="text-primary size-5" aria-hidden />
                    <div className="list-button focus-within:outline-3 focus-within:outline-offset-2 focus-within:outline-indigo-400 relative min-h-11 has-[:disabled]:opacity-50">
                      <span aria-hidden>
                        {resource ? "Trocar imagem" : "Selecionar imagem"}
                      </span>
                      <input
                        ref={imageInput}
                        id={imageId}
                        type="file"
                        accept={imageTypes.join(",")}
                        required={!resource}
                        aria-invalid={Boolean(imageError)}
                        aria-describedby={`${imageId}-hint${imageError ? ` ${imageId}-error` : ""}`}
                        onChange={selectImage}
                        className="absolute inset-0 size-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
                      />
                    </div>
                    <p
                      id={`${imageId}-hint`}
                      className="text-muted-foreground text-xs"
                    >
                      JPEG, PNG ou WebP de até 4 MB.
                    </p>
                    {image && !imageError && (
                      <p className="min-w-0 break-all text-xs font-medium">
                        {image.name}
                      </p>
                    )}
                    {imageError && (
                      <p
                        id={`${imageId}-error`}
                        role="alert"
                        className="text-danger text-xs"
                      >
                        {imageError}
                      </p>
                    )}
                  </div>
                  {image && !imageError ? (
                    <BlobImage
                      content={image}
                      alt="Prévia da imagem selecionada"
                      className={previewClass}
                      onError={() =>
                        setImageError(
                          "Não foi possível abrir a imagem selecionada.",
                        )
                      }
                    />
                  ) : resource?.image_url ? (
                    <StoredResourceImage
                      src={resource.image_url}
                      alt="Imagem atual do recurso"
                      className={previewClass}
                    />
                  ) : null}
                </div>
              </div>
              {categoriesPending && (
                <p role="status" className="text-muted-foreground text-sm">
                  Carregando categorias…
                </p>
              )}
              {categoriesError && (
                <div
                  role="alert"
                  className="grid justify-items-start gap-2 text-sm"
                >
                  <p>Não foi possível carregar as categorias.</p>
                  <button
                    className="list-button"
                    type="button"
                    onClick={retryCategories}
                  >
                    Tentar novamente
                  </button>
                </div>
              )}
              {!categoriesPending && !categoriesError && !allowed && (
                <Link
                  to="/admin/categorias"
                  className="text-primary w-fit text-sm underline"
                >
                  Cadastre uma categoria ativa
                </Link>
              )}
            </section>
            <section
              className="page-card grid min-w-0 items-start gap-3 p-5 md:grid-cols-3"
              aria-labelledby="booking-policy-title"
            >
              <h2 id="booking-policy-title" className="md:col-span-3">
                Política de reserva
              </h2>
              <label className="grid min-w-0 gap-2 text-sm font-medium">
                <span>
                  Intervalo de início{" "}
                  <span aria-hidden="true" className="text-danger">
                    *
                  </span>
                </span>
                <select
                  className={selectClass}
                  required
                  aria-invalid={Boolean(errors.slot_interval_minutes)}
                  aria-describedby={
                    errors.slot_interval_minutes
                      ? "resource-interval-error"
                      : undefined
                  }
                  {...register("slot_interval_minutes", {
                    valueAsNumber: true,
                  })}
                >
                  {intervals.map((value) => (
                    <option key={value} value={value}>
                      {value} min
                    </option>
                  ))}
                </select>
                {errors.slot_interval_minutes && (
                  <span id="resource-interval-error" className="text-danger">
                    {errors.slot_interval_minutes.message}
                  </span>
                )}
              </label>
              <InputField
                label="Duração mínima (min)"
                type="number"
                min={1}
                step={1}
                required
                error={errors.min_booking_minutes?.message}
                {...register("min_booking_minutes", { valueAsNumber: true })}
              />
              <InputField
                label="Duração máxima (min)"
                type="number"
                min={1}
                step={1}
                required
                error={errors.max_booking_minutes?.message}
                {...register("max_booking_minutes", { valueAsNumber: true })}
              />
            </section>
          </div>
          <WeeklyHours />
        </fieldset>
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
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
            className="primary-button"
            disabled={busy || !allowed || categoriesPending || categoriesError}
          >
            {busy ? "Salvando…" : "Salvar"}
          </button>
        </div>
      </form>
    </FormProvider>
  );
}
