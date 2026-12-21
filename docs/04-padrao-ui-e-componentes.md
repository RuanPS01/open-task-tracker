# 4. Padrão de interface e componentes

> Antes de criar um componente, procure aqui. Criou, renomeou ou removeu um item desta
> lista? Atualize este documento no mesmo commit.

## 4.1 Anatomia de uma página

Toda tela interna segue a mesma estrutura do Toggl Track:

```
+---------------------------------------------------------------+
| Barra lateral | PageHeader: "Tarefas · Lista"    [Ação ciano]  |
| (Sidebar)     |------------------------------------------------|
|               | Toolbar: [Minhas tarefas] [Filtros] [Agrupar]  |
|               |          ...espaço...   [Quadro|Lista] [busca] |
|               |------------------------------------------------|
|               | Corpo com rolagem própria                      |
+---------------------------------------------------------------+
```

- `PageHeader` (`layout/PageHeader.tsx`): título, subtítulo depois de um ponto médio,
  ações à direita. A ação principal é um `Button variant="primary"` com ícone de `+`.
- `Toolbar` (`components/ui/Toolbar.tsx`): uma linha só de controles, com borda inferior.
  Filtros ficam **sempre** numa linha acima do conteúdo que eles afetam, nunca dentro de
  um cartão.
- Corpo: o próprio componente da página define `flex: 1; overflow: auto`.

Telas com interação de arrastar (Cronômetro, Gantt, Linha do tempo, Quadro) usam eventos
de ponteiro próprios, com limiar de 3 a 4 px para separar clique de arraste. Nunca use o
arrastar nativo do HTML (`draggable`): ele não rola áreas com rolagem própria, não desenha
o destino e não funciona no toque.

### Celular (até 760 px)

O limite é um só: `@media (max-width: 760px)` no CSS e `useIsMobile()` (`lib/hooks.ts`,
constante `MOBILE_MEDIA`) no código. Toda tela nova precisa funcionar nessa largura,
sem rolagem horizontal da página.

```
+------------------------------+
| PageHeader (título e ações)  |
|------------------------------|
| Toolbar (uma linha que rola) |
|------------------------------|
| Corpo                        |
|------------------------------|
| Cronômetro rodando           |
| [Cron.][Tarefas][Proj.][Rel.][Menu] |
+------------------------------+
```

- Navegação: `MobileNav` (barra inferior) e a `Sidebar` inteira numa gaveta (botão Menu).
- `Toolbar`: não quebra linha; rola na horizontal.
- `PageHeader`: título com reticências; ação secundária pode virar só ícone com
  `Button mobileIconOnly` (o texto vira `aria-label` e dica).
- `Modal` ocupa a largura da tela; a janela da tarefa ocupa a tela quase inteira, numa
  coluna só.
- Listas em grade (tarefas, lista do cronômetro) usam `grid-template-areas` para virar
  duas linhas: o nome em cima e os detalhes embaixo.
- Tabelas: colunas secundárias recebem a classe `mobileHidden` (somem) e a informação vai
  para uma linha `mobileOnly` embaixo do nome (projetos, membros, clientes, tags,
  relatório detalhado). Tabelas largas por natureza (planilha, semanal) rolam dentro da
  própria área.
- Gráficos de tempo: o Gantt mostra só a coluna do nome (150 px) e a Linha do tempo usa
  a coluna das pessoas com 140 px; o calendário do cronômetro mostra um dia por vez.
- Toque: o dedo rola o calendário do cronômetro (arrastar para criar e mover fica para
  mouse e caneta) e um toque abre o apontamento. No Quadro o dedo rola o quadro e as
  colunas; pressão longa (250 ms) num cartão começa o arraste. Nada pode depender de
  passar o mouse: o que aparece no `:hover` fica sempre visível no celular (botão de
  iniciar cronômetro das linhas, botão de acrescentar subtarefa do cartão).
- Quadro: colunas com 84% da largura da tela, lado a lado, rolando na horizontal.
- Margens laterais de 8 a 12 px e `env(safe-area-inset-*)` onde a tela encosta nas bordas
  do aparelho (barra inferior, login, rodapé dos modais).

## 4.2 Padrões de interação

| Padrão | Como fazer | Exemplo |
|---|---|---|
| Ação principal da página | `Button variant="primary"` no `PageHeader` | "Adicionar tarefa" |
| Filtro, agrupar, ordenar | `ChipButton` dentro de `Menu` ou `Popover` | "Agrupar por: Data" |
| Alternar visão | `Segmented` | Calendário, Lista, Planilha |
| Criar ou editar item rico | `Modal` centralizado; com layout próprio (cabeçalho, colunas e rodapé), `Modal bare` | Janela da tarefa, editor de apontamento |
| Confirmar exclusão | `await confirm({ ..., danger: true })` de `useConfirm` | Excluir projeto |
| Confirmar exclusão que apaga dados de todas as pessoas | `Modal` com o nome digitado para liberar o botão `danger` | Excluir workspace (`DeleteWorkspaceSection`) |
| Avisar resultado | `toast.success()`; erros de mutação já viram aviso sozinhos | "Tarefa criada" |
| Aviso que espera a pessoa | `toast.persistent(texto, { label, onClick })`, sem sumir sozinho | "Nova versão disponível" |
| Tela sem dados | `EmptyState` com ilustração, título, texto e ação | Tarefas vazias |
| Carregando | `LoadingBlock` na primeira carga; esmaecer na recarga | Relatórios |
| Edição na própria linha | Campo que grava ao sair (blur) ou Enter, Esc cancela | Descrição na Lista do cronômetro |
| Salvamento | Janela da tarefa trabalha num rascunho, nova ou existente: "Criar tarefa" ou "Salvar" (Ctrl+Enter) grava. Na existente a barra do rodapé mostra "Tudo salvo" ou "Alterações não salvas" com Descartar; fechar ou abrir outra tarefa com alterações pendentes faz a barra perguntar (Continuar editando, Descartar, Salvar) em vez de abrir outro diálogo. Listas de outros registros (subtarefas, dependências, apontamentos e intervalos de tempo) e ações rápidas (concluir no cabeçalho, cronômetro) gravam na hora | Janela da tarefa |
| Arrastar para ordenar | Eventos de ponteiro com cartão fantasma seguindo o ponteiro, espaço reservado no destino e rolagem automática nos dois eixos perto das bordas (`useBoardDrag`); Esc cancela; destino que recusa fica com borda vermelha; Alt + setas faz o mesmo pelo teclado | Cartões do Quadro |
| Criar no lugar | Botão no pé da lista abre um campo; Enter cria e mantém aberto para a próxima, Esc fecha, botão de expandir leva o texto para a janela da tarefa | "Adicionar tarefa" nas colunas do Quadro |

Atalhos globais (`layout/AppShell.tsx`): `S` inicia ou para o cronômetro, `N` nova
tarefa, `Ctrl K` busca rápida, `T` vai para o Cronômetro, `?` mostra os atalhos.
Atalhos não disparam com o foco num campo de texto. Atalhos locais: `Ctrl Enter` (ou
`Ctrl S`) salva a tarefa aberta na janela, inclusive com o foco num campo; `Alt` + setas
move o cartão em foco no Quadro. Os dois aparecem na lista do `?`.

## 4.3 Inventário: kit de interface (`apps/web/src/components/ui`)

| Componente | Arquivo | Para que serve |
|---|---|---|
| `Button`, `IconButton` | `Button.tsx` | Botões (primary, secondary, ghost, subtle, danger; sm, md, lg). `IconButton` exige `label` (vira `aria-label` e dica nativa). `mobileIconOnly` mostra só o ícone no celular |
| `Popover` | `Popover.tsx` | Base de todo conteúdo flutuante: posiciona, fecha com Esc e clique fora, devolve o foco |
| `Menu`, `MenuList` | `Menu.tsx` | Menu suspenso com itens, títulos, separadores e marca de selecionado |
| `Modal` | `Modal.tsx` | Diálogo central com fundo escurecido e foco preso. `bare` tira o cabeçalho, o corpo e o rodapé próprios (o conteúdo monta o layout e a largura vem do `className`); `initialFocus` escolhe o que recebe o foco (-1 para nenhum) |
| `ConfirmProvider`, `useConfirm` | `Confirm.tsx` | Confirmação assíncrona |
| `Toaster`, `toast` | `Toast.tsx` | Avisos no rodapé (no celular, acima da barra inferior); `toast` funciona fora do React; `toast.persistent` não some sozinho |
| `Field`, `Input`, `TextArea`, `Select`, `Switch`, `Checkbox` | `Field.tsx` | Controles de formulário com rótulo, dica e erro |
| `Toolbar`, `ToolbarSpacer`, `ToolbarDivider`, `ChipButton`, `Segmented` | `Toolbar.tsx` | Barra de ferramentas no padrão do Toggl |
| `Avatar`, `AvatarStack`, `initials` | `Avatar.tsx` | Iniciais coloridas e pilha de pessoas |
| `ProjectLabel`, `ColorDot` | `ProjectLabel.tsx` | Nome de projeto com bolinha de cor (e tarefa, cliente) |
| `Calendar` | `Calendar.tsx` | Mês para escolher data ou intervalo (trabalha com `IsoDate`) |
| `EmptyState`, `Illustration`, `Spinner`, `LoadingBlock` | `EmptyState.tsx` | Telas vazias e carregamento |

## 4.4 Inventário: seletores (`apps/web/src/components/pickers`)

| Componente | Arquivo | Para que serve |
|---|---|---|
| `ProjectTaskPicker` | `ProjectTaskPicker.tsx` | "Projeto ou tarefa": busca, agrupa por cliente, expande as tarefas abertas de cada projeto (o botão com a contagem; o projeto já escolhido abre expandido), cria projeto. `projectsOnly` para escolher só projeto. Combinado nas linhas da Lista e da Planilha do cronômetro; só projeto na janela da tarefa, na barra do cronômetro e no editor de apontamento |
| `TaskPicker` | `TaskPicker.tsx` | "Tarefa": só tarefas abertas (categoria diferente de concluída), na ordem do cronograma (`buildRows` do Gantt) com subtarefas recuadas, ícone de status e entrega. Com projeto escolhido lista só as dele; sem projeto, agrupa por projeto e a escolha leva o projeto junto. `onChange` recebe também a tarefa escolhida. Barra do cronômetro e editor de apontamento |
| `ProgressPicker`, `ProgressPie`, `PROGRESS_STEPS`, `nearestProgressStep` | `ProgressPicker.tsx` | Progresso da tarefa em cinco estados (0, 25, 50, 75 e 100%), cada um com um círculo preenchido na fração; grupo de rádio com setas, Home e End. Valor fora dos cinco marca o estado mais próximo e mostra o número exato. `disabled` com `title` explicando o bloqueio (tarefa-mãe, concluída) |
| `TagPicker` | `TagPicker.tsx` | Seleção múltipla de tags com criação pelo Enter |
| `MemberPicker` | `MemberPicker.tsx` | Seleção de responsáveis (múltipla ou única) |
| `StatusMenu`, `PriorityMenu` | `StatusPriority.tsx` | Menus de status e prioridade. `StatusMenu` recebe o `projectId` da tarefa e lista os padrão, os do workspace e os do projeto; `onCreate` mostra "Novo status" no fim |
| `StatusIcon`, `StatusGlyph`, `PriorityIcon` | `TaskIcons.tsx` | Ícones SVG de status e prioridade. `StatusIcon` com `custom` desenha o ícone e a cor do status customizado; `StatusGlyph` desenha qualquer ícone de status em qualquer cor (seletor de ícone) |
| `useStatusCatalog`, `StatusOptionIcon`, `TaskStatusIcon`, `statusInput` | `TaskStatus.tsx` | Catálogo dos status na web: rótulo traduzido dos padrão, opções de um projeto (`optionsFor`), status de uma tarefa (`forTask`, customizado excluído conta como o padrão), ícone pela tarefa e os valores `{ status, statusId }` para gravar a escolha. Use sempre `TaskStatusIcon` para mostrar o status de uma tarefa |
| `DateRangePicker` | `DateRangePicker.tsx` | Datas de tarefa e período de projeto (intervalo ou data única) |
| `ColorSwatches` | `ColorSwatches.tsx` | Amostras das cores de projeto (`PROJECT_COLORS`) com o nome de cada cor. Cor do projeto e tema de cor do workspace; `withDefault` acrescenta a amostra "Ciano (padrão)", que devolve nulo |
| `TimeInput`, `DurationInput`, `parseClockTime` | `TimeInputs.tsx` | Hora e duração com digitação livre ("930", "1h30") |

Estilos compartilhados dos seletores: `Picker.module.css` (`trigger`, `dashed`,
`placeholder`, `option`, `search`).

## 4.5 Inventário: gráficos, layout, hooks e utilitários

| Item | Arquivo | Para que serve |
|---|---|---|
| `StackedColumns`, `HorizontalBars`, `Donut`, `StackedMeter`, `StatTile`, `Legend`, `niceStep` | `components/charts/Charts.tsx` | Gráficos SVG dos Relatórios e da visão geral do projeto |
| `AppShell` | `layout/AppShell.tsx` | Moldura interna, faixa de aviso do modo local, atalhos, título da aba com cronômetro; no celular, gaveta com a `Sidebar` e a `MobileNav` |
| `MobileNav` | `layout/MobileNav.tsx` | Barra inferior do celular (Cronômetro, Tarefas, Projetos, Relatórios, Menu) com o cronômetro rodando acima |
| `RunningTimerCard` | `layout/Sidebar.tsx` | Cronômetro rodando fora da tela do cronômetro (barra lateral e barra inferior) |
| `DataModeBadge`, `FallbackBanner`, `DataModeNote` | `components/DataModeNotice.tsx` | Selo "Modo local" na barra lateral, faixa de alerta quando o Firebase não respondeu ou falta criar o banco, nota na tela de login (em destaque nesses dois casos) |
| `BootScreen`, `BootError` | `app/BootScreen.tsx` | Abertura antes da camada de dados: "Carregando..." e o erro quando o Firebase é obrigatório e falhou |
| `usePwa`, `registerServiceWorker`, `listenInstallPrompt` | `app/pwa.ts` | PWA: versão nova (`applyUpdate`), convite de instalação (`install`) e se está aberto como app (`standalone`) |
| `Sidebar` | `layout/Sidebar.tsx` | Barra lateral: workspace (com a bolinha da cor de cada um e o modal "Novo workspace" com nome, cor e dados de exemplo), busca, cronômetro rodando, seções, usuário, tema |
| `applyTheme`, `applyAccent` | `app/theme.ts` | Tema escuro ou claro e tema de cor do workspace no `<html>` (`data-theme`, `data-accent`), lembrados para a próxima abertura; os dois atualizam a barra do sistema e o ícone da aba |
| `syncFavicon`, `faviconSvg` | `app/favicon.ts` | Ícone da aba com o desenho do `favicon.svg` nas cores do tema em uso (`--accent`, `--accent-contrast`) |
| `PageHeader`, `PageBody` | `layout/PageHeader.tsx` | Cabeçalho de página |
| `LogoMark` | `layout/Logo.tsx` | Logotipo |
| `useFormat`, `createFormatters`, `useErrorMessage` | `lib/format.ts` | Datas, horas, durações, dinheiro e intervalos no idioma e preferências do usuário |
| `useWorkCalendar` | `lib/calendar.ts` | Calendário de trabalho (dias úteis e feriados) e nomes dos feriados |
| `useNow`, `useStoredState`, `useHotkey`, `useIsMobile`, `MOBILE_MEDIA` | `lib/hooks.ts` | Relógio, estado salvo no navegador, atalhos, tela de celular (até 760 px) |
| `useSession`, `useWorkspace`, `useWorkspaceId`, `useCurrentUser`, `usePreferences`, `useIsAdmin` | `app/session.tsx` | Dados da sessão dentro das rotas internas |
| `useT`, `useLocale`, `I18nProvider` | `i18n/index.tsx` | Textos traduzidos |
| `useTaskPanel` | `features/tasks/TaskPanelContext.tsx` | Abrir a janela da tarefa de qualquer tela (`openTask`, `openNew`, `close`). Toda abertura e fechamento passa pela guarda que a janela de edição registra (`setGuard`): com alterações não salvas a ação fica segurada até a pessoa escolher |
| `SubtaskChecklist` | `features/tasks/SubtaskChecklist.tsx` | Lista de subtarefas com menu de status completo (padrão e customizados do projeto) em cada uma, nome que abre a janela da tarefa e campo para acrescentar. `compact` é a versão do cartão do Quadro, com barra de progresso. Usada na janela da tarefa (`SubtaskSection`) e no `BoardCard` |
| `TaskImportButton` | `features/tasks/TaskImportButton.tsx` | Botão "Importar JSON". Recebe o projeto padrão (`projectId`) e fica no Gantt, na aba Tarefas do projeto e na tela de Tarefas. Abre o `TaskImportDialog` (`TaskImportDialog.tsx`: prompt para IA, revisão e confirmação), que vem num pedaço separado do build |

Hooks de dados (`apps/web/src/data/`), um arquivo por grupo. Todos chamam `backend()`
(`data/backend.ts`), a camada de dados conectada na abertura:

| Arquivo | Hooks |
|---|---|
| `backend.ts` | `backend()`, `connectBackend()` (lê as variáveis `VITE_*` e escolhe o modo) |
| `session.ts` | `useSessionQuery`, `useLogin`, `useGoogleLogin`, `useSignup`, `useStartDemo`, `useLogout`, `useUpdateProfile`, `useChangePassword`, `useSwitchWorkspace` |
| `workspace.ts` | `useUpdateWorkspace`, `useCreateWorkspace` (nome, cor e dados de exemplo), `useDeleteWorkspace` (devolve a sessão nova e limpa o cache do workspace), membros, convites (`useInvites`, `useCreateInvite`, `useRevokeInvite`, `useInvite`, `useAcceptInvite`), clientes, tags e feriados (`useHolidays`, `useCreateHoliday`, `useImportHolidays`, `useDeleteHoliday`) |
| `projects.ts` | `useProjects`, `useProjectMap`, `useCreateProject`, `useUpdateProject`, `useDeleteProject` |
| `statuses.ts` | `useStatuses`, `useCreateStatus`, `useUpdateStatus` (mudou a categoria, relê as tarefas), `useDeleteStatus` |
| `tasks.ts` | `useTasks`, `useDependencies`, `useCreateTask`, `useUpdateTask`, `useScheduleTasks`, `useMoveTask` (arraste no Quadro, otimista com `planBoardMove`), `useDeleteTask`, dependências, `usePreviewTaskImport` (revisão sem gravar) e `useImportTasks` |
| `timeEntries.ts` | `useRunningTimer`, `useTimeEntries`, `useTaskTimeEntries` (apontamentos da própria pessoa numa tarefa, chave sob `timeEntries` para ser invalidada junto), `useStartTimer`, `useStopTimer`, criar, editar e excluir apontamento |
| `reports.ts` | `useSummaryReport`, `useDetailedReport`, `useDownloadCsv` (gera o CSV no navegador e baixa) |

## 4.6 Componentes de tela (não reutilizáveis fora da pasta)

| Tela | Componentes principais |
|---|---|
| Cronômetro | `TimerBar` (barra do topo: descrição, projeto, tarefa, tags, faturável, modo manual, sugestões), `CalendarView` (+ `calendarLayout.ts`), `ListView`, `TimesheetView`, `EntryEditor` |
| Tarefas | `TasksPage` (exporta `TaskListView`, `TaskFiltersButton` (com `projectId`, só os status do projeto), `GroupSortControls`, `useTaskRowContext`), `TaskRow`, `TaskBoard` (Quadro no estilo do Trello: uma coluna por status, padrão e customizados, cada uma rolando os próprios cartões; arraste, "Adicionar tarefa" no pé da coluna (`ColumnComposer`) e Alt + setas; recebe `defaults` para as tarefas criadas e `hideProject` na aba do projeto), `BoardCard` (cartão: projeto, nome, selos de prioridade, entrega, tempo, descrição, subtarefas e cronômetro, pessoas; lista de subtarefas dentro do cartão), `boardModel.ts` (`buildBoard`: cartões por coluna e subtarefas; `dropIndex`, `afterIdAt`, `isSamePlace`, `edgeSpeed`), `useBoardDrag.ts` (arraste por ponteiro, fantasma, espaço reservado, rolagem automática, pressão longa no toque), `taskGrouping.ts` (`statusOrder`: colunas e grupos), `TaskPanel` (janela da tarefa: `Modal bare` centralizado, conteúdo à esquerda e propriedades numa coluna à direita a partir de 900 px, uma coluna só abaixo disso; barra de salvar no rodapé), `taskDraft.ts` (rascunho da edição: `draftFrom`, `mergeChanges`, `withoutSaved`), `TaskFields` (com o `ProgressPicker`), `TaskTimeSection` (`TaskIntervalForm`: "Adicionar intervalo" com data, início, fim, duração e descrição; `TaskTimeEntries`: "Meus apontamentos", com início e fim editáveis na linha e excluir), `SubtaskSection`, `DependencySection`, `AllocationSection`, `TaskImportDialog` (+ `taskImportModel.ts`: contexto do prompt para IA e datas do exemplo) |
| Projetos | `ProjectsPage` (exporta `TimeStatus`), `ProjectDialog`, `ProjectPage` (visão geral, aba Tarefas e o botão "Status do projeto" no cabeçalho) |
| Gantt | `ProjectGantt` (barra de ferramentas), `GanttChart`, `ganttModel.ts` |
| Linha do tempo | `TimelinePage`, `timelineModel.ts` |
| Relatórios | `ReportsPage` (Resumo, Detalhado, Semanal), `ReportFilters` (`DateRangeControl`, `MultiFilter`, `BillableFilter`), `reportRange.ts` |
| Gestão | `MembersPage` (membros, `InviteDialog`, `PendingInvites`, `inviteLink`), `ClientsPage`, `TagsPage`, `RenameCell` |
| Entrada | `AuthPage` (login, cadastro e demonstração local), `GoogleButton` ("Continuar com Google", só no modo Firebase), `InvitePage` (aceitar convite) |
| Status | `StatusList` (padrão, do workspace e do projeto; cada escopo edita só os próprios), `StatusDialog` (nome, "Conta como", ícone, cor e prévia). Ficam nas configurações do workspace e no botão "Status do projeto" do cabeçalho do projeto; o diálogo também abre por "Novo status" no menu de status da tarefa. Os dois vêm num pedaço separado do build (`statuses/lazy.ts` e o `lazy` do `TaskFields`), dentro de `Suspense` |
| Configurações | `ProfileSettingsPage` (conta, preferências, aplicativo e senha), `WorkspaceSettingsPage` (geral, cor do workspace, feriados, agendamento automático, status das tarefas), `HolidaysSection`, `DeleteWorkspaceSection` (só administrador; confirma com o nome digitado), `NoWorkspace` |
| Busca | `QuickSearch`, `ShortcutsDialog` |

## 4.7 Desempenho

- O Gantt desenha todas as linhas do projeto (sem virtualização). Fica fluido até algumas
  centenas de tarefas por projeto. `[planejado]`: virtualizar linhas acima de 300.
- A escala de tempo do Gantt só é recalculada quando os dados mudam, não a cada movimento
  do ponteiro; durante o arraste só a prévia (cascata) é recalculada.
- O calendário do cronômetro recalcula a posição dos apontamentos a cada 30 s (linha de
  agora); o relógio do cronômetro atualiza a cada 1 s só nos componentes que o mostram.
- A lista de tarefas do workspace vem inteira numa leitura (no Firestore, uma consulta
  à subcoleção `tasks`). `[planejado]`: paginação para workspaces com milhares de
  tarefas.
- O SDK do Firebase é um pedaço separado do build, baixado só no modo Firebase.
- Telas de uso raro podem vir em pedaço separado com `React.lazy` e `Suspense` (como a
  lista e o diálogo de status e o diálogo de importação por JSON). Relatórios, Gestão e
  Configurações já vêm por rota (`page()` em `app/router.tsx`). O pacote principal tem
  cerca de 886 kB, perto do limite de aviso do build (900 kB sem compressão).
  `[em andamento]`: dividir o resto do pacote por rota (Gantt, Linha do tempo).
- No arraste do Quadro o fantasma anda pelo estilo direto (sem renderizar o quadro) e o
  quadro só renderiza quando o destino muda de coluna ou de posição. A rolagem automática
  roda num `requestAnimationFrame` só enquanto há arraste.

## 4.8 Acessibilidade

- Todo botão só de ícone tem `aria-label` (por `IconButton` ou atributo direto).
- Popovers, menus e modais (inclusive a janela da tarefa) prendem e devolvem o foco e fecham com Esc.
- Status, prioridade, faturável e capacidade nunca dependem só de cor: há ícone, rótulo
  ou texto ("6h acima").
- Todo arraste tem alternativa pelo teclado ou por menu: no Quadro, Alt + setas no cartão
  em foco (Enter abre a janela da tarefa); o status também muda pela janela e pelo menu de status.
- Gráficos têm tabela equivalente na mesma tela.
- Testar as telas em 1366x768 e 1920x1080 e num celular (412x915), nos dois temas.
- Alvos de toque no celular com pelo menos 30 px; a barra inferior tem 58 px de altura.
