# Auditoria técnica independente do ReservaFlow

**Data** 09/12/2026 · America/Bahia

**Base** `main` em `b566025` · 20 tasks das Sprints 1 a 5

**Veredito** O MVP executa as jornadas principais na suíte integrada. Há dois achados de severidade alta que exigem correção prioritária, no processamento de imagens e na invalidação de credenciais de recuperação.

## Escopo e evidência

Revisei o código atual, incluindo as mudanças da Sprint 6 que afetam os critérios das Sprints 1 a 5. Usei a especificação, o plano aprovado, os cinco manifestos concluídos, as instruções e as Skills locais de execução, testes, segurança, arquitetura, FastAPI, PostgreSQL, frontend, React e shadcn. Cada veredito da matriz se baseia em implementação, testes ou registros verificáveis. [Instruções](../../AGENTS.md) · [Sistema](../../SYSTEM.md) · [Especificação](../../SPECIFICATION.md) · [Plano](../planning/PLAN.md) · [Referências](../references/README.md)

A execução usou uma cópia limpa do commit, dependências dos lockfiles, Python 3.12.3, Node 22.23.3 no host, uv 0.12.17 e imagens do Compose. O harness e o smoke demo usaram projetos Compose distintos, PostgreSQL em tmpfs, portas em loopback e credenciais geradas na execução. A avaliação de segurança empregou revisão estática, metadados públicos e testes funcionais. A infraestrutura publicada, os pacotes do sistema nas imagens e o histórico integral do Git ficaram fora da verificação dinâmica. A cobertura visual corresponde às jornadas e viewports verificadas pelo Chromium, sem certificação WCAG. [Harness](../../scripts/test_stack.sh#L4-L85) · [Checklist visual](../../README.md#L93-L102) · [OWASP Top 10 2025](https://owasp.org/Top10/2025/)

| Classificação | critical | high | medium | low | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Problemas confirmados | 0 | 2 | 5 | 3 | 10 |
| Riscos potenciais | 0 | 0 | 3 | 0 | 3 |
| Sugestões opcionais | 0 | 0 | 0 | 1 | 1 |
| Total | 0 | 2 | 8 | 4 | 14 |

**Prioridade sugerida**

1. RFT-01 e RFT-02. Corrigir a dependência e a validade dos links de recuperação.
2. RFT-03 e RFT-04. Corrigir o ciclo de renovação e a identidade usada nas operações.
3. RFT-10 a RFT-12 antes de uma publicação. Validar revogação entre abas, limites no proxy e configuração da imagem e da infraestrutura de produção.
4. RFT-05, RFT-06 e RFT-14. Corrigir o cache de horários administrativos, a leitura do recurso por ID e a configuração herdada pelo Harness.
5. RFT-07 a RFT-09. Firmar as fronteiras da arquitetura, fechar a lacuna de métricas e melhorar a hierarquia semântica. RFT-13 fica condicionado a volume medido.

## Matriz de aceite

Os números entre parênteses seguem a ordem dos critérios nos JSONs. **Atendido** indica evidência para os critérios da task dentro do escopo. **Parcial** indica desvio ou evidência insuficiente para parte do aceite.

| Task | Avaliação independente |
| --- | --- |
| [AUTH-101](../finished/sprint-01.json#L3) | **Atendido (1–4).** Migration em banco novo e reversão/reaplicação no Pytest. A base protege e-mail normalizado e master único/ativo. Bootstrap preserva conta e acusa conflitos. [Migration](../../backend/migrations/versions/0001_identity.py) · [Testes](../../backend/tests/test_identity.py#L37-L134) |
| [AUTH-102](../finished/sprint-01.json#L107) | **Parcial.** Cadastro colaborador, Argon2id, login/401, HS256/2 h, refresh opaco com hash/7 dias, RBAC por estado atual e allowlist (1–6, 8, 9, 11). A rotação concorrente rejeita a perdedora e preserva a vencedora (12). Logout funciona na jornada serializada (7), com risco de corrida entre abas em RFT-10. Limites são configuráveis (10), com topologia de produção sem evidência verificável e risco RFT-11. [Rotas](../../backend/app/auth/routes.py#L54-L74) · [Tokens](../../backend/app/auth/tokens.py#L8-L46) · [Testes](../../backend/tests/test_auth.py) |
| [AUTH-103](../finished/sprint-01.json#L248) | **Parcial.** HTTP 202 genérico e limite por IP/e-mail (1), token por hash de 1 h (2), consumo único e revogação transacional (3), templates HTML/texto e entrega real no Mailpit (4). Edição administrativa de e-mail deixa links pendentes do endereço anterior válidos (RFT-02). [Recuperação](../../backend/app/auth/recovery.py#L23-L108) · [SMTP](../../backend/app/auth/email.py#L81-L104) · [E2E](../../frontend/e2e/auth.spec.ts#L134-L192) |
| [UI-101](../finished/sprint-01.json#L365) | **Atendido na cobertura representativa (1–2).** App Shell, campos compartilhados, breadcrumbs e menu com foco. Chromium verificou navegação, teclado, overflow e visibilidade em larguras móveis, tablet e desktop. RFT-09 trata a semântica do estado de erro no catálogo. [Shell](../../frontend/src/components/layout/app-shell.tsx) · [Campos](../../frontend/src/components/ui/input-field.tsx) · [Testes](../../frontend/e2e/smoke.spec.ts) |
| [AUTH-104](../finished/sprint-01.json#L471) | **Parcial.** Login na raiz, cadastro, reset, guardas de UI/API, logout limpa estado/cache e recuperação entregue (1, 3–6). Renovação única para leituras concorrentes na mesma aba (2). A primeira escrita com JWT expirado fica sem renovação e sessões entre abas podem divergir (RFT-03/RFT-04). [Rotas React](../../frontend/src/App.tsx) · [Sessão](../../frontend/src/features/auth/session.ts) · [Vitest](../../frontend/src/features/auth/session.test.tsx) |
| [ADM-201](../finished/sprint-02.json#L3) | **Atendido no CRUD/RBAC (1–4).** Master cria, edita e desativa administradores, permanece ativo e com role protegida. Rotas exigem master e filtram a role do registro. Tabela, formulários, filtros e paginação são compartilhados. A troca de e-mail tem a lacuna de segurança RFT-02. [Rotas](../../backend/app/users/routes.py#L29-L108) · [E2E](../../frontend/e2e/administrators.spec.ts) |
| [ADM-202](../finished/sprint-02.json#L317) | **Atendido no CRUD/RBAC (1–3).** Master/admin gerenciam colaboradores. Desativação revoga sessões, mantém histórico e é serializada com a checagem de colaborador ativo na reserva. Unicidade abrange inativos. RFT-02 também afeta a edição de colaboradores. [Serviço](../../backend/app/users/administration.py#L74-L118) · [Concorrência](../../backend/tests/test_reservations.py#L420) · [E2E](../../frontend/e2e/collaborators.spec.ts) |
| [ADM-203](../finished/sprint-02.json#L541) | **Atendido (1–4).** Nome sujeito a trim e unicidade case-insensitive preservando acentos. Desativação lógica protegida por lock compartilhado com a vinculação dos recursos. Filtros, CRUD e corrida entre criação de recurso e desativação cobertos. [Serviço](../../backend/app/categories/service.py#L21-L78) · [Integração](../../backend/tests/test_resources.py#L227) · [E2E](../../frontend/e2e/categories.spec.ts) |
| [ADM-204](../finished/sprint-02.json#L792) | **Parcial.** Capacidade inteira positiva, imagem, intervalos permitidos, múltiplos e limites min/max, janelas por dia, aplicação em dias selecionados e guardas de reservas presentes (1–5). Upload e prévia funcionam com imagem válida, mas a validação segura da imagem depende de versão afetada (RFT-01). RFT-05/RFT-06 tratam efeitos da edição. [Schemas](../../backend/app/resources/routes.py#L42-L155) · [Serviço](../../backend/app/resources/service.py#L91-L159) · [E2E](../../frontend/e2e/navigation.spec.ts#L177-L275) |
| [RES-201](../finished/sprint-02.json#L1052) | **Atendido (1–10).** Slots por data/duração, limites de janela e alinhamento, finalidade, usuário/recurso ativos, mesma política por perfil, cancelamento e autoria, RBAC, guardas, limites temporais e colisões em PostgreSQL. O usuário de migration do Compose criou `btree_gist`. O papel de um eventual ambiente gerenciado depende de validação própria. [Política](../../backend/app/reservations/policy.py#L44-L113) · [GiST](../../backend/migrations/versions/0006_reservations.py#L13-L15) · [Concorrência e guardas](../../backend/tests/test_reservations.py#L304-L478) |
| [ADM-205](../finished/sprint-02.json#L1213) | **Atendido na jornada (1–2).** Criar para colaborador ativo, consultar histórico, tratar 409 com recarga dos slots, escolher alternativa e cancelar funcionaram em Chromium. RFT-05 mostra cache de horários independente de alterações da política. [E2E](../../frontend/e2e/navigation.spec.ts#L277-L351) |
| [USR-201](../finished/sprint-02.json#L1358) | **Atendido no contrato (1–3).** A API usa a identidade autenticada, exige a senha atual para mudança de e-mail/senha e invalida reset emitido antes da troca de credenciais. Um formulário atende os três perfis. RFT-03 afeta a escrita com JWT expirado. [Serviço](../../backend/app/users/profile.py#L18-L63) · [Testes](../../backend/tests/test_auth.py#L485) · [E2E](../../frontend/e2e/profile.spec.ts) |
| [DASH-201](../finished/sprint-02.json#L1587) | **Atendido (1–5).** Quatro indicadores reais, fronteiras por início em America/Bahia, sete dias inclusive com zero, sem canceladas, e lista com recurso, colaborador, período e status. Pytest usa contagens conhecidas e Chromium valida o gráfico e a lista. [Consultas](../../backend/app/dashboard/service.py#L25-L116) · [Testes](../../backend/tests/test_dashboard.py#L25) · [E2E](../../frontend/e2e/navigation.spec.ts#L353-L385) |
| [COL-301](../finished/sprint-03.json#L3) | **Atendido na jornada (1–3).** Catálogo ativo, filtros por nome/categoria/dia/horário/duração, mínimo padrão indicado e detalhe com slots. Cobertos data sem horário, abertura exata e dia lotado/reaberto. RFT-09 trata a semântica no erro e RFT-13 o custo potencial da consulta. [Catálogo](../../backend/app/resources/catalog.py#L12-L110) · [Testes](../../backend/tests/test_reservations.py#L655-L743) · [E2E](../../frontend/e2e/catalog.spec.ts#L84-L145) |
| [COL-302](../finished/sprint-03.json#L275) | **Atendido na jornada (1–4).** Criação própria, listagem, finalidade, edição/cancelamento de futuras, 404 para terceiros, mesmo ID e rollback ao conflitar. UI atualiza detalhe/lista/agenda após mutações ou 409. [Rotas](../../backend/app/reservations/collaborator_routes.py) · [Integração](../../backend/tests/test_reservations.py#L567-L654) · [E2E](../../frontend/e2e/catalog.spec.ts#L165-L275) |
| [COL-303](../finished/sprint-03.json#L430) | **Atendido (1–3).** Dashboard filtra pelo usuário autenticado, mostra contagens e reservas reais, leva ao catálogo e usa o perfil comum. Gráfico mensal permanece fora do desenho aprovado. [Consulta](../../backend/app/dashboard/service.py#L119-L182) · [Teste](../../backend/tests/test_dashboard.py#L150) · [E2E](../../frontend/e2e/catalog.spec.ts#L234-L251) |
| [COL-304](../finished/sprint-03.json#L578) | **Parcial na evidência visual.** Login, CRUD de recurso, reservas e 409 no navegador (1). Rollback, terceiros e concorrência em PostgreSQL (2). A automação verifica 320, 768 e 1440 px em jornadas selecionadas e testa teclado no login e no shell. A passagem por teclado em todos os formulários e estados nos três tamanhos ficou sem verificação integral nesta auditoria (3). O checklist manual está documentado (4). [Helper responsivo](../../frontend/e2e/responsive.ts#L3-L13) · [Concorrência](../../backend/tests/test_reservations.py#L696) · [Checklist](../../README.md#L93-L102) |
| [JOB-401](../finished/sprint-04.json#L3) | **Atendido (1–8).** Scheduler separado, mesma imagem, cron a cada minuto, UPDATE em transação com relógio do PostgreSQL e logs sanitizados. Testes exercitam igualdade ao término, idempotência, rollback, recuperação e preservação dos demais estados. [Compose](../../docker-compose.yml#L79-L87) · [Cron](../../backend/scheduler.crontab) · [Finalizador](../../backend/app/reservations/finalize.py#L14-L42) · [Testes](../../backend/tests/test_reservation_finalization.py) |
| [SEED-501](../finished/sprint-05.json#L3) | **Atendido no ambiente demo (1–8).** Duas cargas reproduziram os totais e IDs, com login dos três perfis. Pytest cobre virada de dia, regras das reservas, conflitos, rollback e convergência de master. O alvo é explícito e exige nome de banco e host Compose de demo. O isolamento depende de usar o projeto segregado documentado. [Seed](../../backend/app/demo_seed.py#L54-L104) · [Transação](../../backend/app/demo_seed.py#L200-L228) · [Testes](../../backend/tests/test_demo_seed.py) · [README](../../README.md#L32-L50) |
| [DEL-501](../finished/sprint-05.json#L110) | **Parcial.** Suíte limpa, migração, smoke e repetição da carga executados (1). O Harness herda parâmetros da sessão de demo, o que limita a reprodução no mesmo terminal (RFT-14). README, SMTP, scheduler e guia modular presentes (2–3). Git registra aprovação e fechamento, mas o relatório consolidado ainda marca o turno final de revisão como em curso (4, RFT-08). [Registro de entrega](../planning/SPRINT-05.md) · [Arquitetura](../../docs/architecture.md) · [Métricas](../metrics/REPORT.md#L59-L60) |

## Problemas confirmados

### RFT-01 — Dependência afetada no upload de PNG

**Categoria** Segurança, cadeia de suprimentos (OWASP A03) · **Severidade** high · **Tasks** ADM-204, DEL-501

- **Evidência e problema.** O backend fixa Pillow 12.3.0 e o manifesto impede 13.x. O OSV identifica essa versão como afetada pelo CVE-2026-112399. O PNG entra no decodificador em `Image.open` antes das checagens de pixels e animação da aplicação, que ocorrem depois do ponto de alocação descrito no aviso. A rota exige admin/master. [Versão declarada](../../backend/pyproject.toml#L6-L16) · [Versão travada](../../backend/uv.lock#L490-L492) · [Decodificador](../../backend/app/resources/images.py#L8-L37) · [Autorização e upload](../../backend/app/resources/routes.py#L187-L234) · [Aviso CVE-2026-112399](https://osv.dev/vulnerability/GHSA-5xm2-6676-qcp9)
- **Impacto.** Risco de indisponibilidade do processo da API durante o processamento de imagem por conta autorizada. A dependência e a chamada são verificáveis. O efeito operacional depende do runtime e dos limites de memória. Outros avisos do mesmo pacote exigem operações diferentes, como redimensionamento JPEG no CVE-2026-112403. [Aviso JPEG](https://osv.dev/vulnerability/GHSA-8g5g-8vmr-9782)
- **Correção recomendada.** Atualizar requisito e lock para Pillow 13.0.0 ou versão posterior corrigida e compatível. Reconstruir a imagem e verificar a versão instalada. Incluir auditoria recorrente dos lockfiles na CI para detectar novas ocorrências. [Release corrigida](https://pypi.org/project/pillow/13.0.0/) · [CI](../../.github/workflows/ci.yml#L29-L45)
- **Aceite e testes.** Scanner sem o aviso ativo para o Pillow instalado. Upload, prévia, persistência e autorização funcionam para JPEG, PNG e WebP normais. Entradas inválidas e formatos rejeitados retornam 422, preservando a imagem anterior. Reexecutar testes de recursos e jornada E2E com imagens pequenas de teste.

### RFT-02 — Troca administrativa de e-mail mantém links de recuperação antigos

**Categoria** Segurança, autenticação (OWASP A07) · **Severidade** high · **Tasks** AUTH-103, ADM-201, ADM-202

- **Evidência e problema.** A edição administrativa altera o e-mail sem invalidar tokens de recuperação pendentes. O reset verifica hash, validade e se a conta do `user_id` está ativa. A edição de perfil já invalida os links na transação de troca de credenciais. [Edição administrativa](../../backend/app/users/administration.py#L79-L96) · [Reset](../../backend/app/auth/recovery.py#L62-L102) · [Perfil](../../backend/app/users/profile.py#L40-L55)
- **Impacto.** Um link ainda válido, destinado ao endereço que deixou de pertencer à conta, continua autorizando redefinição por até uma hora. Isso pode transferir o controle de uma conta de colaborador ou administrador a quem conserve acesso ao endereço anterior.
- **Correção recomendada.** Invalidar tokens pendentes junto da alteração administrativa do e-mail, usando o mesmo bloqueio transacional da conta adotado na emissão e no consumo. Reutilizar a regra na edição do perfil e na administração.
- **Aceite e testes.** Links emitidos antes da troca ficam inválidos após o commit. Um pedido para o novo endereço gera link válido. Alterar apenas nome preserva uma recuperação em andamento. Cobrir no Pytest trocas administrativa e pelo próprio titular, rollback e consistência sob operações concorrentes.

### RFT-03 — Primeira escrita após a expiração fica sem renovação

**Categoria** Frontend, sessão · **Severidade** medium · **Tasks** AUTH-104, ADM-201–205, USR-201, COL-302

- **Evidência e problema.** O interceptor renova após 401 apenas para GET/HEAD. Um Vitest adicional em cópia temporária simulou JWT vencido e dois envios manuais de perfil. Os dois retornaram 401, houve zero chamadas de renovação e a interface manteve o estado ativo. O formulário usa mensagem genérica. [Interceptores](../../frontend/src/features/auth/session.ts#L154-L199) · [Formulário](../../frontend/src/features/account/profile-form.tsx#L61-L88)
- **Impacto.** Após permanecer num formulário aberto, o usuário pode continuar vendo erro em cada tentativa até uma leitura provocar renovação ou a página ser reaberta. Afeta perfil, CRUDs e reservas.
- **Correção recomendada.** Renovar de forma compartilhada antes do envio quando o access token estiver vencido ou, diante de 401 de uma escrita, restaurar a sessão e orientar novo envio explícito com os dados preenchidos.
- **Aceite e testes.** O usuário salva após expiração com refresh válido, com uma única mutação efetiva. Refresh vencido apresenta retorno ao login. Cobrir escrita como primeira ação, 401 simultâneos, formulário preservado e ausência de repetição automática de escrita depois de uma resposta incerta.

### RFT-04 — A identidade do token renovado pode divergir da identidade da tela

**Categoria** Segurança e frontend, integridade da sessão (OWASP A07) · **Severidade** medium · **Task** AUTH-104

- **Evidência e problema.** Abas da mesma origem compartilham o cookie e mantêm estados Zustand e caches independentes. Login substitui o cookie. Na renovação de uma aba já ativa, o interceptor atualiza somente `token`. A carga de `user` via `/me` ocorre no login e na restauração inicial. As chaves privadas no frontend usam o ID em `user`. [Cookie](../../backend/app/auth/routes.py#L54-L74) · [Refresh e identidade React](../../frontend/src/features/auth/session.ts#L40-L102) · [Chave privada](../../frontend/src/features/reservations/own-reservations-page.tsx#L170-L190)
- **Impacto.** Se a conta do cookie mudar em outra aba, uma aba antiga pode operar sob a conta nova enquanto exibe o nome e o contexto da anterior. O backend autoriza conforme a identidade do token recebido, mas o rótulo, o cache e a intenção do usuário podem divergir.
- **Correção recomendada.** Vincular a renovação à identidade esperada. Ao detectar troca de conta, invalidar a geração da sessão e limpar dados privados antes de disponibilizar qualquer resposta. Coordenar alterações de sessão entre abas quando aplicável, mantendo tokens em memória.
- **Aceite e testes.** Duas abas com mudança de conta deixam de executar ações em identidade diversa daquela apresentada. Cobrir transição entre colaboradores e de staff para colaborador, descartando respostas pendentes da sessão antiga.

### RFT-05 — Edição de recurso mantém agenda administrativa em cache

**Categoria** Frontend, cache TanStack Query · **Severidade** medium · **Tasks** ADM-204, ADM-205, RES-201

- **Evidência e problema.** A edição de recurso atualiza detalhe, invalida recursos e dashboard. A disponibilidade no formulário administrativo tem chave independente e permanece fresca por 30 segundos, inclusive quando a duração selecionada ainda é válida após modificar a janela. [Edição](../../frontend/src/features/resources/resources-page.tsx#L459-L481) · [Agenda](../../frontend/src/features/reservations/booking-form.tsx#L75-L109)
- **Impacto.** Ao voltar à reserva logo após editar a janela, o administrador pode selecionar slot obsoleto. O backend preserva a política. A interface aplica atualização automática da agenda ao 409, enquanto uma mudança de janela pode resultar em 422. [Validação](../../backend/app/reservations/service.py#L160-L166) · [Mapeamento HTTP](../../backend/app/reservations/routes.py#L211-L220) · [Tratamento na UI](../../frontend/src/features/reservations/booking-form.tsx#L123-L132)
- **Correção recomendada.** Invalidar a disponibilidade do recurso após edição relevante e desativação. Reconsultar quando o backend indicar incompatibilidade entre um slot mostrado e a política atual.
- **Aceite e testes.** Em uma única sessão administrativa, aquecer o cache, mudar a janela e reabrir a reserva antes de 30 segundos. A agenda reflete a política atual, sem novo envio de slot removido. Exercitar a mudança de janela em E2E e a invalidação por chave em teste de frontend.

### RFT-06 — Editor administrativo procura um recurso em páginas inteiras

**Categoria** Frontend/API, desempenho e navegação · **Severidade** medium · **Task** ADM-204

- **Evidência e problema.** A URL do editor identifica o recurso pelo ID. O frontend lê páginas sequenciais de até 100 itens até encontrá-lo. Ao abrir acesso direto, inexiste o nome guardado pela navegação anterior. O backend disponibiliza detalhe por ID no catálogo, mas a API administrativa usa a listagem para esse carregamento. [Busca do editor](../../frontend/src/features/resources/resources-page.tsx#L56-L69) · [Consulta do editor](../../frontend/src/features/resources/resources-page.tsx#L438-L455) · [Listagem administrativa](../../backend/app/resources/routes.py#L196-L216)
- **Impacto.** O custo cresce com o total do inventário e o carregamento fica exposto a mudanças entre páginas. Requisições transportam dados de registros alheios à edição, ainda que acessíveis ao mesmo papel.
- **Correção recomendada.** Criar leitura administrativa por ID, reutilizando o schema e o RBAC dos recursos, e usar a consulta de detalhe para o editor.
- **Aceite e testes.** Acesso direto a qualquer recurso, inclusive inativo, usa uma leitura da entidade com 404 para ID ausente e RBAC preservado. Testar no Chromium URLs copiadas sem estado anterior, contagem de requisições e edição após a atualização.

### RFT-07 — Persistência das reservas e fronteira de aplicação acopladas

**Categoria** Backend, arquitetura · **Severidade** low · **Tasks** RES-201, DEL-501

- **Evidência e problema.** `BookingPolicy` é pura e compartilhada. O módulo de aplicação das reservas combina SQLAlchemy, persistência, locks e tradução de erro do driver. O serviço de catálogo e o CRUD de recursos importam funções internas desse mesmo serviço. O plano aponta a persistência de reservas como fronteira para substituição e testes. [Contrato arquitetural](../../SPECIFICATION.md#L6-L7) · [Política pura](../../backend/app/reservations/policy.py#L31-L113) · [Persistência/erro](../../backend/app/reservations/service.py#L73-L93) · [Transações](../../backend/app/reservations/service.py#L132-L145) · [Dependência de recursos](../../backend/app/resources/service.py#L8-L16)
- **Impacto.** Regras de orquestração como ordem dos bloqueios e tradução de conflito ficam ligadas ao ORM. Os módulos dependentes recorrem a detalhes internos para reutilizar verificações.
- **Correção recomendada.** Introduzir uma fronteira pequena para as operações de reserva que coordenam locks, persistência e conflito. Manter a transação explícita, reaproveitar a política atual e concentrar SQLAlchemy no adaptador.
- **Aceite e testes.** Orquestração de reserva exercitada com dependência substituível. Os testes PostgreSQL continuam demonstrando ordem de locks, 409, rollback, adjacência e atualização de política. Interfaces restritas às operações críticas.

### RFT-08 — Métrica do fechamento da Sprint 5 ainda aparece em andamento

**Categoria** Qualidade, rastreabilidade · **Severidade** low · **Task** DEL-501

- **Evidência e problema.** O manifesto exige a consolidação depois do encerramento do último turno. O turno de revisão atribuído à Sprint 5 permanece com `result=in_progress` e sem término no registro sanitizado atual. O relatório agregado indica cobertura parcial. [Critério](../finished/sprint-05.json#L122-L140) · [Registro sanitizado](../metrics/token-usage.jsonl#L33-L35) · [Relatório](../metrics/REPORT.md#L59-L60)
- **Impacto.** O total da Sprint 5 continua parcial e o encerramento da revisão não pode ser reconciliado apenas pelos artefatos entregues.
- **Correção recomendada.** Reimportar o evento de encerramento pelo coletor documentado e regenerar o consolidado. Se a fonte terminal estiver indisponível, registrar a lacuna como definitiva com a evidência observada.
- **Aceite e testes.** A linha da revisão reflete o resultado e duração observáveis ou a lacuna comprovada. Reimportar a mesma execução preserva unicidade e totais. Conferir diff sanitizado e executar os testes do coletor. [Comandos](../../README.md#L104-L120)

### RFT-09 — Estado de erro do catálogo adiciona outro título principal

**Categoria** Frontend, acessibilidade · **Severidade** low · **Tasks** UI-101, COL-301, COL-304

- **Evidência e problema.** A tela sempre tem `h1` para «Detalhe do recurso». Um ID inválido ou um erro da API cria outro `h1` para a mensagem. O erro remoto está em um alerta. [Componente](../../frontend/src/features/catalog/catalog-detail.tsx#L43-L83)
- **Impacto.** A navegação por cabeçalhos apresenta dois títulos de nível principal para a mesma tela, o que enfraquece sua estrutura para leitores de tela.
- **Correção recomendada.** Preservar o título principal e apresentar a falha no alerta, com parágrafo ou subtítulo coerente com a hierarquia.
- **Aceite e testes.** Renderização com sucesso, erro de rede, 404 e ID inválido contém um título de nível 1. A mensagem de erro e o foco do botão de nova tentativa funcionam por teclado.

### RFT-14 — O Harness herda parâmetros de banco do terminal

**Categoria** Qualidade, Harness e reprodutibilidade · **Severidade** medium · **Tasks** COL-304, DEL-501

- **Evidência e problema.** O guia demo exporta `POSTGRES_DB=reservaflow_demo`. Com essa variável no ambiente, `docker compose config` mostrou `reservaflow_demo` para PostgreSQL e backend da stack de teste. O Harness fornece ao Pytest o nome fixo `reservaflow`, que diverge do banco inicializado no projeto descartável. Usuário e senha seguem a mesma divisão entre interpolação e valores fixos. [Fluxo demo](../../README.md#L32-L42) · [Compose](../../docker-compose.yml#L3-L9) · [Banco de teste](../../scripts/test_stack.sh#L61-L68)
- **Impacto.** O Pytest integrado pode falhar por divergência de configuração ao executar a suíte no mesmo terminal do demo ou de outro ambiente local. O projeto descartável ainda segrega os dados.
- **Correção recomendada.** O Harness deve definir os parâmetros do banco descartável uma vez e usar os mesmos valores no Compose e no runner Pytest, com precedência sobre variáveis herdadas de outras stacks.
- **Aceite e testes.** A suíte passa com valores de demo exportados e com terminal limpo, conecta exclusivamente ao PostgreSQL descartável e preserva as demais stacks. Verificar a configuração resolvida com nomes fictícios e rodar `make test-e2e` após o fluxo demo.

## Riscos potenciais

### RFT-10 — Logout pode disputar a rotação fora da mesma aba

**Categoria** Segurança, revogação (OWASP A07) · **Severidade** medium · **Task** AUTH-102

- **Evidência e problema.** A API revoga usando o hash do refresh atual. A rotação substitui esse hash mantendo o ID de sessão. O cliente espera apenas a renovação que conhece na própria aba. A ordem das respostas entre abas pode deixar o logout sem localizar o hash anterior. Esse cruzamento específico ficou sem execução na auditoria. [Rotação e revogação](../../backend/app/auth/sessions.py#L92-L135) · [Logout HTTP](../../backend/app/auth/routes.py#L191-L203) · [Serialização local](../../frontend/src/features/auth/session.ts#L129-L145)
- **Impacto.** Dependendo da ordem das operações, a sessão do servidor pode sobreviver após um logout percebido como bem-sucedido.
- **Correção recomendada.** Tornar a revogação idempotente por identidade de sessão autenticada e coordená-la com a rotação. Tratar respostas de refresh recebidas depois do logout.
- **Aceite e testes.** Em teste de concorrência com duas sessões de navegador compartilhando cookies, um logout concluído invalida acesso e refresh da sessão alvo independentemente da ordem de retorno. Sessões distintas continuam válidas.

### RFT-11 — O limite por IP depende da configuração do proxy

**Categoria** Segurança, disponibilidade e rate limiting (OWASP A02/A07) · **Severidade** medium · **Task** AUTH-102

- **Evidência e problema.** Os buckets da API usam `request.client.host`. O frontend encaminha cabeçalhos, enquanto o Compose confia em loopback por padrão e o proxy Vite roda em outro contêiner. O Harness documenta IP compartilhado e eleva o limite de login para os navegadores. O README orienta configurar proxies confiáveis e sobrescrever os cabeçalhos recebidos. O estado da borda em produção não foi verificado. [Bucket](../../backend/app/auth/routes.py#L92-L120) · [Proxy](../../frontend/vite.config.ts#L6-L12) · [Compose](../../docker-compose.yml#L40-L49) · [Harness](../../scripts/test_stack.sh#L9-L12) · [README](../../README.md#L58-L60)
- **Impacto.** NAT ou proxy mal configurado pode agrupar usuários independentes no mesmo bucket, bloqueando login/recuperação. Uma cadeia que confie em IP informado diretamente pelo cliente perde confiabilidade no limite por origem.
- **Correção recomendada.** Fechar o contrato de encaminhamento e confiança na borda, manter o limite por conta e confirmar os limites contra tráfego legítimo representativo.
- **Aceite e testes.** Proxies autorizados preservam a origem real, clientes não controlam a origem usada no bucket, usuários distintos não são agrupados indevidamente. Verificar 429 e `Retry-After` em staging com topologia equivalente à publicada.

### RFT-12 — Publicação direta do Compose local herda padrões de desenvolvimento

**Categoria** Segurança e infraestrutura (OWASP A02/A04/A06) · **Severidade** medium · **Tasks** AUTH-102, AUTH-103, DEL-501

- **Evidência e problema.** O Compose está em loopback e assume Mailpit/SMTP local, URL pública HTTP e fallback de banco local. O cookie Secure é padrão e pode ser desligado. A imagem do frontend roda `vite preview`, servidor destinado à prévia local. O healthcheck atual verifica o processo HTTP. O CI revisado constrói e testa; a configuração real de ingress/TLS e os parâmetros efetivos de produção ficaram sem evidência. [Compose](../../docker-compose.yml#L3-L51) · [Configuração de e-mail](../../backend/app/auth/email.py#L16-L44) · [Dockerfile](../../frontend/Dockerfile#L1-L12) · [Health](../../backend/app/main.py#L50-L52) · [Documentação Vite](https://vite.dev/guide/static-deploy.html)
- **Impacto.** Reaproveitamento direto desses padrões pode enviar links de recuperação incorretos ou em HTTP, manter dependências locais na publicação e reportar API saudável enquanto a autenticação ou o banco estão indisponíveis.
- **Correção recomendada.** Definir configuração de produção separada e validada no startup, com servidor de estáticos apropriado, TLS, origem HTTPS, cookie Secure, SMTP e credenciais injetadas, rede do banco privada e readiness representativa. Definir política de tamanho de requisição coerente com o upload e cabeçalhos de segurança na borda.
- **Aceite e testes.** Smoke de ambiente publicado confirma TLS, domínio do link, cookies, cabeçalhos, prontidão, recuperação com SMTP configurado e permissões de acesso ao banco. Exercitar em staging rejeição de configuração local inválida e manutenção de autenticação, recuperação e navegação em mesma origem.

## Sugestão opcional

### RFT-13 — Medir catálogo por disponibilidade antes de otimizar o acesso ao banco

**Categoria** Backend e PostgreSQL, desempenho · **Severidade** low · **Tasks** COL-301, RES-201

- **Evidência e oportunidade.** O filtro diário lê candidatos em lotes de 100 e avalia a política em Python antes de paginar. Usa `selectin` e faz a consulta de períodos ocupados em lote, evitando consulta por recurso nesse caminho. O cálculo do total percorre candidatos elegíveis mesmo com página pequena. A consulta de conflito usa comparações de início/fim, distintas da expressão de intervalo do GiST. A engine usa `NullPool`. [Catálogo](../../backend/app/resources/catalog.py#L40-L110) · [Relacionamentos](../../backend/app/resources/models.py#L48-L53) · [Consulta de períodos](../../backend/app/reservations/service.py#L73-L93) · [Índices](../../backend/migrations/versions/0006_reservations.py#L85-L107) · [Engine](../../backend/app/database.py#L12-L15)
- **Impacto.** Em inventários extensos ou com histórico denso, o custo total pode crescer por página e por transação. A auditoria não mediu latência ou saturação sob volume de produção.
- **Correção recomendada.** Medir tempo, conexões, queries e plano PostgreSQL com volume representativo. Alterar consulta, índice ou pooling apenas se a medição mostrar vantagem para o caminho observado.
- **Aceite e testes.** Benchmark e plano preservam paginação após filtro, total, duração mínima, fronteiras semiabertas e liberação por cancelamento. Se houver alteração, medir o ganho frente à consulta original e reexecutar regressões do catálogo.

## Avaliação transversal

- **Autenticação, RBAC e IDOR.** A API valida HS256, emissor, audiência e expiração, consulta sessão vigente e papel atual no banco, exige roles nas rotas administrativas e filtra a reserva pelo proprietário nas operações próprias. Testes exercitam papel incorreto, conta inativa, refresh concorrente, reset de uso único e 404 de terceiro. As lacunas de ciclo de credenciais estão em RFT-02 a RFT-04 e RFT-10. [Fronteira de auth](../../backend/app/auth/dependencies.py#L51-L78) · [Rotas próprias](../../backend/app/reservations/collaborator_routes.py#L39-L139) · [Testes de auth](../../backend/tests/test_auth.py) · [Testes de reservas](../../backend/tests/test_reservations.py#L567-L654)
- **SQL injection, XSS, CSRF, CORS e segredos.** Os filtros lidos usam expressões parametrizadas e escapes de busca. SQL textual identificado na aplicação usa comandos fixos do seed. A UI renderiza dados textuais via React e os templates HTML usam autoescape. A configuração analisada usa proxy de mesma origem, allowlist nas rotas de cookie e Bearer nas escritas privadas. Respostas 422 removem o campo de entrada. A triagem de arquivos rastreados e dos padrões de chaves no código/configuração examinados não encontrou material de credencial real. Valores de desenvolvimento são documentados no exemplo de ambiente. [Filtros](../../backend/app/resources/service.py#L44-L73) · [Seed](../../backend/app/demo_seed.py#L200-L207) · [Templates](../../backend/app/auth/email.py#L81-L100) · [Proxy](../../frontend/vite.config.ts#L6-L20) · [Validação](../../backend/app/main.py#L39-L47) · [Ambiente exemplo](../../.env.example)
- **Transações e integridade.** A constraint GiST cobre reservas ativas e concluídas, permite adjacência e libera canceladas. O serviço aplica locks para recurso/colaborador e preserva a reserva anterior quando o reagendamento conflita. Migrations versionam FKs, checks e índices. O scheduler opera em transação com relógio do banco e logs sem dados da reserva. [Migration](../../backend/migrations/versions/0006_reservations.py#L19-L107) · [Serviço](../../backend/app/reservations/service.py#L227-L286) · [Finalizador](../../backend/app/reservations/finalize.py#L14-L42)
- **Frontend.** Estrutura por feature, React/TypeScript, componentes compartilhados, filtros na URL, Zustand para sessão e TanStack Query para dados remotos. A configuração retém consultas inativas por 30 min, considera dados frescos por 3 min por padrão e por 30 s em reservas e disponibilidade, sem polling global. O cache do colaborador atualiza detalhe/lista e invalida catálogo e agenda após mutações. [QueryClient](../../frontend/src/lib/query-client.ts#L1-L12) · [Cache de reservas próprias](../../frontend/src/features/reservations/own-reservation-data.ts#L12-L43) · [Filtros](../../frontend/src/features/catalog/catalog-page.tsx#L225-L253)
- **Dependências.** Consulta OSV por 443 pares únicos npm e 66 PyPI, incluindo transitivas e ferramentas de desenvolvimento. A consulta retornou 62 identificadores para Pillow 12.3.0, sendo 43 avisos GHSA e 19 entradas PYSEC relacionadas por aliases. O apontamento é consolidado em RFT-01, com prioridade ao caminho aplicável de PNG. O npm relatou zero avisos no `npm ci`. O resultado é um recorte das bases consultadas para os lockfiles. [API OSV](https://google.github.io/osv.dev/post-v1-querybatch/) · [Lock Python](../../backend/uv.lock#L490-L492) · [Lock JavaScript](../../frontend/package-lock.json)
- **Qualidade e CI.** A CI usa jobs separados Test e Build e o Harness liga validação estrutural, formatação, lint, tipos, testes e builds. As maiores lacunas de teste são o refresh como primeira escrita, mudanças de identidade entre abas, o reset pendente após edição administrativa e a agenda imediatamente após mudar política. O Pytest emitiu aviso de depreciação do `TestClient` com HTTPX. O build Vite emitiu aviso de chunk maior que 500 kB. São sinais de manutenção que não bloquearam a suíte. [CI](../../.github/workflows/ci.yml#L10-L45) · [Makefile](../../Makefile#L35-L63)

## Execução de validações

| Verificação | Resultado |
| --- | --- |
| Instalação limpa por `make setup` | Locks instalados e Chromium disponível. |
| `make validate` | Passou. Estrutura de 6 sprints e 21 tasks, lint, formatação, tipagem, 10 Pytest locais (44 skips previstos fora da integração), 7 Vitest, 47 Pytest integrados (scheduler separado), 13 jornadas Chromium, 1 teste de retomada do scheduler com a API parada e builds Vite/Docker. |
| Smoke isolado de entrega | `make migrate` e `make seed` duas vezes. Mesmos IDs e totais nas duas leituras. 1 master, 1 admin, 10 colaboradores, 5 categorias, 20 recursos, 40 reservas concluídas, 20 futuras e 10 canceladas. Login/API dos três papéis, dashboard administrativo e catálogo com 20 recursos verificados. |
| Vitest adicional de fluxo, em cópia temporária | 1 teste passou ao demonstrar RFT-03. Dois 401 na escrita, zero renovações e estado ativo residual. O teste usou respostas simuladas. |
| Inspeção do Compose com parâmetro de demo | `docker compose config` confirmou que a stack de teste herda o nome do banco demo, enquanto o runner do Harness aponta para o nome fixo. Apenas a configuração foi resolvida nessa checagem. |
| Revisão de dependências | Metadados consultados com os pares nome/versão. A verificação de alcance pelo código identificou a abertura de PNG em RFT-01. |

## Correções aprovadas para execução

A execução foi autorizada após a revisão da auditoria. A leitura administrativa por ID do RFT-06 teve autorização explícita adicional. A matriz e os achados acima registram a base auditada `b566025`. O quadro abaixo acompanha a branch `fix/technical-review` e a validação das correções. Os manifestos históricos das sprints preservam os critérios e as aprovações originais.

| Achado | Status | Arquivos e correção | Evidência |
| --- | --- | --- | --- |
| RFT-01 · high | Corrigido | [Manifesto](../../backend/pyproject.toml) e [lockfile](../../backend/uv.lock) atualizados para Pillow 13.0.0. Commit `2c5d384`. | OSV retornou zero avisos para essa versão. A imagem Docker também contém Pillow 13.0.0. O decodificador aceitou JPEG, PNG e WebP válidos. A suíte direcionada verificou upload, autorização e preservação da imagem anterior. |
| RFT-02 · high | Corrigido | [Recuperação](../../backend/app/auth/recovery.py), [administração](../../backend/app/users/administration.py) e [perfil](../../backend/app/users/profile.py) usam a invalidação comum de links pendentes dentro da transação com lock da conta. Commit `d907896`. | [Pytest](../../backend/tests/test_recovery.py) confirmou a invalidação para admin e colaborador após troca de endereço, preservação ao alterar só o nome e emissão para o novo endereço. A suíte direcionada de recuperação e recursos passou com 8 testes e um cenário SMTP reservado à stack completa. |
| RFT-03 · medium | Corrigido | [Sessão](../../frontend/src/features/auth/session.ts) verifica a proximidade da expiração e renova antes do envio. Commit `f6e1f04`. | [Vitest](../../frontend/src/features/auth/session.test.tsx) verificou uma única escrita com o token renovado e preservou a cobertura de renovação concorrente e logout. |
| RFT-04 · medium | Corrigido | [Sessão](../../frontend/src/features/auth/session.ts) confere conta e papel via `/me` antes de disponibilizar o token renovado e limpa a geração/cache diante de uma divergência. Commit `f6e1f04`. | [Vitest](../../frontend/src/features/auth/session.test.tsx) simulou a renovação para outra conta e verificou cancelamento da operação e limpeza do cache privado. |
| RFT-05 · medium | Corrigido | [Editor de recurso](../../frontend/src/features/resources/resources-page.tsx) invalida a agenda do recurso editado ou desativado. O [formulário de reserva](../../frontend/src/features/reservations/booking-form.tsx) reconsulta agenda e opções ao receber 409 ou 422. Commit `3e6e672`. | A [jornada Chromium](../../frontend/e2e/navigation.spec.ts) aquece a agenda, altera a janela semanal e reabre o formulário antes de reservar. |
| RFT-06 · medium | Corrigido | [API](../../backend/app/resources/routes.py), [serviço](../../backend/app/resources/service.py), [editor](../../frontend/src/features/resources/resources-page.tsx) e [guia](../../docs/architecture.md) usam a leitura de detalhe pelo ID com o RBAC existente. Commit `3e6e672`. | [Pytest](../../backend/tests/test_resources.py) cobre 401, 403, 404 e detalhe de recurso inativo. A [jornada Chromium](../../frontend/e2e/navigation.spec.ts) verifica uma requisição de detalhe e a edição após recarga. |
| RFT-07 · low | Corrigido | [Persistência](../../backend/app/reservations/persistence.py) isola os locks de recurso, colaborador e reserva e o mapeamento do conflito PostgreSQL. [Serviço](../../backend/app/reservations/service.py) mantém a ordem das operações, valida a política e coordena a transação. As [rotas administrativas](../../backend/app/reservations/routes.py) e [próprias](../../backend/app/reservations/collaborator_routes.py) usam os [erros compartilhados](../../backend/app/reservations/errors.py). Commit `39f3f8c`. | Regressões de PostgreSQL para concorrência e integridade, incluindo reagendamento com rollback e desativação de recurso/colaborador. |
| RFT-08 · low | Corrigido | [Eventos sanitizados](../metrics/token-usage.jsonl) e [consolidado](../metrics/REPORT.md) atualizados pelo coletor com o evento terminal da revisão da Sprint 5. Commit `ad0481f`. | Duas importações do mesmo turno produziram arquivos idênticos. Os dois testes do coletor passaram, e o turno aparece concluído com duração observada de 259455 ms. |
| RFT-09 · low | Corrigido | [Detalhe do catálogo](../../frontend/src/features/catalog/catalog-detail.tsx) mantém um título principal em sucesso e erro. O erro fica no alerta com a ação de nova tentativa. Commit `ff8248b`. | A [jornada Chromium](../../frontend/e2e/catalog.spec.ts) cobre sucesso, ID inválido, 404, falha de rede e nova tentativa pelo teclado. |
| RFT-14 · medium | Corrigido | [Harness](../../scripts/test_stack.sh) define banco, usuário e senha descartáveis antes do Compose e passa os mesmos parâmetros ao Pytest. Commit `b3c4d14`. | A integração, o Chromium e a retomada do cron passaram com parâmetros fictícios de outro banco exportados no terminal. |

RFT-10, RFT-11 e RFT-12 permanecem como riscos potenciais. A validação da identidade em RFT-04 protege a troca de conta na renovação, mas o comportamento de logout concorrente no servidor ainda depende de RFT-10. Os riscos de proxy e produção exigem a topologia e configuração do ambiente publicado. RFT-13 é uma sugestão condicionada a medições de volume e latência.

### Resultado da validação final

`make validate` terminou com sucesso. Passaram a validação dos manifestos, lint, formatação, tipos, 10 testes locais, 9 Vitest, 49 testes integrados com PostgreSQL e Mailpit, 13 jornadas Chromium, o teste separado de retomada do scheduler e os builds Vite e Docker. O Harness executou a integração em uma stack descartável mesmo com as variáveis de outro banco exportadas. A consulta ao OSV e a verificação da versão na imagem demonstram a atualização do Pillow. Os testes de regressão verificam os comportamentos protegidos com dados fictícios e arquivos de imagem válidos.

| Severidade | Corrigidos | Pendentes | Bloqueados |
| --- | ---: | ---: | ---: |
| critical | 0 | 0 | 0 |
| high | 2 | 0 | 0 |
| medium | 5 | 0 | 0 |
| low | 3 | 0 | 0 |
| Total | 10 | 0 | 0 |

A branch local aguarda revisão humana antes da integração com a `main`.
