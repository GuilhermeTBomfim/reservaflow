# Arquitetura e módulos do ReservaFlow

O React com Vite organiza as telas por funcionalidade e usa TanStack Query para o estado remoto. O proxy encaminha `/api` ao FastAPI na mesma origem. O backend é um monólito modular. As rotas validam entrada e permissões, os serviços coordenam regras e transações, e os modelos SQLAlchemy persistem os dados no PostgreSQL. As revisões Alembic versionam o schema. O Swagger em `/docs` expõe os contratos da versão em execução.

| Módulo do backend | Rotas e regras |
| --- | --- |
| `auth` | `/api/auth` reúne cadastro, login, refresh, logout, recuperação e sessão. O cadastro público cria colaboradores. Sessões verificam estado ativo e papel da conta. A recuperação envia o link via SMTP, capturado pelo Mailpit no ambiente local. |
| `users` | `/api/admin/administrators` é exclusivo do master. `/api/admin/collaborators` atende master e administrador. `PUT /api/users/me` atualiza o perfil da própria conta. A desativação preserva o histórico e revoga sessões. |
| `categories` e `resources` | `/api/admin/categories` e `/api/admin/resources` administram o inventário. `/api/catalog/resources`, `/api/catalog/categories` e `/api/catalog/availability` atendem o colaborador na consulta do catálogo ativo. Cada recurso tem janela semanal, duração e intervalo próprios. |
| `reservations` | `/api/admin/reservations` gerencia reservas de colaboradores. `/api/reservations` lista, cria, reagenda e cancela reservas da própria conta. Um registro de terceiro retorna HTTP 404. |
| `dashboard` | `/api/admin/dashboard` consolida indicadores administrativos. `/api/dashboard` usa somente as reservas do colaborador autenticado. |

## Consistência das reservas

O módulo de reservas compartilha as regras de disponibilidade e validação entre as rotas administrativas e as do colaborador. Os instantes são persistidos com fuso e as janelas semanais são avaliadas em America/Bahia. A exclusão GiST no PostgreSQL rejeita períodos sobrepostos para o mesmo recurso em status `reserved` ou `finished`. Os intervalos `[início, fim)` permitem reservas adjacentes. Cancelamentos preservam autoria e histórico.

Operações de reserva e mudanças nas políticas de recursos usam transações e bloqueios de linha. Se um reagendamento conflitar, a reserva mantém o período original. O scheduler executa o finalizador a cada minuto em um contêiner próprio, com a imagem do backend e acesso direto ao PostgreSQL. O status de exibição acompanha o horário mesmo entre duas execuções do cron.

## Carga e validação

`make seed` chama `app.demo_seed` explicitamente em um banco `reservaflow_demo`. A primeira carga usa a data em America/Bahia, registra a âncora nos dados de demonstração e reaproveita o provisionamento do master na mesma transação. A reexecução preserva os registros, e identificadores de outro conjunto encerram a carga com erro.

Consulte o [README](../README.md) para configurar o ambiente, testar recuperação no Mailpit e executar `make validate`. A suíte E2E usa um projeto Compose e um PostgreSQL descartáveis. Ela exercita a API, o navegador e a retomada do scheduler com a API parada.

## Navegação e formulários do redesign

O login direciona colaboradores para `/app/painel` e administradores e master para `/admin`. A barra lateral oferece Minha conta e Sair aos três perfis. A conta continua em `/app`.

O reagendamento é aberto em `/app/reservas/:reservationId/reagendar`. A tela consulta as disponibilidades da própria reserva e envia somente o período escolhido ao endpoint de atualização. A página de criação de recurso fica em `/admin/recursos/novo` e a de edição em `/admin/recursos/:resourceId/editar`. O editor consulta `GET /api/admin/resources/{id}` com acesso de master ou administrador e envia dados, imagem, política e horários juntos. Datas digitadas como `dd/MM/yyyy` são convertidas para ISO antes das consultas. Períodos são apresentados em `America/Bahia`.
