# Planejamento inicial
- Atue como engenheiro de software sênior responsável pelo ReservaFlow, um sistema web de gerenciamento e reserva de recursos compartilhados.

- Leia inicialmente SYSTEM.md, AGENTS.md e SPECIFICATION.md. Consulte o PROMPT.md apenas para compreender o fluxo de execução futuro, sem executar suas instruções nesta etapa. Consulte também as referências e a Skill project-planning, caso esteja disponível.

- Considere as regras de negócio, tecnologias, arquitetura, telas, identidade visual, estrutura JSON e critérios de qualidade definidos nesses arquivos como requisitos do projeto.

- Com base nas instruções a seguir, elabore um planejamento incremental, preservando a divisão e as funcionalidades das sprints.

# O planejamento deverá conter:
- Checklist de implementação.
- Tasks e sequência de desenvolvimento.
- Dependências entre tasks.
- Critérios de aceitação.
- Migrations.
- Estratégia de testes e validações.
- Organização arquitetural do projeto.
- Skills necessárias.
- Estrutura do Harness.
- Estratégia de coleta de métricas.
- Riscos, inconsistências e decisões que necessitam de aprovação.

- Detalhe também os itens mínimos do boilerplate da Sprint 0 e a estratégia de validação das sprints.
- Salve o resultado em .AI/planning/PLAN.md.
- Nesta etapa, não modifique os arquivos de instrução existentes, não implemente código da aplicação, não inicialize projetos, não instale Skills nem gere os JSONs das sprints.
- Apresente o resumo do planejamento e aguarde minha aprovação.
- Preparação do projeto — após aprovação do planejamento
- As instruções desta seção deverão ser executadas somente após aprovação explícita do planejamento pelo desenvolvedor.
- Após aprovação, realize o commit do planejamento aprovado e inicie exclusivamente a preparação do projeto.

# Boilerplate
- Crie um boilerplate funcional contendo:
- Frontend inicializado com Vite, React, TypeScript strict, Tailwind CSS e shadcn/ui.
- Backend inicializado com FastAPI, Pydantic, SQLAlchemy, Psycopg e Alembic.
- Endpoint GET /health e página inicial mínima para verificar o funcionamento da aplicação.
- Configuração de conexão com PostgreSQL.
- Dockerfiles e Docker Compose com frontend, backend, PostgreSQL, Mailpit e estrutura inicial do scheduler, sem lógica de negócio.
- Configuração das dependências, lockfiles, .env.example e .gitignore.
- Configuração de Ruff, Mypy, ESLint, typescript-eslint, Prettier, Pytest, Vitest, React Testing Library e Playwright.
- Testes de smoke e documentação inicial de instalação e execução.

# Engenharia de agentes e Harness
- Instalar ou adaptar somente as Skills externas aprovadas, verificando conteúdo, scripts, licença e compatibilidade.
- Criar as Skills personalizadas definidas no planejamento.
- Organizar as Skills em .agents/skills/, cada uma em seu próprio diretório com o arquivo SKILL.md.
- Criar o Harness, Makefile e scripts de validação.
- Criar os mecanismos de coleta e consolidação das métricas de consumo de tokens.
- Criar o JSON Schema em .AI/schemas/task.schema.json.
- Criar o mecanismo de validação da estrutura, IDs, dependências e consistência das sprints.

- Gerar os arquivos JSON das Sprints 1 a 5, respeitando o planejamento aprovado e a estrutura definida no AGENTS.md.
- Preserve os arquivos AGENTS.md, SYSTEM.md, SPECIFICATION.md e PROMPT.md existentes. Não os modifique sem autorização explícita do desenvolvedor.
- Não implemente funcionalidades de negócio, crie módulos vazios desnecessários ou antecipe a arquitetura completa.
- Valide o funcionamento do ambiente, build, testes, linters, tipagem, comandos do Harness e estrutura das sprints.
- Apresente os resultados reais das validações e aguarde aprovação humana.
- Após aprovação, versione o boilerplate funcional, instruções, Skills, planejamento, Harness, JSONs e prompt inicial.
- Não inicie a implementação das funcionalidades antes da aprovação e do versionamento do boilerplate.

# Métricas e consumo de tokens
- Registrar o consumo real de tokens durante todas as etapas do desenvolvimento, incluindo planejamento, preparação, implementação, revisões e correções.
- Utilizar as métricas disponibilizadas pelo Codex CLI como fonte de informação, sem estimar ou inventar valores.
- Criar mecanismos no Harness para coletar, normalizar e consolidar as métricas de execução.
- Registrar, quando disponíveis:
- Identificador da sessão e execução.
- Sprint e tasks relacionadas.
- Modelo utilizado e nível de raciocínio configurado.
- Tokens de entrada.
- Tokens de entrada em cache.
- Tokens de saída.
- Tokens de raciocínio.
- Total de tokens.
- Data, duração e resultado da execução.
- Armazenar as métricas sanitizadas em .AI/metrics/token-usage.jsonl.
- Gerar um relatório consolidado em .AI/metrics/REPORT.md, apresentando o consumo por etapa, sprint, modelo e total geral.
- Não duplicar a contabilização de tokens em cache ou raciocínio. Identificar métricas cumulativas e evitar contabilizar novamente execuções anteriores.
- Quando uma execução envolver várias tasks, registrar o consumo por execução ou sprint, sem inventar uma distribuição individual por task.
- A coleta deverá contemplar a primeira execução de planejamento. Recuperar as métricas anteriores disponíveis nos registros do Codex CLI, evitando perda ou duplicação de informações.
- Não versionar logs brutos, credenciais, prompts contendo informações sensíveis ou dados privados.
- Caso alguma métrica não esteja disponível, registrar essa limitação explicitamente.
- Atualizar o relatório final após o encerramento da última execução do agente, contabilizando também o consumo dessa execução.

# Versionamento
- Respeitar integralmente as regras de versionamento definidas no AGENTS.md.
- Realizar commits incrementais durante a preparação do boilerplate, registrando alterações relevantes e preservando o histórico de sua construção.
- Realizar pelo menos um commit por task concluída e validada automaticamente, incluindo o identificador da task quando aplicável.
- Registrar as correções decorrentes de revisão humana em commits próprios.

# Sprints
- Utilize a divisão de sprints apresentada a seguir como base para o planejamento, preservando suas funcionalidades, responsabilidades e sequência de desenvolvimento.

## Sprint 0 — Preparação, boilerplate e planejamento
- Criar/registrar AGENTS.md, prompts, especificações, Skills, .AI e schema das tasks. Boilerplate mínimo frontend Vite/React/TS strict + backend FastAPI /health; Docker Compose, .env.example, .gitignore, lockfiles, configurações Ruff/Mypy/ESLint/Prettier, Vitest/Pytest/Playwright e Makefile. Teste de smoke e execução local. Versionar boilerplate/instruções/prompt inicial antes da primeira execução de implementação; gravar preparação efetiva. O agente primeiro planeja sem implementar. Após aprovação humana, prepara o boilerplate (se solicitado, gravando essa etapa) e gera os JSONs; validar schema/dependências. Registrar em Git a base de instruções antes dessa preparação e realizar um commit do boilerplate funcional, Skills, planejamento, JSONs e prompt inicial antes de executar o agente de implementação das funcionalidades. Se houver dúvida sobre a preparação assistida por IA, confirmar com a Falqon ou gerar o boilerplate manualmente com os scaffolds oficiais. Não criar módulos vazios ou arquitetura completa antecipadamente.

## Sprint 1 — Autenticação e base visual
- Migrations users/refresh_tokens/password_reset_tokens; bootstrap master; configuração de arquitetura modular; login/logout/refresh/cadastro público/recuperação/redefinição; RBAC e rotas protegidas; Mailpit; App Shell e componentes de formulário reutilizáveis; perfil compartilhado na Sprint 2; testes de autenticação e segurança; documentação atualizada. Nenhuma lógica de reserva nesta sprint.

## Sprint 2 — Master e administração
- Administradores (master), colaboradores, categorias, recursos, disponibilidade/política, filtros e paginação; definir padrão de tabela e formulário na primeira listagem. Módulo compartilhado de reservas já nesta sprint: criação administrativa, cancelamento, consulta por colaborador, disponibilidade e proteção de concorrência no banco. Constraints e testes de concorrência. Perfil compartilhado; dashboard administrativo com dados reais; testes e documentação. Não duplicar reserva na Sprint 3.

## Sprint 3 — Colaborador
- Catálogo com filtros por nome/categoria/disponibilidade; detalhe do recurso, seleção de dia/duração/horário, finalidade, criação; minhas reservas, reagendamento e cancelamento; perfil reutilizado e dashboard próprio. Testes de concorrência/regressão e E2E (login, cadastro recurso, reserva, conflito e cancelamento), revisão visual, responsividade em celular/tablet/desktop e segurança, documentação de execução.

## Sprint 4 -Jobs e finalização automática
- Criar um cron job a cada minuto em um serviço scheduler separado da API no Docker Compose, reutilizando a imagem, configurações e dependências do backend. Não introduzir Celery, Redis ou mensageria para essa finalidade. O job deverá ser idempotente, processar reservas vencidas após indisponibilidade, preservar reservas canceladas, registrar quantidade atualizada e erros, e possuir testes automatizados. Executar a atualização em transação; não finalizar reservas cujo período ainda não terminou. Exemplo:
'''sql
UPDATE reservations
SET status = 'finished', updated_at = NOW()
WHERE status = 'reserved' AND end_at <= NOW();
'''

## Sprint 5 - Seeders e entrega
- Seeds idempotentes, crie 1 master, 1 admin, 10 colaboradores, 5 categorias, 20 recursos (por exemplo 6 salas, 2 auditórios, 5 notebooks, 4 projetores e 3 veículos), 40 reservas concluídas com status finished, 20 futuras, 10 canceladas. Dados fictícios, datas relativas à execução, respeitar políticas e não sobrepor intervalos de reservas reserved/finished. Seeds determinísticas/idempotentes; não alterar dados reais nem rodar automaticamente em produção; credenciais demo apenas em ambiente local. make seed separado de make migrate. Por fim documente o consumo de tokens e faça o commit final

# Organização inicial dos arquivos

```text
reservaflow/
├── AGENTS.md                        # instruções operacionais aprovadas
├── SYSTEM.md                        # contexto do produto
├── PROMPT.md                        # prompt de implementação e retomada
├── SPECIFICATION.md                # regras, arquitetura e estrutura do projeto
├── .agents/skills/                  # Skills revisadas e versionadas
├── .AI/
│   ├── specifications/PLANNING.md   # esta especificação consolidada
│   ├── references/                  # referências de design
│   ├── analyse/                     # sprints em revisão
│   ├── sprints/                     # JSONs pendentes
│   ├── in_progress/                 # sprint ativa
│   ├── finished/                    # sprints aprovadas
│   ├── schemas/task.schema.json     # exemplo de contrato do json das sprints
│   ├── planning/PLAN.md             # plano gerado para aprovação humana
│   └── metrics/                     # relatórios sanitizados
├── backend/                         # boilerplate mínimo
├── frontend/                        # boilerplate mínimo
├── scripts/
├── docker-compose.yml
├── Makefile
├── .env.example
└── .gitignore
```

# Harness e qualidade
make setup, make dev, make migrate, make seed, make lint, make lint backend, make lint frontend, make typecheck, make format-check, make test-backend, make test-frontend, make test-e2e, make build, make validate, make validate-sprints. Definir esses comandos no boilerplate e confirmar que funcionam; make validate executa as verificações obrigatórias sem modo watch. Tests: Pytest unitário/integração; Vitest/RTL; Playwright E2E; testes de regressão acumulados; concorrência em PostgreSQL real; fixtures isoladas. Documentar instalação e credenciais demo, endpoints, arquitetura, regras e testes. Guardar métricas reais por etapa (input, cached input, output, duração, modelo e resultado), sem duplicar tokens em cache; logs brutos não entram no Git. Não declarar testes/medição como concluídos sem evidência.
Os comandos devem ser implementados conforme as funcionalidades estiverem disponíveis. Por exemplo, make seed só estará completamente funcional na Sprint 5.
.agents/
└── skills/
    ├── fastapi/
    │   └── SKILL.md
    ├── project-planning/
    │   └── SKILL.md
    ├── task-execution/
    │   └── SKILL.md
    └── ...
    
# Referências técnicas
- https://ui.shadcn.com/docs/components
- https://tanstack.com/query/latest/docs/framework/react/guides/important-defaults
- https://vitest.dev/guide/
- https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/
- https://www.postgresql.org/docs/current/rangetypes.html
- https://schedule-x.dev/docs/calendar/resource-scheduler (referência visual opcional; não é dependência do MVP)

# Após planejamento em .AI/planning/PLAN.md está aprovado. Leia AGENTS.md, SYSTEM.md, .AI/specifications/PLANNING.md e o planejamento aprovado. Execute somente a preparação da Sprint 0: inicialize os scaffolds mínimos de frontend e backend, configure ferramentas, dependências, Docker Compose, banco, Mailpit, scheduler (sem lógica de negócio), ambiente, Makefile, testes de smoke e schema JSON. Reutilize arquivos existentes; não sobrescreva AGENTS.md, PROMPT.md, SPECIFICATION.md ou Skills aprovadas sem autorização. Gere .AI/sprints/sprint-01.json, sprint-02.json, sprint-03.json, sprint-04.json e sprint-05.json, cada um com um array de tasks válidas, IDs únicos, dependências, Skills disponíveis, critérios de aceitação e comandos de validação. Não implementar login, CRUDs, reservas, dashboards ou outras funcionalidades. Validar a execução do boilerplate, comandos e JSONs e registrar os resultados reais. Pare ao concluir a preparação para que eu possa revisar e versionar o boilerplate, instruções, Skills, planejamento e prompt inicial antes da implementação.

# Skills selecionadas
Instalar ou adaptar somente as Skills relevantes, revisar conteúdo, scripts, licença e compatibilidade antes de usar, versionar as versões efetivamente utilizadas em `.agents/skills/` e registrar sua origem. Não instalar toda a infraestrutura de terceiros. As regras específicas aprovadas do ReservaFlow prevalecem sobre sugestões genéricas das Skills. Usar apenas essas skills recomendadas

| Skill externa | Referência | Uso |
|---|---|---|
| fastapi | https://skills.sh/fastapi/fastapi/fastapi | Backend |
| vercel-react-best-practices | https://skills.sh/vercel-labs/agent-skills/vercel-react-best-practices | React; ignorar recomendações exclusivas de Next.js |
| supabase-postgres-best-practices | https://skills.sh/supabase/agent-skills/supabase-postgres-best-practices | PostgreSQL; sem depender de Supabase |
| shadcn | https://ui.shadcn.com/docs/skills | Componentes e design system |
| frontend-design | https://skills.sh/anthropics/skills/frontend-design | UI/UX respeitando a identidade visual |

Skills próprias: `project-planning` (planejamento e geração de sprints JSON); `task-execution` (checkpoint, prioridades, feedback e retomada, referêncie o AGENTS.md); `project-architecture` (monólito modular, Clean Architecture simplificada e Feature-Based); `project-security` (autenticação, RBAC, segredos); `project-testing` (Pytest, Vitest, Playwright, Harness e regressão). Criar arquivos SKILL.md com nome e descrição e instruções concisas. IDs em tasks devem corresponder às Skills realmente disponíveis. Consultar apenas as Skills necessárias.
Organizar as skill em .agent/skills, e cada skills devem estar na sua pasta com seu arquivo SKILL.md.

A árvore é o estado esperado ao final da preparação; não criar pastas ou arquivos vazios sem necessidade. A Sprint 0 é a preparação e planejamento; os JSONs executáveis correspondem às Sprints 1, 2, 3, 4 e 5. Não criar uma Sprint 6 nem mudar o escopo aprovado.