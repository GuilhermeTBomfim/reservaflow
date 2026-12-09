import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, ChevronRight, LogOut } from "lucide-react";
import { Link, Navigate } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { managementLinks } from "@/components/layout/navigation";
import { Card } from "@/components/ui/card";
import {
  api,
  responseStatus,
  signOut,
  useSession,
} from "@/features/auth/session";

import { DashboardOverview } from "@/features/dashboard/dashboard-overview";
import { ProfileForm } from "./profile-form";

const roleLabel = {
  master: "Master",
  admin: "Administrador",
  collaborator: "Colaborador",
};

export function AccountPage() {
  const { user } = useSession();
  if (!user) return null;
  return (
    <AppShell currentPage="Minha conta">
      <div className="grid max-w-lg gap-5">
        <h1 className="text-3xl font-semibold tracking-tight">Minha conta</h1>
        <Card aria-labelledby="account-name">
          <div className="min-w-0">
            <h2 id="account-name" className="text-lg font-semibold">
              {user.name} {user.last_name}
            </h2>
            <p className="text-muted-foreground mt-1 text-sm break-all">
              {user.email}
            </p>
            <p className="mt-3 text-sm font-medium">{roleLabel[user.role]}</p>
          </div>
          {user.role !== "collaborator" && (
            <Link
              to="/admin"
              className="text-primary flex w-fit items-center gap-2 rounded-sm text-sm font-semibold"
            >
              Área administrativa{" "}
              <ArrowUpRight aria-hidden="true" className="size-4" />
            </Link>
          )}
          <button
            type="button"
            className="border-input hover:bg-accent flex min-h-10 w-fit items-center gap-2 rounded-lg border px-3 text-sm font-medium"
            onClick={() => void signOut()}
          >
            <LogOut aria-hidden="true" className="size-4" /> Sair
          </button>
        </Card>
        <ProfileForm key={user.id} user={user} />
      </div>
    </AppShell>
  );
}

export function AdminPage() {
  const user = useSession((state) => state.user);
  const userId = user?.id;
  const access = useQuery({
    queryKey: ["private", userId, "admin-access"],
    queryFn: ({ signal }) =>
      api.get<void>("/auth/admin-access", { signal }).then(() => true),
    staleTime: 0,
  });

  if (responseStatus(access.error) === 403)
    return <Navigate to="/acesso-negado" replace />;
  return (
    <AppShell currentPage="Área administrativa">
      <div className="grid gap-5">
        <h1 className="text-3xl font-semibold tracking-tight">
          Área administrativa
        </h1>
        {access.isPending && <p role="status">Verificando acesso…</p>}
        {access.isError && (
          <div role="alert" className="grid gap-2">
            <p>Não foi possível verificar a permissão.</p>
            <button
              type="button"
              className="text-primary w-fit underline"
              onClick={() => void access.refetch()}
            >
              Tentar novamente
            </button>
          </div>
        )}
        {access.isSuccess && (
          <>
            <DashboardOverview userId={userId} />
            <ul
              className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"
              aria-label="Atalhos administrativos"
            >
              {managementLinks(user?.role).map(({ to, label, icon: Icon }) => (
                <li key={to}>
                  <Link
                    to={to}
                    className="border-border bg-card hover:border-primary flex min-h-20 items-center gap-3 rounded-xl border p-4 font-medium shadow-sm"
                  >
                    <span className="bg-accent text-primary grid size-10 shrink-0 place-items-center rounded-lg">
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    <span className="min-w-0 flex-1">{label}</span>
                    <ChevronRight
                      aria-hidden="true"
                      className="text-muted-foreground size-4 shrink-0"
                    />
                  </Link>
                </li>
              ))}
            </ul>
            <Link to="/app" className="text-primary w-fit underline">
              Minha conta
            </Link>
          </>
        )}
      </div>
    </AppShell>
  );
}
