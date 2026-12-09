import { LoaderCircle } from "lucide-react";
import type { FormEventHandler, ReactNode } from "react";
import { Brand } from "@/components/layout/app-shell";

export const authLink =
  "text-primary rounded-sm font-semibold underline-offset-4 hover:underline";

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
    <div className="bg-card grid min-h-dvh md:grid-cols-[43fr_57fr]">
      <aside className="bg-sidebar relative hidden min-h-full flex-col overflow-hidden p-9 text-white md:flex xl:p-12">
        <div
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_110%_55%,transparent_58%,rgba(165,180,252,.12)_58.2%,transparent_58.5%,transparent_71%,rgba(165,180,252,.12)_71.2%,transparent_71.5%)]"
          aria-hidden
        />
        <Brand />
        <div className="relative my-auto max-w-md py-12">
          <p className="text-[34px] leading-[1.12] font-bold tracking-tight xl:text-[44px]">
            Seu espaço.
            <br />
            Seu tempo.
            <br />
            <span className="text-indigo-300">Tudo organizado.</span>
          </p>
          <p className="text-sidebar-text mt-4 max-w-xs">
            Gerencie e reserve recursos compartilhados de forma simples, em um
            único lugar.
          </p>
        </div>
      </aside>
      <main className="flex min-w-0 items-center justify-center px-5 py-8 sm:px-9">
        <section
          aria-labelledby="auth-title"
          className="grid w-full max-w-[420px] gap-6"
        >
          <div className="mb-2 md:hidden">
            <Brand />
          </div>
          <div className="grid gap-1">
            <h1 id="auth-title">{title}</h1>
            <p className="text-muted-foreground">{description}</p>
          </div>
          {children}
          {footer && (
            <div className="text-muted-foreground text-center text-sm">
              {footer}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export function AuthForm({
  pending,
  error,
  label,
  separateActions = false,
  onSubmit,
  children,
}: {
  pending: boolean;
  error?: string;
  label: string;
  separateActions?: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
}) {
  return (
    <form className="grid gap-5" noValidate onSubmit={onSubmit}>
      <fieldset disabled={pending} className="grid min-w-0 items-start gap-4">
        {children}
        {error && (
          <p
            role="alert"
            className="text-danger rounded-lg bg-red-50 px-3 py-2.5 text-sm"
          >
            {error}
          </p>
        )}
        <div className={separateActions ? "form-actions mt-2" : undefined}>
          <button type="submit" className="primary-button min-h-11 w-full">
            {pending && (
              <LoaderCircle
                aria-hidden="true"
                className="size-4 motion-safe:animate-spin"
              />
            )}
            {pending ? "Enviando…" : label}
          </button>
        </div>
      </fieldset>
    </form>
  );
}
