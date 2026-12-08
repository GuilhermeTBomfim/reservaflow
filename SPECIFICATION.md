# 1. Stack
- Frontend: React, Typescript, Vite, Tailwind CSS, Shadcn/ui, React Router, Axios, TanStack Query, Zustand, React Hook Form, Zod, Lucide React, Recharts, Eslint/typescript-eslint, Prettier, Vitest, React Testing Library e Playwright.
- Backend: Python, FastAPI, Pydantic, SQLAlchemy, Alembic, Psycopg, PostgreSQL, PyJWT, pwdlib[argon2], Jinja2, Boto3, Pytest, HTTPX, Ruff e Mypy.
- Infraestrutura: Docker Compose (frontend, backend, PostgreSQL, Mailpit e scheduler), CRON, Makefile e GitHub Actions(Test e Build). OpenAPI/Swagger nativos do FastAPI.

## Arquitetura e padrões
- Backend: monólito modular com Clean Architecture e arquitetura hexagonal simplificadas, organizado por domínio de negócio (auth, users, categories, resources, reservations, dashboard). Separar apresentação (rotas/schemas), aplicação (casos de uso), domínio (regras puras quando relevantes) e infraestrutura (persistência/integrações) conforme a complexidade real do módulo. Dependências de negócio não importam FastAPI ou SQLAlchemy. Interfaces apenas em fronteiras que justificam substituição/testes (por exemplo, email e persistência das reservas). Usar DDD tático somente onde agregar valor; evitar CQRS, event bus, factories e repositórios genéricos sem necessidade. Uma lógica de reserva compartilhada entre admin e colaborador. Transações explícitas nas operações críticas.

## Frontend — Feature-Based Architecture
- Organizar por funcionalidades de negócio, com páginas, componentes, hooks, schemas, tipos e serviços de API próximos de cada feature. Reutilizar a mesma feature de reservas e o mesmo módulo de perfil entre os perfis de acesso. Criar diretórios e abstrações apenas quando necessários.

## Estado e cache
- TanStack Query para estado remoto. Zustand em memória para sessão e estado global de interface quando necessário. React Hook Form e Zod para formulários. Estado local com React; filtros/paginação na URL. Não duplicar estado remoto no Zustand.
- Configurar gcTime padrão de 30 minutos e staleTime padrão de 3 minutos. Reservas e disponibilidade usam staleTime de 30 segundos. Não usar refetchInterval/polling de 30 segundos nem recarregar periodicamente a página. Revalidar conforme as interações normais (montagem de consultas obsoletas, foco, reconexão e ações do usuário).
- Após mutações bem-sucedidas, atualizar imediatamente os dados correspondentes no cache com o objeto retornado pelo backend, usando setQueryData/setQueriesData quando aplicável. Atualizar detalhes e registros em listas sem mutar o cache diretamente. Invalidar consultas dependentes quando filtros, paginação, ordenação, disponibilidade ou indicadores forem afetados, ou quando não for seguro reconstruir o resultado localmente.
- Desabilitar ações de envio enquanto a mutação estiver em andamento. Não repetir escritas automaticamente. Axios centralizado, tratamento consistente de erros e renovação única de access token para requisições concorrentes. Limpar sessão e cache privado no logout. A garantia contra duplicidade e conflitos de reserva é do servidor/banco; em HTTP 409 atualizar a disponibilidade e comunicar o conflito ao usuário.

## Regras globais
- Interface em pt-BR; fuso operacional America/Bahia; instantes de reservas em timestamptz, horários semanais em time local.
- Validar tipos, limites, formatos e obrigatoriedade em frontend (Zod), backend (Pydantic) e constraints do banco onde aplicável. Exemplo: nome/sobrenome até 255 caracteres, e-mail até 254, capacidade inteira positiva. Campos obrigatórios sinalizados com asterisco vermelho e indicação acessível. Filtros opcionais não têm asterisco.
- E-mail normalizado (trim/lowercase) único inclusive para usuários desativados. Não aceitar role arbitrária no cadastro público.
- Listagens paginadas no backend, busca, filtros, ordenação previsível e estados loading/empty/error. Erros HTTP 401/403/404/409/422 apropriados; não expor detalhes internos.
- Desativação em vez de exclusão física para usuários, categorias e recursos; manter histórico e FKs RESTRICT. Master não pode ser desativado/excluído nem ter role alterada. Categorias com recursos ativos não podem ser desativadas até reorganização. Desativação do colaborador revoga sessões e impede novas reservas, mas preserva as reservas existentes para gestão administrativa. Reservas nunca são excluídas fisicamente; cancelamento preserva histórico. Desativar recurso com reservas futuras ou em andamento somente após tratar essas reservas; preservar histórico.
- Secrets exclusivamente por variáveis de ambiente/credenciais seguras, .env fora do Git; logs, gravação e relatórios não devem revelar credenciais.

## Perfis e autenticação
- Controle de acesso — RBAC
  -  Master: provisionado por seed/configuração segura; gerencia administradores e possui todas as permissões administrativas.
  -  Admin: gerencia colaboradores, categorias, recursos e reservas. Não pode criar, editar ou desativar outros administradores nem o master.
  -  Collaborator: consulta recursos ativos, cria, reagenda e cancela suas próprias reservas futuras e gerencia seu perfil.
  -  Todos podem editar nome, sobrenome, e-mail e senha próprios, sem alterar sua role. A alteração de senha ou e-mail exige a senha atual.
  -  O backend deve validar role, estado ativo, sessão e propriedade do registro em todas as operações protegidas.

## Autenticação e sessões
  -  Login com e-mail e senha. Exigir senha de no mínimo 8 caracteres no cadastro e redefinição, sem aplicar essa restrição desnecessariamente ao login.
  -  Armazenar senhas exclusivamente utilizando hash Argon2id por meio da biblioteca pwdlib.
  -  Utilizar access token JWT HS256 com validade de 2 horas, armazenado exclusivamente em memória no frontend.
  -  Utilizar refresh token opaco, aleatório e criptograficamente seguro, com validade de 7 dias, armazenando somente seu hash no banco de dados. Enviar ao navegador por cookie HttpOnly, SameSite e Secure em produção.
  -  Vincular o access token a uma sessão identificável no servidor, verificando sua validade e eventual revogação nas requisições protegidas.
  -  Realizar rotação do refresh token, preservando a identificação da sessão. Revogar a sessão no logout.
  -  Nunca persistir tokens no localStorage ou sessionStorage.
  -  Aplicar limitação de tentativas nos endpoints de login e recuperação de senha.
  -  Validar a origem das requisições que utilizam cookies de autenticação, prevenindo ataques CSRF.
  -  Não incluir informações sensíveis no conteúdo dos tokens JWT.
  -  Recuperação de senha
  -  Retornar resposta genérica, independentemente da existência do e-mail informado.
  -  Gerar token aleatório criptograficamente seguro, de uso único, com validade de 1 hora, armazenando somente seu hash no banco.
  -  Consumir o token atomicamente durante a redefinição da senha.
  -  Revogar as sessões existentes após a redefinição.
  -  Utilizar Jinja2 para criação dos templates HTML e texto dos e-mails.
  -  Utilizar uma interface EmailSender com adaptadores SMTP/Mailpit.
  -  O avaliador deve conseguir executar e testar a recuperação de senha.
  -  Não expor senhas, tokens ou credenciais em logs, documentação ou gravações.

## Reserva e disponibilidade
- Recurso tem categoria, nome, localização, capacidade, imagem (URL/caminho validado de imagem, sem upload/S3 obrigatório), status ativo/inativo, duração mínima/máxima em minutos e intervalo de início 15/30/60/90/120 minutos. Cada recurso possui dias da semana disponíveis (0=segunda a 6=domingo) com início/fim. UI pode aplicar o mesmo horário aos dias selecionados. Sem horários atravessando meia-noite, feriados, recorrência ou aprovação no MVP.
- Início < fim, duração mínima <= máxima, ambas múltiplas do intervalo (para simplificar), ao menos um dia válido; validar janela operacional e alinhamento de slots a partir da abertura.
- Consultar data e duração desejadas; gerar inícios elegíveis dinamicamente; excluir horários passados e períodos com sobreposição; período inteiro deve caber em uma janela. Filtros de disponibilidade incluem data, horário e duração, ou indicam duração mínima como padrão de forma explícita.
- Um recurso é exclusivo em cada intervalo; capacidade informa ocupantes e não quantidade de reservas simultâneas. Propósito obrigatório (até 1000 caracteres).
- Criar reserva apenas para usuário ativo e recurso ativo. Administrador escolhe colaborador ativo; não pode contornar política. Cancelar/reagendar apenas antes do início, exceto eventual intervenção administrativa explicitamente definida; preservar registro e autoria do cancelamento. Reagendar atomicamente o mesmo registro, mantendo reserva original se houver conflito. Não permitir alteração de política/horário que invalide reservas futuras existentes sem tratamento explícito.
- Validação de sobreposição usa intervalos semiabertos [start,end); períodos adjacentes são permitidos. Aplicar exclusion constraint GiST com btree_gist para status reserved e finished, preservando a integridade do histórico, traduzir violação em HTTP 409; testes com PostgreSQL real e requisições concorrentes. Operações de política/desativação e reserva devem sincronizar por bloqueio transacional do recurso quando necessário.
- Status persistidos: reserved, canceled e finished. Exibir “Em andamento” quando a reserva não cancelada estiver dentro do período; exibir “Concluída” quando o período terminar, mesmo antes da execução do job. Uma reserva finished significa que o período terminou, não comprova utilização efetiva.

## Modelo de dados mínimo (7 tabelas)
Todas as tabelas com PK identity e timestamps de criação/alteração quando pertinentes. FKs e índices adequados; migrations por sprint.
- users: id, name varchar(255), last_name varchar(255), email varchar(254) unique normalizado, password_hash text, role enum(master,admin,collaborator), is_active bool, created_at, updated_at. Garantir unicidade do master (por exemplo, índice único parcial sobre role para master) e impedir sua desativação.
- categories: id, name varchar(255) unique normalizado conforme regra escolhida, is_active boolean NOT NULL, created_at, updated_at.
- resources: id, category_id FK, name varchar(255), location varchar(255), capacity int NOT NULL CHECK (capacity > 0), image_url text, is_active boolean NOT NULL, min_booking_minutes int NOT NULL, max_booking_minutes int NOT NULL, slot_interval_minutes int NOT NULL CHECK IN (15,30,60,90,120), created_at, updated_at; checks de duração positiva, máxima >= mínima e ambas múltiplas do intervalo.
- resource_availability: id, resource_id FK, day_of_week smallint CHECK 0..6, start_time time, end_time time, UNIQUE(resource_id,day_of_week), CHECK start_time < end_time.
- reservations: id, user_id FK, resource_id FK, created_by FK, start_at timestamptz, end_at timestamptz, purpose text, status enum(reserved,canceled,finished), canceled_at nullable, canceled_by FK nullable, created_at, updated_at; CHECK start_at < end_at; exclusion constraint para reserved/finished; índice parcial para finalização automática.
- refresh_tokens: id, user_id FK, session_id uuid unique, token_hash unique, expires_at, revoked_at nullable, created_at, updated_at.
- password_reset_tokens: id, user_id FK, token_hash unique, expires_at, used_at nullable, created_at.

## Integridade no banco
- Aplicar NOT NULL aos campos obrigatórios, UNIQUE para e-mail, categoria normalizada e hashes de tokens, FKs RESTRICT nos relacionamentos cujo histórico deve ser preservado e CHECK para valores/intervalos da própria linha. Validar regras entre tabelas na aplicação dentro de transações; não utilizar CHECK para consultar outras tabelas. Criar todas as constraints, extensões e índices via Alembic. Reservas canceladas não bloqueiam horários. Testar constraints e concorrência em PostgreSQL real.

## Design e telas
- Referência fornecida: https://shadcn-nextjs-admincn-admin-template-free.vercel.app/dashboard/orders . Usar como inspiração, não importar um projeto Next.js inteiro para Vite. Conferir licença antes de reutilizar código. Identidade visual: azul índigo #4F46E5, fundo #F8FAFC, texto #0F172A, borda #E2E8F0; verde/âmbar/vermelho semântico; WCAG contraste e feedback textual. App Shell responsivo com sidebar recolhível, header/breadcrumb, page header, KPI cards, Chart Card, Data Table, Sheet/Dialog, Toast, Skeleton e Empty State. Usar componentes shadcn e padrão consistente em todos os CRUDs. Recurso: catálogo em cards; calendário Date Picker + Time Slot Picker + seletor de duração. Não depender de biblioteca premium.

## Responsividade e experiência do usuário
- Todas as telas devem ser responsivas em celular, tablet e desktop, incluindo login, cadastro, recuperação de senha, dashboards, listagens, formulários, catálogo, seleção de horários e perfil. Usar layouts fluidos, grid adaptável, sidebar recolhível no desktop e menu acessível no mobile, cards que reorganizam conforme o espaço, formulários que se adaptam à largura e gráficos legíveis. Tabelas devem ter solução de visualização móvel (rolagem horizontal contida ou apresentação adaptada), sem gerar overflow na página inteira. Garantir navegação por teclado, labels acessíveis, contraste, estados de loading/empty/error e feedback de ações. Validar manualmente e com testes representativos em viewports mobile/tablet/desktop. Manter consistência de componentes e identidade visual sem impor detalhes desnecessários ao agente.

- Dashboard administrativo: KPI cards recursos ativos, reservas de hoje não canceladas, próximas reservas (futuras não canceladas), colaboradores ativos; gráfico de barras reservas por dia nos últimos 7 dias (não canceladas) e lista das próximas reservas (recurso, colaborador, período, status). Dashboard colaborador: próximas reservas próprias, reservas concluídas próprias, canceladas próprias; lista da próxima/últimas reservas e ação reservar. Gráfico opcional de reservas próprias por mês; não exibir dados privados de terceiros. Valores sempre derivados de consultas reais, não fixos.