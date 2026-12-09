import {
  CalendarDays,
  CircleUserRound,
  LayoutGrid,
  MapPinHouse,
  ShieldCheck,
  Tags,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/features/auth/session";

export type NavigationItem = {
  to: string;
  label: string;
  icon: LucideIcon;
};

export const accountNavigation: NavigationItem = {
  to: "/app",
  label: "Minha conta",
  icon: CircleUserRound,
};

const collaboratorDashboard: NavigationItem = {
  to: "/app/painel",
  label: "Meu painel",
  icon: LayoutGrid,
};

const catalogNavigation: NavigationItem = {
  to: "/app/recursos",
  label: "Catálogo de recursos",
  icon: MapPinHouse,
};

const ownReservations: NavigationItem = {
  to: "/app/reservas",
  label: "Minhas reservas",
  icon: CalendarDays,
};

const adminHome: NavigationItem = {
  to: "/admin",
  label: "Área administrativa",
  icon: LayoutGrid,
};

const administratorNavigation: NavigationItem = {
  to: "/admin/administradores",
  label: "Administradores",
  icon: ShieldCheck,
};

const managementNavigation: NavigationItem[] = [
  { to: "/admin/colaboradores", label: "Colaboradores", icon: UsersRound },
  { to: "/admin/categorias", label: "Categorias", icon: Tags },
  { to: "/admin/recursos", label: "Recursos", icon: MapPinHouse },
  { to: "/admin/reservas", label: "Reservas", icon: CalendarDays },
];

export function managementLinks(role: Role | undefined): NavigationItem[] {
  if (role === "master")
    return [administratorNavigation, ...managementNavigation];
  if (role === "admin") return managementNavigation;
  return [];
}

export function applicationNavigation(
  role: Role | undefined,
): NavigationItem[] {
  if (role === "collaborator")
    return [collaboratorDashboard, catalogNavigation, ownReservations];
  const management = managementLinks(role);
  return management.length ? [adminHome, ...management] : [];
}

export function roleHome(role: Role) {
  return role === "collaborator" ? collaboratorDashboard.to : adminHome.to;
}
