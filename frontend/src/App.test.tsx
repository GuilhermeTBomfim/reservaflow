import "@testing-library/jest-dom/vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, test, vi } from "vitest";
import { App } from "@/App";
import { authHttp } from "@/features/auth/session";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("exibe a disponibilidade da API e o acesso à documentação", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(Response.json({ status: "ok" })),
  );

  render(
    <MemoryRouter initialEntries={["/status"]}>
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
    <MemoryRouter initialEntries={["/status"]}>
      <App />
    </MemoryRouter>,
  );

  await waitFor(() =>
    expect(screen.getByRole("status")).toHaveTextContent("API indisponível."),
  );
});

test("abre o login e oferece cadastro e recuperação no endereço principal", async () => {
  vi.spyOn(authHttp, "post").mockRejectedValue({
    isAxiosError: true,
    response: { status: 401 },
  });
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  expect(
    await screen.findByRole("heading", { name: "Entrar no ReservaFlow" }),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Faça seu cadastro" }),
  ).toHaveAttribute("href", "/cadastro");
  expect(
    screen.getByRole("link", { name: "Esqueci minha senha" }),
  ).toHaveAttribute("href", "/recuperar-senha");
});
