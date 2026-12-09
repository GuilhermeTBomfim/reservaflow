import * as Dialog from "@radix-ui/react-dialog";
import { CalendarDays, LogOut, Menu, PanelLeft, X } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { Avatar } from "@/components/ui/avatar";
import { Breadcrumbs } from "@/components/layout/breadcrumbs";
import {
  accountNavigation,
  applicationNavigation,
  roleHome,
  type NavigationItem,
} from "@/components/layout/navigation";
import { signOut, useSession } from "@/features/auth/session";
import { cn } from "@/lib/utils";

const iconButton =
  "hover:bg-accent inline-flex size-11 shrink-0 items-center justify-center rounded-[9px]";
const sidebarItem =
  "flex min-h-11 w-full items-center gap-3 rounded-[9px] px-3 text-left text-sm font-medium";

export function Brand({
  collapsed = false,
  to = "/",
}: {
  collapsed?: boolean;
  to?: string;
}) {
  return (
    <Link
      to={to}
      aria-label="ReservaFlow, início"
      className="flex w-fit items-center gap-2.5 rounded-lg font-bold tracking-tight"
    >
      <span className="bg-primary text-primary-foreground grid size-9 shrink-0 place-items-center rounded-[10px]">
        <CalendarDays aria-hidden="true" className="size-5" />
      </span>
      {!collapsed && <span>ReservaFlow</span>}
    </Link>
  );
}

function Sidebar({
  items,
  collapsed = false,
  onNavigate,
  authenticated,
}: {
  items: NavigationItem[];
  collapsed?: boolean;
  onNavigate?: () => void;
  authenticated: boolean;
}) {
  const link = ({ to, label, icon: Icon }: NavigationItem) => (
    <NavLink
      to={to}
      end={to === "/app" || to === "/admin"}
      onClick={onNavigate}
      aria-label={label}
      title={collapsed ? label : undefined}
      className={({ isActive }) =>
        cn(
          sidebarItem,
          isActive
            ? "bg-primary text-white"
            : "text-sidebar-text hover:bg-sidebar-hover hover:text-white",
          collapsed && "justify-center px-0",
        )
      }
    >
      <Icon aria-hidden="true" className="size-[18px] shrink-0" />
      {!collapsed && <span>{label}</span>}
    </NavLink>
  );

  return (
    <nav
      aria-label="Navegação principal"
      className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 py-4"
    >
      <ul className="grid gap-1">
        {items.map((item) => (
          <li key={item.to}>{link(item)}</li>
        ))}
      </ul>
      {authenticated && (
        <ul className="mt-auto grid gap-1 border-t border-white/10 pt-3">
          <li>{link(accountNavigation)}</li>
          <li>
            <button
              type="button"
              aria-label="Sair"
              title={collapsed ? "Sair" : undefined}
              className={cn(
                sidebarItem,
                "text-sidebar-text hover:bg-sidebar-hover hover:text-white",
                collapsed && "justify-center px-0",
              )}
              onClick={() => {
                onNavigate?.();
                void signOut();
              }}
            >
              <LogOut className="size-[18px] shrink-0" aria-hidden />
              {!collapsed && "Sair"}
            </button>
          </li>
        </ul>
      )}
    </nav>
  );
}

export function AppShell({
  currentPage,
  children,
  navigation,
  ancestors,
}: {
  currentPage: string;
  children: ReactNode;
  navigation?: NavigationItem[];
  ancestors?: { to: string; label: string }[];
}) {
  const user = useSession((state) => state.user);
  const { pathname } = useLocation();
  const items = navigation ?? applicationNavigation(user?.role);
  const home = user ? roleHome(user.role) : "/";
  const parent = items.find(
    ({ to }) => to !== "/admin" && pathname.startsWith(to + "/"),
  );
  const trail =
    ancestors ??
    (parent
      ? [{ to: parent.to, label: parent.label }]
      : pathname.startsWith("/admin/")
        ? [{ to: "/admin", label: "Administração" }]
        : []);
  const [collapsed, setCollapsed] = useState(
    () => sessionStorage.getItem("reservaflow-sidebar") === "collapsed",
  );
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
          "bg-sidebar text-white sticky top-0 hidden h-dvh shrink-0 flex-col lg:flex",
          collapsed ? "w-[76px]" : "w-[236px]",
        )}
      >
        <div
          className={cn(
            "flex h-16 shrink-0 items-center border-b border-white/10",
            collapsed ? "justify-center" : "px-5",
          )}
        >
          <Brand collapsed={collapsed} to={home} />
        </div>
        <Sidebar
          items={items}
          collapsed={collapsed}
          authenticated={Boolean(user)}
        />
      </aside>
      <div className="min-w-0 flex-1">
        <header className="border-border bg-card sticky top-0 z-10 flex h-16 items-center gap-2 border-b px-3 sm:gap-3 sm:px-[22px] xl:px-[30px]">
          <button
            type="button"
            className={cn(iconButton, "hidden lg:inline-flex")}
            aria-label={collapsed ? "Expandir menu" : "Recolher menu"}
            aria-expanded={!collapsed}
            aria-controls="menu-lateral"
            onClick={() => {
              sessionStorage.setItem(
                "reservaflow-sidebar",
                collapsed ? "expanded" : "collapsed",
              );
              setCollapsed(!collapsed);
            }}
          >
            <PanelLeft aria-hidden="true" className="size-[18px]" />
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
                className="bg-sidebar fixed inset-y-0 left-0 z-40 flex w-[236px] max-w-[calc(100%-2rem)] flex-col text-white"
              >
                <Dialog.Title className="sr-only">Menu principal</Dialog.Title>
                <div className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/10 px-4">
                  <span className="font-bold">ReservaFlow</span>
                  <Dialog.Close asChild>
                    <button
                      type="button"
                      className="hover:bg-sidebar-hover grid size-11 place-items-center rounded-lg"
                      aria-label="Fechar menu"
                    >
                      <X aria-hidden="true" className="size-5" />
                    </button>
                  </Dialog.Close>
                </div>
                <Sidebar
                  items={items}
                  authenticated={Boolean(user)}
                  onNavigate={() => setMobileOpen(false)}
                />
              </Dialog.Content>
            </Dialog.Portal>
          </Dialog.Root>
          <Breadcrumbs ancestors={trail} current={currentPage} />
          {user && (
            <div className="ml-auto flex min-w-0 shrink-0 items-center gap-2">
              <span className="hidden max-w-56 truncate text-xs font-semibold sm:block">
                {user.name} {user.last_name}
              </span>
              <Avatar name={user.name} lastName={user.last_name} />
            </div>
          )}
        </header>
        <main
          id="conteudo-principal"
          tabIndex={-1}
          className="p-4 sm:p-[22px] xl:p-[30px]"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
