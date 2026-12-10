# ReservaFlow — Relatório de utilização de IA e métricas

**Desafio:** teste prático de desenvolvimento com agentes de IA — Falqon  
**Responsável:** Guilherme Bomfim  
**Período dos registros:** 08 e 09/12/2026 (horário de Salvador, UTC−03:00)  
**Escopo da medição:** planejamento no Codex, preparação, sprints 1 a 6 e registros associados à análise técnica até o corte dos arquivos recebidos.  
**Situação:** consolidação dos registros disponíveis; não constitui medição de faturamento ou de todo o trabalho após o último evento.

## 1. Objetivo

O ReservaFlow foi desenvolvido como uma aplicação web para gerenciamento e reserva de recursos compartilhados, com perfis Master, Administrador e Colaborador. O objetivo deste relatório é apresentar os registros de utilização de IA, as métricas de consumo de tokens, os modelos e níveis de raciocínio utilizados, os tempos registrados e a metodologia de consolidação dos dados.

A estratégia combinou Spec-Driven Development (SDD), Context Engineering, Harness Engineering, Agent Skills, execução incremental por tasks, validações automatizadas, revisão humana e versionamento Git. As métricas medem o uso registrado pelo Codex; o trabalho manual e as interações no ChatGPT fora do Codex não estão integralmente mensurados.

## 2. Resumo executivo

| Indicador | Resultado |
| --- | ---: |
| Registros do monitor independente | 2.072 |
| Identificadores de sessão observados | 16 |
| Execuções registradas pelo Harness | 41 |
| Execuções com duração final registrada | 32 |
| Execuções com duração indisponível (parciais) | 9 |
| Entrada total | 294.636.922 |
| Entrada em cache | 287.061.760 |
| Entrada sem cache | 7.575.162 |
| Saída total | 679.997 |
| Raciocínio (subconjunto da saída) | 192.947 |
| Saída sem raciocínio informado | 487.050 |
| Total consolidado ajustado | 295.316.919 |
| Entrada sem cache + saída | 8.255.159 |
| Taxa de cache sobre entrada | 97,43% |
| Entrada em cache / total bruto | 97,20% |
| Tempo somado de execuções concluídas no Harness | 04:12:22 |
| Janela observada dos turnos parciais vinculados | 00:36:11 |
| Intervalo entre primeiro início conhecido e último evento | 26:34:54 |
| Corte dos dados | 09/12/2026 às 17:35:00 |

**Nota sobre os indicadores:** o total consolidado inclui os tokens de entrada em cache. A taxa de cache corresponde à proporção de tokens de entrada em cache sobre a entrada total. A soma de entrada sem cache e saída (8.255.159) é um indicador complementar, sem equivalência direta com faturamento, créditos ou franquia semanal.

## 3. Consumo por etapa

### 3.1. Totais e participação

| Etapa | Registros | Entrada | Saída | Total | % do total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Planejamento | 12 | 512.642 | 13.314 | 525.956 | 0,18% |
| Sprint 0 — Boilerplate e Harness | 138 | 15.118.907 | 58.412 | 15.177.319 | 5,14% |
| Sprint 1 — Autenticação e base visual | 368 | 57.592.703 | 116.006 | 57.708.709 | 19,54% |
| Sprint 2 — Administração e reservas | 486 | 80.731.061 | 199.497 | 80.930.558 | 27,40% |
| Sprint 3 — Colaborador | 360 | 46.325.734 | 93.026 | 46.418.760 | 15,72% |
| Sprint 4 — Scheduler / cron | 131 | 7.662.417 | 24.183 | 7.686.600 | 2,60% |
| Sprint 5 — Seeds e entrega | 117 | 15.387.927 | 34.419 | 15.422.346 | 5,22% |
| Sprint 6 — Redesign | 345 | 55.280.162 | 95.319 | 55.375.481 | 18,75% |
| Análise técnica / atividades associadas* | 115 | 16.025.369 | 45.821 | 16.071.190 | 5,44% |
| **Total** | 2.072 | 294.636.922 | 679.997 | 295.316.919 | 100,00% |

### 3.2. Cache e raciocínio

| Etapa | Entrada em cache | Entrada sem cache | Saída | Raciocínio¹ | Taxa de cache | Sem cache + saída² |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Planejamento | 479.616 | 33.026 | 13.314 | 1.415 | 93,56% | 46.340 |
| Sprint 0 — Boilerplate e Harness | 14.876.416 | 242.491 | 58.412 | 17.093 | 98,40% | 300.903 |
| Sprint 1 — Autenticação e base visual | 56.019.712 | 1.572.991 | 116.006 | 34.437 | 97,27% | 1.688.997 |
| Sprint 2 — Administração e reservas | 78.038.016 | 2.693.045 | 199.497 | 62.527 | 96,66% | 2.892.542 |
| Sprint 3 — Colaborador | 45.572.992 | 752.742 | 93.026 | 21.854 | 98,38% | 845.768 |
| Sprint 4 — Scheduler / cron | 7.486.592 | 175.825 | 24.183 | 6.819 | 97,71% | 200.008 |
| Sprint 5 — Seeds e entrega | 15.077.376 | 310.551 | 34.419 | 13.352 | 97,98% | 344.970 |
| Sprint 6 — Redesign | 53.791.360 | 1.488.802 | 95.319 | 26.207 | 97,31% | 1.584.121 |
| Análise técnica / atividades associadas* | 15.719.680 | 305.689 | 45.821 | 9.243 | 98,09% | 351.510 |
| **Total** | 287.061.760 | 7.575.162 | 679.997 | 192.947 | 97,43% | 8.255.159 |

¹ Tokens de raciocínio já estão incluídos na saída.  
² Indicador complementar, sem equivalência direta com créditos ou faturamento.

\* A atribuição dos registros finais à análise técnica e atividades associadas é provável, baseada em horários e sequência do trabalho; não identifica separadamente os tokens da auditoria e de eventuais correções. A Sprint 6 é uma etapa adicional de redesign, posterior às sprints 0 a 5 do planejamento original.

### 3.3. Comparação entre monitor independente e Harness

| Etapa | Monitor ajustado | Harness | Diferença |
| --- | ---: | ---: | ---: |
| Planejamento | 525.956 | 525.956 | 0 |
| Sprint 0 — Boilerplate e Harness | 15.177.319 | 11.623.550 | 3.553.769 |
| Sprint 1 — Autenticação e base visual | 57.708.709 | 45.497.289 | 12.211.420 |
| Sprint 2 — Administração e reservas | 80.930.558 | 72.837.754 | 8.092.804 |
| Sprint 3 — Colaborador | 46.418.760 | 40.918.848 | 5.499.912 |
| Sprint 4 — Scheduler / cron | 7.686.600 | 7.121.677 | 564.923 |
| Sprint 5 — Seeds e entrega | 15.422.346 | 14.346.606 | 1.075.740 |
| Sprint 6 — Redesign | 55.375.481 | 41.986.511 | 13.388.970 |
| Análise técnica / atividades associadas* | 16.071.190 | 0 | 16.071.190 |
| **Total** | 295.316.919 | 234.858.191 | 60.458.728 |

O Harness contém 79,53% do volume consolidado do monitor. A diferença é de 60.458.728 tokens e inclui registros de sessões adicionais, intervalos não associados a um turno completo e execuções parciais. Não representa necessariamente perda de dados do Harness: as duas fontes possuem escopos de coleta diferentes. Os valores das duas fontes não devem ser somados.

## 4. Tempo de execução

Os horários abaixo estão no fuso de Salvador. A **janela observada** é o intervalo entre o primeiro e o último evento de cada etapa, incluindo pausas, revisões, espera por limites e intervenções humanas. O **tempo registrado** é a soma de `duration_ms` dos turnos concluídos no Harness. A **janela parcial** mede do início registrado até o último snapshot vinculado a um turno sem encerramento; não substitui sua duração final. Esses indicadores não são equivalentes a horas de trabalho humano, tempo de vídeo ou tempo de inferência pura.

| Etapa | Primeiro evento | Último evento | Janela observada | Turnos concluídos | Parciais | Tempo registrado | Janela parcial |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Planejamento | 08/12 15:00:11 | 08/12 15:07:46 | 00:07:35 | 1 | 0 | 00:07:40 | — |
| Sprint 0 — Boilerplate e Harness | 08/12 15:18:21 | 08/12 15:52:33 | 00:34:12 | 1 | 0 | 00:20:05 | — |
| Sprint 1 — Autenticação e base visual | 08/12 16:01:01 | 08/12 21:17:07 | 05:16:06 | 9 | 1 | 00:45:22 | 00:03:51 |
| Sprint 2 — Administração e reservas | 08/12 21:21:00 | 09/12 12:04:02 | 14:43:02 | 8 | 2 | 01:18:47 | 00:04:50 |
| Sprint 3 — Colaborador | 09/12 12:06:16 | 09/12 14:07:34 | 02:01:18 | 6 | 1 | 00:42:34 | 00:03:40 |
| Sprint 4 — Scheduler / cron | 09/12 14:10:34 | 09/12 14:32:54 | 00:22:20 | 3 | 0 | 00:13:31 | — |
| Sprint 5 — Seeds e entrega | 09/12 14:39:55 | 09/12 15:26:10 | 00:46:15 | 3 | 0 | 00:18:54 | — |
| Sprint 6 — Redesign | 09/12 15:26:58 | 09/12 17:08:13 | 01:41:15 | 1 | 5 | 00:25:28 | 00:23:49 |
| Análise técnica / atividades associadas* | 09/12 17:09:30 | 09/12 17:35:00 | 00:25:30 | 0 | 0 | n/d | — |

- **Planejamento no Codex:** 00:07:40, aproximadamente 7 min e 40 s. O trabalho prévio de escrita das especificações não está incluído nessa duração.
- **Preparação da Sprint 0:** 00:20:05 de turno concluído. A janela de monitoramento inclui outras atividades posteriores e auxiliares.
- **Sprints 1 a 5:** 03:19:09 em turnos concluídos, sem contar turnos parciais, intervalos e trabalho manual.
- **Sprints 4 e 5:** 00:32:26 em turnos concluídos, reutilizando a mesma sessão principal.
- **Sprint 6:** 25 min e 28 s de implementação com duração final registrada, além das janelas parciais de correção e revisão.
- **Análise técnica:** janela observada de aproximadamente 25 min e 30 s; sem duração final registrada na fonte secundária. A janela pode incluir atividades associadas.
- **Total:** 04:12:22 de turnos concluídos + 00:36:11 de janelas parciais vinculadas. Não se deve somar janelas de sessões auxiliares que podem ser simultâneas. O intervalo de calendário de aproximadamente 26h35min não é o tempo efetivo de desenvolvimento.

Para apurar o tempo humano de trabalho e a duração integral do processo, cruzar as gravações originais do OBS, os horários de commits e os registros finais do Codex. Não foram fornecidos os vídeos nem o histórico Git completo nesta consolidação.

## 5. Estratégia de modelos e níveis de raciocínio

O identificador observado no Harness é `gpt-6.2-sol`. High e Medium são níveis de raciocínio do modelo, não necessariamente modelos diferentes. A política relatada pelo desenvolvedor foi concentrar High no planejamento, na Sprint 0 e na análise técnica, usando Medium nas implementações e correções. A evidência dos turnos do Harness confirma High no planejamento e na preparação, e Medium nas Sprints 1–6; o nível das últimas sessões da análise técnica não consta nos registros disponíveis.

| Etapa | Modelo / esforço | Evidência |
| --- | ---: | ---: |
| Planejamento | gpt-6.2-sol / High | Confirmado no Harness |
| Sprint 0 | gpt-6.2-sol / High | Turno de preparação confirmado; registros auxiliares sem identificação |
| Sprints 1–3 | gpt-6.2-sol / Medium | Turnos identificados no Harness |
| Sprints 4–5 | gpt-6.2-sol / Medium | Turnos identificados no Harness; mesma sessão principal |
| Sprint 6 | gpt-6.2-sol / Medium | Turnos identificados no Harness |
| Análise técnica | Sol / High, conforme relato | Nível/modelo não confirmado nos registros finais; eventuais correções não separadas |

### 5.1. Tokens com esforço identificado

| Esforço | Execuções Harness | Total Harness | Total do monitor vinculado | Tempo concluído no Harness |
| --- | ---: | ---: | ---: | ---: |
| High | 2 | 12.149.506 | 12.149.506 | 00:27:45 |
| Medium | 39 | 222.708.685 | 240.299.067 | 03:44:37 |
| Não identificado | — | — | 42.868.346 | n/d |

Os valores do monitor por esforço consideram apenas os registros associados a turnos do Harness. Não atribuo automaticamente High ou Medium aos registros auxiliares e à análise final. As atividades associadas a High e Medium possuem escopos, quantidades de execuções e durações distintos; não foram realizados testes comparativos entre os níveis de raciocínio.

## 6. Metodologia de engenharia aplicada

| Prática | Aplicação no ReservaFlow | Objetivo |
| --- | --- | --- |
| Spec-Driven Development (SDD) | Especificações, regras de negócio, critérios de aceitação e sprints documentados antes da implementação. | Reduzir decisões improvisadas e facilitar validação. |
| Context Engineering | Contexto persistente em `AGENTS.md`, `SYSTEM.md`, `SPECIFICATION.md`, prompts e referências selecionadas. | Permitir retomadas e limitar leituras irrelevantes. |
| Harness Engineering | Makefile, validação de JSONs, lint, formatação, tipagem, testes, build e fluxo de checkpoints. | Detectar regressões por evidências reproduzíveis. |
| Agent Skills | Skills próprias e adaptações das referências externas autorizadas, com atribuição e revisão documentadas. | Carregar orientações técnicas pertinentes à task. |
| Execução por tasks | JSONs estruturados com dependências, prioridade, progresso, validação e revisão. | Limitar escopo, preservar estado e controlar execução. |
| Revisão humana | Aprovação de entregas e feedback ao agente antes da integração. | Manter controle sobre decisões e qualidade. |
| Git | Versionamento inicial, branches por sprint, commits incrementais e integração após aprovação. | Rastreabilidade e recuperação de mudanças. |
| Monitoramento independente | Script Python fora do projeto, além do coletor do Harness. | Conferir o consumo por fontes complementares sem novas chamadas ao modelo. |

A arquitetura aprovada adotou backend FastAPI modular, frontend React/TypeScript com Vite, PostgreSQL e Docker Compose. A escolha do PostgreSQL permite tratar integridade e concorrência das reservas com constraints e transações; a separação do scheduler mantém a finalização automática independente da API. A recuperação de senha utiliza ambiente local com Mailpit. O plano e o relatório da Sprint 0 descrevem a preparação do Harness e suas validações; este documento não substitui a verificação do código-fonte, dos testes e da auditoria final.

## 7. Metodologia de consolidação e limitações

### 7.1. Fontes e cálculo

1. `codex-metrics.jsonl`: fonte primária com 2.072 snapshots cumulativos em 16 identificadores de sessão. Foram calculados os deltas entre snapshots de uma mesma sessão; não se somaram contadores cumulativos completos.
2. `token-usage.jsonl`: 41 turnos com identificador, fase, sprint, tasks, modelo, esforço e duração quando disponíveis. Contém o planejamento e a preparação recuperados posteriormente, além de registros parciais nas etapas seguintes.
3. `REPORT.md`: consolidação original do Harness, utilizada para comparação e conferência.
4. `reservaflow-metricas-por-sprint.xlsx`: planilha de rastreabilidade com atribuição de cada snapshot. Os deltas foram conferidos novamente contra o JSONL bruto. A classificação de fases auxiliares continua sendo uma inferência quando o Harness não fornece uma correspondência direta.

A soma bruta dos últimos contadores de cada identificador de sessão é de 296.266.303 tokens. No início de uma sessão (linha 313 do monitor), os cinco contadores coincidem exatamente com os contadores finais de uma sessão anterior. O ajuste exclui 949.384 tokens como provável base cumulativa herdada, resultando em 295.316.919 tokens. Se as sessões forem independentes apesar da coincidência, a soma bruta é o cenário alternativo. Outros vínculos entre sessões principais e auxiliares não podem ser comprovados apenas por esses arquivos; portanto, o total é uma consolidação observacional, não uma garantia de contagem única faturável.

**Fórmulas:**

- `total = entrada + saída`
- `entrada_sem_cache = entrada - entrada_em_cache`
- `taxa_cache = entrada_em_cache / entrada × 100`
- `indicador_sem_cache = entrada_sem_cache + saída`
- `participação_etapa = total_etapa / total_consolidado × 100`

Cache é subconjunto de entrada; raciocínio é subconjunto de saída. Somá-los novamente duplicaria os valores.

### 7.2. Atribuição e cobertura

Os eventos vinculados por identificador de sessão e intervalo do turno são classificados diretamente. Sessões adicionais e intervalos entre turnos foram classificados por associação temporal. A transição da Sprint 4 para a 5 usa o início do turno da Sprint 5 informado pelo Harness (09/12/2026 às 14:39:48, horário da Bahia). Os registros após a Sprint 6 são atribuídos provisoriamente à análise técnica e atividades associadas.

O monitor não identifica diretamente modelo, nível de raciocínio ou finalidade de todo snapshot. Por isso, o relato de execução em High na análise técnica permanece separado da comprovação dos logs. Não se deve atribuir todos os tokens finais ao High, nem inventar rateio por task quando uma execução abrange várias tasks.

A medição encerra-se em 09/12/2026 às 17:35:00 (Bahia). Interações anteriores à primeira captura, interações no ChatGPT externo, trabalho manual, possíveis execuções posteriores, gravações e tarefas não observadas não integram os totais. O relatório deve ser atualizado com os registros finais se houver atividade posterior. Não há base para converter os tokens observados em custo monetário, créditos ou percentual do limite semanal sem dados oficiais correspondentes.

### 7.3. Evidência e reprodutibilidade

Preservar os arquivos originais de métricas em ambiente privado; versionar apenas as informações sanitizadas, sem prompts brutos, segredos ou dados de terceiros. A planilha detalhada complementa este documento para conferência. As somas abaixo e os totais por etapa foram reconciliados com os snapshots do monitor, mantendo a hipótese de deduplicação descrita acima.

## 8. Anexo — Execuções registradas no Harness

Esta tabela conserva os valores da fonte secundária (não os deltas ajustados do monitor). Horários de Salvador; duração `n/d` indica turno sem encerramento registrado. `Janela parcial` apresenta a diferença entre início do turno e último evento do monitor que lhe foi atribuído, quando disponível. As listas de tasks são as efetivamente registradas; não existe rateio de tokens entre elas.

| Nº | Etapa | Fase | Início | Esforço | Tasks | Duração | Janela parcial | Entrada | Cache | Saída | Raciocínio | Total | Estado |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Planejamento | Planejamento | 08/12 15:00:06 | High | — | 00:07:40 | — | 512.642 | 479.616 | 13.314 | 1.415 | 525.956 | Concluído |
| 2 | Sprint 0 | Preparação | 08/12 15:18:14 | High | — | 00:20:05 | — | 11.571.649 | 11.472.128 | 51.901 | 14.930 | 11.623.550 | Concluído |
| 3 | Sprint 1 | Implementação | 08/12 16:00:55 | Medium | AUTH-101, UI-101 | 00:09:07 | — | 4.131.248 | 4.040.832 | 20.504 | 3.456 | 4.151.752 | Concluído |
| 4 | Sprint 1 | Implementação | 08/12 16:19:21 | Medium | AUTH-102 | 00:08:20 | — | 4.203.141 | 4.163.328 | 21.484 | 7.334 | 4.224.625 | Concluído |
| 5 | Sprint 1 | Implementação | 08/12 16:32:09 | Medium | AUTH-103 | 00:06:40 | — | 5.404.356 | 5.372.672 | 13.678 | 3.387 | 5.418.034 | Concluído |
| 6 | Sprint 1 | Implementação | 08/12 16:42:42 | Medium | AUTH-104 | 00:12:12 | — | 11.242.982 | 11.192.320 | 29.360 | 10.075 | 11.272.342 | Concluído |
| 7 | Sprint 1 | Correção | 08/12 16:58:41 | Medium | AUTH-104 | 00:04:20 | — | 7.895.475 | 7.877.376 | 9.663 | 3.159 | 7.905.138 | Concluído |
| 8 | Sprint 1 | Correção | 08/12 17:05:07 | Medium | AUTH-104 | 00:03:06 | — | 6.680.491 | 6.666.496 | 5.249 | 1.315 | 6.685.740 | Concluído |
| 9 | Sprint 1 | Revisão | 08/12 17:10:28 | Medium | AUTH-103 | 00:00:44 | — | 856.744 | 851.840 | 1.607 | 603 | 858.351 | Concluído |
| 10 | Sprint 1 | Revisão | 08/12 17:15:07 | Medium | AUTH-104 | 00:00:26 | — | 866.396 | 864.384 | 842 | 220 | 867.238 | Concluído |
| 11 | Sprint 1 | Revisão | 08/12 21:10:43 | Medium | AUTH-104 | 00:00:28 | — | 2.326.126 | 2.047.488 | 583 | 71 | 2.326.709 | Concluído |
| 12 | Sprint 1 | Revisão | 08/12 21:13:16 | Medium | — | n/d | 00:03:51 | 1.783.906 | 1.774.336 | 3.454 | 1.570 | 1.787.360 | Parcial |
| 13 | Sprint 2 | Implementação | 08/12 21:20:54 | Medium | ADM-201 | n/d | 00:01:20 | 440.729 | 395.776 | 3.177 | 81 | 443.906 | Parcial |
| 14 | Sprint 2 | Implementação | 08/12 21:28:03 | Medium | ADM-201, USR-201 | 00:09:41 | — | 4.154.105 | 4.103.808 | 22.272 | 4.453 | 4.176.377 | Concluído |
| 15 | Sprint 2 | Implementação | 08/12 21:46:28 | Medium | ADM-201, USR-201, ADM-202, ADM-203 | 00:10:02 | — | 5.489.479 | 5.442.048 | 24.512 | 5.263 | 5.513.991 | Concluído |
| 16 | Sprint 2 | Correção | 08/12 22:02:39 | Medium | ADM-201, USR-201, ADM-202, ADM-203 | 00:06:31 | — | 5.438.835 | 5.404.032 | 15.096 | 5.348 | 5.453.931 | Concluído |
| 17 | Sprint 2 | Implementação | 08/12 22:16:27 | Medium | ADM-204 | 00:12:36 | — | 9.366.778 | 9.317.248 | 31.589 | 9.168 | 9.398.367 | Concluído |
| 18 | Sprint 2 | Correção | 08/12 22:32:48 | Medium | ADM-204 | 00:02:03 | — | 1.073.901 | 1.059.840 | 5.735 | 3.081 | 1.079.636 | Concluído |
| 19 | Sprint 2 | Correção | 09/12 02:16:58 | Medium | ADM-204 | 00:06:00 | — | 8.953.105 | 8.648.320 | 13.125 | 4.783 | 8.966.230 | Concluído |
| 20 | Sprint 2 | Implementação | 09/12 02:27:37 | Medium | RES-201 | 00:11:42 | — | 11.063.931 | 11.023.872 | 30.233 | 12.630 | 11.094.164 | Concluído |
| 21 | Sprint 2 | Implementação | 09/12 08:55:15 | Medium | ADM-205, DASH-201 | 00:20:09 | — | 25.815.660 | 25.704.320 | 42.952 | 15.463 | 25.858.612 | Concluído |
| 22 | Sprint 2 | Revisão | 09/12 12:00:32 | Medium | ADM-205, DASH-201 | n/d | 00:03:29 | 849.202 | 807.040 | 3.338 | 241 | 852.540 | Parcial |
| 23 | Sprint 3 | Implementação | 09/12 12:06:09 | Medium | COL-301 | 00:11:31 | — | 5.668.833 | 5.561.472 | 21.677 | 3.091 | 5.690.510 | Concluído |
| 24 | Sprint 3 | Implementação | 09/12 12:27:52 | Medium | COL-301, COL-302 | 00:09:17 | — | 5.418.552 | 5.363.584 | 21.131 | 3.362 | 5.439.683 | Concluído |
| 25 | Sprint 3 | Implementação | 09/12 12:41:45 | Medium | COL-303 | 00:05:54 | — | 5.467.008 | 5.431.040 | 11.076 | 1.895 | 5.478.084 | Concluído |
| 26 | Sprint 3 | Correção | 09/12 12:56:14 | Medium | COL-301, COL-304 | 00:09:42 | — | 11.172.351 | 11.111.296 | 18.016 | 6.335 | 11.190.367 | Concluído |
| 27 | Sprint 3 | Correção | 09/12 13:11:27 | Medium | COL-301 | 00:00:52 | — | 859.001 | 852.352 | 1.553 | 86 | 860.554 | Concluído |
| 28 | Sprint 3 | Correção | 09/12 13:53:40 | Medium | COL-301 | 00:05:18 | — | 6.747.668 | 6.725.888 | 10.983 | 4.473 | 6.758.651 | Concluído |
| 29 | Sprint 3 | Revisão | 09/12 14:03:53 | Medium | — | n/d | 00:03:40 | 5.496.950 | 5.485.696 | 4.049 | 1.419 | 5.500.999 | Parcial |
| 30 | Sprint 4 | Revisão | 09/12 14:10:26 | Medium | JOB-401 | 00:01:45 | — | 480.422 | 454.016 | 3.188 | 229 | 483.610 | Concluído |
| 31 | Sprint 4 | Implementação | 09/12 14:16:47 | Medium | JOB-401 | 00:08:24 | — | 4.288.724 | 4.230.528 | 15.541 | 5.463 | 4.304.265 | Concluído |
| 32 | Sprint 4 | Revisão | 09/12 14:29:32 | Medium | JOB-401 | 00:03:22 | — | 2.330.050 | 2.314.880 | 3.752 | 466 | 2.333.802 | Concluído |
| 33 | Sprint 5 | Implementação | 09/12 14:39:48 | Medium | SEED-501 | 00:07:55 | — | 4.323.238 | 4.288.128 | 18.073 | 7.500 | 4.341.311 | Concluído |
| 34 | Sprint 5 | Implementação | 09/12 15:14:09 | Medium | DEL-501 | 00:06:40 | — | 5.853.925 | 5.823.744 | 9.780 | 3.494 | 5.863.705 | Concluído |
| 35 | Sprint 5 | Revisão | 09/12 15:21:50 | Medium | DEL-501 | 00:04:19 | — | 4.136.129 | 4.120.448 | 5.461 | 2.020 | 4.141.590 | Concluído |
| 36 | Sprint 6 | Implementação | 09/12 15:26:42 | Medium | UI-601 | 00:25:28 | — | 19.743.285 | 19.533.312 | 53.173 | 12.435 | 19.796.458 | Concluído |
| 37 | Sprint 6 | Correção | 09/12 16:38:13 | Medium | UI-601 | n/d | 00:07:38 | 7.639.836 | 7.619.328 | 8.715 | 3.627 | 7.648.551 | Parcial |
| 38 | Sprint 6 | Correção | 09/12 16:48:12 | Medium | UI-601 | n/d | 00:04:35 | 2.970.025 | 2.953.600 | 6.310 | 1.540 | 2.976.335 | Parcial |
| 39 | Sprint 6 | Correção | 09/12 16:54:44 | Medium | UI-601 | n/d | 00:05:07 | 4.367.032 | 4.349.824 | 7.384 | 2.176 | 4.374.416 | Parcial |
| 40 | Sprint 6 | Correção | 09/12 17:00:44 | Medium | UI-601 | n/d | 00:02:20 | 3.047.551 | 2.749.440 | 3.245 | 693 | 3.050.796 | Parcial |
| 41 | Sprint 6 | Revisão | 09/12 17:04:03 | Medium | UI-601 | n/d | 00:04:09 | 4.133.251 | 4.119.168 | 6.704 | 3.387 | 4.139.955 | Parcial |
