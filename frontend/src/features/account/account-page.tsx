import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import { Link, Navigate } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { managementLinks } from "@/components/layout/navigation";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { api, responseStatus, useSession } from "@/features/auth/session";

import { DashboardOverview } from "@/features/dashboard/dashboard-overview";
import { ProfileForm } from "./profile-form";

export function AccountPage() {
  const { user } = useSession();
  if (!user) return null;
  return (
    <AppShell currentPage="Minha conta">
      <div className="grid max-w-5xl gap-5">
        <div>
          <h1>Minha conta</h1>
          <p className="text-muted-foreground mt-1">
            Gerencie seus dados e a segurança da sua conta.
          </p>
        </div>
        <Card className="flex-row items-center" aria-labelledby="account-name">
          <Avatar
            name={user.name}
            lastName={user.last_name}
            className="size-14 text-lg"
          />
          <div className="min-w-0">
            <h2 id="account-name" className="break-words">
              {user.name} {user.last_name}
            </h2>
            <p className="text-muted-foreground break-all">{user.email}</p>
          </div>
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
        <div>
          <h1>Área administrativa</h1>
          <p className="text-muted-foreground mt-1">
            Acompanhe os recursos e as reservas do ReservaFlow.
          </p>
        </div>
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
            <h2>Gerenciamento</h2>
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
          </>
        )}
      </div>
    </AppShell>
  );
}
