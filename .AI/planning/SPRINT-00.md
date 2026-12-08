# Sprint 0 — Preparação validada

Execução em 08/12/2026 na branch `sprint/00-preparacao`, a partir do plano aprovado no commit `04cab2b`. A entrega está pronta para a revisão humana que libera a Sprint 1.

## Base preparada

- Frontend Vite, React, TypeScript strict, Tailwind e configuração shadcn/ui. A página inicial verifica a disponibilidade da API e oferece acesso ao Swagger.
- FastAPI, Pydantic Settings, SQLAlchemy, Psycopg e Alembic, com `GET /health` e OpenAPI. Docker Compose executa frontend, backend, PostgreSQL, Mailpit e scheduler separado com a imagem do backend. O scheduler está em espera até a Sprint 4.
- Lockfiles, ambiente de exemplo, Harness, smoke tests e workflow de CI Test e Build. Cinco sprints com 20 tasks `pending` e revisão humana `pending`, schema validável, cinco Skills próprias e cinco adaptações externas com revisão e licença registradas.

## Evidências locais

| Verificação | Resultado |
| --- | --- |
| `make setup` | Dependências instaladas dos lockfiles com Python 3.12 e Node 22.22.0. Chromium do Playwright disponível. |
| `make dev` e `make migrate` | Cinco serviços em execução em um projeto temporário. API respondeu `{"status":"ok"}`. Frontend e interface do Mailpit responderam HTTP 200. Alembic aplicou o estado inicial. |
| `make seed` | Retornou a indicação esperada de disponibilidade na Sprint 5 e encerrou com código 1. |
| `make validate-sprints` | Cinco sprints e 20 tasks passaram no schema e nas verificações cruzadas. |
| `make lint`, `make typecheck`, `make format-check` | Ruff, ESLint, Mypy, TypeScript e Prettier aprovados. |
| `make test-backend` | Sete testes passaram, incluindo API, schema/dependências, importação de métricas e idempotência. |
| `make test-frontend` | Dois testes do Vitest/RTL passaram, cobrindo resposta de saúde válida e inválida. |
| `make test-e2e` | Um teste passou no Chromium. PostgreSQL real respondeu pela conexão SQLAlchemy/Psycopg, Alembic executou e o Mailpit respondeu a um comando SMTP. |
| `make build` e `make validate` | Build Vite, imagens Docker e suíte agregada concluídos. |
| `actionlint` | Workflow validado localmente. A execução remota do GitHub Actions depende da publicação da branch. |
| `make metrics-collect` e `make metrics-report` | Execução encerrada de planejamento recuperada do Codex CLI. Reimportação do mesmo turno deixou o registro idêntico. A preparação usa a amostra disponível antes de seu encerramento, marcada como parcial. |

Os totais e a situação de cada medição estão no [relatório sanitizado](../metrics/REPORT.md). O comando de coleta documentado no [README](../../README.md) permite atualizar a amostra da preparação após o encerramento do turno.

## Ponto de retomada

Aguardar a aprovação do desenvolvedor para iniciar funcionalidades. A Sprint 1 permanece em [`.AI/sprints/sprint-01.json`](../sprints/sprint-01.json).
