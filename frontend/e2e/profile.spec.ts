import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { expectResponsive } from "./responsive";

test("colaborador atualiza o próprio perfil e confirma a senha atual", async ({
  page,
}) => {
  const email = `perfil-${randomUUID()}@example.org`;
  const newEmail = `perfil-${randomUUID()}@example.org`;
  const password = randomUUID();
  const newPassword = randomUUID();
  const registration = await page.request.post("/api/auth/register", {
    data: { name: "Ana", last_name: "Lima", email, password },
  });
  expect(registration.status()).toBe(201);

  await page.goto("/");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL("/app/painel");
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Minha conta" })
    .click();
  const profile = page.getByRole("region", { name: "Editar perfil" });
  const save = profile.getByRole("button", { name: "Salvar perfil" });
  await profile
    .getByRole("textbox", { name: "Nome", exact: true })
    .fill("Ana Maria");
  await save.click();
  await expect(
    page.getByRole("heading", { name: "Ana Maria Lima" }),
  ).toBeVisible();

  await profile.getByRole("textbox", { name: "E-mail" }).fill(newEmail);
  await profile.getByLabel("Nova senha").fill(newPassword);
  await save.click();
  await expect(profile.getByText("Informe a senha atual.")).toBeVisible();
  await profile.getByLabel("Senha atual").fill("senha inválida");
  await save.click();
  await expect(profile.getByRole("alert")).toHaveText(
    "A senha atual está incorreta.",
  );
  await profile.getByLabel("Senha atual").fill(password);
  await save.click();
  await expect(profile.getByRole("status")).toHaveText("Perfil atualizado.");
  await expect(profile.getByLabel("Nova senha")).toHaveValue("");

  await expectResponsive(page, profile);
  await profile.getByLabel(/^Nome\b/).focus();
  await page.keyboard.press("Tab");
  await expect(profile.getByLabel("Sobrenome")).toBeFocused();

  await page.getByRole("button", { name: "Sair" }).click();
  await page.getByLabel("E-mail").fill(newEmail);
  await page.getByLabel("Senha", { exact: true }).fill(newPassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL("/app/painel");
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Minha conta" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Ana Maria Lima" }),
  ).toBeVisible();
});
