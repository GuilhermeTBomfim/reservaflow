import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "@/App";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test("exibe a disponibilidade da API e o acesso à documentação", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ status: "ok" })),
  );

  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );

  expect(screen.getByRole("heading", { name: "ReservaFlow" })).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Documentação da API" }),
  ).toHaveAttribute("href", "/docs");
  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("API disponível."),
  );
});

test("informa indisponibilidade se a API enviar uma resposta inválida", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ status: "invalid" })),
  );

  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );

  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("API indisponível."),
  );
});
