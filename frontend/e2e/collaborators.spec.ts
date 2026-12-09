import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("administrador gerencia colaboradores no padrão compartilhado", async ({
  page,
  request,
  baseURL,
}) => {
  const email = process.env.RESERVAFLOW_E2E_MASTER_EMAIL;
  const password = process.env.RESERVAFLOW_E2E_MASTER_PASSWORD;
  if (!email || !password || !baseURL)
    throw new Error("Ambiente de teste incompleto.");

  const master = await request.post("/api/auth/login", {
    headers: { Origin: baseURL },
    data: { email, password },
  });
  expect(master.status()).toBe(200);
  const adminEmail = `gestor-${randomUUID()}@example.org`;
  const adminPassword = randomUUID();
  const admin = await request.post("/api/admin/administrators", {
    headers: {
      Authorization: `Bearer ${(await master.json()).access_token as string}`,
    },
    data: {
      name: "Ana",
      last_name: "Gestora",
      email: adminEmail,
      password: adminPassword,
    },
  });
  expect(admin.status()).toBe(201);

  await page.goto("/");
  await page.getByLabel("E-mail").fill(adminEmail);
  await page.getByLabel("Senha").fill(adminPassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Área administrativa" })
    .click();
  const menu = page.getByRole("navigation", { name: "Navegação principal" });
  await expect(menu.getByRole("link", { name: "Administradores" })).toHaveCount(
    0,
  );
  await expect(menu.getByRole("link", { name: "Categorias" })).toBeVisible();
  const adminArea = page.getByRole("main");
  await expect(
    adminArea.getByRole("link", { name: "Categorias" }),
  ).toBeVisible();
  await expect(
    adminArea.getByRole("link", { name: "Administradores" }),
  ).toHaveCount(0);

  await menu.getByRole("link", { name: "Colaboradores" }).click();
  await page.getByRole("button", { name: "Novo colaborador" }).click();
  const dialog = page.getByRole("dialog");
  const collaboratorEmail = `colaborador-${randomUUID()}@example.org`;
  await dialog
    .getByRole("textbox", { name: "Nome", exact: true })
    .fill("Célia");
  await dialog.getByLabel("Sobrenome").fill("Rocha");
  await dialog.getByLabel("E-mail").fill(collaboratorEmail);
  await dialog.getByLabel("Senha inicial").fill(randomUUID());
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("searchbox").fill(collaboratorEmail);
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  const row = page.getByRole("row").filter({ hasText: collaboratorEmail });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Desativar Célia Rocha" }).click();
  await dialog.getByRole("button", { name: "Confirmar desativação" }).click();
  await expect(row).toContainText("Inativo");
  await page.goto("/admin/administradores");
  await expect(
    page.getByRole("heading", { name: "Acesso negado" }),
  ).toBeVisible();
});
