// Progresso da tarefa em cinco estados (0, 25, 50, 75 e 100%), no lugar de um controle
// deslizante: cada estado é um círculo preenchido na fração correspondente. Valor fora dos
// cinco (média das subtarefas, importação, tarefa antiga) marca o estado mais próximo e
// mostra o número exato no rótulo dele, para não esconder o valor real.
import clsx from 'clsx';
import { useRef, type KeyboardEvent } from 'react';
import { useT } from '../../i18n';
import styles from './ProgressPicker.module.css';

export const PROGRESS_STEPS = [0, 25, 50, 75, 100] as const;

/** Índice do estado mais próximo de um percentual qualquer. */
export const nearestProgressStep = (value: number) =>
  Math.min(PROGRESS_STEPS.length - 1, Math.max(0, Math.round(value / 25)));

/** Círculo com a fatia de `fraction` (0 a 1) preenchida a partir do topo, no sentido horário. */
export function ProgressPie({ fraction, size = 18 }: { fraction: number; size?: number }) {
  const center = 9;
  const radius = 5.5;
  const angle = fraction * 2 * Math.PI;
  const x = center + radius * Math.sin(angle);
  const y = center - radius * Math.cos(angle);
  return (
    <svg width={size} height={size} viewBox="0 0 18 18" aria-hidden className={styles.pie}>
      <circle cx={center} cy={center} r={8} className={styles.pieRing} />
      {fraction >= 1 ? (
        <circle cx={center} cy={center} r={radius} className={styles.pieFill} />
      ) : fraction > 0 ? (
        <path
          d={`M${center} ${center} L${center} ${center - radius} A${radius} ${radius} 0 ${fraction > 0.5 ? 1 : 0} 1 ${x} ${y} Z`}
          className={styles.pieFill}
        />
      ) : null}
    </svg>
  );
}

export function ProgressPicker({
  value,
  onChange,
  disabled = false,
  title,
}: {
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  /** Motivo do bloqueio (tarefa-mãe, concluída), mostrado ao passar o mouse. */
  title?: string;
}) {
  const t = useT();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const selected = nearestProgressStep(value);
  const exact = value !== PROGRESS_STEPS[selected];

  // Grupo de rádio: as setas trocam o estado e levam o foco junto (Tab entra e sai do grupo).
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const delta = event.key === 'ArrowRight' || event.key === 'ArrowUp' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowDown' ? -1 : 0;
    const target = event.key === 'Home' ? 0 : event.key === 'End' ? PROGRESS_STEPS.length - 1 : selected + delta;
    if ((delta === 0 && event.key !== 'Home' && event.key !== 'End') || target < 0 || target >= PROGRESS_STEPS.length) return;
    event.preventDefault();
    onChange(PROGRESS_STEPS[target]!);
    refs.current[target]?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={t.tasks.progress}
      aria-disabled={disabled || undefined}
      className={clsx(styles.group, disabled && styles.disabled)}
      title={title}
      onKeyDown={disabled ? undefined : onKeyDown}
    >
      {PROGRESS_STEPS.map((step, index) => {
        const checked = index === selected;
        const label = checked && exact ? `${value}%` : `${step}%`;
        return (
          <button
            key={step}
            ref={(element) => {
              refs.current[index] = element;
            }}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={`${t.tasks.progressLevels[index]} (${label})`}
            title={title ? undefined : `${t.tasks.progressLevels[index]} (${step}%)`}
            tabIndex={checked ? 0 : -1}
            disabled={disabled}
            className={clsx(styles.step, index <= selected && styles.reached, checked && styles.checked)}
            onClick={() => step !== value && onChange(step)}
          >
            <ProgressPie fraction={(checked && exact ? value : step) / 100} />
            <span className={styles.label}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}
