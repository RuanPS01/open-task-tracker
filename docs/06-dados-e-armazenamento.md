# 6. Dados e armazenamento

> Fonte da verdade: `packages/data/src/store/schema.ts` (caminhos e documentos),
> `firestore.rules` (acesso), `packages/shared/src/entities.ts` (formato entregue à web),
> `packages/shared/src/schemas.ts` (entradas aceitas). Mudou um deles? Atualize este
> documento no mesmo commit.

## 6.1 Persistência

Os dois modos guardam os mesmos documentos nos mesmos caminhos:

| Modo | Onde | Login |
|---|---|---|
| Firebase | Cloud Firestore (coleções e subcoleções da seção 6.2) | Firebase Authentication, e-mail e senha |
| Local | lowdb sobre o `localStorage`, chave `ott.local.v1`: um objeto por caminho de coleção, com os documentos pelo id | Contas no mesmo lowdb, senha com PBKDF2 (SHA-256, 100 mil iterações) |

- **Ids.** Texto de 20 caracteres gerado pela camada de dados (`randomId`), igual ao
  formato do Firestore. Exceções: o perfil e o membro usam o uid da pessoa (28
  caracteres no modo local); o feriado usa a própria data; o convite usa 40 caracteres
  (é o segredo do link). `NO_ID` (`"none"`) é reservado para "nenhum" (filtros e raias).
- **Gravação em lote.** Toda operação monta um `Batch` e grava tudo de uma vez
  (`commit`): no Firestore, `writeBatch` (dividido em partes de 400 operações; só a
  demonstração e exclusões grandes passam disso); no lowdb, um rascunho das coleções
  tocadas que só é salvo se todas as operações derem certo.
- **Sem migrações.** Documentos antigos continuam válidos: campo novo precisa de padrão
  na leitura. Ver a regra 7 de [00-regras-para-ia.md](00-regras-para-ia.md).
- **Modo local e várias abas.** Antes de gravar, o lowdb relê o `localStorage`, e as
  outras abas recebem o evento `storage`, releem e atualizam a tela.

## 6.2 Coleções e documentos

Tipos em `packages/data/src/store/schema.ts`. Instantes em ISO 8601 UTC; datas de
calendário em `AAAA-MM-DD`.

### `users/{uid}`
| Campo | Observação |
|---|---|
| id, name, email, avatarColor | Cor estável derivada do e-mail |
| currentWorkspaceId | Workspace aberto por último (nulo se nenhum) |
| preferences | tema, idioma, início da semana, formatos, fuso |
| pinnedProjectIds | Projetos fixados pela pessoa (preferência individual, como no Toggl) |
| runningEntry | `{ workspaceId, entryId }` do cronômetro rodando, ou nulo |
| createdAt | |

### `workspaces/{workspaceId}`
| Campo | Observação |
|---|---|
| id, name | |
| currency | `BRL`, `USD` ou `EUR` (padrão `BRL`) |
| defaultHourlyRate | Valor/hora padrão, nulo |
| workingDays | Dias úteis da semana, `[1,2,3,4,5]` (0 = domingo) |
| autoSchedule | Liga a cascata de dependências |
| color | Tema de cor do site no workspace: uma das cores de projeto (`PROJECT_COLORS`, `#rrggbb` em minúsculas) ou nulo para a paleta ciano padrão. Ausente nos workspaces antigos (lido como nulo) |
| memberIds | Uids dos membros **ativos**: é o que as regras consultam para liberar acesso |
| adminIds | Uids dos administradores ativos |
| createdBy, createdAt | |

`memberIds` e `adminIds` são recalculados pelo serviço de membros a cada mudança de
papel, ativação ou remoção, e acrescidos pelo próprio convidado ao aceitar um convite.

### Subcoleções de `workspaces/{workspaceId}/`

| Subcoleção | Id | Campos |
|---|---|---|
| `members` | uid | `userId`, `workspaceId`, `name`, `email`, `avatarColor` (cópia do perfil), `role` (`admin` ou `member`), `weeklyCapacityHours` (padrão 40), `hourlyRate`, `active`, `joinedAt`, `inviteId` (convite usado para entrar) |
| `invites` | 40 caracteres | `workspaceName`, `email` (só lembrete), `role`, `weeklyCapacityHours`, `hourlyRate`, `createdBy`, `createdAt` |
| `clients` | gerado | `name` (único no workspace, sem diferenciar maiúsculas), `archived`, `createdAt` |
| `tags` | gerado | `name` (único no workspace), `createdAt` |
| `statuses` | gerado | Status customizados: `projectId` (nulo vale para o workspace inteiro), `name` (até 40 caracteres, único entre os status que aparecem juntos: os do workspace com os de qualquer projeto e os de um mesmo projeto), `category` (`todo`, `in_progress` ou `done`: o status padrão que ele conta como), `icon` (uma chave de `STATUS_ICONS`), `color` (uma das `PROJECT_COLORS`), `position` (ordem dentro da categoria), `createdAt`. Os três status padrão não são documentos |
| `holidays` | a data | `date`, `name` (um feriado por data) |
| `projects` | gerado | `clientId`, `name`, `color` (`#rrggbb`), `billable`, `estimateSeconds`, `hourlyRate`, `startDate`, `endDate`, `archived`, `trackedSeconds`, `trackerIds`, `createdAt`, `updatedAt` |
| `tasks` | gerado | `projectId`, `parentId`, `name`, `description`, `notes`, `status` (`todo`, `in_progress`, `done`: a categoria, que as regras consultam), `statusId` (status customizado dentro da categoria, ou nulo para o status padrão; ausente nas tarefas antigas, lido como nulo), `priority` (0 a 4), `startDate`, `dueDate`, `estimateSeconds`, `estimateMode` (`total` ou `per_day`), `progress` (0 a 100), `isMilestone`, `allowNonWorkingDays`, `billable`, `position` (ordem entre irmãs: Gantt e lista de subtarefas), `boardPosition` (ordem do cartão na coluna do Quadro, só compara cartões do mesmo status; nulo é o fim da coluna, pela data de criação; ausente nas tarefas antigas, lido como nulo), `assigneeIds`, `tagIds`, `trackedSeconds`, `createdBy`, `createdAt`, `updatedAt`, `completedAt` |
| `dependencies` | gerado | `predecessorId`, `successorId` (par único), `type` (`FS`, `SS`, `FF`, `SF`), `lagDays` (dias úteis, pode ser negativo), `createdAt` |
| `timeEntries` | gerado | `userId`, `projectId`, `taskId`, `description`, `start`, `stop` (nulo enquanto roda), `billable`, `tagIds`, `createdAt`, `updatedAt` |

Todo documento de subcoleção guarda também `id` e `workspaceId` (as regras conferem os
dois).

### O que acontece nas exclusões

| Exclusão | Efeito (no mesmo lote) |
|---|---|
| Workspace (admin) | Apaga todos os documentos das subcoleções (`timeEntries`, `dependencies`, `tasks`, `projects`, `tags`, `statuses`, `clients`, `holidays`, `invites`, `members`) e, por último, o documento do workspace. No perfil de quem exclui: workspace atual passa para o próximo (ou nulo), cronômetro rodando nele e projetos fixados dele saem. Os perfis das outras pessoas não podem ser gravados por ela: a sessão delas troca o workspace atual que sumiu e o cronômetro que rodava nele deixa de aparecer |
| Projeto (admin) | Exclui as tarefas do projeto, as dependências delas e os status do projeto; apontamentos ficam sem projeto e sem tarefa |
| Status customizado | As tarefas que o usavam voltam ao status padrão da mesma categoria (`statusId` nulo); a categoria delas não muda |
| Tarefa | Exclui as subtarefas e as dependências que tocam qualquer uma; apontamentos ficam sem tarefa; recalcula o cronograma |
| Cliente | Projetos ficam sem cliente |
| Tag | Sai das tarefas e dos apontamentos (de todas as pessoas) |
| Membro (admin) | Sai das listas de acesso e das tarefas em que era responsável; apontamentos ficam |

## 6.3 Campos calculados

| Entidade | Campo | Como |
|---|---|---|
| `Project` | `trackedSeconds` | Somado no documento: cada apontamento encerrado soma (ou subtrai) com `increment` no mesmo lote |
| `Project` | `taskCount`, `doneTaskCount` | Contados nas tarefas do workspace na leitura |
| `Project` | `memberIds` | `trackerIds` (quem já apontou) mais os responsáveis das tarefas do projeto |
| `Project` | `pinned` | `pinnedProjectIds` do perfil de quem lê |
| `Task` | `trackedSeconds` | Somado no documento, como no projeto |
| `TimeEntry` | `duration` | `stop - start`, ou até agora se rodando |
| `Client` | `projectCount` | Projetos ativos do cliente |
| `Workspace` | `role` | `admin` se o uid está em `adminIds` |

Apontamento rodando não entra em `trackedSeconds`: as horas entram quando ele para.

## 6.4 Regras de acesso (`firestore.rules`)

| Caminho | Ler | Criar ou alterar | Excluir |
|---|---|---|---|
| `users/{uid}` | a própria pessoa | a própria pessoa | a própria pessoa |
| `workspaces/{id}` | quem está em `memberIds` | criar: quem cria vira o único membro e admin; alterar: admin, ou o convidado se acrescentando com o papel do convite | admin (o serviço apaga as subcoleções antes, porque as regras delas leem `memberIds` e `adminIds` deste documento) |
| `members/{uid}` | membros, e cada pessoa o próprio | admin; a própria pessoa ao aceitar convite (papel, capacidade e valor iguais aos do convite); a própria pessoa só em nome, e-mail e cor | admin |
| `invites/{id}` | qualquer pessoa logada que tenha o id (o link); listar só admin | admin | admin, ou o convidado ao aceitar |
| `holidays` | membros | admin | admin |
| `clients`, `tags`, `tasks`, `dependencies` | membros | membros | membros |
| `statuses` | membros | do workspace (`projectId` nulo): admin; de projeto: membros, sem virar status do workspace (o escopo antes e depois é conferido) | do workspace: admin; de projeto: membros |
| `projects` | membros | membros | admin |
| `timeEntries` | membros (relatórios) | criar: o dono, ou admin; alterar: o dono ou admin, e qualquer membro só para soltar tarefa, projeto ou tag | o dono ou admin |

Os serviços repetem as mesmas guardas (`loadWorkspace`, `loadAdminWorkspace`,
`ownEntry`) para o modo local e para dar a mensagem certa antes de ir ao servidor.
As regras são testadas em `packages/data/test/rules.ts` com o SDK direto (tentativas que
a web nunca faz), além das suítes normais rodando no emulador.

## 6.5 Operações da camada de dados

A fachada `Backend` (`packages/data/src/backend.ts`) substitui as antigas rotas HTTP.
Toda entrada passa pelo esquema zod de `@ott/shared`.

### Sessão e perfil (`session`)
| Operação | Descrição |
|---|---|
| `signup` | Cria a conta, o perfil e o workspace padrão (com a pessoa como admin) |
| `loginWithGoogle({ locale, timezone })` | Só no modo Firebase (no local, `GOOGLE_UNAVAILABLE`): entra pelo Google; na primeira vez cria o perfil com o nome do Google e o workspace padrão, como o cadastro |
| `login`, `logout`, `get` | `get` devolve `SessionResponse` ou nulo; corrige `currentWorkspaceId` se o workspace sumiu; conta de login sem perfil (primeira entrada pelo Google, cadastro interrompido) ganha perfil e workspace padrão |
| `canUseGoogle`, `hasPassword()` | Se o modo oferece o Google e se a conta logada tem senha (quem entrou só pelo Google não troca senha pelo perfil) |
| `updateProfile` | Nome, preferências e (só no modo local) e-mail; nome e e-mail são copiados para os membros |
| `changePassword` | Confere a senha atual (`WRONG_PASSWORD`) e troca |
| `switchWorkspace` | Troca o workspace atual |
| `runningTimer` | Cronômetro rodando em qualquer workspace, ou nulo |
| `startDemo` | Só modo local: entra na conta de demonstração (cria na primeira vez) |

### Workspace (`workspaces`, `members`, `clients`, `tags`, `holidays`, `statuses`)
| Operação | Descrição |
|---|---|
| `workspaces.create(name, { demo, color })` | Cria o workspace (quem cria vira admin) com o tema de cor escolhido (padrão nulo); com `demo`, preenche com os dados de exemplo |
| `workspaces.update` (admin) | Nome, moeda, valor/hora, dias úteis, agendamento automático (mudou o calendário, recalcula o cronograma) e cor (`color`, cor fora de `PROJECT_COLORS` dá `VALIDATION`) |
| `workspaces.remove` (admin) | Exclui o workspace e tudo o que está nele (tabela de exclusões, seção 6.2). Num lote grande o Firestore grava em partes de 400: se uma parte falhar, o workspace continua existindo e a exclusão pode ser repetida |
| `members.list`, `update` (admin), `remove` (admin) | Papel, capacidade, valor, ativo; `LAST_ADMIN` e `REMOVE_SELF` |
| `members.createInvite` (admin), `listInvites` (admin), `revokeInvite` (admin) | Convites por link |
| `members.getInvite`, `acceptInvite` | Lê o convite pelo link e entra no workspace (seção 7.2) |
| `clients.*`, `tags.*` | Listar, criar, alterar, excluir |
| `statuses.list` | Status customizados do workspace e de todos os projetos, na ordem de exibição (`compareStatuses`) |
| `statuses.create` | Nome, categoria, ícone, cor e `projectId` (nulo: workspace, só admin; projeto: qualquer membro). Entra no fim da categoria |
| `statuses.update` | Nome, ícone, cor e categoria (o escopo não muda). Mudar a categoria leva junto as tarefas que usam o status (concluir marca 100%, reabrir zera o progresso) e recalcula as tarefas-mãe, no mesmo lote |
| `statuses.remove` | Exclui o status; as tarefas voltam ao status padrão da categoria |
| `holidays.list`, `create` (admin), `importNational` (admin), `remove` (admin) | Feriados; importar devolve `{ created, holidays }` |

### Projetos, tarefas e apontamentos
| Operação | Descrição |
|---|---|
| `projects.list`, `create`, `update` (inclui `pinned` e `archived`), `remove` (admin) | Projetos |
| `tasks.list`, `create`, `update`, `remove` | Tarefas (o workspace inteiro numa leitura). Status: `statusId` define a categoria (`status`) pelo status customizado; só `status` (ou `statusId` nulo) volta ao status padrão. Status de outro projeto dá `INVALID_STATUS`. Mudar a tarefa de projeto (e a árvore dela) devolve ao padrão quem usava status do projeto antigo. Tarefa nova entra sem `boardPosition` (fim da coluna); mudar o status por `update`, ou a tarefa-mãe mudar de categoria pelas filhas, também zera o `boardPosition` (o cartão vai para o fim da coluna nova) |
| `tasks.move(workspaceId, id, { afterId, status?, statusId? })` | Arraste no Quadro: muda o status como o `update` (concluir, reabrir, `INVALID_STATUS`) e põe a tarefa logo depois de `afterId` na coluna (nulo: no topo), com `planBoardMove` de `@ott/shared` (seção 8.12). Grava a tarefa, os vizinhos sem posição que ficaram acima dela e o que o cronograma mudou; tarefa-mãe solta em outra categoria volta ao status das filhas. Devolve `{ tasks }` com tudo que mudou |
| `tasks.schedule` | `{ updates: [{ id, startDate, dueDate }] }` do Gantt; devolve `{ tasks }` com tudo que mudou, inclusive pela cascata |
| `tasks.previewImport(workspaceId, text, { defaultProjectId })` | Lê o JSON de importação e devolve `TaskImportPreview` sem gravar nada (seção abaixo), com o status final de cada tarefa e onde os cartões entram no Quadro |
| `tasks.importJson(workspaceId, text, { defaultProjectId })` | Refaz a mesma análise e grava tudo num lote; devolve `{ created, tasks }` ou `IMPORT_INVALID` |
| `dependencies.list`, `create`, `update`, `remove` | Dependências |
| `timeEntries.list(workspaceId, from, to)` | Apontamentos da própria pessoa que tocam o intervalo |
| `timeEntries.listByTask(workspaceId, taskId)` | Apontamentos da própria pessoa numa tarefa (sem os das subtarefas), do mais recente para o mais antigo, inclusive o que está rodando. Janela da tarefa |
| `timeEntries.create` | Apontamento manual (`start` e `stop` obrigatórios) |
| `timeEntries.start` | Inicia cronômetro (para o anterior, em qualquer workspace) |
| `timeEntries.update`, `stop`, `remove` | Só os próprios apontamentos |
| `reports.summary`, `detailed`, `csv` | Relatórios (seção 6.7) |

### Importação de tarefas por JSON (`services/taskImport.ts`)

Qualquer membro importa (as mesmas permissões de criar tarefa, dependência e tag). O
esquema do arquivo é `taskImportFileSchema` em `packages/shared/src/schemas.ts`; o
prompt para IA da tela (`taskImport.aiPrompt` nos dicionários) explica o mesmo formato
e precisa mudar junto com ele.

```json
{
  "version": 1,
  "project": "Site institucional",
  "boardPlacement": "bottom",
  "tasks": [
    {
      "ref": "levantamento",
      "name": "Levantamento de requisitos",
      "startDate": "2026-10-13",
      "durationDays": 3,
      "estimateHours": 12,
      "assignees": ["ana@exemplo.com"],
      "tags": ["Reunião"],
      "subtasks": [{ "name": "Entrevistas", "status": "done" }, { "name": "Pesquisa", "status": "in_progress" }]
    },
    { "name": "Aprovação", "milestone": true, "dependsOn": [{ "task": "levantamento", "type": "FS", "lagDays": 1 }] }
  ]
}
```

- **Campos da tarefa**: `ref`, `name` (único obrigatório), `description`, `notes`,
  `project`, `status`, `priority` (0 a 4 ou `none`, `low`, `medium`, `high`, `urgent`),
  `startDate`, `dueDate`, `durationDays` (dias úteis a partir do início, pelo calendário
  da tarefa), `estimateHours`, `estimateMode`, `progress`, `milestone`,
  `allowNonWorkingDays`, `billable`, `assignees`, `tags`, `dependsOn`, `subtasks`
  (mesmo formato, recursivo). `null` vale como ausente. Uma lista solta no lugar do
  objeto também é aceita. Limite de `IMPORT_MAX_TASKS` (500) tarefas contando subtarefas.
- **Arquivo**: `version`, `project` (projeto padrão do arquivo), `boardPlacement` (`bottom`,
  o padrão, ou `top`) e `tasks`.
- **Ordem no Quadro**: as tarefas entram nas colunas na ordem do arquivo (árvore achatada:
  a mãe, as filhas dela, a próxima). Com `bottom`, a tarefa fica sem `boardPosition` e
  cada uma é criada um milissegundo depois da anterior, então vão para o fim da coluna nessa
  ordem. Com `top`, cada coluna (pelo status final, depois do resumo das mães) recebe
  posições acima de todos os cartões que já existem (`boardTopPositions`, seção 8.12).
- **Projeto**: subtarefa fica no projeto da mãe; tarefa de primeiro nível usa o
  `project` dela, senão o do arquivo, senão o `defaultProjectId` (o projeto da tela).
- **Status**: `todo`, `in_progress`, `done` ou o nome de um status customizado que valha
  para o projeto da tarefa (comparado sem diferenciar maiúsculas nem acentos); a linha da
  revisão traz `statusId`. Nome desconhecido dá `UNKNOWN_STATUS`. Cada subtarefa tem o
  próprio status; o da tarefa-mãe é calculado pelas filhas (`applyScheduling`), e o que o
  arquivo pediu numa mãe só vale se a categoria bater (senão, aviso `PARENT_STATUS_DERIVED`).
- **Nomes**: projeto, membro (e-mail ou nome) e tag são comparados sem diferenciar
  maiúsculas nem acentos. Tag que não existe é criada no mesmo lote.
- **Dependências**: cada item de `dependsOn` é a `ref` de outra tarefa do arquivo ou o
  nome de uma tarefa já existente no mesmo projeto; passam pelo `validateDependency` do
  pacote shared sobre as tarefas existentes mais as novas.
- **Cronograma**: depois de montar tudo, `applyScheduling` roda sobre o workspace
  inteiro (cascata, se ligada, e resumo das mães). Tarefas existentes empurradas pela
  cascata são gravadas no mesmo lote.

`TaskImportPreview` traz `boardPlacement` (o do arquivo, `bottom` se ausente), `rows` (uma por tarefa, em ordem de árvore, com `key` como
`1`, `1.1`, `parentKey`, `depth`, as datas finais e `rescheduled` quando as datas do
arquivo mudaram), `issues`, `newTags`, `dependencyCount` e `canImport` (nenhum erro).
Cada problema tem `level` (`error` impede a importação, `warning` só avisa), `code`,
`path` (por exemplo `tasks[0].subtasks[1].dueDate`), `taskKey` e `params`; a web traduz
por `taskImport.issues.<CODE>`. Erros vêm antes dos avisos e, em cada nível, na ordem
das tarefas.

| Código | Nível | Quando |
|---|---|---|
| `INVALID_JSON`, `EMPTY`, `TOO_MANY` | erro | Texto não é JSON, lista vazia, mais de 500 tarefas |
| `SCHEMA_REQUIRED`, `SCHEMA_TYPE`, `SCHEMA_RANGE`, `SCHEMA_VALUE`, `SCHEMA_DATE`, `SCHEMA_OTHER` | erro | Campo fora do esquema (com `path`) |
| `UNKNOWN_PROJECT`, `DUPLICATE_REF`, `INVALID_DATES` | erro | Projeto inexistente, `ref` repetida, início depois da entrega |
| `UNKNOWN_STATUS` | erro | `status` que não é um padrão nem um status customizado que valha para o projeto da tarefa |
| `UNKNOWN_DEPENDENCY`, `AMBIGUOUS_DEPENDENCY` | erro | Item de `dependsOn` não encontrado, ou nome de tarefa existente repetido no projeto |
| `DEPENDENCY_SELF`, `DEPENDENCY_HIERARCHY`, `DEPENDENCY_CYCLE` | erro | Ligação recusada (a ligação invertida de outra do arquivo conta como ciclo) |
| `UNKNOWN_ASSIGNEE` | aviso | Responsável que não é membro do workspace: ignorado |
| `SUBTASK_PROJECT_IGNORED` | aviso | `project` numa subtarefa: vale o da mãe |
| `PARENT_STATUS_DERIVED` | aviso | `status` numa tarefa com subtarefas cuja categoria não bate com a calculada pelas filhas: ignorado |
| `DUE_OVERRIDES_DURATION`, `DURATION_WITHOUT_START` | aviso | `durationDays` ignorado (já tem `dueDate`, ou não tem `startDate`) |
| `DEPENDENCY_DUPLICATE` | aviso | A mesma ligação repetida: entra uma vez |

### Índices

Consultas usam só igualdade, `array-contains` e um intervalo num campo, que o Firestore
indexa sozinho (os apontamentos de uma tarefa, `userId` e `taskId` iguais, são duas
igualdades sem ordenação: o Firestore junta os índices simples e a ordem é feita no
serviço). A única exceção é a lista de apontamentos do cronômetro (`userId` igual
e `start` num intervalo), que usa o índice composto de `firestore.indexes.json`. Sem ele
publicado, a tela do cronômetro mostra o erro `FIRESTORE_INDEX`.

A lista do cronômetro busca a partir de 7 dias antes do início da janela para pegar o
que começou antes e terminou dentro dela; apontamento com mais de 7 dias de duração que
começou antes disso não aparece na janela (continua nos relatórios, que usam o dia de
início).

## 6.6 Datas, horas e fusos

- Datas de tarefa, projeto e feriado: `AAAA-MM-DD`, sem fuso. Toda conta usa
  `packages/shared/src/dates.ts`, que trabalha em UTC internamente.
- Instantes (apontamentos, `createdAt`): ISO 8601. Os serviços aceitam qualquer fuso na
  entrada e gravam sempre em UTC (`toISOString`), o que mantém a comparação como texto
  correta (inclusive nos filtros de intervalo do Firestore).
- Relatórios recebem `tz` (fuso IANA da pessoa, por exemplo `America/Sao_Paulo`): o dia de
  um apontamento é o dia local em que começou. Fuso inválido dá `INVALID_TIMEZONE`.
- O cronômetro da web calcula semana e dias no fuso do navegador.

## 6.7 Relatórios

Consulta comum (`reportQuerySchema`): `start`, `end`, `tz`, e filtros opcionais
`userIds`, `projectIds`, `clientIds`, `tagIds`, `taskIds` (listas de ids; `NO_ID`
significa "sem projeto", "sem cliente", "sem tag", "sem tarefa"), `billable` (booleano)
e `description` (contém, sem diferenciar maiúsculas).

- **Leitura**: apontamentos do workspace com `start` entre um dia antes e dois dias
  depois do período (cobre qualquer fuso); o corte exato é feito com a data local.
- **Valor faturável**: só apontamentos faturáveis; valor/hora do projeto, senão o do
  membro, senão o padrão do workspace.
- **Resumo** (`ReportSummary`): totais, `byDay` (todos os dias do período, inclusive
  zerados), `byProject` com subgrupos por descrição, `byUser`, `byClient`.
- **Detalhado** (`ReportDetailed`): uma linha por apontamento com data local e valor.
- **CSV**: gerado no navegador e baixado como arquivo. Colunas Usuário, E-mail, Cliente,
  Projeto, Tarefa, Descrição, Faturável, datas e horas de início e fim, Duração, Tags,
  Valor. Em pt-BR usa `;` como separador e vírgula decimal; começa com BOM para o Excel
  reconhecer UTF-8; células iniciadas por `=`, `+`, `-` ou `@` recebem apóstrofo
  (proteção contra fórmula).

## 6.8 Erros

Os serviços lançam `AppError` com `code`, `message` e `details`. A web traduz pelo `code`
(`errors.<CODE>` nos dicionários); a mensagem é só para log e testes. Erros do Firebase
são traduzidos em `packages/data/src/firebase/index.ts`.

| Código | Quando |
|---|---|
| `UNAUTHORIZED` | Sem sessão ou sessão vencida |
| `INVALID_CREDENTIALS` | E-mail ou senha não conferem no login |
| `FORBIDDEN` | Falta permissão (admin), apontamento de outra pessoa, ou o Firestore recusou |
| `NOT_FOUND` | Recurso ou workspace inexistente ou de outra pessoa |
| `VALIDATION` | Entrada fora do esquema (`details` lista os campos) |
| `EMAIL_TAKEN`, `NAME_TAKEN`, `DATE_TAKEN` | Duplicidade |
| `INVALID_DATES`, `INVALID_RANGE`, `INVALID_PARENT`, `INVALID_ASSIGNEE`, `INVALID_TIMEZONE` | Regra de dado |
| `INVALID_STATUS` | Status customizado de outro projeto na tarefa |
| `DEPENDENCY_SELF`, `DEPENDENCY_HIERARCHY`, `DEPENDENCY_DUPLICATE`, `DEPENDENCY_CYCLE` | Dependência recusada |
| `LAST_ADMIN`, `REMOVE_SELF`, `ALREADY_MEMBER`, `WRONG_PASSWORD` | Membros e senha |
| `INVITE_NOT_FOUND` | Convite inexistente, revogado ou já usado |
| `WEAK_PASSWORD`, `TOO_MANY_REQUESTS`, `AUTH_DISABLED` | Firebase Auth (senha fraca, muitas tentativas, e-mail e senha desligado no console ou Authentication nunca iniciado no projeto) |
| `FIRESTORE_MISSING` | Abertura: o projeto do Firebase não tem o banco do Firestore ou a API está desativada (com `VITE_DATA_MODE=auto` vira o motivo `firestore-missing` do modo local) |
| `EMAIL_CHANGE_UNSUPPORTED`, `DEMO_LOCAL_ONLY` | Recurso só do modo local |
| `IMPORT_INVALID` | `tasks.importJson` com erros no arquivo (`details` traz a lista de problemas) |
| `GOOGLE_UNAVAILABLE`, `GOOGLE_CANCELLED` | Login com Google no modo local; janela do Google fechada pela pessoa (a web não mostra aviso) |
| `AUTH_DOMAIN_UNAUTHORIZED`, `ACCOUNT_EXISTS_OTHER_METHOD` | Domínio do site fora dos domínios autorizados do Firebase; e-mail já cadastrado com senha |
| `NETWORK`, `QUOTA`, `FIRESTORE_INDEX` | Sem conexão, limite do Firebase, índice composto não publicado |
| `UNKNOWN`, `INTERNAL` | Falha inesperada |

## 6.9 Dados guardados no navegador

- **Conveniências por pessoa**, com prefixo `ott.`: `ott.theme`, `ott.accent` (cor do
  último workspace aberto, para a abertura não piscar), `ott.locale`,
  `ott.sidebarCollapsed`, `ott.timerView`, `ott.timerSpan`, `ott.timerMode`,
  `ott.showWeekends`, `ott.tasksView`, `ott.tasksAssignee`, `ott.tasksGroup`,
  `ott.tasksSort`, `ott.tasksDesc`, `ott.tasksShowDone`, `ott.projectsStatus`,
  `ott.projectTasks*`, `ott.ganttZoom`, `ott.ganttCritical`, `ott.ganttCompact`,
  `ott.timelineGroup`, `ott.timelinePeriod`, `ott.timelineZoom`, `ott.reportsView`.
  Perder qualquer uma delas só volta a tela ao padrão.
- **Modo local**: `ott.local.v1` guarda todos os dados, as contas e a sessão. Apagar
  essa chave apaga tudo do modo local naquele navegador.
- **Modo Firebase**: o SDK guarda a sessão de login no IndexedDB do navegador.
- **PWA**: o service worker guarda os arquivos do site no Cache Storage (`ott-<versão>`) e
  apaga as versões antigas. Nenhum dado do Firestore vai para esse cache.

## 6.10 Dados de demonstração

`packages/data/src/services/demo.ts` monta tudo em memória, relativo à data de hoje, e
grava em poucos lotes (no Firestore, criar item por item levaria minutos): três pessoas
fictícias (Bruno, Carla e Diego, membros sem conta) além de quem pediu, dois clientes,
cinco tags, três status customizados ("Em revisão" e "Bloqueada" no workspace,
"Aguardando cliente" só no Site institucional, cada um usado por uma tarefa), quatro
projetos com tarefas hierárquicas e 18 dependências, os feriados
nacionais do ano atual e do seguinte, uma tarefa liberada para o fim de semana e duas
semanas de apontamentos, com as horas já somadas em tarefas e projetos. As datas das
tarefas-mãe saem do mesmo `applyScheduling` dos serviços.

- **Modo local**: o botão "Explorar com dados de exemplo" do login cria a conta
  `demo@exemplo.com` (senha `demo1234`, nome Ana Souza) com o workspace "Estúdio Aurora".
- **Os dois modos**: "Preencher com dados de exemplo" ao criar um workspace.
