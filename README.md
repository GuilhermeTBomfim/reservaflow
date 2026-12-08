# ReservaFlow

Sistema web para gerenciar e reservar recursos compartilhados. A página inicial reúne o estado da API e o acesso ao Swagger em uma interface com navegação lateral recolhível no desktop e menu por teclado no celular e no tablet. O plano aprovado está em [`.AI/planning/PLAN.md`](.AI/planning/PLAN.md).

## Ambiente local

Use Docker com Compose 2.24.4 ou superior, GNU Make, Python 3.12, uv 0.12.17 e Node 22.22.0. As ferramentas e o navegador de testes podem ser instalados com os comandos abaixo. Em uma instalação Linux sem dependências do Chromium, use `npm --prefix frontend exec -- playwright install-deps chromium` para instalar as bibliotecas do sistema.

```sh
cp -n .env.example .env
make setup
make dev
make migrate
```

| Serviço | Endereço local padrão |
| --- | --- |
| Frontend | [127.0.0.1:5173](http://127.0.0.1:5173) |
| Verificação da API | [127.0.0.1:8000/health](http://127.0.0.1:8000/health) |
| Swagger | [127.0.0.1:8000/docs](http://127.0.0.1:8000/docs) |
| Mailpit | [127.0.0.1:8025](http://127.0.0.1:8025) |

O frontend consulta `/health` pelo proxy do Vite no Compose. O PostgreSQL e o SMTP do Mailpit são acessíveis na rede interna do Compose. `.env.example` contém valores descartáveis destinados ao ambiente local. `make migrate` aplica as revisões do Alembic disponíveis, incluindo as tabelas de identidade. `make seed` fica disponível na Sprint 5. Use `docker compose stop` para parar a stack local mantendo os dados.

### Provisionamento da conta master

Depois de `make migrate`, injete `RESERVAFLOW_MASTER_NAME`, `RESERVAFLOW_MASTER_LAST_NAME`, `RESERVAFLOW_MASTER_EMAIL` e `RESERVAFLOW_MASTER_PASSWORD` no ambiente do comando por meio do seu gerenciador de segredos. Execute `make bootstrap-master`. A senha inicial deve ter pelo menos oito caracteres. Para executar fora do Compose, use as mesmas variáveis e a configuração do banco com `uv run --project backend --locked python -m app.auth.bootstrap`.

O provisionamento normaliza o e-mail e armazena a senha com Argon2id. Uma nova execução para o mesmo e-mail preserva a conta e a senha atuais. Um e-mail diferente do master existente ou pertencente a outra conta encerra o comando com erro. As variáveis de provisionamento são usadas pelo comando dedicado.

## Validação

```sh
make validate
```

| Alvos | O que verificam |
| --- | --- |
| `make validate-sprints` | Schema, IDs, etapas e dependências das cinco sprints executáveis. |
| `make lint`, `make lint-backend`, `make lint-frontend` | Ruff e ESLint com typescript-eslint. |
| `make typecheck`, `make format-check` | Mypy, TypeScript, Ruff format e Prettier. |
| `make test-backend`, `make test-frontend` | Pytest/HTTPX, Harness e Vitest/React Testing Library. |
| `make test-e2e` | Compose isolado em portas temporárias, PostgreSQL em tmpfs, testes de integração via Pytest, Alembic, SMTP do Mailpit e Playwright com Chromium. |
| `make build` | Build Vite e imagens Docker de frontend e backend. |

`make validate` reúne esses alvos em modo não interativo. A suíte E2E encerra o projeto temporário que ela criou. O workflow de CI define os grupos Test e Build. O fluxo de branches, checkpoints e revisão humana está em [`AGENTS.md`](AGENTS.md).

## Métricas do Codex CLI

Execute a importação indicando explicitamente o arquivo local de sessão e o ID do turno. Os valores de `PHASE` são `planning`, `preparation`, `implementation`, `review` e `correction`.

```sh
make metrics-collect ROLLOUT="$arquivo_local" RUN="$id_do_turno" PHASE=planning SPRINT=0
make metrics-report
```

O coletor reimporta a mesma execução sem duplicá-la e registra uma execução em andamento como parcial. Para fechar a medição após o último turno, execute o coletor fora da sessão que está sendo medida. `--wait` aguarda o evento de encerramento e `--task ID` associa tasks conhecidas sem dividir o consumo por task.

```sh
uv run --project backend --locked python scripts/token_metrics.py collect \
  --rollout "$arquivo_local" --run "$id_do_turno" --phase implementation --sprint 5 --wait
```

Versione apenas [os registros sanitizados e o relatório](.AI/metrics/REPORT.md). Os logs originais do Codex permanecem na máquina que executou o agente.
