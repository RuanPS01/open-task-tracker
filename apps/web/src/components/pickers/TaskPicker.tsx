// Seletor "Tarefa" do cronômetro e do apontamento: só tarefas abertas (categoria diferente
// de concluída), na ordem do cronograma, com as subtarefas recuadas. Com projeto escolhido
// lista só as tarefas dele; sem projeto, agrupa por projeto e escolher a tarefa leva o
// projeto junto (a camada de dados faria o mesmo, porque o apontamento herda o projeto).
import type { Id, Project, Task } from '@ott/shared';
import clsx from 'clsx';
import { CircleSlash } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { useProjects } from '../../data/projects';
import { useTasks } from '../../data/tasks';
import { buildRows } from '../../features/gantt/ganttModel';
import { useT } from '../../i18n';
import { useFormat } from '../../lib/format';
import { Popover, type PopoverTriggerProps } from '../ui/Popover';
import { ColorDot } from '../ui/ProjectLabel';
import type { ProjectTaskValue } from './ProjectTaskPicker';
import { TaskStatusIcon } from './TaskStatus';
import styles from './Picker.module.css';

interface Props {
  /** O projeto do valor filtra a lista; nulo mostra as tarefas abertas de todos os projetos. */
  value: ProjectTaskValue;
  onChange: (value: ProjectTaskValue, task: Task | null) => void;
  trigger: (props: PopoverTriggerProps) => ReactNode;
  placement?: 'bottom-start' | 'bottom-end';
}

interface Group {
  key: string;
  project: Project | null;
  rows: { task: Task; depth: number }[];
}

/** Recuo por nível de subtarefa, em pixels. */
const INDENT = 14;

export function TaskPicker({ value, onChange, trigger, placement = 'bottom-start' }: Props) {
  const t = useT();
  const format = useFormat();
  const { data: projects = [] } = useProjects();
  const { data: tasks = [] } = useTasks();
  const [query, setQuery] = useState('');
  const normalized = query.trim().toLowerCase();

  const groups = useMemo(() => {
    const open = tasks.filter((task) => task.status !== 'done' && (value.projectId === null || task.projectId === value.projectId));
    const byProject = new Map<Id | null, Task[]>();
    for (const task of open) {
      const list = byProject.get(task.projectId) ?? [];
      list.push(task);
      byProject.set(task.projectId, list);
    }
    const projectById = new Map(projects.map((project) => [project.id, project]));
    // Projeto arquivado some dos seletores, a não ser que seja o já escolhido.
    const visible = [...byProject.keys()]
      .map((id) => (id === null ? null : (projectById.get(id) ?? null)))
      .filter((project) => project === null || !project.archived || project.id === value.projectId)
      .sort((a, b) => (a === null ? 1 : b === null ? -1 : a.name.localeCompare(b.name)));
    const result: Group[] = [];
    for (const project of visible) {
      const list = byProject.get(project?.id ?? null) ?? [];
      // A busca mantém a mãe de uma subtarefa encontrada, para a árvore continuar legível.
      const matches = normalized ? list.filter((task) => task.name.toLowerCase().includes(normalized)) : list;
      if (matches.length === 0) continue;
      const keep = new Set(matches.map((task) => task.id));
      const ids = new Map(list.map((task) => [task.id, task]));
      for (const task of matches) {
        let parent = task.parentId ? ids.get(task.parentId) : undefined;
        while (parent && !keep.has(parent.id)) {
          keep.add(parent.id);
          parent = parent.parentId ? ids.get(parent.parentId) : undefined;
        }
      }
      const rows = buildRows(
        list.filter((task) => keep.has(task.id)),
        new Set(),
      ).map((row) => ({ task: row.task, depth: row.depth }));
      result.push({ key: project?.id ?? 'none', project, rows });
    }
    return result;
  }, [tasks, projects, value.projectId, normalized]);

  return (
    <Popover trigger={trigger} width={340} placement={placement}>
      {({ close }) => {
        const pick = (task: Task | null) => {
          onChange({ projectId: task ? task.projectId : value.projectId, taskId: task?.id ?? null }, task);
          setQuery('');
          close();
        };
        return (
          <div>
            <input
              className={styles.search}
              placeholder={t.timer.searchTask}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoFocus
            />
            <div className={styles.list}>
              <button type="button" className={clsx(styles.option, value.taskId === null && styles.selected)} onClick={() => pick(null)}>
                <CircleSlash size={14} />
                <span className={styles.optionLabel}>{t.timer.noTask}</span>
              </button>
              {groups.map((group) => (
                <div key={group.key}>
                  <div className={styles.groupProject}>
                    {group.project ? <ColorDot color={group.project.color} /> : null}
                    <span>{group.project ? group.project.name : t.timer.noProject}</span>
                  </div>
                  {group.rows.map(({ task, depth }) => (
                    <button
                      key={task.id}
                      type="button"
                      className={clsx(styles.option, value.taskId === task.id && styles.selected)}
                      style={{ paddingLeft: 8 + depth * INDENT }}
                      onClick={() => pick(task)}
                    >
                      <TaskStatusIcon task={task} size={14} />
                      <span className={styles.optionLabel}>{task.name}</span>
                      {task.dueDate && <span className={styles.optionMeta}>{format.dayMonth(task.dueDate)}</span>}
                    </button>
                  ))}
                </div>
              ))}
              {groups.length === 0 && (
                <div className={styles.empty}>
                  {normalized ? t.common.noResults : value.projectId ? t.timer.noOpenTasksInProject : t.timer.noOpenTasks}
                </div>
              )}
            </div>
          </div>
        );
      }}
    </Popover>
  );
}
