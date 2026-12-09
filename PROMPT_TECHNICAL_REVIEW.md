Atue como um engenheiro de software sênior, arquiteto de software e especialista em segurança de aplicações.

Realize uma auditoria técnica independente do ReservaFlow.

Leia o AGENTS.md, SYSTEM.md, SPECIFICATION.md, planejamento aprovado, arquivos JSON das sprints concluídas e Skills relevantes.

Analise a implementação efetiva do projeto, sem considerar uma task correta apenas porque seu status ou review está aprovado.

## Escopo da auditoria

### 1. Requisitos e critérios de aceitação

- Verifique todas as tasks das Sprints 1 a 5.
- Compare os critérios de aceitação com a implementação efetiva.
- Identifique funcionalidades incompletas, incorretas ou ausentes.
- Verifique regras de negócio, casos extremos e regressões.

### 2. Segurança

Analise os riscos relevantes do OWASP Top 10 e, especificamente:

- Autenticação e autorização.
- RBAC e escalada de privilégios.
- IDOR e acesso indevido a registros de terceiros.
- JWT, refresh tokens, expiração, rotação e revogação de sessões.
- Armazenamento e validação de senhas.
- Recuperação e redefinição de senha.
- SQL Injection, XSS, CSRF e CORS.
- Rate limiting.
- Exposição de credenciais e informações sensíveis.
- Validação de entradas.
- Dependências com vulnerabilidades conhecidas.
- Configurações inseguras de produção.

### 3. Backend e arquitetura

- Conformidade com Clean Architecture, arquitetura hexagonal e organização modular definidas no projeto.
- Separação de responsabilidades.
- Acoplamento e duplicação de código.
- Tratamento de exceções.
- Gerenciamento de transações.
- Concorrência, condições de corrida e integridade das reservas.
- Migrations, constraints, índices e consultas ao PostgreSQL.
- Possíveis consultas N+1.
- Idempotência do scheduler e dos seeds.

### 4. Frontend

- Organização Feature-Based.
- Reutilização de componentes.
- Boas práticas de React e TypeScript.
- Gerenciamento de estado e cache.
- TanStack Query e invalidação de consultas.
- Tratamento de erros e renovação de sessões.
- Renderizações e requisições desnecessárias.
- Acessibilidade e responsividade.
- Comportamentos inconsistentes nas jornadas dos usuários.

Não realize uma reformulação estética nesta etapa.

### 5. Qualidade e testes

- Cobertura dos cenários críticos.
- Qualidade e efetividade dos testes existentes.
- Ausência de testes importantes.
- Funcionamento do Harness.
- Docker, CI/CD e configuração do ambiente.
- Documentação e reprodutibilidade.

Execute as validações existentes e testes adicionais seguros quando necessários para confirmar os problemas encontrados.

## Relatório

Registre os resultados em `.AI/reviews/TECHNICAL_REVIEW.md`.

Para cada problema identificado, informe:

- Identificador.
- Categoria.
- Severidade: critical, high, medium ou low.
- Arquivo e linhas relacionadas.
- Evidência concreta.
- Descrição do problema.
- Impacto.
- Correção recomendada.
- Critérios de aceitação da correção.
- Testes necessários.

Diferencie problemas confirmados, riscos potenciais e sugestões opcionais.

Apresente um resumo quantitativo dos problemas por severidade e uma ordem recomendada de correção.

## Restrições

- Nesta etapa, realize somente a auditoria e produza o relatório.
- Não altere o código-fonte.
- Não altere os critérios de aceitação ou aprovações existentes.
- Não exponha credenciais.
- Não execute testes destrutivos.
- Não invente vulnerabilidades ou resultados.
- Evite recomendações de refatoração sem benefício concreto.
- Reutilize o Harness e as Skills existentes.
- Controle o consumo de tokens, evitando análises repetitivas e leituras desnecessárias.

Ao finalizar, apresente o resumo da auditoria e aguarde minha aprovação antes de realizar correções.