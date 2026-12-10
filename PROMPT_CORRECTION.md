Leia o AGENTS.md e o relatório de auditoria técnica e de segurança gerado na etapa anterior.

A auditoria está aprovada para execução das correções dos problemas confirmados.

## Objetivo

Corrigir os problemas identificados durante a auditoria, garantindo segurança, qualidade técnica, boas práticas, integridade dos dados e conformidade com as especificações do ReservaFlow.

## Execução

- Organize as correções por severidade: critical, high, medium e low.
- Respeite as dependências entre as correções.
- Priorize vulnerabilidades, falhas de autorização, integridade dos dados, regras de negócio e bugs funcionais.
- Corrija a causa raiz dos problemas, evitando soluções paliativas.
- Reutilize as Skills, os componentes, a arquitetura e o Harness existentes.
- Execute testes direcionados após cada correção.
- Adicione testes de regressão para os problemas corrigidos quando necessário.
- Realize commits incrementais seguindo Conventional Commits.
- Atualize o relatório da auditoria com o status de cada problema, arquivos modificados, correções realizadas e evidências das validações.

## Restrições

- Não execute novamente toda a auditoria.
- Não reimplemente funcionalidades que já estão corretas.
- Não realize refatorações desnecessárias.
- Não altere regras de negócio ou contratos da API sem autorização.
- Não modifique os critérios de aceitação originais.
- Não implemente sugestões opcionais que não representem problemas concretos.
- Não realize alterações estéticas ou redesign das interfaces, pois essa atividade será executada separadamente.
- Não marque problemas como corrigidos sem evidências.
- Preserve as funcionalidades existentes e evite regressões.
- Controle o consumo de tokens, consultando somente os arquivos e as Skills relevantes para cada correção.

## Validação final

Após concluir as correções:

- Execute o Harness completo com `make validate`.
- Confirme que as vulnerabilidades e falhas corrigidas não são mais reproduzíveis.
- Verifique se todas as correções foram devidamente versionadas.
- Atualize o relatório da auditoria.
- Apresente a quantidade de problemas corrigidos, pendentes e bloqueados por severidade.
- Informe eventuais riscos remanescentes e suas justificativas.

Aguarde minha revisão e aprovação antes de realizar o merge com a main.

Não inicie o refinamento visual nesta sessão.