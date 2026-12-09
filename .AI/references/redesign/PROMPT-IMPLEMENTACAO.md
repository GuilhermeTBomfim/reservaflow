# ReservaFlow — execução do redesign UI/UX

Atue como engenheiro frontend sênior e implemente o redesign completo do ReservaFlow com base no `prototipo.html` e nas imagens da pasta `telas/`. O protótipo é uma referência visual navegável, não uma aplicação de produção. O código existente é a fonte de verdade para regras, permissões, dados e contratos. Não crie uma aplicação paralela, não copie mocks para produção e não introduza funcionalidades fora do escopo. Leia AGENTS.md, documentação, estrutura, rotas, testes, componentes e convenções antes de editar. Trabalhe na branch/sprint indicada pelo fluxo do projeto, atualize os registros conforme AGENTS.md e não faça merge nem marque review como aprovado sem aprovação explícita do usuário.

## 1. Escopo e decisões visuais

Reproduza a referência visual, incluindo a sidebar escura, conteúdo cinza-azulado, superfícies brancas, ícones lineares, ações índigo e estados semânticos. Não reinvente o layout, não faça dark mode, não adicione notificações, analytics, filtros, exportações, relatórios ou permissões que não existem. O primeiro print de outro sistema serve apenas como referência, não como requisito de funcionalidades.

- Preserve backend, contratos HTTP, autenticação, autorização, RBAC, persistência, validações, disponibilidade, conflitos, limites e regras de cancelamento/reagendamento. Mudanças de rota exclusivamente para UI são permitidas se mantiverem links e guards adequados.
- Preserve todos os campos, obrigatoriedades e valores aceitos atuais. Valores dos prints são exemplos; não fixe durações, intervalos, datas, métricas, usuários ou opções do protótipo.
- Use a stack, bibliotecas e organização existentes. Reaproveite componentes e tokens; não adicione dependências sem necessidade comprovada.
- Dados pessoais nos mocks são ilustrativos; não introduza dados fictícios no sistema real. A foto incorporada é referência, use a imagem retornada pela API.
- O seletor flutuante “Protótipo” serve exclusivamente à navegação da demonstração. NÃO o implemente. Mensagens simuladas e controles não conectados também não devem ser copiados.

## 2. Design system obrigatório

| Token | Valor |
|---|---|
| primary | #4F46E5 |
| primary-hover | #4338CA |
| primary-soft | #EEF2FF |
| sidebar | #111827 |
| sidebar-hover | #1E293B |
| sidebar-text | #CBD5E1 |
| sidebar-active | #4F46E5 / texto #FFFFFF |
| background | #F1F5F9 |
| surface | #FFFFFF |
| surface-muted | #F8FAFC |
| border | #E2E8F0 |
| control-border | #CBD5E1 |
| text | #0F172A |
| muted | #475569 |
| subtle | #64748B |
| success-text / bg | #166534 / #DCFCE7 |
| danger-text / bg | #B91C1C / #FEE2E2 |
| warning-text / bg | #92400E / #FEF3C7 |
| info-text / bg | #1D4ED8 / #DBEAFE |

Tipografia: Inter se disponível localmente, fallback system-ui. Título 30px/36px peso 700; seção 18px/27px peso 600; texto 14px/21px; labels 13px/19px peso 600; auxiliares e badges 12px/18px. Escala de espaço 4, 8, 12, 16, 20, 24, 30, 32px. Sidebar 236px aberta, 76px recolhida, header 64px, conteúdo padding 30px desktop, 22px tablet, 16px mobile. Cards raio 14px, padding 20–22px, borda 1px e sombra 0 2px 5px rgba(15,23,42,.03). Inputs 44px, raio 9px, botões 40px (44px quando necessário), modal raio 16px. Focus visível 3px índigo claro. Evite sombras pesadas e gradientes extravagantes. Use ícones lineares da biblioteca já adotada.

Padronize badges: Reservada = #3730A3/#EEF2FF; Concluída = #166534/#DCFCE7; Cancelada = #475569/#F1F5F9; Ativo/Ativa = sucesso; Inativo/Inativa = neutro. Texto sempre presente, não apenas cor.

## 3. Navegação e estrutura

- Collaborator: Meu painel, Catálogo de recursos, Minhas reservas. Rodapé: Minha conta, Sair (último).
- Administrator: Área administrativa, Colaboradores, Categorias, Recursos, Reservas. Rodapé: Minha conta, Sair.
- Master: mesma estrutura administrativa, com Administradores entre Área administrativa e Colaboradores, conforme as permissões já existentes. Não criar acesso para perfis sem autorização.
- Login bem-sucedido: Collaborator → Meu painel; Administrator e Master → Área administrativa. Preservar eventuais redirecionamentos necessários de segurança, como troca de senha exigida, se existirem. Guardas de autorização permanecem.
- Remover role e botão Sair do perfil, bem como atalho redundante da área administrativa no perfil. Não remover a role dos dados/autorizações. A saída continua utilizando o mecanismo real existente.
- Header: controle de sidebar, breadcrumb contextual e nome/avatar de iniciais. Sem notificações ou menus fictícios. Sidebar móvel em sobreposição com fechamento por navegação e teclado. Não duplicar links “Voltar para área administrativa” em listagens raiz; usar breadcrumb e menu. Em detalhes, voltar para a listagem.

## 4. Implementação por tela (referência visual obrigatória)

| Tela | Como implementar |
|---|---|
| Login | AuthLayout duas colunas: painel institucional escuro 43%, formulário 57%; e-mail, senha, visibilidade de senha, link recuperar, Entrar e Criar conta. Mobile só formulário com marca visível. |
| Criar conta | Mesmo AuthLayout. Nome/sobrenome 2 colunas, e-mail e senha largura total, ajuda de no mínimo 8 caracteres conforme regra existente, CTA e link Entrar. Não adicionar campos ou alterar cadastro. |
| Recuperar senha | Mesmo AuthLayout, e-mail, enviar link e voltar. Feedback sem revelar existência de conta; preservar resposta da API. Se houver redefinição de senha, aplicar o mesmo layout sem modificar o contrato. |
| Meu painel | 3 métricas atuais, botão Nova reserva, próxima reserva com bloco de data e status, lista recente com status e acesso ao histórico. Não inventar indicadores. |
| Minha conta | Identificação com iniciais, nome/e-mail; card de edição com dados e subseção Segurança. Manter um único submit para os campos existentes. Nova senha opcional conforme comportamento atual. Sem role ou Sair. |
| Catálogo | Card de filtros compacto: nome/categoria, data/horário/duração, ações limpar/aplicar, instrução da regra existente. Resultados em grid responsivo, cards 16:9 com imagem, categoria, nome, localização, capacidade e Ver horários. |
| Detalhe do recurso | Grid 40/60 aproximado: card de recurso e política à esquerda; formulário de reserva à direita. Data/duração alinhadas, grade de horários disponíveis, finalidade, resumo do horário selecionado, botão Reservar. |
| Minhas reservas | Tabela com recurso, data e horário em duas linhas, finalidade e status; navegação para detalhe de todas as reservas existentes. Não restringir acesso ao histórico. |
| Detalhe da reserva | Card de informações, status, período e finalidade, card de ações. Reagendar e cancelar apenas quando permitidos. Para status encerrados, esconder ações conforme regra atual. |
| Reagendar | Página dedicada dentro da navegação de Minhas reservas. À esquerda resumo atual; à direita nova data, duração e horários disponíveis, comparação atual/novo e botão Confirmar reagendamento. Sem formulário solto abaixo da página. Usar o fluxo de atualização existente; não cancelar/criar uma reserva manualmente como substituição. |
| Área administrativa | Quatro métricas existentes; gráfico dos sete dias e próximas reservas; atalhos para áreas permitidas. Master inclui Administradores. Nenhuma métrica nova. |
| Colaboradores | PageHeader + CTA, toolbar busca/status/aplicar, tabela nome com iniciais, e-mail, badge e ações editar/desativar (ou reativar quando já existente). |
| Administradores | Mesmo padrão de colaboradores; somente para quem já possui acesso. |
| Novo/editar colaborador e administrador | Modal 500px, cabeçalho, formulário nome/sobrenome 2 colunas, e-mail total, senha inicial total apenas na criação; helper e rodapé fixo. |
| Categorias | Toolbar busca/status/aplicar, nome com ícone, status e ações. Modal compacto de nome para criação/edição. |
| Recursos | Toolbar busca/categoria/status/aplicar, imagem em miniatura, nome/localização, categoria, capacidade, status e ações. |
| Novo/editar recurso | Página dedicada (decisão visual), cards Dados do recurso, Política de reserva, Horários semanais. Upload com preview, formatos JPEG/PNG/WebP e até 4 MB conforme UI atual. Imagem obrigatória na criação, opcional na edição conforme regra atual. Manter valores e opções reais da política. |
| Horários semanais | Linha compacta por dia com seleção e campos de início/fim alinhados; campos não selecionados desabilitados visualmente. Manter aplicação em lote aos dias selecionados e edição independente por dia. Um único submit final, sem salvamento parcial. |
| Reservas admin | Seletor de histórico por colaborador; empty state instrutivo sem seleção; tabela quando selecionado; botão Nova reserva. |
| Nova reserva admin | Modal amplo até 760px, colaborador/recurso, data/duração, horários disponíveis, finalidade. Antes da seleção mostrar instrução, após carregar mostrar slots. CTA só habilitado quando válido; conferir a regra real no código. |
| Confirmações destrutivas | Modal compacto com ícone de alerta, nome/recurso e período quando aplicável, consequência real, Voltar/Cancelar e confirmação vermelha. Reativação, se já existir, usa estilo não destrutivo. |

## 5. Formulários, datas e estados

- FormField com label acima, input, helper/erro abaixo. Alinhar grids pelo topo (`align-items: start`), nunca centralizar verticalmente os controles quando um helper crescer. Labels 19px, gap 6px, input 44px. Reservar área auxiliar onde necessário, sem criar espaço vazio desproporcional. Inputs/selects/data/hora visualmente iguais. Textarea com mínimo 90px.
- Exibir datas dd/MM/yyyy, horários 24h HH:mm e fuso America/Bahia; utilizar controles acessíveis e manter o formato do payload/API inalterado. Não depender da localidade do navegador para a apresentação. Não alterar conversão de timezone e testes de conflito. Validação deve ser explícita e próxima ao campo.
- TimeSlot: estados disponível, hover, selecionado (borda índigo + check + aria-pressed), desabilitado quando apropriado. Renderizar somente horários válidos retornados pela lógica real; não inventar indisponibilidades. Ao alterar data/duração/recurso invalidar seleção antiga conforme lógica real, atualizar disponibilidade e tratar erro/conflito.
- Botões com estados default/hover/focus/disabled/loading. Bloquear submissão duplicada, respeitar a lógica real. Mostrar sucesso/erro com mecanismo já existente. Empty states, carregamento e falhas sem deslocamento abrupto de layout.
- Dialog: título e descrição associados, foco inicial, foco contido, retorno de foco ao disparador, Escape quando seguro, corpo rolável e footer sempre visível. Não descartar alterações sem comportamento definido. As ações destrutivas só ocorrem após confirmar.
- Responsivo: validar 1440, 1301, 1024, 768 e 390px; métricas 4/2/1 conforme espaço; catálogo 3/2/1; formulário 2/1; tabelas com scroll dentro do container; nada de overflow global. Alvos interativos acessíveis (preferência 44px), contraste WCAG AA, labels reais e navegação por teclado.

## 6. Componentes reutilizáveis

AppShell, Sidebar, Header, Breadcrumb, PageHeader, AuthLayout, Button, IconButton, Card, MetricCard, ResourceCard, ReservationSummary, FormField, TextInput, PasswordInput, Select, DateField, TimeField, Textarea, FormGrid, StatusBadge, DataTable, FilterToolbar, EmptyState, LoadingState, ErrorState, Dialog, ConfirmationDialog, TimeSlotGrid, WeeklyScheduleEditor, ImageUpload. Reutilize equivalentes do projeto; não crie duplicatas nem acople componentes a mocks.

## 7. Ordem e checklist de execução

- [ ] Inspecionar AGENTS.md, rotas, componentes, roles, lógica e testes; registrar estado inicial e arquivos afetados.
- [ ] Definir tokens globais e componentes base, incluindo variantes de botões e forms; executar verificações.
- [ ] Implementar AppShell/sidebar/header e redirecionamentos por perfil, preservando guards; verificar os três perfis.
- [ ] Implementar AuthLayout, login, cadastro e recuperação; validar fluxo real.
- [ ] Implementar Meu painel, Minha conta, catálogo, detalhe recurso, minhas reservas, detalhe e reagendamento; testar reserva/cancelamento/reagendamento.
- [ ] Implementar dashboard admin, listagens de colaboradores/administradores/categorias/recursos/reservas e filtros reais.
- [ ] Implementar modais e página de recurso, upload e editor semanal; testar obrigatoriedades, limites, opções e horários em lote.
- [ ] Implementar estados de erro, loading, vazio, responsividade e acessibilidade.
- [ ] Executar os comandos reais de lint, typecheck, testes e build do projeto; testar flows E2E/integração já existentes, incluir testes de regressão se necessário.
- [ ] Comparar visualmente cada tela com o PNG correspondente e o protótipo; gerar prints desktop/mobile; corrigir divergências sem alterar regras.
- [ ] Reportar alterações, arquivos, verificações executadas e seus resultados reais, divergências justificadas, itens não cobertos e pendências. Não declarar aprovação/review por conta própria.

## 8. Critérios de aceite

1. Todos os fluxos e campos anteriores continuam disponíveis aos perfis autorizados e com validação equivalente.
2. Sidebar e redirecionamento estão conforme seção 3, inclusive logout e ausência de role no perfil.
3. Reagendamento tem contexto, seleção e confirmação visual em página dedicada. Não altera regras e não perde a reserva original ao apenas abrir a tela.
4. Novo/editar recurso não usa modal com rolagem extensa; horários semanais, imagem e política continuam editáveis e enviados em uma operação equivalente à atual.
5. Inputs de data, duração e campos vizinhos estão alinhados mesmo com ajuda ou erro; datas e horas em pt-BR/24h.
6. Layout fiel à referência, sem controles de demonstração, sem dados fixos e sem mudanças de backend desnecessárias. Em divergências entre protótipo e comportamento real, preserve o comportamento real e informe.
7. Sem regressões identificadas nos testes executados. Reportar qualquer teste não executado ou falho.

Implemente por etapas, em vez de reescrever tudo de uma vez. Não pare para decidir o design quando ele já estiver especificado. Use as referências de imagem como guia de composição, e o protótipo como guia de espaçamento, estilo e navegação. Não trate o protótipo como fonte de regras de negócio.
