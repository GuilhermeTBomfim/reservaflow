import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("cadastro, login, guarda de rota e logout em sessão real", async ({
  page,
}) => {
  const email = `colaborador-${randomUUID()}@example.org`;
  const password = randomUUID();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Entrar no ReservaFlow" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Faça seu cadastro" }),
  ).toHaveAttribute("href", "/cadastro");
  await expect(
    page.getByRole("link", { name: "Esqueci minha senha" }),
  ).toHaveAttribute("href", "/recuperar-senha");
  await page.goto("/app");
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Faça seu cadastro" }).click();
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(
    page.getByRole("textbox", { name: "Nome", exact: true }),
  ).toBeFocused();
  await page.getByRole("textbox", { name: "Nome", exact: true }).fill("Ana");
  await page.getByLabel("Sobrenome").fill("Teste");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(
    page.getByText("Cadastro concluído.", { exact: false }),
  ).toBeVisible();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("incorreta");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "E-mail ou senha inválidos.",
  );

  await page.getByLabel("Senha").fill(password);
  const [login] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/auth/login") && response.status() === 200,
    ),
    page.getByRole("button", { name: "Entrar", exact: true }).click(),
  ]);
  await expect(page).toHaveURL(/\/app$/);
  await expect(
    page.getByRole("heading", { name: "Minha conta" }),
  ).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  const accessToken = (await login.json()).access_token as string;
  expect(await page.context().cookies()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        name: "reservaflow_refresh",
        httpOnly: true,
        sameSite: "Lax",
      }),
    ]),
  );
  expect(
    await page.evaluate(() => localStorage.length + sessionStorage.length),
  ).toBe(0);

  await page.reload();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page.goto("/");
  await expect(page).toHaveURL("/app");
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { name: "Acesso negado" }),
  ).toBeVisible();
  const direct = await page.request.get("/api/auth/admin-access", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  expect(direct.status()).toBe(403);

  await page.getByRole("link", { name: "Voltar para minha conta" }).click();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL("/");
  await expect
    .poll(async () =>
      (await page.context().cookies()).some(
        ({ name }) => name === "reservaflow_refresh",
      ),
    )
    .toBe(false);
  await page.goto("/app");
  await expect(page).toHaveURL("/");
  expect(
    (
      await page.request.get("/api/auth/me", {
        headers: { Authorization: `Bearer ${accessToken}` },
      })
    ).status(),
  ).toBe(401);
});

test("recuperação no celular usa o link entregue pelo Mailpit", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 320, height: 680 });
  const mailpit = process.env.RESERVAFLOW_E2E_MAILPIT_URL;
  if (!mailpit) throw new Error("URL do Mailpit ausente.");
  const email = `recuperacao-${randomUUID()}@example.org`;
  const account = await request.post("/api/auth/register", {
    data: { name: "Conta", last_name: "Teste", email, password: randomUUID() },
  });
  expect(account.status()).toBe(201);

  await page.goto("/entrar");
  await page.getByRole("link", { name: "Esqueci minha senha" }).click();
  await expect(
    page.getByRole("heading", { name: "Recuperar senha" }),
  ).toBeVisible();
  await page.getByLabel("E-mail").fill(email);
  await page
    .getByRole("button", { name: "Enviar link de recuperação" })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "Se houver uma conta ativa",
  );
  const inbox = `${mailpit}/view/latest.txt?query=${encodeURIComponent(`to:${email}`)}`;
  await expect.poll(async () => (await request.get(inbox)).status()).toBe(200);
  const text = await (await request.get(inbox)).text();
  const link = text.match(
    /http:\/\/[^\s]+\/redefinir-senha#token=[\w-]{43}/,
  )?.[0];
  if (!link) throw new Error("O e-mail não contém o link esperado.");
  await page.goto(link);
  await expect(page).toHaveURL(/\/redefinir-senha$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320,
  );
  const password = randomUUID();
  await page.getByLabel(/^Nova senha/).fill(password);
  await page.getByLabel("Confirme a nova senha").fill("diferente");
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(
    page.getByLabel("Confirme a nova senha"),
  ).toHaveAccessibleDescription("As senhas precisam ser iguais.");
  await page.getByLabel("Confirme a nova senha").fill(password);
  await page.getByRole("button", { name: "Salvar nova senha" }).click();
  await expect(page.getByRole("status")).toHaveText(
    "Senha atualizada. Entre com a nova senha.",
  );
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Minha conta" }),
  ).toBeVisible();
});

test("formulário é navegável por teclado no tablet", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.goto("/entrar");
  await expect(
    page.getByRole("button", { name: "Entrar", exact: true }),
  ).toBeEnabled();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "ReservaFlow" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("E-mail")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByLabel("Senha")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    768,
  );
});

test("master acessa a área administrativa com validação real da API", async ({
  page,
}) => {
  const email = process.env.RESERVAFLOW_E2E_MASTER_EMAIL;
  const password = process.env.RESERVAFLOW_E2E_MASTER_PASSWORD;
  if (!email || !password) throw new Error("Conta master de teste ausente.");
  await page.goto("/admin");
  await expect(page).toHaveURL("/");
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill(password);
  const [grant] = await Promise.all([
    page.waitForResponse((reply) =>
      reply.url().endsWith("/api/auth/admin-access"),
    ),
    page.getByRole("button", { name: "Entrar", exact: true }).click(),
  ]);
  expect(grant.status()).toBe(204);
  await expect(page).toHaveURL(/\/admin$/);
  await expect(
    page.getByRole("heading", { name: "Área administrativa" }),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: "Minha conta" })).toBeVisible();
});
