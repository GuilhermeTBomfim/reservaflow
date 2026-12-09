import { z } from "zod";
import { api } from "@/features/auth/session";

export const resourceEndpoint = "/admin/resources";
export const intervals = [15, 30, 60, 90, 120] as const;
export const weekdays = [
  "Segunda-feira",
  "Terça-feira",
  "Quarta-feira",
  "Quinta-feira",
  "Sexta-feira",
  "Sábado",
  "Domingo",
] as const;

export type CategoryOption = { id: number; name: string; is_active: boolean };
type Availability = {
  day_of_week: number;
  start_time: string;
  end_time: string;
};
export type Resource = ResourceData & {
  id: number;
  image_url: string;
  is_active: boolean;
  category: CategoryOption;
};

const integer = (label: string) =>
  z
    .number({ error: `Informe ${label}.` })
    .int("Informe um número inteiro.")
    .min(1, "Use um valor maior que zero.")
    .max(2_147_483_647, "O número informado é muito grande.");

export const imageTypes = ["image/jpeg", "image/png", "image/webp"];
export const maxImageBytes = 4 * 1024 * 1024;

export function readImageBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image =
        typeof reader.result === "string"
          ? reader.result.split(",")[1]
          : undefined;
      if (image) resolve(image);
      else reject(new Error("Não foi possível ler a imagem."));
    };
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.readAsDataURL(file);
  });
}

export const validTime = /^(?:[01][0-9]|2[0-3]):[0-5][0-9]$/;

export const resourceSchema = z
  .object({
    category_id: integer("a categoria"),
    name: z
      .string()
      .trim()
      .min(1, "Informe o nome.")
      .max(255, "Use até 255 caracteres."),
    location: z
      .string()
      .trim()
      .min(1, "Informe a localização.")
      .max(255, "Use até 255 caracteres."),
    capacity: integer("a capacidade"),
    min_booking_minutes: integer("a duração mínima"),
    max_booking_minutes: integer("a duração máxima"),
    slot_interval_minutes: z
      .number()
      .refine(
        (value) => intervals.some((interval) => interval === value),
        "Escolha um intervalo válido.",
      ),
    week: z
      .array(
        z.object({
          selected: z.boolean(),
          start_time: z.string(),
          end_time: z.string(),
        }),
      )
      .length(7),
  })
  .superRefine((value, context) => {
    const interval = value.slot_interval_minutes;
    if (interval && value.min_booking_minutes % interval !== 0) {
      context.addIssue({
        code: "custom",
        message: "Use um múltiplo do intervalo.",
        path: ["min_booking_minutes"],
      });
    }
    if (interval && value.max_booking_minutes % interval !== 0) {
      context.addIssue({
        code: "custom",
        message: "Use um múltiplo do intervalo.",
        path: ["max_booking_minutes"],
      });
    } else if (value.max_booking_minutes < value.min_booking_minutes) {
      context.addIssue({
        code: "custom",
        message: "A duração máxima deve ser igual ou maior que a mínima.",
        path: ["max_booking_minutes"],
      });
    }

    if (!value.week.some((day) => day.selected)) {
      context.addIssue({
        code: "custom",
        message: "Selecione ao menos um dia da semana.",
        path: ["week", "root"],
      });
    }
    value.week.forEach((day, index) => {
      if (!day.selected) return;
      if (!validTime.test(day.start_time)) {
        context.addIssue({
          code: "custom",
          message: "Informe o horário inicial.",
          path: ["week", index, "start_time"],
        });
      }
      if (!validTime.test(day.end_time)) {
        context.addIssue({
          code: "custom",
          message: "Informe o horário final.",
          path: ["week", index, "end_time"],
        });
      } else if (day.start_time >= day.end_time) {
        context.addIssue({
          code: "custom",
          message: "O fim deve ser depois do início no mesmo dia.",
          path: ["week", index, "end_time"],
        });
      }
    });
  });

export type ResourceFormValues = z.infer<typeof resourceSchema>;
export type ResourceData = Omit<ResourceFormValues, "week"> & {
  availability: Availability[];
};

export function toResourceData({
  week,
  ...fields
}: ResourceFormValues): ResourceData {
  return {
    ...fields,
    availability: week.flatMap(
      ({ selected, start_time, end_time }, day_of_week) =>
        selected ? [{ day_of_week, start_time, end_time }] : [],
    ),
  };
}

export async function listCategoryOptions(signal: AbortSignal) {
  const items: CategoryOption[] = [];
  const pageSize = 100;
  for (let page = 1; ; page++) {
    const { data } = await api.get<{ items: CategoryOption[]; total: number }>(
      "/admin/categories",
      { signal, params: { page, page_size: pageSize } },
    );
    items.push(...data.items);
    if (data.items.length < pageSize || items.length >= data.total)
      return items;
  }
}
