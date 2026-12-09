import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function FormDialog({
  title,
  description,
  busy,
  onClose,
  children,
  className,
}: {
  title: string;
  description: string;
  busy: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <Dialog.Root open onOpenChange={(open) => !open && !busy && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-30 bg-slate-950/45" />
        <Dialog.Content
          className={cn(
            "bg-card fixed top-1/2 left-1/2 z-40 grid max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100%-2rem))] -translate-1/2 gap-4 overflow-y-auto rounded-xl p-5 shadow-xl sm:p-6",
            className,
          )}
        >
          <div className="pr-12">
            <Dialog.Title className="text-lg font-semibold">
              {title}
            </Dialog.Title>
            <Dialog.Description className="text-muted-foreground mt-1 text-sm">
              {description}
            </Dialog.Description>
          </div>
          {children}
          <Dialog.Close asChild>
            <button
              className="hover:bg-accent absolute top-3 right-3 grid size-10 place-items-center rounded-lg"
              type="button"
              aria-label="Fechar"
              disabled={busy}
            >
              <X aria-hidden="true" className="size-5" />
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
