import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";

test("colaborador filtra o catálogo e seleciona um horário disponível", async ({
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
  const headers = {
    Authorization: `Bearer ${(await master.json()).access_token as string}`,
  };
  const suffix = randomUUID();
  const collaboratorEmail = `catalogo-${suffix}@example.org`;
  const collaboratorPassword = randomUUID();
  const collaborator = await request.post("/api/admin/collaborators", {
    headers,
    data: {
      name: "Carol",
      last_name: "Rocha",
      email: collaboratorEmail,
      password: collaboratorPassword,
    },
  });
  expect(collaborator.status()).toBe(201);

  const category = await request.post("/api/admin/categories", {
    headers,
    data: { name: `Salas de reunião ${suffix}` },
  });
  expect(category.status()).toBe(201);
  const { id: categoryId } = (await category.json()) as { id: number };
  const name = `Sala Ipê ${suffix}`;
  const future = new Date(Date.now() + 3 * 86_400_000);
  const date = future.toISOString().slice(0, 10);
  const resource = await request.post("/api/admin/resources", {
    headers,
    data: {
      category_id: categoryId,
      name,
      location: "Prédio principal",
      capacity: 6,
      image_url: "/images/ipe.webp",
      min_booking_minutes: 30,
      max_booking_minutes: 90,
      slot_interval_minutes: 30,
      availability: [
        {
          day_of_week: (future.getUTCDay() + 6) % 7,
          start_time: "09:00",
          end_time: "12:00",
        },
      ],
    },
  });
  expect(resource.status()).toBe(201);

  await page.goto("/");
  await page.getByLabel("E-mail").fill(collaboratorEmail);
  await page.getByLabel("Senha").fill(collaboratorPassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await page
    .getByRole("navigation", { name: "Navegação principal" })
    .getByRole("link", { name: "Catálogo de recursos" })
    .click();

  const apply = page.getByRole("button", { name: "Aplicar filtros" });
  await page.getByLabel("Nome do recurso").fill(name);
  await page
    .getByLabel("Categoria", { exact: true })
    .selectOption(String(categoryId));
  await page.getByLabel(/^Dia\b/).fill(date);
  await page.getByLabel("Horário de início").fill("09:15");
  await apply.click();
  await expect(
    page.getByText("Nenhum recurso corresponde aos filtros."),
  ).toBeVisible();

  await page.getByLabel("Horário de início").fill("09:00");
  await page.getByLabel("Duração (minutos)").fill("60");
  await apply.click();
  await page.getByRole("link", { name: `Ver horários de ${name}` }).click();
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByLabel(/^Dia\b/)).toHaveValue(date);
  const duration = page.getByLabel("Duração (minutos)");
  await expect(duration).toHaveValue("60");
  const firstSlot = page.getByRole("radio", { name: "09:00–10:00" });
  await firstSlot.focus();
  await page.keyboard.press("Space");
  await expect(firstSlot).toBeChecked();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: "09:30–10:30" })).toBeChecked();

  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
  await page
    .getByLabel(/^Dia\b/)
    .fill(new Date(future.getTime() + 86_400_000).toISOString().slice(0, 10));
  await expect(page.getByRole("status")).toHaveText(
    "Não há horários disponíveis para este dia e duração.",
  );
  await page.getByRole("link", { name: "Voltar ao catálogo" }).click();
  await expect(page.getByLabel("Horário de início")).toHaveValue("09:00");
});
