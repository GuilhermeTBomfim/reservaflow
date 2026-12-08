---
name: supabase-postgres-best-practices
description: Schema, migrations, índices e concorrência em PostgreSQL no ReservaFlow.
---

# supabase-postgres-best-practices

- Declare tipos, constraints e índices em Alembic. Escolha índices pelos caminhos de consulta e valide planos com dados representativos.
- Use transações curtas, ordem de locks consistente e constraints para invariantes concorrentes.
- Teste migrations e intervalos em PostgreSQL real. Aplique a constraint GiST da especificação.
- Consulte a revisão upstream em [Skills do ReservaFlow](../README.md).
