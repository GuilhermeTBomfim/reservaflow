import { randomUUID } from "node:crypto";
import { expect, test, type Locator } from "@playwright/test";

async function expectFooterSpacing(field: Locator, save: Locator) {
  const footer = save.locator("..");
  await expect(footer).toBeInViewport();
  const footerTop = (await footer.boundingBox())!.y;
  const lastField = (await field.boundingBox())!;
  expect(footerTop - lastField.y - lastField.height).toBeGreaterThanOrEqual(24);
}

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
  await page.getByLabel("Senha", { exact: true }).fill(masterPassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL("/admin");
  await page
    .getByRole("main")
    .getByRole("link", { name: "Administradores" })
    .click();

  const create = page.getByRole("button", { name: "Novo administrador" });
  await page.setViewportSize({ width: 1301, height: 614 });
  await create.click();
  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", { name: "Salvar" });
  const guidance = dialog.getByText("Use pelo menos 8 caracteres.");
  await expectFooterSpacing(guidance, save);

  await page.setViewportSize({ width: 390, height: 500 });
  const scroll = dialog.locator("form").locator("..");
  await expect(save).toBeInViewport();
  const savePosition = await save.boundingBox();
  await scroll.evaluate((body) => {
    body.scrollTop = body.scrollHeight;
  });
  await expect(guidance).toBeInViewport();
  await expectFooterSpacing(guidance, save);
  expect((await save.boundingBox())?.y).toBe(savePosition?.y);
  await page.setViewportSize({ width: 1301, height: 614 });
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
  await expectFooterSpacing(dialog.getByLabel("E-mail"), save);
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
