import { Activity } from "lucide-react";
import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { AccountPage, AdminPage } from "@/features/account/account-page";
import { ManagedUsersPage } from "@/features/user-management/managed-users-page";
import { AccessDenied, RequireSession } from "@/features/auth/guards";
import { CollaboratorDashboard } from "@/features/dashboard/collaborator-dashboard";
import { CatalogPage } from "@/features/catalog/catalog-page";
import { CatalogDetail } from "@/features/catalog/catalog-detail";
import { CategoriesPage } from "@/features/categories/categories-page";
import {
  OwnReservationsPage,
  OwnReservationDetail,
} from "@/features/reservations/own-reservations-page";
import { AdminReservationsPage } from "@/features/reservations/admin-reservations-page";
import {
  ResourceEditor,
  ResourcesPage,
} from "@/features/resources/resources-page";
import { HomePage } from "@/features/home/home-page";

const LoginPage = lazy(() =>
  import("@/features/auth/auth-pages").then((pages) => ({
    default: pages.LoginPage,
  })),
);
const RegisterPage = lazy(() =>
  import("@/features/auth/auth-pages").then((pages) => ({
    default: pages.RegisterPage,
  })),
);
const RecoveryPage = lazy(() =>
  import("@/features/auth/auth-pages").then((pages) => ({
    default: pages.RecoveryPage,
  })),
);
const ResetPage = lazy(() =>
  import("@/features/auth/auth-pages").then((pages) => ({
    default: pages.ResetPage,
  })),
);

export function App() {
  return (
    <Suspense
      fallback={
        <p role="status" className="p-8">
          Carregando página…
        </p>
      }
    >
      <Routes>
        <Route path="/" element={<LoginPage />} />
        <Route
          path="/status"
          element={
            <AppShell
              currentPage="Diagnóstico"
              navigation={[
                { to: "/status", label: "Diagnóstico", icon: Activity },
              ]}
            >
              <HomePage />
            </AppShell>
          }
        />
        <Route path="/entrar" element={<LoginPage />} />
        <Route path="/cadastro" element={<RegisterPage />} />
        <Route path="/recuperar-senha" element={<RecoveryPage />} />
        <Route path="/redefinir-senha" element={<ResetPage />} />
        <Route
          path="/app"
          element={
            <RequireSession>
              <AccountPage />
            </RequireSession>
          }
        />
        <Route
          path="/app/painel"
          element={
            <RequireSession roles={["collaborator"]}>
              <CollaboratorDashboard />
            </RequireSession>
          }
        />
        <Route
          path="/app/recursos"
          element={
            <RequireSession roles={["collaborator"]}>
              <CatalogPage />
            </RequireSession>
          }
        />
        <Route
          path="/app/recursos/:resourceId"
          element={
            <RequireSession roles={["collaborator"]}>
              <CatalogDetail />
            </RequireSession>
          }
        />
        <Route
          path="/app/reservas"
          element={
            <RequireSession roles={["collaborator"]}>
              <OwnReservationsPage />
            </RequireSession>
          }
        />
        <Route
          path="/app/reservas/:reservationId"
          element={
            <RequireSession roles={["collaborator"]}>
              <OwnReservationDetail key="detail" />
            </RequireSession>
          }
        />
        <Route
          path="/app/reservas/:reservationId/reagendar"
          element={
            <RequireSession roles={["collaborator"]}>
              <OwnReservationDetail key="reschedule" rescheduling />
            </RequireSession>
          }
        />
        <Route
          path="/admin"
          element={
            <RequireSession roles={["master", "admin"]}>
              <AdminPage />
            </RequireSession>
          }
        />
        <Route
          path="/admin/administradores"
          element={
            <RequireSession roles={["master"]}>
              <ManagedUsersPage key="administrator" type="administrator" />
            </RequireSession>
          }
        />
        <Route
          path="/admin/colaboradores"
          element={
            <RequireSession roles={["master", "admin"]}>
              <ManagedUsersPage key="collaborator" type="collaborator" />
            </RequireSession>
          }
        />
        <Route
          path="/admin/categorias"
          element={
            <RequireSession roles={["master", "admin"]}>
              <CategoriesPage />
            </RequireSession>
          }
        />
        <Route
          path="/admin/recursos"
          element={
            <RequireSession roles={["master", "admin"]}>
              <ResourcesPage />
            </RequireSession>
          }
        />
        <Route
          path="/admin/recursos/novo"
          element={
            <RequireSession roles={["master", "admin"]}>
              <ResourceEditor key="new" />
            </RequireSession>
          }
        />
        <Route
          path="/admin/recursos/:resourceId/editar"
          element={
            <RequireSession roles={["master", "admin"]}>
              <ResourceEditor key="edit" editing />
            </RequireSession>
          }
        />
        <Route
          path="/admin/reservas"
          element={
            <RequireSession roles={["master", "admin"]}>
              <AdminReservationsPage />
            </RequireSession>
          }
        />
        <Route path="/acesso-negado" element={<AccessDenied />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
