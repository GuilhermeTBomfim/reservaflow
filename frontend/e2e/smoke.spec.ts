import { expect, test } from "@playwright/test";

test("a página de diagnóstico alcança a API do Compose", async ({ page }) => {
  await page.goto("/status");
  await expect(
    page.getByRole("heading", { name: "ReservaFlow" }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("API disponível.");
  await expect(
    page.getByRole("link", { name: "Documentação da API" }),
  ).toHaveAttribute("href", "/docs");

  const openapi = await page.request.get("/openapi.json");
  expect(openapi.ok()).toBeTruthy();
  expect((await openapi.json()).paths).toHaveProperty("/health");

  const auth = await page.request.post("/api/auth/register", { data: {} });
  expect(auth.status()).toBe(422);
  expect((await auth.json()).detail).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ loc: ["body", "email"] }),
    ]),
  );
});

test("o shell do desktop oferece atalho para conteúdo e menu recolhível", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/status");

  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("link", { name: "Ir para o conteúdo" }),
  ).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();

  const toggle = page.getByRole("button", { name: "Recolher menu" });
  await toggle.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", { name: "Expandir menu" }),
  ).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(
    page
      .getByRole("navigation", { name: "Navegação principal" })
      .getByRole("link", { name: "Diagnóstico" }),
  ).toHaveAttribute("aria-current", "page");
});

for (const width of [320, 768]) {
  test(`o menu de ${width}px mantém foco e largura da página`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/status");

    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const trigger = page.getByRole("button", { name: "Abrir menu" });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await expect(trigger).toBeFocused();
    await page.keyboard.press("Enter");

    const menu = page.getByRole("dialog", { name: "Menu principal" });
    await expect(menu).toBeVisible();
    await expect(
      menu.getByRole("button", { name: "Fechar menu" }),
    ).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(menu.getByRole("link", { name: "Diagnóstico" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(
      menu.getByRole("button", { name: "Fechar menu" }),
    ).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();

    await page.keyboard.press("Enter");
    await menu.getByRole("link", { name: "Diagnóstico" }).click();
    await expect(menu).toBeHidden();
    await expect(
      page.getByRole("heading", { name: "ReservaFlow" }),
    ).toBeVisible();
  });
}
