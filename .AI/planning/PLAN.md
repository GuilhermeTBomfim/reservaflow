# Plano de implementação do ReservaFlow

Plano aprovado pelo desenvolvedor em 08/12/2026. O planejamento parte de `main` em `6ba388d`, que já registra as instruções e referências. A Sprint 0 começa com a aprovação deste plano. A implementação das funcionalidades começa após a validação, a aprovação e o versionamento do boilerplate.

## Escopo e checklist

- [x] Ler `AGENTS.md`, `SYSTEM.md`, `SPECIFICATION.md`, `PROMPT_PLANNING.md` e o fluxo futuro em `PROMPT.md`.
- [x] Conferir a base do Git, o exemplo de task e as referências visuais e técnicas relevantes.
- [x] Aprovar o plano e as decisões que afetam comportamento. Versionar o planejamento aprovado.
- [x] Sprint 0 — preparar ambiente mínimo, Skills, Harness, validação de sprints e coleta de métricas. Revisar e versionar a base funcional.
- [ ] Sprint 1 — entregar autenticação, bootstrap do master, RBAC e base visual.
- [ ] Sprint 2 — entregar administração, perfil compartilhado e o núcleo de reservas, incluindo integridade em PostgreSQL.
- [ ] Sprint 3 — entregar a experiência do colaborador reutilizando o núcleo de reservas, com regressão funcional, segurança e revisão visual.
- [ ] Sprint 4 — automatizar a finalização de reservas vencidas com scheduler separado.
- [ ] Sprint 5 — entregar dados de demonstração, documentação, validação final, métricas consolidadas e histórico Git.

O plano usa as seis etapas de `PROMPT_PLANNING.md`. A Sprint 0 é um checklist de preparação. Os cinco JSONs executáveis serão criados durante a preparação, depois da aprovação deste documento. O arquivo `.AI/schemas/task.schema.json` contém hoje um exemplo em formato de array de tasks. O contrato executável será estabelecido na Sprint 0. A Skill `project-planning` ainda não está disponível nas pastas consultadas.

## Arquitetura

### Backend e dados

- `backend/` começa com a aplicação FastAPI, configuração Pydantic, `GET /health`, conexão SQLAlchemy com Psycopg, Alembic e testes de smoke. Adicionar `auth`, `users`, `categories`, `resources`, `reservations` e `dashboard` à medida que forem usados. `dashboard` é um domínio de consultas. Perfil é uma operação de `users`.
- Cada módulo organiza rotas e schemas de entrada/saída, casos de uso, regras de domínio quando justificadas e persistência/integrações. Regras de negócio independentes do FastAPI e do SQLAlchemy. Usar interfaces nos pontos que justificam substituição ou testes, como `EmailSender` e persistência de reservas. Manter um monólito modular, com transações explícitas em operações críticas e OpenAPI/Swagger nativos.
- No módulo `reservations`, disponibilidade e escritas compartilham regras de intervalos, janela semanal, duração, status e visibilidade. A administração disponibiliza esse núcleo na Sprint 2. A Sprint 3 acrescenta a autorização por proprietário e o reagendamento atômico no mesmo módulo. O scheduler da Sprint 4 usa a configuração de banco e a imagem do backend.
- Persistir instantes em `timestamptz`, interpretar datas de operação em `America/Bahia` e armazenar horários semanais como `time` local. A constraint GiST com `btree_gist` compara recurso e `tstzrange(start_at, end_at, '[)')` para os estados `reserved` e `finished`. Períodos adjacentes são aceitos e linhas `canceled` liberam o intervalo. Mapear especificamente a violação dessa constraint a HTTP 409, após rollback. [Tipos de intervalo e constraints no PostgreSQL](https://www.postgresql.org/docs/current/rangetypes.html#RANGETYPES-CONSTRAINT)
- Validar regras entre linhas dentro das transações. Coordenar alterações de política/desativação e gravações de reservas pelo bloqueio da linha do recurso. Coordenar também desativação do colaborador com novas reservas e desativação de categoria com ativação ou vinculação de recursos. Definir uma ordem de aquisição de locks entre operações que compartilham entidades e testar que as invariantes se mantêm sob concorrência.
- Preservar o histórico com desativação lógica, FKs `RESTRICT`, autoria de criação/cancelamento e status persistidos `reserved`, `canceled` e `finished`. Exibir “Em andamento” em `start_at <= agora < end_at` e “Concluída” a partir de `end_at` para reservas não canceladas, inclusive antes do scheduler. A conclusão indica término do período.

### Frontend, cache e telas

- `frontend/` começa com Vite, React, TypeScript strict, Tailwind e shadcn/ui. À medida que as telas entrarem, organizar código por feature com páginas, componentes, hooks, schemas e acesso à API próximos entre si. Compartilhar o perfil, a feature de reservas, a tabela e os campos de formulário. React Router organiza as rotas. React Hook Form e Zod validam formulários. Recharts atende ao dashboard e Lucide React aos ícones.
- Centralizar Axios, erros e renovação concorrente do access token. Usar Zustand em memória para sessão e estado de interface realmente global, React para estado local e URL para filtros e paginação. Limpar sessão e cache privado no logout. Tratar HTTP 401, 403, 404, 409 e 422 de forma coerente no cliente e na API. Listagens com paginação no servidor, ordenação estável e estados de carregamento, vazio e erro.
- Configurar TanStack Query com `gcTime` de 30 minutos e `staleTime` de 3 minutos por padrão e de 30 segundos para reservas e disponibilidade. Revalidar na montagem, no foco e na reconexão conforme o estado da consulta. Após mutações bem-sucedidas, aplicar o objeto retornado com `setQueryData` ou `setQueriesData` quando seguro e invalidar dados dependentes, incluindo listas filtradas, disponibilidade e indicadores. Desabilitar envio pendente, manter escritas sem retries automáticos e atualizar disponibilidade ao receber conflito. O plano usa revalidação por interação, sem polling. [Comportamento do cache no TanStack Query](https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults)
- Interface em pt-BR, índigo `#4F46E5`, fundo `#F8FAFC`, texto `#0F172A`, bordas `#E2E8F0` e cores semânticas com feedback textual. App Shell com sidebar recolhível, header, breadcrumb, menu acessível no celular e cabeçalhos de página. Usar cards de indicadores, gráficos legíveis, tabela com rolagem contida ou apresentação adaptada, Sheet/Dialog, Toast, Skeleton e Empty State. Campos obrigatórios têm asterisco vermelho e indicação acessível. Verificar labels, foco, teclado, contraste e ausência de overflow na página em celular, tablet e desktop. [Componentes shadcn/ui](https://ui.shadcn.com/docs/components)

| Referências em `.AI/references/design/` | Aplicação no ReservaFlow |
| --- | --- |
| `Menu.png`, `Nav.png` | Hierarquia do App Shell na Sprint 1 e navegação por perfil. |
| `Dashboard 1.png` a `Dashboard 4.png` | Composição de indicadores, gráfico e lista na Sprint 2 e adaptação ao colaborador na Sprint 3. |
| `Lista.png`, `Filtros.png`, `Formulario.png`, `Perfil.png` | Padrões de listagem, filtros, formulários e perfil nas Sprints 1 e 2. |
| `Detalhes.png`, `Calendario.png`, `Timeline.png` | Hierarquia de detalhe e leitura de horários na Sprint 3, com catálogo em cards, Date Picker, seletor de duração e Time Slot Picker. |

As imagens locais do AdminCN foram consultadas. A página online indicada no repositório falhou na consulta. Os padrões serão adaptados à identidade do ReservaFlow em Vite. O calendário do MVP usa seleção de dia e horários, sem dependência do Schedule-X. Imagem do recurso é URL ou caminho validado. Upload e S3 ficam fora do MVP.

## Sprint 0 — Planejamento e preparação

| Etapa | Depende de | Entrega e aceitação |
| --- | --- | --- |
| Aprovar e registrar o plano | Revisão humana | Commit do plano aprovado antes da preparação. Usar as instruções existentes no repositório e preservar seu conteúdo. |
| Inicializar frontend e backend | Plano registrado | Vite/React/TypeScript strict/Tailwind/shadcn com página inicial mínima. FastAPI/Pydantic/SQLAlchemy/Psycopg/Alembic com `GET /health`, OpenAPI e conexão verificável ao PostgreSQL. Configurar dependências e lockfiles reproduzíveis. Adicionar bibliotecas de negócio da stack aprovada conforme o uso. |
| Preparar ambiente local | Scaffolds | Dockerfiles e Compose para frontend, backend, PostgreSQL, Mailpit e serviço do scheduler com a imagem do backend, sem execução de regra de negócio. `.env.example` documenta configurações com valores fictícios e `.gitignore` protege `.env`, logs brutos e artefatos locais. `make dev` sobe o ambiente, PostgreSQL aceita conexão e Mailpit está acessível para a configuração de e-mail da Sprint 1. |
| Configurar ferramentas, CI e smoke | Scaffolds e ambiente | Ruff, Mypy, ESLint/typescript-eslint, Prettier, Pytest/HTTPX, Vitest/RTL e Playwright. Evidências de smoke HTTP, teste da página inicial, execução de browser e build. GitHub Actions executa Test e Build com versões reproduzíveis, sem deploy. README orienta instalação e execução local. |
| Preparar Skills, Harness e estrutura das sprints | Plano registrado, scaffolds para integrar comandos | Revisar Skills externas e criar Skills próprias. Converter o exemplo de schema em contrato validável. Gerar os cinco JSONs, com comandos reais, estados iniciais e dependências deste plano. Instalar os comandos do Harness, incluindo validação cruzada das sprints e coleta e relatório de métricas. |
| Validar e submeter a base | Etapas anteriores | Executar setup, build, smoke, linters, format-check, typecheck, validação de sprints e `make validate`. Registrar comandos, resultados e limites observados. Com a aprovação humana do boilerplate, registrar o commit que consolida a base, Skills, Harness, JSONs e instruções antes da Sprint 1. |

Criar estrutura apenas quando houver conteúdo. `backend/`, `frontend/`, `scripts/`, `.agents/skills/` e `.AI/` coexistem com as instruções na raiz. As pastas `.AI/in_progress/`, `.AI/analyse/` e `.AI/finished/` passam a existir ao receber os respectivos arquivos. A Sprint 0 termina antes de login, CRUDs, reservas, dashboards e processamento automático.

## Tasks das Sprints 1 a 5

Os IDs são a proposta para os futuros JSONs. A ordem das tabelas é a sequência preferencial. Dependências aceitas em revisão humana liberam execução. Tasks independentes seguem por prioridade e as verificações de fechamento reutilizam as suites acumuladas. As Skills são mapeadas por área na seção correspondente.

### Sprint 1 — Autenticação e base visual

| ID · prioridade | Task e dependências | Critérios de aceitação |
| --- | --- | --- |
| `AUTH-101` · critical | Base modular, migrations de identidade e bootstrap de master. Depende da Sprint 0 aprovada. | Banco novo migra. E-mail normalizado é único inclusive para inativos. Master único e ativo, provisionado via configuração segura, sem credenciais publicadas. Reexecutar bootstrap preserva a conta existente e acusa configuração conflitante. |
| `AUTH-102` · critical | Cadastro, login, logout, refresh, sessão e RBAC. Depende de `AUTH-101`. | Cadastro público cria somente `collaborator`. Usuário ativo entra. Credenciais inválidas retornam 401. Senhas usam Argon2id, com mínimo de 8 no cadastro e reset. JWT HS256 expira em 2 h e permanece em memória no cliente. Refresh opaco tem validade de 7 dias, hash no banco e cookie HttpOnly/SameSite/Secure em produção. A rotação preserva a sessão e o logout a revoga. API verifica sessão, estado ativo e role. Aplicar limitação de tentativas no login e validar origem nas rotas com cookies de sessão. |
| `AUTH-103` · high | Recuperação e redefinição de senha. Depende de `AUTH-102`. | Resposta genérica e limitação de tentativas na recuperação. Token aleatório de uso único com expiração de 1 h e armazenamento por hash. Consumo e redefinição atômicos, com revogação das sessões. E-mails HTML e texto via Jinja2 e `EmailSender` com SMTP verificável no Mailpit. |
| `UI-101` · high | App Shell, design system inicial e campos compartilhados. Depende da Sprint 0 aprovada. | Paleta do produto, sidebar responsiva, navegação acessível, breadcrumbs e estados de formulário reutilizáveis. As primeiras telas funcionam por teclado e nas larguras de celular, tablet e desktop. |
| `AUTH-104` · high | Telas de cadastro, login, recuperação e reset, guardas de rota e integração de sessão. Depende de `AUTH-102`, `AUTH-103` e `UI-101`. | Fluxos completos com formulários e erros acessíveis. Requisições concorrentes compartilham a renovação em curso. Acesso direto às rotas obedece ao RBAC, com validação independente na API. Logout limpa a memória e os dados privados. Recuperação demonstrável no Mailpit. Documentar autenticação e execução. |

Validação prioritária com `make lint-backend`, `make test-backend`, `make lint-frontend`, `make test-frontend`, `make test-e2e` e `make typecheck`, selecionados por task. Cobrir credenciais, origem, rotas protegidas, usuários inativos, limitação de tentativas, vencimento/revogação de sessão, rotação concorrente e consumo único do reset. [Argon2 e JWT no FastAPI](https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/)

### Sprint 2 — Master, administração e reservas compartilhadas

| ID · prioridade | Task e dependências | Critérios de aceitação |
| --- | --- | --- |
| `ADM-201` · high | Listagem e gestão de administradores pelo master. Depende de `AUTH-104`. | Master cria, edita e desativa administradores. Master permanece ativo e com role imutável. Admin e colaborador têm acesso bloqueado inclusive por API direta. Primeira listagem estabelece tabela, formulário, filtros, busca, paginação e estados reutilizáveis. |
| `ADM-202` · high | Gestão de colaboradores. Depende de `ADM-201`. | Master e admin gerenciam colaboradores usando o padrão comum. Desativação revoga sessões, impede novas reservas e preserva histórico. RBAC impede escalada de privilégio e o e-mail continua único entre ativos e inativos. |
| `ADM-203` · high | Gestão de categorias. Depende de `ADM-201`. | Categorias têm nome normalizado e único, filtros e desativação lógica. Categoria com recursos ativos permanece ativa. A regra é garantida em transação e exercitada com recursos vinculados ao integrar `ADM-204`. |
| `ADM-204` · high | Recursos, política e horários semanais. Depende de `ADM-203`. | Validar os campos, inclusive a imagem e a capacidade inteira positiva. Intervalo 15/30/60/90/120, duração mínima/máxima positiva e múltipla do intervalo, mínimo ≤ máximo. Ao menos um dia válido, uma janela por dia com início antes do fim, sem cruzar meia-noite. UI permite aplicar o horário a dias selecionados. Os guardas que consultam reservas são entregues em `RES-201` e são obrigatórios para o fechamento da Sprint 2. |
| `RES-201` · critical | Núcleo compartilhado, migrations, disponibilidade e escrita administrativa. Depende de `ADM-202` e `ADM-204`. | Gera slots por data e duração, alinhados à abertura, excluindo passado e sobreposições. Reserva exige colaborador e recurso ativos, finalidade de até 1.000 caracteres e período que caiba inteiramente na janela. Admin aplica a mesma política. Cancelamento antes do início registra autoria e horário e preserva o registro. Consulta por colaborador respeita RBAC. Edição de política ou horário rejeita invalidação de reservas futuras sem tratamento. Desativação de recurso exige tratamento prévio das reservas futuras ou em andamento. GiST usa `[início,fim)` e concorrência retorna 409 à escrita perdedora mantendo uma única reserva. |
| `ADM-205` · high | Interface de reservas administrativas. Depende de `RES-201`. | Master/admin escolhem colaborador ativo, consultam reservas por colaborador, criam no horário disponível e cancelam quando permitido. Ao receber 409, a interface informa o conflito, atualiza a disponibilidade e permite escolher outro horário. |
| `USR-201` · high | Perfil compartilhado entre master, admin e colaborador. Depende de `AUTH-104`. | Cada pessoa edita o próprio nome, sobrenome, e-mail e senha sem alterar role. Alterar e-mail ou senha exige a senha atual. Formulário e operações reaproveitados na Sprint 3. |
| `DASH-201` · medium | Dashboard administrativo. Depende de `RES-201`. | Os quatro indicadores calculados por consultas são recursos ativos, reservas de hoje não canceladas, próximas reservas não canceladas e colaboradores ativos. Gráfico de barras conta reservas por dia nos últimos 7 dias, excluindo canceladas. Lista de próximas reservas contém recurso, colaborador, período e status. Validar contagens, fuso e dados retornados usando registros conhecidos. |

Validar a aplicação e a reversão de migrations em banco descartável e verificar FKs e constraints em PostgreSQL real. Casos concorrentes com duas requisições e conexões independentes. Conferir persistência, autoria, consistência da lista e conflitos de política/desativação. Atualizar a documentação de administração e de integridade das reservas.

### Sprint 3 — Experiência do colaborador

| ID · prioridade | Task e dependências | Critérios de aceitação |
| --- | --- | --- |
| `COL-301` · high | Catálogo e detalhe. Depende de `ADM-204` e `RES-201`. | Exibe recursos ativos, com filtros por nome, categoria e disponibilidade. O filtro combina data, horário e duração ou indica a duração mínima usada como padrão. Detalhe permite escolher dia, duração e slot, e apresenta indisponibilidade com estados acessíveis. |
| `COL-302` · critical | Criação própria, minha lista, reagendamento e cancelamento. Depende de `COL-301` e `RES-201`. | Usuário autenticado cria para si com finalidade obrigatória, consulta suas reservas e altera ou cancela as futuras. API verifica propriedade e rejeita ID de terceiro. Reagendamento preserva o ID, valida política e intervalo e mantém a reserva original intacta em caso de conflito. Agenda, lista e detalhe refletem a mutação ou o 409. |
| `COL-303` · medium | Dashboard do colaborador e acesso ao perfil. Depende de `COL-302` e `USR-201`. | Mostra contagens reais de próximas, concluídas e canceladas, lista da próxima/últimas reservas e ação reservar, limitadas ao usuário autenticado. Reutiliza o perfil comum. Gráfico mensal é opcional na especificação e fica fora da entrega prevista. |
| `COL-304` · high | E2E, regressão, revisão visual e documentação. Depende de `COL-303` e `ADM-205`. | Playwright cobre login, cadastro administrativo de recurso, reserva, conflito e cancelamento com dados isolados. Testar reagendamento com rollback, acesso a registros de terceiros, rotas diretas e concorrência no banco. Verificar login, cadastro, recuperação, dashboards, listas, formulários, catálogo, seleção de horário e perfil em celular/tablet/desktop, com navegação por teclado e validação de overflow. Documentar execução e checklist visual. |

### Sprint 4 — Scheduler e finalização automática

| ID · prioridade | Task e dependências | Critérios de aceitação |
| --- | --- | --- |
| `JOB-401` · high | Finalizador transacional e cron a cada minuto no scheduler do Compose. Depende de `RES-201` e da aprovação da Sprint 3. | Processo separado da API e derivado da mesma imagem/configuração. Atualiza `reserved` para `finished` se `end_at <= NOW()` e grava `updated_at`, em transação. Reexecução é idempotente e recupera vencidas após interrupção. Preserva canceladas e reservas ainda em curso. Logs sanitizados registram quantidade atualizada e erros. Testar execução repetida, fronteira do horário, retomada e falhas transacionais. A solução usa cron e PostgreSQL conforme a stack aprovada. |

### Sprint 5 — Seeds e entrega

| ID · prioridade | Task e dependências | Critérios de aceitação |
| --- | --- | --- |
| `SEED-501` · high | Seed determinístico, idempotente e local, executado por `make seed`. Depende de `JOB-401`. | Banco demo limpo recebe 1 master, 1 admin, 10 colaboradores, 5 categorias, 20 recursos e 70 reservas, sendo 40 `finished`, 20 futuras e 10 canceladas. Dados fictícios com datas relativas à execução inicial e geração determinística a partir da data-base. Reservas respeitam as políticas e a constraint de não sobreposição. Reexecução no mesmo banco preserva IDs, registros e contagens, inclusive com a virada do dia. Bootstrap e seed convergem para um master. Seed não altera dados reais nem roda automaticamente em produção ou em `make migrate`. Credenciais de demonstração ficam restritas ao ambiente local. |
| `DEL-501` · high | Validação, documentação, métricas e entrega Git. Depende de `SEED-501`. | Executar a suíte completa a partir de ambiente limpo, smoke pós-seed e reexecução do seed. README orienta configuração local de credenciais demo, recuperação no Mailpit, comandos, testes e scheduler. Documentação modular registra endpoints, arquitetura e regras pertinentes. Consolidar métricas reais e registrar a entrega em Git após a revisão, com atualização do relatório depois que a última execução do agente encerrar. |

## Migrations Alembic

| Sprint | Ordem e conteúdo | Verificação |
| --- | --- | --- |
| 0 | Configurar o ambiente Alembic e a conexão PostgreSQL, sem tabelas de negócio. | Conectar em banco descartável e executar o comando documentado de migration na base vazia. |
| 1 | `users`, `refresh_tokens`, `password_reset_tokens`, nessa ordem. PKs identity, timestamps, roles, FKs, hashes únicos, expiração e revogação/consumo. E-mail `varchar(254)` único e normalizado, nomes até 255, índice único parcial do master e integridade de master ativo. Bootstrap fora da migration, via configuração segura. | `upgrade head`, reversão e reaplicação em banco descartável. Testar duplicidade, identidade da sessão, preservação do identificador na rotação e atomicidade no reset. |
| 2 | `categories` → `resources` → `resource_availability` → `reservations`. Na revisão de reservas, criar `btree_gist`, status persistidos, FKs de recurso, colaborador, criador e autor de cancelamento, `CHECK` para finalidade e `start_at < end_at`, constraint GiST e índice parcial por `end_at` para `reserved`. Nas demais tabelas, adicionar constraints de campos obrigatórios, nomes, capacidade, política e unicidade/janela por dia conforme a especificação. Indexar relações e caminhos de consulta necessários às listagens. | Aplicar em banco limpo e sobre a base da Sprint 1 preservando contas e sessões. Testar reversão em banco descartável, intervalos adjacentes, status cancelado/concluído e proteção contra concorrência. |
| 3–5 | Reutilizar as sete tabelas. As novas operações, o job e o seed usam o schema migrado. | Reaplicar a cadeia completa e validar operações sobre o mesmo schema. `make seed` separado de `make migrate`. |

## Harness, fluxo Git e validação

| Comando | Contrato previsto |
| --- | --- |
| `make setup` / `make dev` | Instalar dependências a partir de lockfiles e subir a configuração local documentada. Incluir navegador do Playwright na preparação de testes. |
| `make migrate` / `make seed` | Alembic aponta para o banco selecionado na configuração. Seed é opt-in e funcional na Sprint 5. Se o alvo já estiver presente em sprint anterior, informa a partir de quando estará disponível. |
| `make lint` / `make lint-backend` / `make lint-frontend` | Ruff e ESLint. Os alvos por área com hífen são os nomes propostos, seguindo o exemplo do `AGENTS.md`. |
| `make typecheck` / `make format-check` | Mypy e TypeScript sem emissão. Ruff format e Prettier em modo apenas de verificação. |
| `make test-backend` / `make test-frontend` / `make test-e2e` | Pytest unitário e integração HTTPX/PostgreSQL, Vitest/RTL sem watch e Playwright contra a aplicação em execução, com banco isolado. |
| `make build` / `make validate` | Build do frontend e das imagens necessárias. `validate` agrega schema das sprints, lint, formatação, tipos, testes por camada e build, propagando qualquer falha. GitHub Actions reproduz os grupos Test e Build. |
| `make validate-sprints` | Validar estrutura e consistência em `.AI/sprints/`, `.AI/in_progress/`, `.AI/analyse/` e `.AI/finished/`. |

- Implementar em `scripts/` a validação em duas etapas. JSON Schema verifica array e campos de task, tipos, estados/prioridade, comandos, progresso, validação, revisão, feedback e datas. A verificação cruzada confere IDs únicos globais, dependências existentes, auto-dependências, ciclos, referência a sprint posterior, Skills disponíveis, unicidade do arquivo da sprint e consistência das etapas do fluxo. Uma dependência pendente em outra task planejada é estruturalmente válida. O executor exige sua aprovação antes de iniciar. Testar entradas válidas e inválidas do validador.
- Após aprovação do plano, registrar o commit Conventional Commits e preparar a Sprint 0 em branch própria a partir dessa base. Manter commits incrementais e consolidar a base funcional após revisão humana. Nas Sprints 1 a 5, partir da última base aprovada da sprint anterior ou da principal se já integrada, criar uma branch por sprint e mover o JSON inteiro para `.AI/in_progress/`. Preservar trabalho local, revisar diffs e incluir somente os arquivos da etapa. Merge na principal ou push dependem de autorização.
- Ler `review.status` e `review.feedback` no início, na retomada, após etapas relevantes e antes da troca de task. Selecionar tarefas com dependências aprovadas, por prioridade `critical > high > medium > low`. Registrar checkpoints no JSON da sprint e rodar `make validate-sprints` após cada alteração do JSON, inclusive movimentos entre diretórios. Atualizar apenas os campos operacionais listados no `AGENTS.md`. Preservar revisões, aprovações e histórico de validação.
- Usar testes direcionados à task e registrar comando, resultado, data e resumo sanitizado. Se uma mudança invalidar verificação anterior, retornar `validation.passed` a `null`, revalidar e manter o resultado anterior no histórico. Em falha persistente, corrigir em até três tentativas conforme `AGENTS.md`, registrar evidências, marcar `blocked` e seguir tarefas independentes elegíveis. Uma task validada vai para `in_review`, com commit que inclui seu ID. Correções de feedback usam commit próprio, registram o atendimento e exigem nova decisão humana.
- Nos JSONs, associar `make lint-backend`, `make typecheck` e `make test-backend` às mudanças de API, migrations, job e seeds. Para UI, associar `make lint-frontend`, `make typecheck` e `make test-frontend`. Adicionar `make test-e2e` nas jornadas integradas, especialmente autenticação, fluxo de reservas e smoke da entrega. Mudanças em migrations e seeds também registram as verificações de banco descartável pertinentes à task.
- Quando todas as tasks estiverem `in_review` ou `finished` e a suíte acumulada passar, mover o JSON completo para `.AI/analyse/`. Se houver feedback, voltar para `.AI/in_progress/` e retomar as tasks afetadas. Aprovação humana e validação completa precedem a movimentação para `.AI/finished/`. Guardar checkpoint se todas as tasks restantes dependerem de análise humana.
- Pytest usa relógio controlado nos limites temporais e PostgreSQL real com conexões independentes para constraints, transações e concorrência. Cobrir política, duração, alinhamento, adjacência, fuso, autorização, falha e recuperação, com verificação do estado persistido. Vitest/RTL verifica formulários, sessão, cache, erros, acessibilidade e comportamento de 409. Playwright cobre smoke desde a Sprint 0 e jornadas acumuladas desde a Sprint 1, em ambiente isolado com fixtures da suíte. A validação visual combina testes representativos e revisão manual em três classes de viewport. [Vitest](https://vitest.dev/guide/) · [Playwright](https://playwright.dev/docs/intro)

## Skills

| Skill | Atividade |
| --- | --- |
| `fastapi` | API, schemas e dependências nas tasks backend. [Origem](https://skills.sh/fastapi/fastapi/fastapi) |
| `vercel-react-best-practices` | React e gerenciamento de estado nas tasks frontend, selecionando práticas compatíveis com Vite. [Origem](https://skills.sh/vercel-labs/agent-skills/vercel-react-best-practices) |
| `supabase-postgres-best-practices` | Migrations, índices, concorrência, job e seeds com PostgreSQL independente. [Origem](https://skills.sh/supabase/agent-skills/supabase-postgres-best-practices) |
| `shadcn` e `frontend-design` | App Shell, tabelas, formulários, catálogo, seletores de data e horário, dashboards e acessibilidade, seguindo a identidade do ReservaFlow. [shadcn](https://ui.shadcn.com/docs/skills) · [frontend-design](https://skills.sh/anthropics/skills/frontend-design) |
| `project-planning` | Skill local para planejamento, dependências e geração de JSONs. |
| `task-execution` | Skill local para checkpoints, prioridade, feedback e retomada, com referência ao `AGENTS.md`. |
| `project-architecture` | Skill local para organização modular, fronteiras de integração e reutilização do domínio e das features. |
| `project-security` | Skill local para autenticação, autorização, proteção de dados e segredos. |
| `project-testing` | Skill local para o Harness, validações, critérios de aceitação e regressão. |

Na Sprint 0, verificar conteúdo, scripts, licença e compatibilidade das Skills externas selecionadas, registrar origem e revisão efetivamente usadas e versionar somente os componentes pertinentes em `.agents/skills/<nome>/SKILL.md`. As Skills próprias terão instruções concisas. Gerar referências nos JSONs somente para as Skills disponíveis e relevantes a cada task.

## Métricas de execução

- Em 08/12/2026, a sessão desta etapa foi localizada nos registros locais do Codex CLI, com eventos de consumo. Esta sessão segue aberta durante a elaboração do plano. A Sprint 0 deve recuperar o evento final da primeira execução e registrar o backfill com a fase de planejamento. Se algum contador de encerramento estiver indisponível, registrar a condição e usar somente os eventos efetivamente obtidos, identificando a cobertura parcial.
- O coletor da Sprint 0 lê eventos reais de uso, associa sessão, execução, fase, sprint e IDs de tasks quando conhecidos e grava apenas campos explícitos em `.AI/metrics/token-usage.jsonl`. A lista de campos inclui modelo, nível de raciocínio quando informado, tokens de entrada, entrada em cache, saída, raciocínio e total da fonte, além de data, duração e resultado observáveis. Campos indisponíveis ficam `null` com indicação da lacuna. Execuções com várias tasks são atribuídas à execução/sprint, sem rateio estimado.
- Para contadores cumulativos, usar o delta entre marcos do mesmo contador e identificar a fronteira efetivamente processada por sessão e execução. Usar eventos incrementais como fonte alternativa quando completos, uma vez por evento. Tratar reinicializações e não somar instantâneos cumulativos aos seus deltas. Entrada em cache e raciocínio são detalhamentos quando já incluídos nos totais da fonte. Reimportar os mesmos dados não altera os totais. Testar importação repetida, múltiplas execuções na mesma sessão e registros ausentes ou parciais.
- Consolidar `.AI/metrics/REPORT.md` por fase, sprint, modelo e total, incluindo preparação, implementação, revisões e correções. Um processo externo à execução que está sendo medida pode atualizar o relatório após o registro terminal da última execução, sem criar uma nova execução do modelo para consolidá-la. Manter logs brutos, prompts, credenciais e dados privados fora dos artefatos e do Git. Relatórios e resultados do Harness devem mostrar apenas evidências sanitizadas.

## Riscos e decisões para aprovação

| Quando | Ponto | Encaminhamento proposto |
| --- | --- | --- |
| Sprint 0 | `PROMPT_PLANNING.md` cita `.AI/specifications/PLANNING.md`, ausente na base, e usa `.agent/skills/` uma vez. Também aparecem `make lint backend/frontend` e `make lint-backend/lint-frontend`. | Usar o `PROMPT_PLANNING.md` existente como instrução de planejamento, este `PLAN.md` como plano para aprovação, `.agents/skills/` como destino das Skills e alvos de lint com hífen. Preservar instruções existentes e evitar uma segunda cópia da especificação de planejamento. |
| Sprint 0 | O exemplo atual da task está no caminho reservado ao JSON Schema e a captura definitiva das métricas depende do encerramento da sessão. | Converter o exemplo em schema executável na preparação, usando `AGENTS.md` como contrato. Recuperar as métricas do planejamento após o encerramento e demonstrar que reimportar o mesmo registro não duplica a contagem. |
| Sprint 1 | Política de limitação de tentativas, atributo SameSite e comportamento de renovação concorrente não estão detalhados. | Definir limites configuráveis de login e recuperação, cookie `SameSite=Lax` em fluxo local/produção com frontend e API no mesmo site e allowlist de origens nas rotas que usam cookies de sessão. Rotacionar atomicamente e responder 401 ao refresh que perdeu a corrida, preservando a sessão que obteve o token válido. Confirmar a topologia de publicação e os valores dos limites antes de fechar os critérios da task. |
| Sprint 2 | A especificação admite uma eventual intervenção administrativa após o início da reserva, sem definir uma exceção. | Aplicar o limite anterior ao início para todos os perfis. Tratar reservas futuras por cancelamento administrativo antes da desativação do recurso e aguardar o fim de uma reserva em andamento. Conservar histórico e autoria. Qualquer exceção posterior precisa de regra aprovada. |
| Sprint 2 | Normalização de categorias e fronteiras de contagem dos dashboards afetam filtros e indicadores. | Para categorias, comparar nomes após `trim` e normalização de caixa, mantendo acentos. Para os KPIs e gráfico, classificar pelo início no dia de `America/Bahia`, usar hoje e os seis dias anteriores no gráfico, incluir dias com zero e excluir canceladas. Próximas reservas têm `start_at > agora`. |
| Sprints 2 e 4 | GiST depende de disponibilidade e permissão para instalar `btree_gist`. O cron separado precisa sobreviver a reinícios. | Verificar criação da extensão na imagem e com o usuário de migration no PostgreSQL da Sprint 2. Validar atualização concorrente e reinício do scheduler em ambiente de teste. Registrar bloqueio de infraestrutura se a constraint aprovada não puder ser instalada no ambiente alvo. |
| Sprint 5 | Datas relativas à execução precisam coexistir com idempotência e com a conta master provisionada na Sprint 1. | Fixar uma âncora por conjunto demo na primeira carga, usar identificadores determinísticos e gerar datas compatíveis com a política. Reaproveitar o master demo se já existir com a configuração esperada. Abortar em caso de conflito com dados fora do conjunto demo. |

## Ponto de retomada

O desenvolvedor aprovou a Sprint 0 em 08/12/2026. O [registro de encerramento](SPRINT-00.md) documenta a base aprovada e as validações. Conforme orientação do desenvolvedor, o início da Sprint 1 fica para uma sessão posterior.
