---
review:
  status: approved
  date: 2026-12-09
---

# Sprint 4 — Scheduler e finalização automática

O desenvolvedor aprovou a task `JOB-401`, autorizou o fechamento da Sprint 4 e a integração de `sprint/04-scheduler` à `main` local. A aprovação e os resultados estão no [manifesto final](../finished/sprint-04.json).

## Validação de fechamento

`make validate` passou com Node 22.22.0. Lint, formatação, tipagem, 8 testes locais de backend, 7 Vitest, 41 testes de backend em Compose, 13 jornadas Chromium e o teste de reinício do scheduler passaram. Os builds Vite e Docker passaram.

Com a API parada, o cron retomou o processamento após reiniciar o scheduler e finalizou duas reservas no PostgreSQL. A suíte verificou a fronteira do horário de término, a reexecução idempotente, o rollback e a preservação das reservas canceladas, concluídas e em andamento.
