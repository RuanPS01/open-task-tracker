# 9. Contexto do produto

## 9.1 O que é

O **Open Task Tracker (OTT)** é um sistema de tarefas com planejamento de projeto em
gráfico de Gantt e rastreamento de tempo, feito por engenharia reversa do **Toggl Track**
(com as funções de planejamento que vieram do Toggl Plan e do Toggl Focus). É de código
aberto, publicado como site estático (no GitHub Pages e no Firebase Hosting), guarda os dados no
Firebase ou, sem ele, no próprio navegador (lowdb), e funciona em português do Brasil e
inglês.

Ele responde a três perguntas de uma equipe pequena ou média:

1. **O que cada pessoa precisa fazer e quando?** Tarefas com prioridade, datas,
   estimativas, responsáveis, subtarefas e quadro kanban no estilo do Trello.
2. **O projeto vai sair no prazo?** Cronograma em Gantt com dependências, cascata,
   caminho crítico, feriados e data de entrega prevista; Linha do tempo com a capacidade
   de cada pessoa.
3. **Quanto tempo foi gasto e quanto vale?** Cronômetro, apontamento manual, calendário,
   planilha e relatórios com valor faturável e exportação CSV.

## 9.2 Para quem

| Pessoa | O que faz no sistema |
|---|---|
| Gestora de projetos (admin) | Monta o cronograma, liga dependências, acompanha caminho crítico, capacidade e relatórios; convida membros, cadastra feriados e valores |
| Pessoa da equipe (membro) | Vê "Minhas tarefas", atualiza status, liga o cronômetro na tarefa, corrige apontamentos no calendário |
| Financeiro ou atendimento | Usa relatórios por cliente e projeto, exporta CSV com valores faturáveis |

## 9.3 Correspondência com o Toggl

| Toggl Track | Open Task Tracker | Estado |
|---|---|---|
| Timer (barra "What are you working on?", projeto ou tarefa, tags, faturável) | Cronômetro, `TimerBar`, com seletores separados de projeto e de tarefa aberta | `[implementado]` |
| Modo manual de apontamento | Modo manual da barra | `[implementado]` |
| Visões Calendar, List e Timesheet | Calendário, Lista e Planilha | `[implementado]` |
| Arrastar no calendário para criar, mover e redimensionar | Igual | `[implementado]` |
| Reports: Summary, Detailed, Weekly, export | Relatórios: Resumo, Detalhado, Semanal, CSV | `[implementado]` |
| Saved reports e compartilhamento | | `[planejado]` |
| Projects (lista, cliente, status de tempo, equipe, fixar, arquivar) | Projetos | `[implementado]` |
| Project dashboard | Visão geral do projeto | `[implementado]` |
| Tasks (lista agrupada, quadro, "My tasks", filtros, agrupar, ordenar) | Tarefas, com o Quadro como visão padrão | `[implementado]` |
| Quadro do Trello (ordem manual dos cartões, arrastar entre listas, checklist no cartão, "Adicionar um cartão") | Quadro: reordenar e mover cartões com rolagem automática, subtarefas dentro do cartão com status, "Adicionar tarefa" na coluna | `[implementado]` |
| Status de tarefa personalizados (Toggl Plan) | Status customizados no workspace ou no projeto, com ícone e cor, cada um contando como A fazer, Em andamento ou Concluída | `[implementado]` |
| Painel lateral de tarefa (projeto, datas, estimativa total ou por dia, prioridade, tags, responsável, status, faturável, subtarefas, alocação, notas) | Janela da tarefa centralizada, como o cartão aberto do Trello (propriedades numa coluna à direita) | `[implementado]` |
| Anexos em tarefa | | `[planejado]` |
| Tarefa privada (cadeado) | | `[planejado]` |
| Timeline (capacidade por pessoa, "Xh free") | Linha do tempo | `[implementado]` |
| Saved views da Timeline | | `[planejado]` |
| Gantt de projeto (Toggl Plan) com dependências | Cronograma com FS, SS, FF, SF, atraso, cascata e caminho crítico | `[implementado]` |
| Calendário de trabalho e feriados | Dias úteis, feriados e importação nacional; tarefa liberada para fins de semana e feriados | `[implementado]` |
| Importação de tarefas (CSV) | Importação de várias tarefas por JSON, com prompt para IA e revisão antes de gravar | `[implementado]` |
| Members (convite por e-mail), Clients, Tags | Membros com convite por link, Clientes, Tags | `[implementado]` |
| Workspaces e troca de workspace | Igual, com tema de cor por workspace e exclusão do workspace com todos os dados | `[implementado]` |
| Login com Google | "Continuar com Google" no modo Firebase | `[implementado]` |
| Apps de celular (iOS e Android) | Site adaptado ao celular e instalável (PWA) | `[implementado]` |
| Approvals (aprovação de horas) | | `[planejado]` |
| Time off (folgas) | | `[planejado]` |
| Ask Toggl AI | Substituído pela busca rápida (Ctrl K) | `[implementado]` (busca) |
| Integrações, apps móveis e de desktop, extensão de navegador | | fora do escopo atual |
| Planos pagos, cobrança | | fora do escopo |

Diferenças intencionais em relação ao Toggl: marca e ilustrações próprias; interface em
português por padrão; feriados nacionais do Brasil; caminho crítico e tipos de
dependência além do término para início; convite por link em vez de e-mail; modo local
que funciona sem nenhum serviço externo; tema de cor por workspace (inclusive no ícone da
aba); Quadro como visão
principal das tarefas, no jeito do Trello; tarefa aberta numa janela centralizada (o Toggl
usa painel lateral) e editada com botão Salvar (o Toggl grava cada campo na hora).

## 9.4 Glossário

| Termo na interface | Significado | No código |
|---|---|---|
| Workspace | Espaço da equipe; todo dado pertence a um | `Workspace` |
| Cor do workspace | Tema de cor do site naquele workspace (uma das cores de projeto ou o ciano padrão) | `Workspace.color`, `data-accent` |
| Convite | Link de uso único para entrar num workspace | `Invite` |
| Modo local | Dados guardados só no navegador (lowdb), sem Firebase | `mode: 'local'` |
| Modo Firebase | Dados no Cloud Firestore e login no Firebase Auth | `mode: 'firebase'` |
| Membro, administrador | Pessoa do workspace e seu papel | `Member`, `role` |
| Apontamento | Registro de tempo (início e fim) | `TimeEntry` |
| Cronômetro rodando | Apontamento sem fim | `stop = null` |
| Faturável | Tempo que gera valor para o cliente | `billable` |
| Status customizado | Status criado pela equipe, no workspace ou num projeto, que conta como um dos três padrão (a categoria) | `CustomStatus`, `Task.statusId` |
| Tarefa-mãe, subtarefa | Hierarquia de tarefas; a mãe vira barra de grupo no Gantt | `parentId` |
| Marco | Tarefa de duração zero que marca uma entrega | `isMilestone` |
| Dependência | Ligação entre duas tarefas com tipo e atraso | `TaskDependency` |
| Cascata (agendamento automático) | Empurrar sucessoras quando a predecessora atrasa | `cascadeSchedule` |
| Caminho crítico | Sequência de tarefas sem folga | `computeCriticalPath` |
| Folga | Quantos dias úteis a tarefa pode atrasar sem atrasar o projeto | `floatByTask` |
| Dia útil, feriado | Calendário de trabalho do workspace | `WorkCalendar` |
| Fins de semana e feriados | Opção que libera uma tarefa para dias não úteis | `allowNonWorkingDays` |
| Capacidade | Horas semanais disponíveis de cada membro | `weeklyCapacityHours` |
| Alocação | Distribuição da estimativa pelos dias | `computeAllocations` |
| Entrega prevista | Maior fim entre as tarefas agendadas do projeto | `projectEnd` |

## 9.5 Princípios de produto

1. **Rápido de registrar.** Começar a contar tempo é digitar e apertar Enter (ou `S`).
2. **Plano e realidade lado a lado.** A mesma tarefa tem estimativa, cronograma e tempo
   registrado; o painel mostra "6h de 14h".
3. **O cronograma se ajusta sozinho, sem surpresas.** A cascata só empurra, nunca puxa, e
   pode ser desligada.
4. **Fiel ao Toggl onde o Toggl acerta.** Mesma organização de telas, nomes e atalhos
   para quem já conhece.
5. **Publicação simples.** Site estático no GitHub Pages e no Firebase Hosting; sem Firebase,
   continua funcionando no navegador.

## 9.6 Roteiro

Prioridade de cima para baixo. Ao implementar, troque o marcador e atualize os documentos
afetados.

| Item | Estado |
|---|---|
| Cronômetro, apontamentos, calendário, lista, planilha | `[implementado]` |
| Tarefas, painel, quadro, subtarefas, dependências | `[implementado]` |
| Quadro no estilo do Trello como visão padrão: ordem manual dos cartões, arraste com rolagem automática e no toque, subtarefas com status dentro do cartão, criar na coluna, Alt + setas | `[implementado]` |
| Botão Salvar na edição de tarefa, com aviso ao sair com alterações pendentes | `[implementado]` |
| Janela da tarefa centralizada (criação e edição), em duas colunas em telas largas | `[implementado]` |
| Ícone da aba na cor do tema do workspace | `[implementado]` |
| Importação por JSON com a ordem dos cartões no Quadro (`boardPlacement`) e o status de cada subtarefa | `[implementado]` |
| Tarefa aberta do projeto na barra do cronômetro e no editor de apontamento (seletor "Tarefa") | `[implementado]` |
| Janela da tarefa: iniciar cronômetro, adicionar intervalo (início e fim) e "Meus apontamentos" editáveis | `[implementado]` |
| Progresso da tarefa em cinco estados (0 a 100% de 25 em 25) | `[implementado]` |
| Reordenar subtarefas arrastando dentro do cartão e do painel (hoje seguem a ordem do Gantt) | `[planejado]` |
| Projetos, visão geral, Gantt, caminho crítico, cascata | `[implementado]` |
| Linha do tempo de capacidade | `[implementado]` |
| Relatórios e CSV | `[implementado]` |
| Feriados e tarefas em fins de semana e feriados | `[implementado]` |
| Firebase (Auth e Firestore) com queda para o modo local (lowdb) e publicação no GitHub Pages | `[implementado]` |
| Publicação também no Firebase Hosting pelo mesmo workflow | `[implementado]` |
| Importação de tarefas por JSON (Gantt, aba Tarefas do projeto e tela de Tarefas), com prompt para IA e revisão | `[implementado]` |
| Login com Google (modo Firebase) | `[implementado]` |
| Plataforma inteira utilizável no celular (barra inferior, gaveta, telas adaptadas) | `[implementado]` |
| PWA: instalação, abertura sem internet e aviso de versão nova | `[implementado]` |
| Tema de cor por workspace (as 14 cores de projeto, paleta completa nos dois temas) | `[implementado]` |
| Excluir workspace com todos os dados (só administrador) | `[implementado]` |
| Status de tarefa customizados (workspace e projeto, ícone e cor) | `[implementado]` |
| Reordenar status customizados arrastando (hoje entram no fim da categoria) | `[planejado]` |
| Dados do Firestore disponíveis sem internet (cache persistente do SDK) | `[planejado]` |
| Sincronizar com o Firebase o que foi feito no modo local durante uma queda | `[planejado]` |
| Registro de auditoria (o Firebase Auth já limita tentativas de login) | `[planejado]` |
| Convite de membro por e-mail (hoje é por link) | `[planejado]` |
| Folgas (Time off) descontando da capacidade | `[planejado]` |
| Aprovação de horas (Approvals) | `[planejado]` |
| Relatórios salvos e links de compartilhamento | `[planejado]` |
| Anexos e tarefas privadas | `[planejado]` |
| Linha de base do cronograma (planejado x atual) | `[planejado]` |
| Virtualização de linhas no Gantt e paginação de tarefas | `[planejado]` |
| Dividir o pacote da web por rota (Relatórios, Gestão e Configurações já vêm sob demanda) | `[em andamento]` |
| Atualização em tempo real entre pessoas (ouvintes do Firestore) | `[planejado]` |
| Importação de apontamentos e tarefas do Toggl (CSV) | `[planejado]` |
