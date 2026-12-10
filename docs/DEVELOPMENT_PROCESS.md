# ReservaFlow — Processo de desenvolvimento com agentes de IA

**Autor:** Guilherme Bomfim  
**Contexto:** teste prático de desenvolvimento — Falqon  
**Período de execução registrado:** 8 e 9 de dezembro de 2026

## 1. Objetivo e critérios de análise

O ReservaFlow é uma aplicação web de gerenciamento e reserva de recursos compartilhados. O objetivo foi entregar um MVP funcional, com autenticação, controle de acesso por perfil, gerenciamento de recursos e reservas, proteção contra conflitos de agendamento, interface responsiva e mecanismos de validação automatizada.

Minha estratégia foi equilibrar qualidade técnica, experiência do usuário, prazo de entrega e consumo de IA. Em vez de iniciar o desenvolvimento com um único prompt genérico, procurei definir previamente o contexto, as regras de negócio, os critérios de aceitação e o processo de execução, mantendo minha responsabilidade sobre as decisões e a aprovação das entregas.

Para isso, combinei Spec-Driven Development (SDD), Context Engineering, Harness Engineering, Agent Skills, versionamento incremental e revisão humana.

## 2. Pesquisa de mercado e levantamento de requisitos

Antes de executar o agente no Codex, realizei uma etapa de pesquisa de soluções semelhantes e discuti com o ChatGPT, em uma conversa convencional, quais funcionalidades seriam relevantes para o sistema.

Analisei o escopo, as necessidades de gerenciamento e reserva de recursos e as possibilidades de implementação. A partir disso, defini os três perfis do sistema — Master, Administrador e Colaborador —, suas responsabilidades, permissões, funcionalidades, regras de disponibilidade, agendamento, cancelamento e reagendamento.

Também reutilizei instruções e padrões de projetos anteriores, adaptando-os ao contexto do ReservaFlow. Investi tempo nessa preparação para reduzir ambiguidades e evitar que o agente precisasse tomar decisões de negócio durante a implementação.

Essa etapa preliminar foi realizada no ChatGPT convencional, fora do ambiente do Codex, sem consumir a franquia de utilização de cinco horas ou o limite semanal do Codex e sem a necessidade de aquisição de créditos adicionais.

Essa foi uma decisão estratégica para concentrar o consumo da franquia do Codex nas atividades de planejamento técnico, preparação do ambiente, implementação, validação e auditoria do projeto.

Por esse motivo, o tempo dedicado à pesquisa, ao levantamento de requisitos e à elaboração inicial das especificações não está contabilizado no relatório de métricas do Codex.

## 3. Pesquisa e escolha das tecnologias

Já possuía experiência profissional com Python, APIs REST e React. Por isso, escolhi essas tecnologias como base e pesquisei bibliotecas complementares para atender às necessidades específicas do projeto.

| Área | Tecnologias e abordagem | Motivação |
| --- | --- | --- |
| Backend | Python, FastAPI, Pydantic | Contratos de API explícitos, validação de dados e documentação OpenAPI. |
| Arquitetura | Monólito modular, princípios de Clean Architecture e arquitetura hexagonal | Separar responsabilidades sem introduzir complexidade desnecessária. |
| Frontend | React, TypeScript, Vite, Tailwind CSS e shadcn/ui | Desenvolvimento produtivo, tipagem, componentes reutilizáveis e consistência visual. |
| Estado e formulários | TanStack Query, Axios, Zustand, React Hook Form e Zod | Separar estado local, sessão e dados da API; validar formulários e controlar requisições. |
| Persistência | PostgreSQL, SQLAlchemy, Psycopg e Alembic | Integridade dos dados, transações e migrations versionadas. |
| Segurança | RBAC, JWT, refresh tokens e Argon2id | Autenticação, autorização e proteção das credenciais e sessões. |
| Infraestrutura | Docker Compose, Mailpit e scheduler com cron | Ambiente reproduzível, envio de e-mail local e finalização automática de reservas. |
| Qualidade | Pytest, HTTPX, Vitest, React Testing Library, Playwright, Ruff, Mypy, ESLint e Prettier | Validação automatizada, tipagem, formatação e testes de regressão. |

Utilizei o ChatGPT para discutir a adequação dessas escolhas e evitar overengineering. A intenção foi utilizar ferramentas com responsabilidades concretas, sem introduzir serviços ou abstrações que não fossem necessários ao MVP.

Uma decisão relevante foi utilizar PostgreSQL também para proteger a integridade dos agendamentos. Além das validações da aplicação, o planejamento prevê uma constraint de exclusão para impedir sobreposição de reservas do mesmo recurso, inclusive em situações concorrentes.

## 4. Context Engineering: preparação do contexto do agente

Organizei as instruções em arquivos com responsabilidades distintas. O objetivo foi permitir que o agente compreendesse o projeto e retomasse sua execução a partir dos artefatos versionados, sem depender exclusivamente do histórico de uma conversa.

| Arquivo | Responsabilidade |
| --- | --- |
| `AGENTS.md` | Regras globais de execução, prioridades, dependências, checkpoints, validações, revisão humana e Git. |
| `SYSTEM.md` | Objetivo, contexto funcional e regras gerais de negócio. Pode evoluir independentemente da documentação de instalação. |
| `SPECIFICATION.md` | Requisitos detalhados, arquitetura, stack, contratos, segurança, persistência e comportamentos esperados da implementação. |
| `PROMPT_PLANNING.md` | Orientação para o planejamento inicial, preparação da fundação, Skills, Harness e geração das sprints. |
| `PROMPT.md` | Instrução de execução recorrente e retomada do desenvolvimento. |
| `README.md` | Apresentação do projeto, instalação, execução e utilização. |

O `SYSTEM.md` foi concebido como uma explicação direta do domínio, enquanto o `SPECIFICATION.md` fornece maior detalhamento técnico para a implementação. Ambos podem ser consultados por pessoas e agentes.

Com essa organização, os prompts recorrentes puderam ser curtos: bastava orientar o agente a ler as instruções e prosseguir com o fluxo documentado.

## 5. Agent Skills

Pesquisei previamente o funcionamento das Agent Skills e selecionei cinco referências externas adequadas ao projeto:

- `fastapi`;
- `vercel-react-best-practices`;
- `supabase-postgres-best-practices`;
- `shadcn`;
- `frontend-design`.

Minha intenção não era incorporar integralmente todos os scripts, recursos e instruções externos. Orientei o agente a avaliar e adaptar as práticas pertinentes à stack do ReservaFlow, respeitando suas especificações e evitando dependências desnecessárias.

Também defini Skills próprias de planejamento, execução de tasks, arquitetura, segurança e testes. A preparação foi delegada ao agente durante a Sprint 0, com origem, revisão e licença das referências externas documentadas.

Essa abordagem busca disponibilizar instruções especializadas conforme a necessidade da task, sem carregar indiscriminadamente todas as orientações em cada execução. A economia isolada decorrente das Skills não foi medida por um experimento comparativo.

## 6. Spec-Driven Development e gerenciamento de sprints

Estruturei o desenvolvimento em sprints e tasks descritas em JSON. Cada task possui identificador, descrição, prioridade, dependências, Skills, critérios de aceitação, progresso, validação e revisão.

A organização lógica do diretório `.AI/` é a seguinte:

| Diretório ou artefato | Finalidade |
| --- | --- |
| `sprints/` | Sprints planejadas, aguardando execução. |
| `in_progress/` | Sprint em execução. |
| `analyse/` | Sprint aguardando análise humana. |
| `finished/` | Sprints finalizadas e aprovadas. |
| `schemas/` | Contrato JSON Schema das tasks e sprints. |
| `planning/PLAN.md` | Planejamento de implementação elaborado pelo agente e aprovado por mim. |
| `references/` | Referências técnicas e visuais, incluindo o redesign posterior. |
| `metrics/` | Métricas e relatórios sanitizados de utilização. |
| `reviews/` | Revisões e relatórios técnicos, conforme o fluxo de auditoria. |

O schema permite detectar erros estruturais na geração dos JSONs. O validador complementar verifica consistência entre arquivos, identificadores únicos, dependências, ciclos, referências às Skills e estados do fluxo. Isso reduz a possibilidade de inconsistências, mas não substitui a análise dos requisitos nem garante que uma implementação esteja funcionalmente correta.

O agente registra seu progresso e executa validações direcionadas. Quando uma task está pronta, ela é encaminhada para revisão. A aprovação humana libera as dependências aplicáveis. Ao final de cada sprint, realizo a revisão da entrega e autorizo sua integração à branch `main`.

## 7. Harness Engineering

Já havia experimentado essa abordagem em outros projetos. Utilizei essa experiência para definir os comandos, as responsabilidades e o processo de validação do ReservaFlow, delegando a implementação da infraestrutura ao agente durante a preparação.

O Harness utiliza comandos reproduzíveis para instalação do ambiente, inicialização dos serviços, migrations, seeders, lint, formatação, tipagem, testes de backend, frontend e end-to-end, build e validação das sprints. O comando `make validate` agrega as verificações obrigatórias e deve indicar falha quando uma delas não é atendida.

Também defini mecanismos de checkpoint, registro das evidências de teste e tratamento de bloqueios. A finalidade é permitir que o agente execute verificações objetivas, identifique falhas e preserve o estado da execução, sem depender apenas de suas afirmações de que uma funcionalidade foi concluída.

## 8. Escolha do modelo e gerenciamento de contexto

Escolhi o Sol como modelo principal por considerar, com base na minha experiência, que ele oferece um equilíbrio adequado entre raciocínio, produtividade e consumo dos limites disponíveis.

O Astra foi considerado, mas optei por não utilizá-lo porque, em experiências anteriores, observei consumo mais acelerado dos limites de cinco horas e semanal. Também considerei o Terra Medium e outras opções mais leves para tarefas delimitadas. Diante do prazo de entrega, mantive o Sol para reduzir o risco de retrabalho.

| Fase | Modelo e esforço |
| --- | --- |
| Planejamento preliminar no ChatGPT | Raciocínio High; fora da medição do Codex. |
| Planejamento no Codex e Sprint 0 | Sol High. |
| Sprints 1 a 6 | Sol Medium. |
| Auditoria técnica e segurança | Sol High. |
| Correções da auditoria | Sol Medium. |

High e Medium representam níveis de esforço de raciocínio. A opção de utilizá-los não demonstra, por si só, uma economia quantificável. Os registros do Harness identificam o modelo `gpt-6.2-sol` nos turnos registrados. A atribuição da auditoria final a High e das correções a Medium segue meu relato de execução, pois os metadados finais disponíveis não permitem separar todos esses eventos.

Como estratégia de contexto, mantive o planejamento e a Sprint 0 na mesma sessão. Nas etapas seguintes, abri novas sessões para delimitar o contexto das sprints e das revisões, recorrendo aos arquivos persistidos para retomar o trabalho. As Sprints 4 e 5, menores, compartilharam a sessão principal registrada no relatório de métricas. Essa separação buscou evitar crescimento desnecessário do histórico e testar a capacidade de retomada do agente. Abrir uma nova sessão também pode exigir a releitura de contexto; por isso, não considero essa prática uma garantia de menor consumo.

## 9. Planejamento no Codex e Sprint 0 — Fundação

Após preparar as instruções, executei o prompt de planejamento utilizando Sol High. O agente analisou os documentos, as referências, a arquitetura, as dependências e os critérios de aceitação, produzindo um plano de implementação.

Como o levantamento de requisitos e a especificação já haviam sido discutidos extensivamente, aprovei o planejamento sem solicitar alterações nessa etapa.

Mantive a mesma sessão e o nível High para executar a Sprint 0. O agente preparou a fundação do projeto: boilerplate de frontend e backend, Docker Compose, banco, migrations iniciais, Skills, Harness, schema das tasks, arquivos JSON das sprints, testes de smoke e estrutura de coleta de métricas.

As entregas foram versionadas incrementalmente. O relatório da Sprint 0 registrou verificações de ambiente, API, PostgreSQL, frontend, Mailpit, lint, tipagem, formatação, testes, build e validação das sprints. A execução remota do CI ainda dependia da publicação da branch naquele momento.

Após revisar a base preparada, aprovei a Sprint 0 e autorizei sua integração à `main`, antes de iniciar a implementação das funcionalidades.

## 10. Execução das sprints funcionais

### Sprint 1 — Autenticação e base visual

Abri uma nova sessão e alterei o nível de raciocínio para Medium. O agente passou a executar o fluxo recorrente de desenvolvimento, consultando as instruções e os arquivos das tasks.

A sprint tratou a fundação da autenticação, cadastro, login, recuperação de senha, controle de sessão, RBAC e estrutura inicial da interface. Durante a execução, analisei as entregas e aprovei as tasks após a revisão.

Foram necessários pequenos ajustes de posicionamento e layout. Também investiguei uma suspeita de falha no envio de e-mail. O envio de teste era realizado pelo Mailpit, e confirmei que o comportamento estava funcionando como esperado.

Durante essa sprint, refinei as instruções do `AGENTS.md` para tornar explícito o fechamento das sprints e a integração à `main` após minha aprovação, preservando os commits incrementais das tasks. Essa foi uma melhoria do processo identificada durante o uso prático do próprio fluxo.

### Sprint 2 — Master, administração e núcleo de reservas

Iniciei a Sprint 2 com contexto separado. Ela concentrou grande parte das regras de negócio e da fundação funcional: gerenciamento administrativo, recursos, categorias, colaboradores, disponibilidade, reservas, rotas e componentes reutilizáveis.

Uma decisão importante foi construir um núcleo compartilhado de reservas e componentes que pudessem ser utilizados pelos diferentes perfis. Dessa forma, a implementação do colaborador não precisaria reproduzir as regras e estruturas já utilizadas pelo Master e pelo Administrador.

Essa foi a sprint com maior consumo bruto de tokens, representando 27,40% do total observado. Considero esse resultado coerente com o escopo e a complexidade da etapa, embora não seja possível determinar sua eficiência absoluta sem um benchmark equivalente.

### Sprint 3 — Experiência do colaborador

A Sprint 3 aproveitou grande parte da estrutura funcional construída na Sprint 2. O trabalho se concentrou nas jornadas do colaborador: painel, catálogo, detalhe do recurso, reserva, consulta, cancelamento e reagendamento.

A reutilização do núcleo e dos componentes reduziu a necessidade de desenvolver novamente as regras compartilhadas. A etapa seguiu o mesmo fluxo de análise, aprovação e integração, sem exigir um redesenho completo naquele momento.

### Sprint 4 — Scheduler

O objetivo foi implementar e validar a finalização automática das reservas vencidas por um processo separado da API. A apresentação visual de uma reserva como concluída não substitui a persistência do estado correto no banco; por isso, a especificação prevê execução periódica, idempotência e recuperação de reservas vencidas após interrupções.

### Sprint 5 — Seeders e entrega funcional

A Sprint 5 foi dedicada aos dados de demonstração, validações e preparação da entrega funcional. A especificação prevê seeders idempotentes, dados fictícios e consistentes, execução local e preservação da integridade dos agendamentos.

Nas Sprints 4 e 5 mantive Sol Medium. Reconheço que poderia ter experimentado Terra Medium ou outro perfil mais econômico, mas preferi priorizar a conclusão dentro do prazo. As duas etapas representaram juntas 7,83% dos tokens brutos observados.

## 11. Sprint 6 — Redesign e refinamento de UI/UX

Após concluir as funcionalidades principais, avaliei que a interface inicial, embora funcional, poderia alcançar uma qualidade visual melhor. Percebi que havia investido bastante na validação dos requisitos e da arquitetura, mas não havia aplicado o mesmo nível de aprovação prévia ao design de todas as telas.

Capturei imagens das interfaces existentes e utilizei uma conversa separada do ChatGPT para analisar os problemas de usabilidade e gerar novas referências visuais. Comparei as propostas e aprovei a identidade visual desejada antes de solicitar as mudanças ao agente de implementação.

As referências aprovadas foram adicionadas ao repositório, na pasta de novo design. Orientei o agente a preservar regras de negócio, contratos da API, permissões e funcionalidades, refinando principalmente o App Shell, formulários, cards, tabelas, espaçamentos, cores, navegação, responsividade e fluxos de reserva.

O próprio agente organizou essa atividade como Sprint 6, seguindo o padrão de execução e acompanhamento já estabelecido. Essa sprint não fazia parte do planejamento original e foi incorporada após a revisão da interface.

A preparação dos novos conceitos visuais foi relativamente rápida no ChatGPT. Entretanto, a implementação do redesign no Codex representou 55.375.481 tokens brutos, ou 18,75% do consumo consolidado disponível. Essa foi a maior oportunidade de reduzir retrabalho: aprovar os protótipos antes de desenvolver as interfaces iniciais. Não considero todo esse percentual uma economia potencial garantida, pois a implementação de um design melhor ainda exigiria trabalho.

A etapa preliminar de escolher um novo layout e gerar imagens foi realizada no ChatGPT convencional, fora do ambiente do Codex, sem consumir a franquia de utilização de cinco horas ou o limite semanal do Codex e sem a necessidade de aquisição de créditos adicionais.

Essa foi uma decisão estratégica para concentrar o consumo da franquia do Codex nas atividades de planejamento técnico, preparação do ambiente, implementação, validação e auditoria do projeto.

Por esse motivo, o tempo dedicado à pesquisa, ao levantamento de requisitos e à elaboração inicial das especificações não está contabilizado no relatório de métricas do Codex.

## 12. Auditoria técnica e correções

Depois do redesign, iniciei uma nova sessão com Sol High para realizar uma revisão independente da implementação. A intenção foi separar o contexto de auditoria do contexto de desenvolvimento e analisar o código efetivo, em vez de confiar exclusivamente nos status das tasks.

Solicitei uma análise de segurança, arquitetura, boas práticas, critérios de aceitação, integridade de dados, concorrência, autenticação, RBAC, cache, dependências e efetividade dos testes. A auditoria identificou pontos que exigiam correção e subsidiou a organização de um plano de ajustes.

Para implementar as correções, retornei ao Sol Medium. Mantive a orientação de corrigir problemas concretos, preservar as funcionalidades, evitar refatorações desnecessárias e utilizar os mecanismos de validação já existentes.

Concluí a etapa de correções conforme meu acompanhamento do desenvolvimento. A relação exata dos achados, correções e evidências deve ser consultada nos artefatos de auditoria e no histórico do repositório. Não apresento a realização da auditoria como garantia de ausência de vulnerabilidades.

## 13. Monitoramento de tokens e tempo

Além do coletor implementado no Harness, utilizei um monitor independente em Python, executado fora do repositório. Ele acompanhou os registros locais do Codex sem realizar novas chamadas ao modelo, permitindo uma segunda fonte de conferência.

Os contadores cumulativos foram tratados para evitar somas repetidas. O relatório complementar descreve a metodologia, as atribuições por sprint, as diferenças entre fontes e as limitações dos dados.

| Indicador | Valor observado nos arquivos consolidados |
| --- | ---: |
| Entrada total | 294.636.922 |
| Entrada em cache | 287.061.760 |
| Entrada sem cache | 7.575.162 |
| Saída | 679.997 |
| Raciocínio (incluído na saída) | 192.947 |
| Total bruto ajustado | 295.316.919 |
| Aproveitamento de cache sobre a entrada | 97,43% |
| Tempo dos turnos concluídos no Harness | 4h 12min 22s |
| Execuções com duração final registrada | 32 de 41 |

A janela semanal exibida pelo Codex passou de 100% disponível para 42% disponível, conforme minha observação do painel: uma redução de 58 pontos percentuais. Esse indicador não é uma conversão direta dos tokens registrados, pois o peso dos modelos, do cache e de outros fatores de contabilização não foi medido. Também não isola necessariamente todo o uso da conta.

O volume bruto inclui contexto reutilizado em cache. A taxa de cache não representa uma economia equivalente de créditos ou da franquia semanal. Não executei um cenário de comparação sem Harness, SDD ou Skills, portanto não atribuo uma porcentagem de economia isolada a essas práticas.

As métricas disponíveis têm corte em 09/12/2026 às 17h35, horário de Salvador, e podem não incluir todas as correções posteriores. A duração dos turnos também não inclui o planejamento preliminar, todas as intervenções manuais, as pausas e a totalidade das execuções parciais. A gravação integral e o histórico Git são fontes complementares para avaliar a cronologia do desenvolvimento.

Para detalhes por etapa, nível de raciocínio, sessão, tempo e tipo de token, consultar `RELATORIO_METRICAS_RESERVAFLOW.md` e a planilha de métricas complementar.

## 14. Retrospectiva e oportunidades de evolução

Considero o resultado do processo bom. O objetivo funcional do MVP foi alcançado conforme minha avaliação e pude validar, na prática, uma metodologia de desenvolvimento com agentes. Ainda assim, identifiquei pontos relevantes para evoluir o processo.

| Aprendizado | Evolução proposta |
| --- | --- |
| Design aprovado tardiamente | Validar protótipos e componentes compartilhados antes de implementar as telas. |
| Footer de modais de cadastro e edição próximo demais dos campos | Especificar correções transversais, localizar o componente comum e validar todas as telas afetadas. A primeira solicitação corrigiu somente uma página administrativa e exigiu nova intervenção. |
| Alterações não refletidas no ambiente em execução | Incluir no Harness verificações de atualização do código e dos serviços Docker, distinguindo cache de build, navegador e aplicação. Evitar desabilitar indiscriminadamente caches úteis. |
| Sol Medium em tasks pequenas | Experimentar modelos mais leves em atividades delimitadas, medindo consumo, qualidade e retrabalho. |
| Execuções parciais no relatório de métricas | Consolidar os registros após o encerramento da última execução, sem inventar dados ausentes. |

### Evolução do SDD: seleção de modelo por task

Em projetos de maior duração, pretendo aprimorar o contrato das tasks para incluir uma classificação de complexidade, risco e esforço recomendado. Isso permitirá experimentar uma estratégia de Model Routing, com modelos diferentes conforme a atividade.

| Perfil de atividade | Exemplo | Estratégia futura a testar |
| --- | --- | --- |
| Simples e localizada | Ajuste de espaçamento ou campo de formulário | Modelo mais leve, validação direcionada. |
| Incremental e bem especificada | CRUD ou feature que reutiliza padrões estabelecidos | Terra Medium ou equivalente, mediante avaliação. |
| Complexa ou sensível | RBAC, autenticação, concorrência ou transações | Sol Medium; elevar o esforço quando necessário. |
| Análise e planejamento crítico | Decisões arquiteturais e auditoria de segurança | Sol High, com escopo e evidências definidos. |

Na minha experiência, modelos menos capazes podem funcionar bem em tarefas delimitadas, mas tendem a perder consistência em atividades amplas ou complexas. A existência de especificações claras, Harness e componentes estabelecidos pode tornar viável sua utilização em atividades menores. Isso precisa ser verificado experimentalmente e não constitui um resultado já demonstrado neste MVP.

Para o ReservaFlow, optei por utilizar exclusivamente o modelo Sol no Codex, alternando entre os níveis de raciocínio High e Medium conforme a natureza e a complexidade das atividades.

Utilizei High nas etapas de planejamento, preparação da fundação do projeto (Sprint 0) e auditoria técnica. Para as demais sprints, implementações, correções e refinamentos, utilizei Medium.

Embora tenha considerado a utilização de outros modelos, priorizei a previsibilidade da execução e o cumprimento do prazo de entrega, utilizando um modelo com o qual já possuía experiência.

## 15. Conclusão

O ReservaFlow foi uma oportunidade de aplicar práticas de engenharia de software e engenharia de agentes de forma integrada. O processo envolveu pesquisa de mercado, levantamento de requisitos, seleção de tecnologias, especificação, preparação de contexto, automação de validações, execução incremental, revisão humana, auditoria e refinamento visual.

A principal contribuição da metodologia foi manter o desenvolvimento orientado por artefatos versionados, critérios de aceitação e evidências de execução. Isso permitiu avançar com o projeto utilizando sessões de contexto distintas e preservar a continuidade do trabalho.

A experiência também evidenciou que a eficiência depende não apenas da escolha do modelo, mas da qualidade das instruções, da delimitação das tasks, da preparação do design, da validação do ambiente e do controle de retrabalho.

Considero que o objetivo do projeto foi atingido e que a metodologia estabelece uma base para futuras evoluções, nas quais será possível medir e aperfeiçoar a seleção de modelos, o consumo de contexto e a qualidade das entregas.

---

