import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("master cadastra, edita, filtra e desativa administradores", async ({
  page,
}) => {
  const masterEmail = process.env.RESERVAFLOW_E2E_MASTER_EMAIL;
  const masterPassword = process.env.RESERVAFLOW_E2E_MASTER_PASSWORD;
  if (!masterEmail || !masterPassword)
    throw new Error("Conta master de teste indisponível.");

  const email = `admin-${randomUUID()}@example.org`;
  await page.goto("/");
  await page.getByLabel("E-mail").fill(masterEmail);
  await page.getByLabel("Senha").fill(masterPassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Área administrativa" })
    .click();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Administradores" })
    .click();

  const create = page.getByRole("button", { name: "Novo administrador" });
  await create.click();
  const dialog = page.getByRole("dialog");
  await expect(
    dialog.getByRole("textbox", { name: "Nome", exact: true }),
  ).toBeFocused();
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog.getByText("Informe o nome.")).toBeVisible();
  await dialog.getByRole("textbox", { name: "Nome", exact: true }).fill("Ana");
  await dialog.getByLabel("Sobrenome").fill("Oliveira");
  await dialog.getByLabel("E-mail").fill(email);
  await dialog.getByLabel("Senha inicial").fill(randomUUID());
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(dialog).toHaveCount(0);
  await expect(create).toBeFocused();

  await page.getByRole("searchbox").fill(email);
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(page).toHaveURL(/search=/);
  const row = page.getByRole("row").filter({ hasText: email });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Editar Ana Oliveira" }).click();
  await dialog
    .getByRole("textbox", { name: "Nome", exact: true })
    .fill("Ana Maria");
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(row).toContainText("Ana Maria Oliveira");

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(
      page.getByRole("heading", { name: "Administradores" }),
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }

  await row
    .getByRole("button", { name: "Desativar Ana Maria Oliveira" })
    .click();
  await dialog.getByRole("button", { name: "Confirmar desativação" }).click();
  await expect(row).toContainText("Inativo");
  await page.getByLabel("Situação").selectOption("active");
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(
    page.getByText("Nenhum administrador encontrado nesta página."),
  ).toBeVisible();
  await page.getByLabel("Situação").selectOption("inactive");
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(row).toBeVisible();
});
