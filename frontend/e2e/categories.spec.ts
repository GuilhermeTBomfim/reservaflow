import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("master cadastra, renomeia, filtra e desativa uma categoria", async ({
  page,
}) => {
  const email = process.env.RESERVAFLOW_E2E_MASTER_EMAIL;
  const password = process.env.RESERVAFLOW_E2E_MASTER_PASSWORD;
  if (!email || !password)
    throw new Error("Conta master de teste indisponível.");

  await page.goto("/");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Área administrativa" })
    .click();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Categorias" })
    .click();

  const name = `Áudio ${randomUUID()}`;
  const add = page.getByRole("button", { name: "Nova categoria" });
  const dialog = page.getByRole("dialog");
  const field = dialog.getByRole("textbox", { name: "Nome", exact: true });
  const save = dialog.getByRole("button", { name: "Salvar" });
  await add.click();
  await expect(field).toBeFocused();
  await field.fill(` ${name} `);
  await save.click();
  await expect(add).toBeFocused();

  await add.click();
  await field.fill(name.toUpperCase());
  await save.click();
  await expect(dialog.getByRole("alert")).toHaveText(
    "Já existe uma categoria com esse nome.",
  );
  await dialog.getByRole("button", { name: "Cancelar" }).click();

  await page.getByRole("searchbox").fill(name);
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  const row = page.getByRole("row").filter({ hasText: name });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: `Editar ${name}` }).click();
  const renamed = `${name} e vídeo`;
  await field.fill(renamed);
  await save.click();
  await expect(row).toContainText(renamed);

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(row).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }

  await row.getByRole("button", { name: `Desativar ${renamed}` }).click();
  await dialog.getByRole("button", { name: "Confirmar desativação" }).click();
  await expect(row).toContainText("Inativa");
  await page.getByLabel("Situação").selectOption("active");
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(
    page.getByText("Nenhuma categoria encontrada nesta página."),
  ).toBeVisible();
  await page.getByLabel("Situação").selectOption("inactive");
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(row).toBeVisible();
});
