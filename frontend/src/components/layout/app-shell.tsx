import * as Dialog from "@radix-ui/react-dialog";
import {
  CalendarDays,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Link, NavLink } from "react-router";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import {
  applicationNavigation,
  type NavigationItem,
} from "@/components/layout/navigation";
import { useSession } from "@/features/auth/session";
import { cn } from "@/lib/utils";

const iconButton =
  "hover:bg-accent inline-flex size-10 shrink-0 items-center justify-center rounded-lg";

function Brand({ collapsed = false }: { collapsed?: boolean }) {
  return (
    <Link
      to="/"
      aria-label="ReservaFlow, início"
      className="flex w-fit items-center gap-2.5 rounded-lg font-semibold tracking-tight"
    >
      <span className="bg-primary text-primary-foreground grid size-9 shrink-0 place-items-center rounded-[10px]">
        <CalendarDays aria-hidden="true" className="size-5" />
      </span>
      {!collapsed && <span>ReservaFlow</span>}
    </Link>
  );
}

function Navigation({
  items,
  collapsed = false,
  onNavigate,
}: {
  items: NavigationItem[];
  collapsed?: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Navegação principal" className="px-3 py-5">
      <ul className="grid gap-1">
        {items.map(({ to, label, icon: Icon }) => (
          <li key={to}>
            <NavLink
              to={to}
              end
              onClick={onNavigate}
              aria-label={label}
              title={collapsed ? label : undefined}
              className={({ isActive }) =>
                cn(
                  "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm font-medium",
                  isActive
                    ? "bg-accent text-accent-foreground"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                  collapsed && "justify-center px-0",
                )
              }
            >
              <Icon aria-hidden="true" className="size-[18px] shrink-0" />
              {!collapsed && <span>{label}</span>}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function AppShell({
  currentPage,
  children,
  navigation,
}: {
  currentPage: string;
  children: ReactNode;
  navigation?: NavigationItem[];
}) {
  const role = useSession((state) => state.user?.role);
  const items = navigation ?? applicationNavigation(role);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const desktop = window.matchMedia("(min-width: 64rem)");
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setMobileOpen(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [mobileOpen]);

  const ToggleIcon = collapsed ? PanelLeftOpen : PanelLeftClose;

  return (
    <div className="flex min-h-dvh">
      <a
        href="#conteudo-principal"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-card focus:px-4 focus:py-2"
      >
        Ir para o conteúdo
      </a>

      <aside
        id="menu-lateral"
        className={cn(
          "border-border bg-card sticky top-0 hidden h-dvh shrink-0 flex-col border-r lg:flex",
          collapsed ? "w-[4.5rem]" : "w-60",
        )}
      >
        <div
          className={cn(
            "border-border flex h-16 items-center border-b",
            collapsed ? "justify-center" : "px-5",
          )}
        >
          <Brand collapsed={collapsed} />
        </div>
        <Navigation items={items} collapsed={collapsed} />
      </aside>

      <div className="min-w-0 flex-1">
        <header className="border-border bg-card sticky top-0 z-10 flex h-16 items-center gap-3 border-b px-4 sm:px-6 lg:px-8">
          <button
            type="button"
            className={cn(iconButton, "hidden lg:inline-flex")}
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            aria-expanded={!collapsed}
            aria-controls="menu-lateral"
            onClick={() => setCollapsed(!collapsed)}
          >
            <ToggleIcon aria-hidden="true" className="size-5" />
          </button>

          <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
            <Dialog.Trigger asChild>
              <button
                type="button"
                className={cn(iconButton, "lg:hidden")}
                aria-label="Abrir menu"
              >
                <Menu aria-hidden="true" className="size-5" />
              </button>
            </Dialog.Trigger>
            <Dialog.Portal>
              <Dialog.Overlay className="fixed inset-0 z-30 bg-slate-950/45" />
              <Dialog.Content
                aria-describedby={undefined}
                className="bg-card fixed inset-y-0 left-0 z-40 w-[min(20rem,calc(100%-2rem))] overflow-y-auto shadow-xl"
              >
                <Dialog.Title className="sr-only">Menu principal</Dialog.Title>
                <div className="border-border flex h-16 items-center justify-between gap-3 border-b px-4">
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className={iconButton}
                      aria-label="Fechar menu"
                    >
                      <X aria-hidden="true" className="size-5" />
                    </button>
                  </Dialog.Close>
                  <span className="font-semibold tracking-tight">
                    ReservaFlow
                  </span>
                </div>
                <Navigation
                  items={items}
                  onNavigate={() => setMobileOpen(false)}
                />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>

          <div className="lg:hidden">
            <Brand />
          </div>
          <span className="bg-border h-6 w-px" aria-hidden="true" />
          <Breadcrumbs current={currentPage} />
        </header>

        <main
          id="conteudo-principal"
          tabIndex={-1}
          className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
