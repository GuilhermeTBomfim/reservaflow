import { type ComponentPropsWithRef, useId } from "react";
import { cn } from "@/lib/utils";

type InputFieldProps = ComponentPropsWithRef<"input"> & {
  label: string;
  hint?: string;
  error?: string;
};

export function InputField({
  id,
  label,
  hint,
  error,
  required,
  className,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...inputProps
}: InputFieldProps) {
  const fallbackId = useId();
  const fieldId = id ?? fallbackId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const description = [describedBy, hintId, errorId].filter(Boolean).join(" ");

  return (
    <div className="grid min-w-0 gap-2">
      <label htmlFor={fieldId} className="text-sm font-medium">
        {label}
        {required && (
          <span aria-hidden="true" className="text-danger ml-1">
            *
          </span>
        )}
      </label>
      <input
        {...inputProps}
        id={fieldId}
        required={required}
        aria-invalid={error ? true : invalid}
        aria-describedby={description || undefined}
        className={cn(
          "border-input bg-card min-h-11 w-full min-w-0 rounded-lg border px-3 text-base outline-offset-2 placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-background aria-invalid:border-danger sm:text-sm",
          className,
        )}
      />
      {hint && (
        <p id={hintId} className="text-muted-foreground text-sm">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-danger text-sm">
          {error}
        </p>
      )}
    </div>
  );
}
