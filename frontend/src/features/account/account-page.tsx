import { useQuery } from "@tanstack/react-query";
import { ArrowUpRight, LogOut } from "lucide-react";
import { Link, Navigate } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { Card } from "@/components/ui/card";
import {
  api,
  responseStatus,
  signOut,
  useSession,
} from "@/features/auth/session";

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
      <div className="grid max-w-lg gap-5">
        <h1 className="text-3xl font-semibold tracking-tight">
          Área administrativa
        </h1>
        {access.isFetching && <p role="status">Verificando acesso…</p>}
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
        {access.isSuccess && !access.isFetching && (
          <div className="grid gap-3">
            {user?.role === "master" && (
              <Link
                to="/admin/administradores"
                className="text-primary w-fit underline"
              >
                Administradores
              </Link>
            )}
            <Link
              to="/admin/colaboradores"
              className="text-primary w-fit underline"
            >
              Colaboradores
            </Link>
            <Link
              to="/admin/categorias"
              className="text-primary w-fit underline"
            >
              Categorias
            </Link>
            <Link to="/app" className="text-primary w-fit underline">
              Minha conta
            </Link>
          </div>
        )}
      </div>
    </AppShell>
  );
}
