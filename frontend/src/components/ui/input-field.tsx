import { Eye, EyeOff } from "lucide-react";
import { type ComponentPropsWithRef, useId, useState } from "react";
import { cn } from "@/lib/utils";

type InputFieldProps = ComponentPropsWithRef<"input"> & {
  label: string;
  hint?: string;
  hideLabel?: boolean;
  error?: string;
};

export function InputField({
  id,
  label,
  hint,
  hideLabel,
  error,
  required,
  className,
  type,
  "aria-describedby": describedBy,
  "aria-invalid": invalid,
  ...inputProps
}: InputFieldProps) {
  const [visible, setVisible] = useState(false);
  const password = type === "password";
  const fallbackId = useId();
  const fieldId = id ?? fallbackId;
  const hintId = hint ? `${fieldId}-hint` : undefined;
  const errorId = error ? `${fieldId}-error` : undefined;
  const description = [describedBy, hintId, errorId].filter(Boolean).join(" ");

  return (
    <div className="grid min-w-0 content-start gap-1.5">
      <div className={hideLabel ? "sr-only" : "flex items-baseline gap-1"}>
        <label htmlFor={fieldId} className="field-label">
          {label}
        </label>
        {required && (
          <span aria-hidden="true" className="text-danger">
            *
          </span>
        )}
      </div>
      <div className="relative min-w-0">
        <input
          {...inputProps}
          id={fieldId}
          type={password && visible ? "text" : type}
          required={required}
          aria-invalid={error ? true : invalid}
          aria-describedby={description || undefined}
          className={cn(
            "border-input bg-card min-h-11 w-full min-w-0 rounded-lg border px-3 text-base outline-offset-2 placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-background aria-invalid:border-danger sm:text-sm",
            password && "pr-12",
            className,
          )}
        />
        {password && (
          <button
            type="button"
            aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
            aria-controls={fieldId}
            aria-pressed={visible}
            disabled={inputProps.disabled}
            onClick={() => setVisible(!visible)}
            className="text-muted-foreground hover:text-primary absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-[9px]"
          >
            {visible ? (
              <EyeOff size={17} aria-hidden />
            ) : (
              <Eye size={17} aria-hidden />
            )}
          </button>
        )}
      </div>
      {hint && (
        <p id={hintId} className="text-muted-foreground text-xs">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-danger text-xs">
          {error}
        </p>
      )}
    </div>
  );
}
