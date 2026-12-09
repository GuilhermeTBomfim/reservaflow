import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { expectResponsive } from "./responsive";

test("colaborador filtra, reserva, reagenda e cancela pelo catálogo", async ({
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
  const display = (date: string) => date.split("-").reverse().join("/");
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
  await page.getByLabel("Senha", { exact: true }).fill(collaboratorPassword);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  const menu = page.getByRole("navigation", { name: "Navegação principal" });
  await menu.getByRole("link", { name: "Meu painel" }).click();
  const metrics = page.getByLabel("Indicadores de reservas");
  await expect(metrics.locator("dd")).toHaveText(["0", "0", "0"]);
  await expect(page.getByText("Nenhuma reserva futura.")).toBeVisible();
  await expect(page.getByText("Nenhuma reserva recente.")).toBeVisible();
  await menu.getByRole("link", { name: "Minha conta" }).click();
  await expect(
    page.getByRole("heading", { name: "Editar perfil" }),
  ).toBeVisible();
  await menu.getByRole("link", { name: "Meu painel" }).click();
  await page
    .getByRole("main")
    .getByRole("link", { name: "Nova reserva", exact: true })
    .click();

  const apply = page.getByRole("button", { name: "Aplicar filtros" });
  await page.getByLabel("Nome do recurso").fill(name);
  await page
    .getByLabel("Categoria", { exact: true })
    .selectOption(String(categoryId));
  await page.getByLabel(/^Dia\b/).fill(display(date));
  await apply.click();
  const resourceLink = page.getByRole("link", {
    name: `Ver horários de ${name}`,
  });
  await expect(resourceLink).toBeVisible();
  await expect(page).toHaveURL(/date=/);
  await expect(page).not.toHaveURL(/start_time=/);
  await expectResponsive(page, resourceLink);

  await page.getByLabel("Horário de início").fill("09:15");
  await apply.click();
  await expect(
    page.getByText("Nenhum recurso corresponde aos filtros."),
  ).toBeVisible();

  const timeFilter = page.getByLabel("Horário de início");
  await timeFilter.fill("24:00");
  await apply.click();
  await expect(timeFilter).toHaveAccessibleDescription(/entre 00:00 e 23:59/);

  await timeFilter.fill("09h");
  await page.getByLabel("Duração (minutos)").fill("60");
  await apply.click();
  await expect(page).toHaveURL(/start_time=09%3A00/);
  await expect(timeFilter).toHaveValue("09:00");
  await expect(resourceLink).toBeVisible();
  const repeatedSearch = page.waitForResponse((reply) => {
    const url = new URL(reply.url());
    return (
      url.pathname === "/api/catalog/resources" &&
      url.searchParams.get("start_time") === "09:00"
    );
  });
  await apply.click();
  expect((await repeatedSearch).status()).toBe(200);
  await resourceLink.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  await expect(page.getByRole("heading", { name })).toBeVisible();
  await expect(page.getByLabel(/^Dia\b/)).toHaveValue(display(date));
  const duration = page.getByLabel("Duração (minutos)");
  await expect(duration).toHaveValue("60");
  const firstSlot = page.getByRole("button", { name: "09:00–10:00" });
  await firstSlot.focus();
  await page.keyboard.press("Space");
  await expect(firstSlot).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("button", { name: "09:30–10:30" }),
  ).toHaveAttribute("aria-pressed", "true");

  await expectResponsive(
    page,
    page.getByRole("group", { name: "Horários disponíveis · Bahia" }),
  );
  await page
    .getByLabel(/^Dia\b/)
    .fill(
      display(
        new Date(future.getTime() + 86_400_000).toISOString().slice(0, 10),
      ),
    );
  await expect(page.getByRole("status")).toHaveText(
    "Não há horários disponíveis para este dia e duração.",
  );
  await page.getByRole("link", { name: "Voltar ao catálogo" }).click();
  await expect(page.getByLabel("Horário de início")).toHaveValue("09:00");
  await resourceLink.click();

  const book = page.getByRole("button", { name: "Reservar", exact: true });
  await page.getByText("09:00–10:00", { exact: true }).click();
  await book.click();
  await expect(page.getByRole("alert")).toHaveText("Informe a finalidade.");
  await page.getByLabel(/^Finalidade/).fill("Reunião da equipe");

  const { id: resourceId } = (await resource.json()) as { id: number };
  const { id: collaboratorId } = (await collaborator.json()) as { id: number };
  const blockSlot = (start: string, end: string, userId = collaboratorId) =>
    request.post("/api/admin/reservations", {
      headers,
      data: {
        user_id: userId,
        resource_id: resourceId,
        start_at: `${date}T${start}:00-03:00`,
        end_at: `${date}T${end}:00-03:00`,
        purpose: "Bloqueio de teste",
      },
    });
  expect((await blockSlot("09:00", "10:00")).status()).toBe(201);
  await book.click();
  await expect(page.getByRole("alert")).toHaveText(
    "O recurso já está reservado nesse período.",
  );
  await expect(page.getByRole("button", { name: "09:00–10:00" })).toHaveCount(
    0,
  );
  await expect(page.getByLabel(/^Finalidade/)).toHaveValue("Reunião da equipe");
  await page.getByText("10:00–11:00", { exact: true }).click();
  await book.click();
  await expect(page.getByRole("status")).toHaveText("Reserva criada.");
  await expect(
    page.getByRole("heading", { name: "Detalhe da reserva" }),
  ).toBeVisible();
  const reservationUrl = page.url();
  await page.getByRole("link", { name: "Reagendar" }).click();
  await expect(page).toHaveURL(`${reservationUrl}/reagendar`);
  await expect(
    page.locator("dd").filter({ hasText: "10:00–11:00" }),
  ).toBeVisible();
  await expectResponsive(
    page,
    page.getByRole("heading", { name: "Reagendar reserva" }),
  );
  await expect(page.getByRole("button", { name: "10:00–11:00" })).toBeVisible();
  await page.getByText("11:00–12:00", { exact: true }).click();
  expect((await blockSlot("11:00", "12:00")).status()).toBe(201);
  const save = page.getByRole("button", { name: "Confirmar reagendamento" });
  await save.click();
  await expect(page.getByRole("alert")).toHaveText(
    "O recurso já está reservado nesse período.",
  );
  await expect(page.getByRole("button", { name: "11:00–12:00" })).toHaveCount(
    0,
  );
  await expect(
    page.locator("dd").filter({ hasText: "10:00–11:00" }),
  ).toBeVisible();
  await page.getByLabel("Duração (minutos)").fill("30");
  await page.getByText("10:30–11:00", { exact: true }).click();
  await save.click();
  await expect(page).toHaveURL(reservationUrl);
  await expect(page.getByRole("status")).toHaveText("Reserva reagendada.");
  await expect(
    page.locator("dd").filter({ hasText: "10:30–11:00" }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Cancelar reserva", exact: true })
    .click();
  await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
  await expect(page.getByRole("status")).toHaveText("Reserva cancelada.");
  await page.getByRole("link", { name: "Voltar às minhas reservas" }).click();
  const row = page.getByRole("row").filter({ hasText: "Reunião da equipe" });
  await expect(row).toContainText("Cancelada");
  await expect(row).toContainText("10:30–11:00");
  await expectResponsive(page, page.getByRole("table"));
  await menu.getByRole("link", { name: "Meu painel" }).click();
  await expect(metrics.locator("dd")).toHaveText(["2", "0", "1"]);
  await expect(
    page.getByRole("region", { name: "Próxima reserva", exact: true }),
  ).toContainText("09:00–10:00");
  await expect(
    page.getByRole("region", { name: "Reservas recentes" }),
  ).toContainText("Cancelada");
  await expectResponsive(
    page,
    page.getByRole("region", { name: "Próxima reserva", exact: true }),
  );

  const other = await request.post("/api/admin/collaborators", {
    headers,
    data: {
      name: "Outra",
      last_name: "Pessoa",
      email: `outra-${suffix}@example.org`,
      password: randomUUID(),
    },
  });
  expect(other.status()).toBe(201);
  const { id: otherId } = (await other.json()) as { id: number };
  const foreign = await blockSlot("10:00", "10:30", otherId);
  expect(foreign.status()).toBe(201);
  const { id: foreignId } = (await foreign.json()) as { id: number };
  await page.goto(`/app/reservas/${foreignId}`);
  await expect(page.getByRole("alert")).toHaveText("Reserva não encontrada.");
  await expect(page.getByRole("link", { name: "Reagendar" })).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Cancelar reserva" }),
  ).toHaveCount(0);
  await page.goto(`/app/reservas/${foreignId}/reagendar`);
  await expect(page.getByRole("alert")).toHaveText("Reserva não encontrada.");
  await expect(
    page.getByRole("button", { name: "Confirmar reagendamento" }),
  ).toHaveCount(0);

  await page.goto("/app/recursos/invalido");
  await expect(page.getByRole("alert")).toHaveText("Recurso não encontrado");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

  await page.goto("/app/recursos/2147483647");
  await expect(page.getByRole("alert")).toContainText(
    "Recurso ativo não encontrado.",
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);

  await page.route(`**/api/catalog/resources/${resourceId}`, (route) =>
    route.abort(),
  );
  await page.goto(`/app/recursos/${resourceId}`);
  const alert = page.getByRole("alert");
  await expect(alert).toContainText("Não foi possível carregar o recurso.");
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const retry = alert.getByRole("button", { name: "Tentar novamente" });
  await retry.focus();
  await expect(retry).toBeFocused();
  await page.unroute(`**/api/catalog/resources/${resourceId}`);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name })).toBeVisible();
});
