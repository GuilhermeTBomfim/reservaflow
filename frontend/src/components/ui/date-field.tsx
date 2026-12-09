import type { ComponentProps } from "react";
import { z } from "zod";
import { InputField } from "./input-field";

export function displayDate(iso: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? iso.split("-").reverse().join("/")
    : "";
}

export function parseDate(value: string) {
  const parts = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!parts) return "";
  const [, day, month, year] = parts;
  const iso = `${year}-${month}-${day}`;
  return z.iso.date().safeParse(iso).success ? iso : "";
}

export function DateField(
  props: Omit<ComponentProps<typeof InputField>, "type">,
) {
  return (
    <InputField
      {...props}
      type="text"
      inputMode="numeric"
      placeholder="dd/mm/aaaa"
      autoComplete="off"
      maxLength={10}
      onChange={(event) => {
        const raw = event.currentTarget.value;
        const digits = raw.replace(/\D/g, "").slice(0, 8);
        event.currentTarget.value = [
          digits.slice(0, 2),
          digits.slice(2, 4),
          digits.slice(4),
        ]
          .filter(Boolean)
          .join("/");
        props.onChange?.(event);
      }}
    />
  );
}
