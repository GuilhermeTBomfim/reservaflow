import { useEffect, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router";
import {
  restoreSession,
  retryRestore,
  useSession,
  type Role,
} from "@/features/auth/session";

export function useRestoreSession() {
  useEffect(() => {
    void restoreSession();
  }, []);
}

export function RequireSession({
  roles,
  children,
}: {
  roles?: readonly Role[];
  children: ReactNode;
}) {
  const { status, user } = useSession();
  const location = useLocation();
  useRestoreSession();

  if (status === "initial") {
    return (
      <p className="p-8" role="status">
        Verificando sua sessão…
      </p>
    );
  }
  if (status === "unavailable") {
    return (
      <main className="mx-auto grid max-w-md gap-4 px-5 py-12">
        <h1 className="text-2xl font-semibold">
          Não foi possível verificar a sessão
        </h1>
        <button
          className="text-primary w-fit underline"
          onClick={() => void retryRestore()}
        >
          Tentar novamente
        </button>
      </main>
    );
  }
  if (!user) {
    return (
      <Navigate to="/entrar" replace state={{ from: location.pathname }} />
    );
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to="/acesso-negado" replace />;
  }
  return children;
}

export function AccessDenied() {
  return (
    <main className="mx-auto grid max-w-md gap-4 px-5 py-12">
      <h1 className="text-2xl font-semibold">Acesso negado</h1>
      <p className="text-muted-foreground">
        Seu perfil não tem permissão para acessar esta área.
      </p>
      <Link className="text-primary w-fit underline" to="/app">
        Voltar para minha conta
      </Link>
    </main>
  );
}
