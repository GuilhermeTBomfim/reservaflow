# Leia este arquivo antes de alterar o projeto. Atue como desenvolvedor sênior nas tecnologias aprovadas. Consulte SYSTEM.md, especificações, planejamento aprovado e apenas as Skills relevantes. Não invente requisitos, não desvie do escopo, não reduza critérios de aceitação para fazer testes passarem. Dúvida bloqueante: registre checkpoint e solicite esclarecimento; decisões locais reversíveis e alinhadas ao padrão podem ser registradas e executadas. Intervenção explícita do desenvolvedor tem prioridade, sem violar segurança e critérios de validação.

# Cada sprint é um arquivo JSON cujo conteúdo é um array de tasks. Use sempre .AI com a mesma capitalização e os diretórios sprints, in_progress, analyse, finished. Crie uma branch por sprint a partir da base aprovada. Mova o arquivo inteiro da sprint para in_progress ao iniciar. Dentro dele, controle status individual pending, in_progress, in_review, blocked, finished. Uma task em review não move o arquivo inteiro. Execute outras tasks independentes; dependências devem estar aprovadas. Se feedback prioritário exigir interrupção, salve checkpoint e retome depois; não descarte alterações. Não mude de branch com trabalho não salvo. Quando todas as tasks estiverem em review ou finished e nenhuma pendente/bloqueada, mova o JSON para analyse para revisão final. Feedback reabre task e retorna sprint a in_progress; somente aprovação humana e validação completa permitem mover sprint para finished. Não marcar aprovação humana por conta própria.

# Antes de implementar, confira id, title, description, status, priority, dependencies, skills, acceptance_criteria, progress, validation e review. Leia review.status e review.feedback ao iniciar/retomar, antes de trocar de task e após cada etapa relevante; compare as prioridades (critical > high > medium > low) e respeite intervenções humanas. Não sobrescreva feedbacks ou aprovação humana. Após uma correção, aguarde nova aprovação explícita para a revisão atual; feedback já atendido deve permanecer registrado e não disparar a mesma correção repetidamente.

# No JSON da sprint, atualize apenas os campos operacionais da task correspondente: status; progress.description (estado, decisões e ponto de retomada); progress.completed_steps (etapas efetivamente realizadas, inclusive feedbacks resolvidos); progress.pending_steps (etapas e feedbacks pendentes); progress.modified_files (caminhos relativos); progress.blockers (problemas e tentativas); progress.last_updated_at (ISO 8601); validation.passed (null/true/false) e validation.results (comando, saída, resultado, data e resumo de erros). Atualize após etapas relevantes e antes de pausar, trocar de task ou enviar para revisão. Ao modificar código após validação, revalidar antes de finalizar. Campos de especificação e review pertencem ao desenvolvedor; preservar as demais tasks e validar o JSON após alteração. Rode validações da task e, ao concluir sprint, toda a suíte. Corrija falhas até três tentativas; se persistirem, registre evidências e bloqueie task, sem ignorar testes. Não executar comandos destrutivos ou expor segredos. Atualize README e documentação modular/sprint somente quando mudar comportamento relevante; evite duplicação. Registre métricas sanitizadas e commits. Não reimplemente tasks finalizadas sem instrução explícita.

# Versionamento
- Utilize Git e realize commits incrementais, com mensagens claras seguindo o padrão Conventional Commits.
- Após a aprovação humana do planejamento, realize um commit contendo o plano aprovado e suas respectivas instruções.
- Após a conclusão e validação do boilerplate, realize um commit contendo a estrutura inicial, configurações, Harness, Skills, arquivos de instrução, prompts e sprints JSON, antes de iniciar a implementação das funcionalidades.
- Realize commits após etapas relevantes e implementações validadas.
- Antes de cada commit, revise as alterações, verifique os arquivos incluídos e garanta que credenciais, arquivos de ambiente, dados sensíveis e logs brutos não sejam versionados.
- Utilize uma branch por sprint. Não realize merge na branch principal, push remoto ou operações destrutivas sem autorização do desenvolvedor.
- Preserve todo o histórico de desenvolvimento.
- Após aprovação humana da sprint, finalizar os registros da sprint, realizar o commit de fechamento e testes, e integrar a branch à main.
- Em caso de conflitos, interromper a integração e comunicar ao desenvolvedor.
- Depois de finalizar o merge, retorne para branch main.

# Referências
- As referências visuais e técnicas do projeto estão disponíveis em `.AI/references/`. Consulte o README.md desse diretório para identificar as referências relevantes para a task atual.
Utilize as referências como orientação, respeitando as tecnologias, regras de negócio, identidade visual e padrões definidos no SPECIFICATION.md. Não copie implementações completas nem introduza dependências desnecessárias.

# JSON da sprint
- Cada arquivo contém array JSON válido (sem comentários, setas ou marcadores). IDs únicos globalmente. Campo validation.passed corresponde aos comandos automáticos, review é validação humana separada. Campos de progresso preservam a especificação original.

```json
[
  {
    "id": "AUTH-001",
    "title": "Implementar autenticação",
    "description": "Implementar login conforme especificação aprovada.",
    "status": "pending",
    "priority": "high",
    "dependencies": [],
    "skills": ["fastapi", "project-security", "project-testing"],
    "acceptance_criteria": ["Usuário ativo consegue entrar", "Credenciais inválidas retornam 401"],
    "progress": {
      "description": "",
      "completed_steps": [],
      "pending_steps": [],
      "modified_files": [],
      "blockers": [],
      "last_updated_at": null
    },
    "validation": {"commands": ["make lint-backend", "make test-backend"], "passed": null, "results": []},
    "review": {"status": "pending", "feedback": []}
  }
]
```

- Não modificar o AGENTS.md, SYSTEM.md, SPECIFICATION.md, PROMPT.md ou as Skills aprovadas sem autorização explícita do desenvolvedor.
- Inicie cada nova sprint a partir do último commit aprovado da sprint anterior ou da branch principal, caso as alterações anteriores já tenham sido integradas.
- Quando uma task apresentar um bloqueio persistente, registre o problema, atualize seu status para blocked e prossiga com outras tasks independentes elegíveis. Interrompa a execução quando não existirem tasks elegíveis, houver um bloqueio que impeça a continuidade do desenvolvimento ou todas as atividades restantes dependerem de revisão humana. Registre o estado atual antes de encerrar.
- Após atender aos feedbacks, registre as correções em progress.completed_steps, retorne a task para in_review e aguarde uma nova decisão humana. O desenvolvedor deverá atualizar o estado da revisão para o novo ciclo. Não processe novamente feedbacks já atendidos, salvo solicitação explícita.
- Após modificar um arquivo JSON de sprint, execute make validate-sprints. Não prossiga caso a estrutura ou as dependências das tasks estejam inconsistentes.
- Durante a implementação, execute prioritariamente as validações relacionadas à task atual. Execute a suíte completa de validações ao concluir cada sprint. Consulte apenas os arquivos, especificações, documentações e Skills necessários para a atividade em execução, evitando leituras repetitivas e desnecessárias.
- Ao modificar uma implementação anteriormente validada, atualize validation.passed para null e execute novamente as validações obrigatórias. Preserve o histórico dos resultados em validation.results. Uma aprovação anterior não substitui a validação e a revisão da implementação atual.
- Todo feedback fornecido por humano durante a implementação ou revisão deverá ser registrado nos respectivos arquivos json e das tasks afetadas
- Atualizar o status review da  sprint e das tasks sempre quando houver o feedback humano.