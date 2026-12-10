# ReservaFlow

Sistema web para gerenciar e reservar recursos compartilhados. O endereço principal abre o login. Uma sessão ativa leva o colaborador a **Meu painel** e o administrador ou master à **Área administrativa**. O plano aprovado está em [`.AI/planning/PLAN.md`](.AI/planning/PLAN.md).

## Ambiente local — passo a passo para iniciar o ambiente
Esta seção descreve como iniciar o ReservaFlow em ambiente local, aplicar as migrations e provisionar a conta Master. Não é necessário instalar Python, Node.js, uv ou GNU Make na máquina para executar a aplicação via Docker.

### Pré-requisitos

- Docker com Docker Compose 2.24.4 ou superior.
- No Windows, Docker Desktop iniciado, utilizando containers Linux.
- Terminal aberto na raiz do repositório.

### 1. Configurar o ambiente

#### Linux (Bash)

```bash
cp -n .env.example .env
openssl rand -hex 32
```

O comando `openssl` gera uma chave aleatória. Caso não esteja instalado, utilize o comando alternativo abaixo:

```bash
docker run --rm python:3.12-slim python -c "import secrets; print(secrets.token_hex(32))"
```

#### Windows (PowerShell)

```powershell
if (!(Test-Path .env)) {
    Copy-Item .env.example .env
}

$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$rng.Dispose()
[System.BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
```

Em ambos os sistemas, abra o arquivo `.env` e preencha a variável `RESERVAFLOW_AUTH_JWT_SECRET` com a chave gerada. Para execução local via HTTP, mantenha `RESERVAFLOW_AUTH_COOKIE_SECURE=false`.

```dotenv
RESERVAFLOW_AUTH_JWT_SECRET=<chave-gerada>
RESERVAFLOW_AUTH_COOKIE_SECURE=false
```

Substitua `<chave-gerada>` pelo valor real. Preserve a chave entre reinicializações e não versione o arquivo `.env`.

### 2. Inicializar os serviços

Os comandos a seguir funcionam tanto no Linux quanto no Windows (PowerShell):

```sh
docker compose up --build --wait
```

Serão iniciados o frontend, o backend, o PostgreSQL, o Mailpit e o scheduler.

### 3. Aplicar as migrations

```sh
docker compose exec -T backend alembic upgrade head
```

A inicialização dos containers não executa automaticamente as migrations nem os seeders da aplicação.

### 4. Provisionar a conta Master

Execute o comando abaixo em uma única linha, no Linux ou no PowerShell:

```sh
docker compose run --rm --no-deps -e RESERVAFLOW_MASTER_NAME=Master -e RESERVAFLOW_MASTER_LAST_NAME=ReservaFlow -e RESERVAFLOW_MASTER_EMAIL=master@reservaflow.local -e RESERVAFLOW_MASTER_PASSWORD=ReservaFlow@2026 backend python -m app.auth.bootstrap
```

As credenciais abaixo são exclusivamente para avaliação local. Não reutilize essa senha em ambientes publicados ou de produção. Para outro ambiente, injete as credenciais por meio de um gerenciador de segredos.

| Campo | Valor |
| --- | --- |
| E-mail | `master@reservaflow.local` |
| Senha inicial | `ReservaFlow@2026` |

O provisionamento cria somente a conta Master. Uma nova execução com o mesmo e-mail preserva a conta e a senha existentes. Caso já exista um Master com outro e-mail, o comando encerra com erro.

### 5. Acessar a aplicação

| Serviço | Endereço |
| --- | --- |
| Aplicação web | http://localhost:5173 |
| API | http://localhost:8000 |
| Swagger / OpenAPI | http://localhost:8000/docs |
| Health check | http://localhost:8000/health |
| Mailpit | http://localhost:8025 |

A conta Master permite cadastrar administradores, colaboradores, categorias e recursos, além de gerenciar reservas. Colaboradores também podem criar suas contas pelo cadastro público na tela de login.

O Mailpit permite consultar os e-mails enviados pela aplicação durante os testes locais, incluindo mensagens de recuperação de senha.

### 6. Encerrar e reiniciar a aplicação

Para interromper os serviços, preservando os dados:

```sh
docker compose stop
```

Para iniciar novamente:

```sh
docker compose up -d --wait
```

Não é necessário provisionar novamente a conta Master se o volume do PostgreSQL for preservado. Ao atualizar o código, utilize `docker compose up --build --wait` e reaplique as migrations quando houver novas revisões.

## Dados de demonstração (opcional)

A conta Master é suficiente para iniciar a avaliação do sistema. A carga completa de demonstração é opcional.

Use um projeto Compose local separado e um banco novo chamado `reservaflow_demo`. Execute os comandos no mesmo terminal para manter a configuração da stack.

### Linux (Bash) ou Windows (WSL 2)

```sh
export COMPOSE_PROJECT_NAME=reservaflow-demo POSTGRES_DB=reservaflow_demo
export RESERVAFLOW_AUTH_JWT_SECRET="$(python3 -c 'import secrets; print(secrets.token_hex(32))')"
export RESERVAFLOW_AUTH_COOKIE_SECURE=false
make dev
make migrate
read -rs RESERVAFLOW_DEMO_PASSWORD
export RESERVAFLOW_DEMO_PASSWORD
make seed
unset RESERVAFLOW_DEMO_PASSWORD
```

Informe uma senha local de pelo menos oito caracteres quando o terminal aguardar a entrada silenciosa. Entre com essa senha em `master@demo.example.org`, `admin@demo.example.org` ou em uma das contas de `colaborador01@demo.example.org` a `colaborador10@demo.example.org`. Se o master demo já foi provisionado com o mesmo e-mail, ele conserva a senha anterior.

A carga inicial cria cinco categorias, vinte recursos e setenta reservas, com datas relativas à primeira execução em America/Bahia. Reexecutar `make seed` preserva os registros, inclusive após a virada do dia. O comando recusa bancos fora do destino demo e conflitos com dados de outro conjunto. A carga é explícita e separada de `make dev` e `make migrate`.

Como alternativa a `make seed`, execute diretamente pelo Docker, com a stack de demonstração e a variável `RESERVAFLOW_DEMO_PASSWORD` configuradas:

```sh
docker compose run --rm --no-deps \
  -e RESERVAFLOW_DEMO_PASSWORD \
  backend python -m app.demo_seed
```

Para conferir a carga, execute `make seed` duas vezes antes de remover a senha do ambiente. A segunda execução deve informar que a carga foi preservada. Entre como master, administrador e colaborador. Confira a área administrativa com os dois primeiros perfis e os 20 recursos do catálogo com o colaborador. Para conferir a recuperação, siga o [fluxo no Mailpit](#recuperação-de-senha).

## Funcionalidades

O [guia de arquitetura e módulos](docs/architecture.md) mapeia as fronteiras da API e as regras compartilhadas entre os fluxos abaixo.

O rodapé do menu lateral oferece **Minha conta** e **Sair**. Master e administrador também encontram **Área administrativa**, **Colaboradores**, **Categorias**, **Recursos** e **Reservas**. O link **Administradores** é exclusivo do master. Os mesmos destinos estão disponíveis pelo menu lateral no desktop e pelo botão **Abrir menu** no celular.

### Gestão de administradores

Na área administrativa, o master encontra **Administradores** para buscar, filtrar por situação, cadastrar com senha inicial e editar nome, sobrenome e e-mail. A desativação preserva o cadastro e revoga as sessões. O e-mail permanece único inclusive quando a conta está inativa.

A API usa `GET` e `POST /api/admin/administrators`, `PUT /api/admin/administrators/{id}` e `POST /api/admin/administrators/{id}/deactivate`. A listagem aceita `search`, `active`, `page` e `page_size`, e devolve os registros e o total filtrado. Todas essas operações exigem uma sessão ativa de master e se aplicam a contas de administrador.

### Perfil

Em **Minha conta**, qualquer pessoa autenticada pode editar o próprio nome, sobrenome, e-mail e senha. Alterar o e-mail ou definir uma senha nova exige confirmar a senha atual. O formulário serve aos três perfis e mantém o papel de acesso da conta.

`PUT /api/users/me` identifica a conta pela sessão Bearer. O corpo recebe `name`, `last_name`, `email` e, quando necessário, `current_password` e `new_password`.

### Gestão de colaboradores

Na área administrativa, master e administrador podem buscar, filtrar, cadastrar, editar e desativar colaboradores. A desativação mantém o registro e revoga as sessões. A API usa `/api/admin/collaborators` e os mesmos métodos, parâmetros de listagem e ações da gestão de administradores.

### Gestão de categorias

Master e administrador podem buscar, filtrar, cadastrar, renomear e desativar categorias em **Área administrativa → Categorias**. Nomes são comparados sem espaços nas pontas e sem distinção de maiúsculas e minúsculas, com os acentos preservados. Uma categoria com recurso ativo vinculado permanece ativa.

A API usa `/api/admin/categories`, com busca, filtro de situação, paginação e desativação lógica. A desativação consulta os vínculos ativos sob o bloqueio da categoria no PostgreSQL.

### Gestão de recursos

Master e administrador abrem **Novo recurso** ou **Editar** na listagem de **Recursos** para preencher os dados, a política e os horários em uma página dedicada. O cadastro exige nome, localização, categoria ativa, capacidade inteira positiva e um arquivo JPEG, PNG ou WebP de até 4 MB. A imagem aparece no formulário assim que o arquivo é selecionado. Ao editar, é possível manter a imagem atual ou escolher outra. A política exige durações positivas múltiplas do intervalo de início. Marque os dias da semana para preencher os horários individualmente ou aplicar a mesma janela aos dias marcados. Cada janela deve começar e terminar no mesmo dia, no fuso America/Bahia.

A API `/api/admin/resources` permite listar com busca, categoria e situação, cadastrar, editar e desativar recursos. A API aceita o arquivo em Base64 no campo `image_upload`. O PostgreSQL guarda a imagem com o recurso, e a leitura pela API administrativa exige uma sessão de master ou administrador. Colaboradores acessam imagens de recursos ativos pelo catálogo. A tabela `resource_availability` armazena uma janela por dia. As alterações de vínculo são coordenadas com a desativação de categorias por bloqueio transacional. A edição da política e a desativação aplicam as regras de proteção de reservas descritas abaixo.

### Núcleo de reservas administrativas

Master e administrador podem consultar a disponibilidade e gerenciar reservas pela API. A consulta por colaborador inclui o histórico da conta desativada. Novas reservas exigem colaborador e recurso ativos. O backend aplica a mesma política de duração e horários em todas as escritas.

| Operação | Endpoint |
| --- | --- |
| Disponibilidade | `GET /api/admin/reservations/availability` com `resource_id`, `date` e `duration_minutes` |
| Histórico por colaborador | `GET /api/admin/reservations` com `user_id` e paginação opcional |
| Criar reserva | `POST /api/admin/reservations` com `user_id`, `resource_id`, `start_at`, `end_at` e `purpose` |
| Cancelar antes do início | `POST /api/admin/reservations/{id}/cancel` |

A data da disponibilidade é interpretada em America/Bahia. Início e fim são instantes com fuso explícito. O início deve estar alinhado à abertura do dia e o período inteiro deve caber na janela. O período inclui o início e exclui o fim, permitindo reservas adjacentes. O PostgreSQL usa uma restrição GiST com `btree_gist` para rejeitar sobreposições com HTTP 409. A migração usa o usuário configurado para o banco. Quando a extensão precisar ser criada, esse usuário deve ter o privilégio `CREATE` no banco.

O cancelamento registra autoria e instante, preserva o histórico e libera o horário. O campo `display_status` indica andamento e conclusão conforme o tempo, inclusive no intervalo entre o fim da reserva e a próxima execução do scheduler. Mudanças de política ou horário que invalidem reservas futuras e tentativas de desativar um recurso com reservas futuras ou em andamento retornam HTTP 409.

### Tela de reservas administrativas

Em **Reservas**, escolha um colaborador para consultar o histórico. **Nova reserva** permite escolher um colaborador ativo, um recurso, uma data, a duração e um horário. Se o horário for ocupado antes de salvar, a tela atualiza a disponibilidade e mantém os dados preenchidos. O cancelamento está disponível para reservas que ainda não começaram.

### Dashboard administrativo

A **Área administrativa** mostra recursos e colaboradores ativos, reservas de hoje e futuras, um gráfico dos últimos sete dias e até dez próximas reservas. O painel usa o início em America/Bahia para as contagens diárias, inclui dias com zero e exclui cancelamentos. O endpoint autenticado é `GET /api/admin/dashboard`.

### Catálogo do colaborador

No menu **Catálogo de recursos**, o colaborador consulta recursos ativos e pode combinar nome, categoria e disponibilidade. O filtro de disponibilidade usa o dia na Bahia. Com o horário em branco, procura qualquer vaga no dia. Informe o início em 24 horas, como `09:00` ou `14:30`, para consultar um horário exato. Com a duração em branco, verifica a duração mínima de cada recurso.

Em **Ver horários**, escolha o dia, a duração e um intervalo disponível, informe a finalidade e selecione **Reservar**. Horários passados e intervalos ocupados já ficam fora da seleção. A API do colaborador oferece listagens paginadas em `GET /api/catalog/resources` e `GET /api/catalog/categories`, detalhe em `GET /api/catalog/resources/{id}` e horários em `GET /api/catalog/availability`.

### Minhas reservas

O menu **Minhas reservas** mostra o histórico da conta. Abra uma reserva para consultar o período, a finalidade e a situação. Nas reservas futuras, **Reagendar** abre uma página que compara o período atual com o intervalo escolhido para o mesmo recurso e **Cancelar reserva** libera o horário após confirmação. Se o intervalo for ocupado durante o reagendamento, o horário anterior é preservado e a disponibilidade é atualizada.

A API usa `GET` e `POST /api/reservations` para listar e criar, `GET` e `PUT /api/reservations/{id}` para consultar e reagendar, `GET /api/reservations/{id}/availability` para consultar alternativas e `POST /api/reservations/{id}/cancel` para cancelar. O usuário vem da sessão. Uma reserva de outra conta retorna HTTP 404.

### Painel do colaborador

No menu **Meu painel**, o colaborador consulta as contagens das próprias reservas futuras, concluídas e canceladas, além da próxima reserva e de até cinco reservas recentes. Um período encerrado já conta como concluído na consulta do painel. A ação **Nova reserva** abre o catálogo, e **Minha conta** dá acesso ao mesmo formulário de perfil usado pelos demais perfis. O endpoint autenticado do painel é `GET /api/dashboard`.

### Finalização automática de reservas

`make dev` inicia o serviço `scheduler`, que compartilha a imagem do backend e acessa o PostgreSQL diretamente. Aplique as migrações com `make migrate`. A cada minuto, o cron executa uma transação que muda reservas `reserved` com `end_at <= NOW()` para `finished` e atualiza `updated_at`. A próxima execução depois de uma interrupção processa as reservas acumuladas. Canceladas, concluídas e reservas cujo horário de término ainda não chegou são preservadas.

Use `docker compose logs scheduler` para consultar a quantidade atualizada em cada execução e o tipo de erro em caso de falha. `make test-e2e` também reinicia o scheduler com a API parada em um Compose isolado e verifica os estados no PostgreSQL.

## Autenticação e segurança

### API de autenticação

A interface e a API são publicadas no mesmo domínio. O proxy deve preservar `/api` no encaminhamento para o backend. Em desenvolvimento, o Vite já encaminha esse caminho ao FastAPI.

Defina `RESERVAFLOW_AUTH_JWT_SECRET` com uma chave aleatória de pelo menos 32 bytes antes de subir o backend. No ambiente publicado, mantenha `RESERVAFLOW_AUTH_COOKIE_SECURE=true` e configure `RESERVAFLOW_AUTH_ALLOWED_ORIGINS` como um array JSON com a origem HTTPS da interface, sem caminho. O `.env.example` configura o cookie para o HTTP local. Quando houver proxy reverso, configure `RESERVAFLOW_TRUSTED_PROXIES` para os proxies autorizados a informar o IP do cliente e faça o proxy sobrescrever os cabeçalhos de encaminhamento recebidos do cliente.

Os endpoints ficam sob `/api/auth`. O cadastro cria um colaborador. Login e renovação devolvem o access token de duas horas no corpo, para uso em memória, e definem o cookie HttpOnly de refresh com validade de sete dias. `GET /api/auth/me` verifica o access token enviado como Bearer e o estado da sessão. Login, renovação e logout exigem o cabeçalho `Origin` autorizado. O logout revoga a sessão identificada pelo cookie atual.

Cada IP e e-mail tem seu próprio contador. O limite padrão de login é de 10 tentativas por 15 minutos, ajustável por `RESERVAFLOW_AUTH_LOGIN_LIMIT` e `RESERVAFLOW_AUTH_LOGIN_WINDOW_SECONDS`. A recuperação tem limite de 5 pedidos por hora, ajustável por `RESERVAFLOW_AUTH_RECOVERY_LIMIT` e `RESERVAFLOW_AUTH_RECOVERY_WINDOW_SECONDS`.

### Recuperação de senha

Na página inicial, use **Criar conta** para abrir `/cadastro` ou **Esqueci minha senha** para abrir `/recuperar-senha`. Para recuperar o acesso, informe o e-mail de uma conta cadastrada. Abra a mensagem no Mailpit e use o link para definir uma senha de pelo menos oito caracteres. O link expira em uma hora. Uma redefinição bem-sucedida invalida os demais links e revoga as sessões daquela conta.

Configure `RESERVAFLOW_PUBLIC_URL` com a origem da interface para gerar os links. O Compose usa `mailpit:1025` para SMTP local. Para outro servidor, configure `RESERVAFLOW_SMTP_HOST`, `RESERVAFLOW_SMTP_PORT`, `RESERVAFLOW_SMTP_FROM` e `RESERVAFLOW_SMTP_SECURITY` (`starttls` ou `tls`). Se o servidor exigir autenticação, injete `RESERVAFLOW_SMTP_USERNAME` e `RESERVAFLOW_SMTP_PASSWORD` no ambiente do backend.

### Sessão no navegador

`/app` exige uma sessão ativa. `/admin` também exige perfil master ou administrador, validado no servidor por `GET /api/auth/admin-access`. A interface restaura a sessão a partir do cookie HttpOnly e guarda o access token em memória. Requisições concorrentes aguardam a mesma renovação. Leituras interrompidas por um 401 podem ser repetidas após a renovação, e escritas exigem novo envio explícito em caso de erro. O logout limpa o estado e o cache privados e revoga a sessão no servidor.

## Ambiente de desenvolvimento e validação

Os requisitos desta seção são necessários para executar as ferramentas de desenvolvimento, testes e validações do Harness. Não são obrigatórios para executar a aplicação exclusivamente pelo Docker.

### Pré-requisitos

- Docker com Compose 2.24.4 ou superior.
- GNU Make.
- Python 3.12.
- uv 0.12.17.
- Node.js 22.22.0.

### Linux

Instale as dependências do projeto:

```bash
make setup
```

Caso seja necessário instalar as dependências do Chromium:

```bash
npm --prefix frontend exec -- playwright install-deps chromium
```

Execute a validação completa:

```bash
make validate
```

### Windows

Para executar o Harness no Windows, recomenda-se utilizar o WSL 2 com Ubuntu e a integração do Docker Desktop.

Caso o WSL ainda não esteja instalado, execute no PowerShell como administrador:

```powershell
wsl --install -d Ubuntu
```

Habilite a integração com o Ubuntu nas configurações do Docker Desktop, em **Resources → WSL Integration**.

No terminal do Ubuntu, instale os pré-requisitos de desenvolvimento e acesse o diretório do projeto.

Execute:

```bash
make setup
make validate
```

### Comandos de validação

| Alvos | O que verificam |
| --- | --- |
| `make setup` | Instalação das dependências de desenvolvimento. |
| `make validate` | Executar todas as validações. |
| `make validate-sprints` | Schema, IDs, etapas e dependências das seis sprints executáveis. |
| `make lint`, `make lint-backend`, `make lint-frontend` | Ruff e ESLint com typescript-eslint. |
| `make typecheck`, `make format-check` | Mypy, TypeScript, Ruff format e Prettier. |
| `make test-backend`, `make test-frontend` | Pytest/HTTPX, Harness e Vitest/React Testing Library. |
| `make test-e2e` | Compose isolado em portas temporárias, PostgreSQL em tmpfs, testes de integração via Pytest, Alembic, SMTP do Mailpit e Playwright com Chromium. |
| `make build` | Build Vite e imagens Docker de frontend e backend. |

`make validate` reúne esses alvos em modo não interativo. A suíte E2E encerra o projeto temporário que ela criou. O workflow de CI define os grupos Test e Build. O fluxo de branches, checkpoints e revisão humana está em [`AGENTS.md`](AGENTS.md).

### Checklist de revisão da Sprint 3

Execute `make test-e2e` para validar a jornada com contas fictícias, banco descartável e Mailpit. O comando `make validate` também agrega tipagem, lint, formatação, testes unitários e build. Para revisar em navegador, suba o checkout com `make dev`, aplique `make migrate` e use contas locais distintas de master e colaborador.

| Tela ou fluxo | O que conferir em celular, tablet e desktop |
| --- | --- |
| Login, cadastro e recuperação | Percorra os campos com Tab e Shift+Tab. Confira rótulos, foco, erros e confirmação. Abra no Mailpit a mensagem de recuperação e conclua a troca de senha. |
| Painéis, navegação e perfil | Confira indicadores com dados conhecidos, áreas permitidas por perfil, menu recolhível, acesso a Minha conta e ausência de rolagem horizontal na página. |
| Listas e formulários administrativos | Confira filtros, paginação, foco no diálogo e o cadastro de recurso com imagem e janela semanal. Tabelas largas devem rolar dentro da região da lista. |
| Catálogo e seleção de horário | Filtre por data sem horário e depois por horário exato. Confira dias sem vaga, duração padrão e navegação pelos horários com Tab e Espaço. |
| Minhas reservas e privacidade | Crie, reagende e cancele uma reserva futura. Confira a atualização do painel e da lista. Com duas contas, abra o endereço direto de uma reserva alheia e confira a ausência dos dados. |
| Conflito e concorrência | Confirme o HTTP 409 ao disputar um intervalo. O reagendamento recusado preserva o horário original e a agenda volta a mostrar apenas alternativas válidas. O Pytest verifica o resultado persistido sob requisições concorrentes. |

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