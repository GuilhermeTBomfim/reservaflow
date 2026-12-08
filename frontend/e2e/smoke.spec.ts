import { expect, test } from "@playwright/test";

test("a página inicial alcança a API do Compose", async ({ page }) => {
  await page.goto("/");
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
});
