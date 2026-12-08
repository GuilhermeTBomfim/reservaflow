import { Route, Routes } from "react-router";
import { AppShell } from "@/components/layout/app-shell";
import { HomePage } from "@/features/home/home-page";

export function App() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <AppShell currentPage="Início">
            <HomePage />
          </AppShell>
        }
      />
    </Routes>
  );
}
