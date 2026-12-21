// Tempo da tarefa na janela da tarefa: o formulário "Adicionar intervalo" (início e fim,
// como o modo manual do cronômetro) e a lista dos apontamentos da própria pessoa nesta
// tarefa, com início e fim editáveis na linha. Como subtarefas e dependências, são outros
// registros: gravam na hora, fora do rascunho da tarefa.
import { formatClock, fromIsoDate, toIsoDate, type Task, type TimeEntry } from '@ott/shared';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useCreateTimeEntry, useDeleteTimeEntry, useTaskTimeEntries, useUpdateTimeEntry } from '../../data/timeEntries';
import { DurationInput, TimeInput } from '../../components/pickers/TimeInputs';
import { Button, IconButton } from '../../components/ui/Button';
import { Calendar } from '../../components/ui/Calendar';
import { useConfirm } from '../../components/ui/Confirm';
import { Input } from '../../components/ui/Field';
import { Popover } from '../../components/ui/Popover';
import { toast } from '../../components/ui/Toast';
import { useT } from '../../i18n';
import { useFormat } from '../../lib/format';
import { Section } from './TaskPanel';
import styles from './TaskTimeSection.module.css';

const DAY_MS = 86_400_000;
/** Quantos apontamentos aparecem antes de "Mostrar todos". */
const VISIBLE = 5;

/** Fim antes do início (ou igual) quer dizer que passou da meia-noite, como no cronômetro. */
const endAfter = (start: Date, end: Date) => (end <= start ? new Date(end.getTime() + DAY_MS) : end);

/** Intervalo padrão: uma hora terminando agora, em minutos redondos. */
function defaultRange(): { start: Date; end: Date } {
  const end = new Date();
  end.setSeconds(0, 0);
  return { start: new Date(end.getTime() - 3_600_000), end };
}

export function TaskIntervalForm({ task, onClose }: { task: Task; onClose: () => void }) {
  const t = useT();
  const format = useFormat();
  const create = useCreateTimeEntry();
  const [range, setRange] = useState(defaultRange);
  const [description, setDescription] = useState('');
  const seconds = Math.max(0, (range.end.getTime() - range.start.getTime()) / 1000);

  const changeDay = (iso: string) => {
    const start = fromIsoDate(iso);
    start.setHours(range.start.getHours(), range.start.getMinutes(), 0, 0);
    setRange({ start, end: new Date(start.getTime() + seconds * 1000) });
  };

  const submit = () => {
    create.mutate(
      {
        taskId: task.id,
        description: description.trim() || task.name,
        start: range.start.toISOString(),
        stop: range.end.toISOString(),
      },
      {
        onSuccess: () => {
          toast.success(t.tasks.intervalAdded);
          onClose();
        },
      },
    );
  };

  return (
    <div className={styles.form} role="group" aria-label={t.tasks.addInterval}>
      <div className={styles.fields}>
        <div className={styles.field}>
          <span className={styles.label}>{t.timer.date}</span>
          <Popover
            initialFocus={-1}
            trigger={({ ref, getProps }) => (
              <button ref={ref} type="button" className={styles.dateButton} {...getProps()}>
                {format.dayLabel(range.start)}
              </button>
            )}
          >
            {({ close }) => (
              <Calendar
                start={toIsoDate(range.start)}
                onSelect={(day) => {
                  changeDay(day);
                  close();
                }}
              />
            )}
          </Popover>
        </div>
        <div className={styles.field}>
          <span className={styles.label}>{t.timer.startTime}</span>
          <TimeInput
            className={styles.time}
            value={range.start}
            display={format.time(range.start)}
            onCommit={(start) => setRange({ start, end: new Date(start.getTime() + seconds * 1000) })}
            aria-label={t.timer.startTime}
          />
        </div>
        <div className={styles.field}>
          <span className={styles.label}>{t.timer.endTime}</span>
          <TimeInput
            className={styles.time}
            value={range.end}
            display={format.time(range.end)}
            onCommit={(end) => setRange({ start: range.start, end: endAfter(range.start, end) })}
            aria-label={t.timer.endTime}
          />
        </div>
        <div className={styles.field}>
          <span className={styles.label}>{t.timer.duration}</span>
          <DurationInput
            className={styles.time}
            seconds={seconds}
            display={formatClock(seconds)}
            onCommit={(value) => value && setRange({ start: range.start, end: new Date(range.start.getTime() + value * 1000) })}
            aria-label={t.timer.duration}
          />
        </div>
      </div>
      <Input
        value={description}
        placeholder={task.name}
        aria-label={t.timer.addDescription}
        onChange={(event) => setDescription(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault();
            submit();
          }
        }}
      />
      <div className={styles.actions}>
        <Button size="sm" variant="ghost" onClick={onClose}>
          {t.common.cancel}
        </Button>
        <Button size="sm" variant="primary" onClick={submit} disabled={seconds <= 0} loading={create.isPending}>
          {t.tasks.addInterval}
        </Button>
      </div>
    </div>
  );
}

function EntryRow({ entry, task }: { entry: TimeEntry; task: Task }) {
  const t = useT();
  const format = useFormat();
  const confirm = useConfirm();
  const update = useUpdateTimeEntry();
  const remove = useDeleteTimeEntry();
  const start = new Date(entry.start);
  const stop = entry.stop ? new Date(entry.stop) : null;

  const destroy = async () => {
    const ok = await confirm({ title: t.timer.deleteEntry, text: t.timer.deleteEntryConfirm, confirmLabel: t.common.delete, danger: true });
    if (!ok) return;
    remove.mutate(entry.id, { onSuccess: () => toast.success(t.timer.entryDeleted) });
  };

  return (
    <li className={styles.entry}>
      <span className={styles.entryDay}>{format.dayLabel(start)}</span>
      <span className={styles.entryTimes}>
        <TimeInput
          className={styles.entryTime}
          value={start}
          display={format.time(start)}
          // Mover o início mantém o fim; o serviço recusa fim antes do início.
          onCommit={(value) => update.mutate({ id: entry.id, start: value.toISOString() })}
          aria-label={t.timer.startTime}
        />
        <span className={styles.dash}>-</span>
        {stop ? (
          <TimeInput
            className={styles.entryTime}
            value={stop}
            display={format.time(stop)}
            onCommit={(value) => update.mutate({ id: entry.id, stop: endAfter(start, value).toISOString() })}
            aria-label={t.timer.endTime}
          />
        ) : (
          <span className={styles.running}>{t.nav.running}</span>
        )}
      </span>
      <span className={styles.entryDuration}>{formatClock(entry.duration)}</span>
      <span className={styles.entryDescription} title={entry.description}>
        {entry.description && entry.description !== task.name ? entry.description : ''}
      </span>
      {stop && <IconButton icon={<Trash2 />} label={t.timer.deleteEntry} size="sm" onClick={() => void destroy()} />}
    </li>
  );
}

/** Seção "Meus apontamentos": só aparece quando a pessoa já registrou tempo na tarefa. */
export function TaskTimeEntries({ task }: { task: Task }) {
  const t = useT();
  const { data: entries = [] } = useTaskTimeEntries(task.id);
  const [showAll, setShowAll] = useState(false);
  if (entries.length === 0) return null;
  const visible = showAll ? entries : entries.slice(0, VISIBLE);
  return (
    <Section title={t.tasks.myEntries} count={entries.length}>
      <ul className={styles.entries}>
        {visible.map((entry) => (
          <EntryRow key={entry.id} entry={entry} task={task} />
        ))}
      </ul>
      {entries.length > VISIBLE && (
        <Button size="sm" variant="ghost" className={styles.more} onClick={() => setShowAll(!showAll)}>
          {showAll ? t.tasks.showFewerEntries : t.tasks.showAllEntries(entries.length)}
        </Button>
      )}
    </Section>
  );
}
