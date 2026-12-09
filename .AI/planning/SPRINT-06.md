# Sprint 6 — Redesign do ReservaFlow

A implementação parte do fechamento da Sprint 5 em `67732cd`, na branch `sprint/06-redesign`. O pedido de implementação define o escopo. As referências locais estão em `../references/redesign/prototipo.html` e `../references/redesign/telas/`.

A task `UI-601` abrange os tokens, o layout autenticado e público, as jornadas do colaborador e as telas administrativas. A sequência de execução acompanha essas áreas e termina com a suíte acumulada e a comparação visual. A análise usa os dados da API em um ambiente descartável.

O reagendamento e a criação e edição de recursos ganham rotas de frontend dedicadas. O upload, as políticas e os horários semanais continuam no mesmo envio de recurso. Os endpoints de criação, atualização, disponibilidade e cancelamento mantêm os contratos existentes.

A aprovação humana é registrada no manifesto da sprint.

## Validação para revisão

O `make validate` passou com lint, formatação, tipagem, 10 testes locais, 7 Vitest, 47 testes integrados com PostgreSQL, 13 jornadas no Chromium, a retomada do scheduler e os builds Vite e Docker.

A comparação visual cobriu 35 telas desktop e sete telas mobile. A navegação foi conferida em 1440, 1301, 1024, 768 e 390 px. Os dados, as métricas, a disponibilidade e as imagens das capturas vieram da API em um ambiente descartável. Na autenticação, o painel institucional usa a marca e o texto do produto. O editor administrativo consulta a listagem existente para recuperar o recurso em acessos diretos.

Os resultados, os arquivos afetados e a revisão humana pendente estão no [manifesto da Sprint 6](../analyse/sprint-06.json).
