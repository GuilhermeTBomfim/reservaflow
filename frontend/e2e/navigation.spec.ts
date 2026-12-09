import { randomUUID } from "node:crypto";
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
  { label: "Recursos", path: "/admin/recursos", action: "Novo recurso" },
  { label: "Reservas", path: "/admin/reservas", action: "Nova reserva" },
  { label: "Minha conta", path: "/app" },
];

test("master autentica e navega pelo menu em desktop, tablet e celular", async ({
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
  await page.getByLabel("Senha", { exact: true }).fill(password);
  const [grant, login] = await Promise.all([
    page.waitForResponse((reply) =>
      reply.url().endsWith("/api/auth/admin-access"),
    ),
    page.waitForResponse((reply) => reply.url().endsWith("/api/auth/login")),
    page.getByRole("button", { name: "Entrar", exact: true }).click(),
  ]);
  expect(grant.status()).toBe(204);
  expect(login.status()).toBe(200);
  await expect(page).toHaveURL(/\/admin$/);

  const menu = page.getByRole("navigation", { name: "Navegação principal" });
  const main = page.getByRole("main");
  const categoryName = `Salas ${randomUUID()}`;
  const headers = {
    Authorization: `Bearer ${(await login.json()).access_token as string}`,
  };
  const category = await page.request.post("/api/admin/categories", {
    headers,
    data: { name: categoryName },
  });
  expect(category.status()).toBe(201);
  const collaboratorEmail = `colaborador-${randomUUID()}@example.org`;
  const collaborator = await page.request.post("/api/admin/collaborators", {
    headers,
    data: {
      name: "Pessoa",
      last_name: "Teste",
      email: collaboratorEmail,
      password: randomUUID(),
    },
  });
  expect(collaborator.status()).toBe(201);
  const { id: collaboratorId } = (await collaborator.json()) as {
    id: number;
  };
  for (const width of [1440, 1301, 1024, 768, 390]) {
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

      if (section.action && section.path !== "/admin/reservas") {
        await expect(
          main.getByRole(
            section.path === "/admin/recursos" ? "link" : "button",
            { name: section.action },
          ),
        ).toBeVisible();
        await expect(main.getByRole("searchbox")).toBeVisible();
        await expect(
          main
            .getByRole("table")
            .or(
              main.getByText(
                /^Nenhum(a)? (administrador|colaborador|categoria|recurso) encontrad[oa] nesta página\.$/,
              ),
            ),
        ).toBeVisible();
      }
      if (section.path === "/admin/reservas") {
        await expect(
          main.getByRole("button", { name: "Nova reserva" }),
        ).toBeEnabled();
        await expect(
          main.getByRole("combobox", { name: "Histórico por colaborador" }),
        ).toBeVisible();
      }
      if (section.path === "/admin") {
        const indicators = main.locator("dl[aria-label='Indicadores']");
        for (const label of [
          "Recursos ativos",
          "Reservas de hoje",
          "Próximas reservas",
          "Colaboradores ativos",
        ]) {
          await expect(
            indicators.getByText(label, { exact: true }),
          ).toBeVisible();
        }
        const chart = main.getByRole("region", {
          name: "Reservas nos últimos 7 dias",
        });
        await expect(chart.locator("svg").first()).toBeVisible();
        await chart.getByText("Ver contagens por dia", { exact: true }).click();
        await expect(chart.locator("time")).toHaveCount(7);
        await expect(
          main.getByRole("link", { name: "Minha conta" }),
        ).toHaveCount(0);
        for (const child of sections.filter(({ action }) => action)) {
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

  await test.step("atualiza um colaborador após consultar as opções de reserva", async () => {
    await page.getByRole("button", { name: "Abrir menu" }).click();
    await menu.getByRole("link", { name: "Colaboradores" }).click();
    await main.getByRole("searchbox").fill(collaboratorEmail);
    await main.getByRole("button", { name: "Aplicar filtros" }).click();
    const row = main.getByRole("row").filter({ hasText: collaboratorEmail });
    await row.getByRole("button", { name: "Editar Pessoa Teste" }).click();
    const dialog = page.getByRole("dialog", { name: "Editar colaborador" });
    await dialog.getByLabel("Sobrenome").fill("Atualizada");
    await dialog.getByRole("button", { name: "Salvar" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(row).toContainText("Pessoa Atualizada");
  });

  await test.step("cadastra, reaplica horários, edita e desativa um recurso", async () => {
    await page.getByRole("button", { name: "Abrir menu" }).click();
    await menu.getByRole("link", { name: "Recursos" }).click();

    const name = `Ipê ${randomUUID()}`;
    await main.getByRole("link", { name: "Novo recurso" }).click();
    await expect(page).toHaveURL("/admin/recursos/novo");
    const dialog = main.filter({
      has: page.getByRole("heading", { name: "Novo recurso", exact: true }),
    });
    for (const width of [320, 768, 1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(dialog).toBeVisible();
      expect(
        await dialog.evaluate((element) => element.scrollWidth),
      ).toBeLessThanOrEqual(
        await dialog.evaluate((element) => element.clientWidth),
      );
    }
    const save = dialog.getByRole("button", { name: "Salvar" });
    await dialog.getByRole("textbox", { name: "Nome", exact: true }).fill(name);
    await dialog.getByLabel("Localização").fill("Térreo");
    await dialog
      .getByRole("combobox", { name: "Categoria" })
      .selectOption({ label: categoryName });
    const image = dialog.getByLabel("Imagem do recurso");
    await image.setInputFiles({
      name: "arquivo.txt",
      mimeType: "text/plain",
      buffer: Buffer.from("conteúdo de teste"),
    });
    await expect(
      dialog.getByText("Selecione um JPEG, PNG ou WebP de até 4 MB."),
    ).toBeVisible();
    await image.setInputFiles({
      name: "sala.png",
      mimeType: "image/png",
      buffer: Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAFUlEQVR4nGP0d3vKwMDAwMDAxAADABo6AX7IYO+CAAAAAElFTkSuQmCC",
        "base64",
      ),
    });
    const preview = dialog.getByAltText("Prévia da imagem selecionada");
    await expect(preview).toBeVisible();
    await expect(preview).toHaveJSProperty("naturalWidth", 3);
    await dialog.getByLabel("Capacidade").fill("2.5");
    await save.click();
    await expect(dialog.getByText("Informe um número inteiro.")).toBeVisible();
    await dialog.getByLabel("Capacidade").fill("5");
    await save.click();
    await expect(
      dialog.getByText("Selecione ao menos um dia da semana."),
    ).toBeVisible();
    await dialog.getByRole("checkbox", { name: "Segunda-feira" }).check();
    await dialog.getByRole("checkbox", { name: "Quarta-feira" }).check();
    await dialog.getByLabel("Início para os dias selecionados").fill("08:30");
    await dialog.getByLabel("Fim para os dias selecionados").fill("17:30");
    await dialog
      .getByRole("button", { name: "Aplicar aos dias selecionados" })
      .click();
    await expect(
      dialog.getByLabel("Início de Segunda-feira", { exact: true }),
    ).toHaveValue("08:30");
    await expect(
      dialog.getByLabel("Fim de Quarta-feira", { exact: true }),
    ).toHaveValue("17:30");
    await expect(
      dialog.getByLabel("Início de Terça-feira", { exact: true }),
    ).toBeDisabled();
    const [savedResource] = await Promise.all([
      page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === "/api/admin/resources" &&
          response.request().method() === "POST",
      ),
      save.click(),
    ]);
    expect(savedResource.status()).toBe(201);
    const { id: resourceId } = (await savedResource.json()) as { id: number };
    await expect(dialog).toHaveCount(0);

    await main.getByRole("searchbox").fill(name);
    await main.getByRole("button", { name: "Aplicar filtros" }).click();
    const row = main.getByRole("row").filter({ hasText: name });
    await expect(row).toBeVisible();
    await row.getByRole("link", { name: `Editar ${name}` }).click();
    await expect(page).toHaveURL(`/admin/recursos/${resourceId}/editar`);
    const detailReads: string[] = [];
    const recordResourceRead = (
      request: import("@playwright/test").Request,
    ) => {
      const pathname = new URL(request.url()).pathname;
      if (
        request.method() === "GET" &&
        ["/api/admin/resources", `/api/admin/resources/${resourceId}`].includes(
          pathname,
        )
      )
        detailReads.push(pathname);
    };
    page.on("request", recordResourceRead);
    await page.reload();
    const edit = main.filter({
      has: page.getByRole("heading", { name: "Editar recurso", exact: true }),
    });
    const storedImage = edit.getByAltText("Imagem atual do recurso");
    await expect(storedImage).toHaveJSProperty("naturalWidth", 3);
    page.off("request", recordResourceRead);
    expect(detailReads).toEqual([`/api/admin/resources/${resourceId}`]);
    await expect(
      edit.getByLabel("Início de Quarta-feira", { exact: true }),
    ).toHaveValue("08:30");
    await edit.getByLabel("Fim de Quarta-feira", { exact: true }).fill("18:00");
    await edit.getByRole("button", { name: "Salvar" }).click();
    await expect(edit).toHaveCount(0);
    await row.getByRole("link", { name: `Editar ${name}` }).click();
    await expect(
      edit.getByLabel("Fim de Quarta-feira", { exact: true }),
    ).toHaveValue("18:00");
    await expect(storedImage).toHaveJSProperty("naturalWidth", 3);
    await edit.getByRole("button", { name: "Cancelar" }).click();

    const monday = new Date();
    monday.setUTCDate(
      monday.getUTCDate() + ((8 - monday.getUTCDay()) % 7 || 7),
    );
    const availability = await page.request.get(
      "/api/admin/reservations/availability",
      {
        headers,
        params: {
          resource_id: resourceId,
          date: monday.toISOString().slice(0, 10),
          duration_minutes: 30,
        },
      },
    );
    expect(availability.status()).toBe(200);
    const { slots } = (await availability.json()) as {
      slots: { start_at: string; end_at: string }[];
    };
    expect(slots.length).toBeGreaterThan(0);
    await page.getByRole("button", { name: "Abrir menu" }).click();
    await menu.getByRole("link", { name: "Reservas" }).click();
    await main.getByRole("button", { name: "Nova reserva" }).click();
    const booking = page.getByRole("dialog", { name: "Nova reserva" });
    await booking
      .getByRole("combobox", { name: "Colaborador" })
      .selectOption(String(collaboratorId));
    await booking
      .getByRole("combobox", { name: "Recurso" })
      .selectOption(String(resourceId));
    await booking
      .getByLabel("Data", { exact: false })
      .fill(monday.toISOString().slice(0, 10).split("-").reverse().join("/"));
    const originalSlot = booking.getByRole("button", { name: "08:30–09:00" });
    await expect(originalSlot).toBeVisible();
    await booking.getByRole("button", { name: "Fechar" }).click();

    async function changeMondayOpening(opening: string) {
      await page.getByRole("button", { name: "Abrir menu" }).click();
      await menu.getByRole("link", { name: "Recursos" }).click();
      await row.getByRole("link", { name: `Editar ${name}` }).click();
      await edit
        .getByLabel("Início de Segunda-feira", { exact: true })
        .fill(opening);
      await edit.getByRole("button", { name: "Salvar" }).click();
      await expect(edit).toHaveCount(0);
      await page.getByRole("button", { name: "Abrir menu" }).click();
      await menu.getByRole("link", { name: "Reservas" }).click();
      await main.getByRole("button", { name: "Nova reserva" }).click();
      await booking
        .getByRole("combobox", { name: "Colaborador" })
        .selectOption(String(collaboratorId));
      await booking
        .getByRole("combobox", { name: "Recurso" })
        .selectOption(String(resourceId));
      await booking
        .getByLabel("Data", { exact: false })
        .fill(monday.toISOString().slice(0, 10).split("-").reverse().join("/"));
    }

    await changeMondayOpening("09:00");
    await expect(
      booking.getByRole("button", { name: "09:00–09:30" }),
    ).toBeEnabled();
    await expect(originalSlot).toHaveCount(0);
    await booking.getByRole("button", { name: "Fechar" }).click();
    await changeMondayOpening("08:30");
    await originalSlot.click();
    const purpose = "Reunião da equipe pelo navegador";
    await booking.getByRole("textbox", { name: "Finalidade" }).fill(purpose);

    const reservation = await page.request.post("/api/admin/reservations", {
      headers,
      data: {
        ...slots[0],
        resource_id: resourceId,
        user_id: collaboratorId,
        purpose: "Verificar proteção de recurso",
      },
    });
    expect(reservation.status()).toBe(201);
    const { id: reservationId } = (await reservation.json()) as { id: number };

    await booking.getByRole("button", { name: "Criar reserva" }).click();
    await expect(booking.getByRole("alert")).toHaveText(
      "Esse horário acabou de ser ocupado. Escolha outro horário disponível.",
    );
    await expect(originalSlot).toHaveCount(0);
    await expect(
      booking.getByRole("textbox", { name: "Finalidade" }),
    ).toHaveValue(purpose);
    await booking.getByRole("button", { name: "09:00–09:30" }).click();
    await booking.getByRole("button", { name: "Criar reserva" }).click();
    await expect(booking).toHaveCount(0);

    const history = main.getByRole("combobox", {
      name: "Histórico por colaborador",
    });
    await expect(history).toHaveValue(String(collaboratorId));
    const booked = main.getByRole("row").filter({ hasText: purpose });
    await expect(booked).toContainText("09:00–09:30");
    await expect(booked).toContainText("Reservada");
    await booked.getByRole("button", { name: "Cancelar reserva" }).click();
    await page.getByRole("button", { name: "Confirmar cancelamento" }).click();
    await expect(booked).toContainText("Cancelada");
    await expect(
      booked.getByRole("button", { name: "Cancelar reserva" }),
    ).toHaveCount(0);

    await page.getByRole("button", { name: "Abrir menu" }).click();
    await menu
      .getByRole("link", { name: "Área administrativa", exact: true })
      .click();
    const upcoming = main.getByRole("region", { name: "Próximas reservas" });
    const visibleReservation = upcoming
      .getByRole("listitem")
      .filter({ hasText: name });
    await expect(visibleReservation).toContainText("Pessoa Atualizada");
    await expect(visibleReservation).toContainText("08:30–09:00");
    await expect(visibleReservation).toContainText("Reservada");
    const dashboardChart = main.getByRole("region", {
      name: "Reservas nos últimos 7 dias",
    });
    for (const width of [320, 768, 1440, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await expect(upcoming).toBeVisible();
      await expect
        .poll(async () => {
          const graph = await dashboardChart
            .locator("svg")
            .first()
            .boundingBox();
          const panel = await dashboardChart.boundingBox();
          return Boolean(
            graph && panel && graph.width > 0 && graph.width <= panel.width,
          );
        })
        .toBe(true);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(width);
    }

    await page.getByRole("button", { name: "Abrir menu" }).click();
    await menu.getByRole("link", { name: "Recursos" }).click();
    await main.getByRole("searchbox").fill(name);
    await main.getByRole("button", { name: "Aplicar filtros" }).click();
    await row.getByRole("button", { name: `Desativar ${name}` }).click();
    const deactivate = page.getByRole("button", {
      name: "Confirmar desativação",
    });
    await deactivate.click();
    await expect(page.getByRole("alert")).toHaveText(
      "O recurso tem reservas futuras ou em andamento.",
    );
    const canceled = await page.request.post(
      `/api/admin/reservations/${reservationId}/cancel`,
      { headers },
    );
    expect(canceled.status()).toBe(200);
    await deactivate.click();
    await expect(row).toContainText("Inativo");
  });

  for (const path of ["/app/painel", "/app/recursos", "/app/reservas"]) {
    await page.goto(path);
    await expect(
      page.getByRole("heading", { name: "Acesso negado" }),
    ).toBeVisible();
  }
});
