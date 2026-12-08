import { CalendarDays, LoaderCircle } from "lucide-react";
import { type FormEventHandler, type ReactNode } from "react";
import { Link } from "react-router";

export const authLink =
  "text-accent-foreground rounded-sm font-semibold underline-offset-4 hover:underline";

export function AuthLayout({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-border bg-card border-b">
        <div className="mx-auto flex min-h-16 max-w-6xl items-center px-5 sm:px-8">
          <Link
            to="/"
            className="flex w-fit items-center gap-2.5 rounded-lg font-semibold tracking-tight"
          >
            <span className="bg-primary text-primary-foreground grid size-9 place-items-center rounded-[10px]">
              <CalendarDays className="size-5" aria-hidden="true" />
            </span>
            ReservaFlow
          </Link>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-[34rem] flex-1 content-start gap-5 px-4 py-9 sm:px-8 sm:py-16">
        <section
          aria-labelledby="auth-title"
          className="border-border bg-card grid gap-7 rounded-2xl border p-5 shadow-sm sm:p-9"
        >
          <div className="grid gap-2">
            <h1
              id="auth-title"
              className="text-foreground text-2xl font-semibold tracking-tight sm:text-3xl"
            >
              {title}
            </h1>
            <p className="text-muted-foreground text-sm leading-relaxed">
              {description}
            </p>
          </div>
          {children}
        </section>
        {footer && (
          <div className="text-muted-foreground text-center text-sm">
            {footer}
          </div>
        )}
      </main>
    </div>
  );
}

export function AuthForm({
  pending,
  error,
  label,
  onSubmit,
  children,
}: {
  pending: boolean;
  error?: string;
  label: string;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
}) {
  return (
    <form className="grid gap-5" noValidate onSubmit={onSubmit}>
      <fieldset disabled={pending} className="grid min-w-0 gap-4">
        {children}
        {error && (
          <p
            role="alert"
            className="text-danger rounded-lg bg-red-50 px-3 py-2.5 text-sm"
          >
            {error}
          </p>
        )}
        <button
          type="submit"
          className="bg-primary text-primary-foreground hover:bg-accent-foreground flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:cursor-wait disabled:opacity-70"
        >
          {pending && (
            <LoaderCircle
              aria-hidden="true"
              className="size-4 motion-safe:animate-spin"
            />
          )}
          {pending ? "Enviando…" : label}
        </button>
      </fieldset>
    </form>
  );
}
