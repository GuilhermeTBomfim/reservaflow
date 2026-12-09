import { expect, test } from "@playwright/test";

const sections = [
  { label: "Área administrativa", path: "/admin" },
  {
    label: "Administradores",
    path: "/admin/administradores",
    action: "Novo administrador",
  },
  {
    label: "Colaboradores",
    path: "/admin/colaboradores",
    action: "Novo colaborador",
  },
  { label: "Categorias", path: "/admin/categorias", action: "Nova categoria" },
  { label: "Minha conta", path: "/app" },
];

test("master autentica e navega pelo menu no desktop e no celular", async ({
  page,
}) => {
  const email = process.env.RESERVAFLOW_E2E_MASTER_EMAIL;
  const password = process.env.RESERVAFLOW_E2E_MASTER_PASSWORD;
  if (!email || !password)
    throw new Error("Conta master de teste indisponível.");

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin");
  await expect(page).toHaveURL("/");
  await expect(
    page.getByRole("heading", { name: "Entrar no ReservaFlow" }),
  ).toBeVisible();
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

  const menu = page.getByRole("navigation", { name: "Navegação principal" });
  const main = page.getByRole("main");
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    const mobile = width < 1024;
    for (const section of sections) {
      if (mobile)
        await page.getByRole("button", { name: "Abrir menu" }).click();
      const link = menu.getByRole("link", { name: section.label, exact: true });
      await expect(link).toHaveAttribute("href", section.path);
      await link.click();
      if (mobile)
        await expect(
          page.getByRole("dialog", { name: "Menu principal" }),
        ).toHaveCount(0);
      else await expect(link).toHaveAttribute("aria-current", "page");
      await expect(page).toHaveURL(new RegExp(`${section.path}$`));
      await expect(
        main.getByRole("heading", { name: section.label, exact: true }),
      ).toBeVisible();

      if (section.action) {
        await expect(
          main.getByRole("button", { name: section.action }),
        ).toBeVisible();
        await expect(main.getByRole("searchbox")).toBeVisible();
        await expect(
          main
            .getByRole("table")
            .or(
              main.getByText(
                /^Nenhum(a)? (administrador|colaborador|categoria) encontrad[oa] nesta página\.$/,
              ),
            ),
        ).toBeVisible();
      }
      if (section.path === "/admin") {
        await expect(
          main.getByRole("link", { name: "Minha conta" }),
        ).toHaveAttribute("href", "/app");
        for (const child of sections.slice(1, 4)) {
          await expect(
            main.getByRole("link", { name: child.label, exact: true }),
          ).toHaveAttribute("href", child.path);
        }
      }
      if (section.path === "/app") {
        await expect(
          main.getByRole("region", { name: "Editar perfil" }),
        ).toBeVisible();
      }
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }
  }
});
