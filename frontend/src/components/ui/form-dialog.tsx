import * as Dialog from "@radix-ui/react-dialog";
import { TriangleAlert, X } from "lucide-react";
import {
  useLayoutEffect,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react";
import { cn } from "@/lib/utils";

export function DialogFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn(
        "bg-card border-border sticky bottom-0 -mx-5 mt-3 flex flex-wrap justify-end gap-2 border-t px-5 py-3",
        className,
      )}
      {...props}
    />
  );
}

export function DialogFormActions({
  formId,
  busy,
  onCancel,
}: {
  formId: string;
  busy: boolean;
  onCancel: () => void;
}) {
  return (
    <>
      <button
        type="button"
        className="list-button"
        disabled={busy}
        onClick={onCancel}
      >
        Cancelar
      </button>
      <button
        type="submit"
        form={formId}
        className="primary-button"
        disabled={busy}
      >
        {busy ? "Salvando…" : "Salvar"}
      </button>
    </>
  );
}

export function FormDialog({
  title,
  description,
  busy,
  onClose,
  children,
  className,
  destructive = false,
  footer,
}: {
  title: string;
  description: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  destructive?: boolean;
  footer?: ReactNode;
}) {
  const trigger = useRef<HTMLElement | null>(null);
  const body = useRef<HTMLDivElement>(null);
  // The dialogs are mounted after a list action, without a Radix trigger.
  useLayoutEffect(() => {
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
  }, []);

  return (
    <Dialog.Root open onOpenChange={(open) => !open && !busy && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-slate-950/50" />
        <Dialog.Content
          onOpenAutoFocus={(event) => {
            const first = body.current?.querySelector<HTMLElement>(
              "input:not([type=hidden]):enabled, select:enabled, textarea:enabled, button:enabled, a[href]",
            );
            if (first) {
              event.preventDefault();
              first.focus({ preventScroll: true });
            }
          }}
          onInteractOutside={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (
              trigger.current?.isConnected &&
              !trigger.current.matches(":disabled")
            ) {
              trigger.current.focus();
            }
          }}
          className={cn(
            "bg-card fixed top-1/2 left-1/2 z-40 flex max-h-[calc(100dvh-2rem)] w-[min(500px,calc(100%-2rem))] -translate-1/2 flex-col overflow-hidden rounded-2xl shadow-[0_12px_36px_rgba(15,23,42,.16)]",
            destructive && "w-[min(440px,calc(100%-2rem))]",
            className,
          )}
        >
          <div className="border-border flex shrink-0 items-start gap-3 border-b p-5">
            {destructive && (
              <span className="bg-danger-soft text-danger grid size-10 shrink-0 place-items-center rounded-xl">
                <TriangleAlert className="size-5" aria-hidden />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <Dialog.Title className="text-lg font-semibold">
                {title}
              </Dialog.Title>
              <Dialog.Description className="text-muted-foreground mt-1 break-words text-sm">
                {description}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                className="hover:bg-accent -mt-2 -mr-2 grid size-11 shrink-0 place-items-center rounded-lg"
                type="button"
                aria-label="Fechar"
                disabled={busy}
              >
                <X aria-hidden="true" className="size-5" />
              </button>
            </Dialog.Close>
          </div>
          <div
            ref={body}
            className={cn(
              "min-h-0 overflow-y-auto px-5 pt-5",
              footer && "pb-6",
            )}
          >
            {children}
          </div>
          {footer && (
            <div className="border-border flex shrink-0 flex-wrap justify-end gap-2 border-t px-5 py-3">
              {footer}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
