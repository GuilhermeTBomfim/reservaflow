import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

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
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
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

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(profile).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }

  await page.getByRole("button", { name: "Sair" }).click();
  await page.getByLabel("E-mail").fill(newEmail);
  await page.getByLabel("Senha").fill(newPassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Ana Maria Lima" }),
  ).toBeVisible();
});
