// Aviso do treino do dia (docs/treino-aviso-recordes.md): quando aparece e o anel da semana.
import { formatTime, logicalDayKey, minutesOf, weekdayOfKey, type DayKey } from "../time/dates.ts";
import { todayStatus } from "./schedule.ts";
import type { ProgramDay, TrainingProgram, TrainingReminder, TrainingSession } from "./types.ts";

export interface WeekProgress {
  /** Treinos concluídos na semana (qualquer ficha). */
  done: number;
  /** Treinos da ficha ativa planejados para os dias da semana. */
  planned: number;
}

export function weekProgress(weekKeys: readonly DayKey[], program: TrainingProgram | null, sessions: readonly TrainingSession[]): WeekProgress {
  const keys = new Set(weekKeys);
  const done = sessions.filter((s) => s.status === "concluida" && keys.has(s.dayKey)).length;
  const planned = program && !program.archived ? weekKeys.reduce((n, k) => n + program.days.filter((d) => d.weekdays.includes(weekdayOfKey(k))).length, 0) : 0;
  return { done, planned };
}

export interface ReminderInput {
  now: Date;
  timeZone: string;
  reminder: TrainingReminder;
  program: TrainingProgram | null;
  /** Sessões recentes (ao menos as desta semana). */
  sessions: readonly TrainingSession[];
  activeSession: TrainingSession | null;
  /** Os 7 dias da semana atual. */
  weekKeys: readonly DayKey[];
}

export interface ReminderView extends WeekProgress {
  todayKey: DayKey;
  program: TrainingProgram;
  days: ProgramDay[];
}

/**
 * O aviso aparece com o aviso ligado, treino planejado para hoje na ficha ativa, nada feito hoje nem em andamento,
 * depois do horário e sem "Agora não" hoje. Senão, null.
 */
export function reminderFor({ now, timeZone, reminder, program, sessions, activeSession, weekKeys }: ReminderInput): ReminderView | null {
  if (!reminder.enabled) return null;
  const todayKey = logicalDayKey(now, timeZone);
  if (reminder.dismissedDay === todayKey) return null;
  // Entre 00:00 e 03:59 o dia lógico ainda é o anterior: o relógio fica antes do horário e nada aparece.
  if (minutesOf(formatTime(now, timeZone)) < minutesOf(reminder.time)) return null;
  const status = todayStatus({ todayKey, activeSession, program, sessions });
  if (status.kind !== "planejado") return null;
  const usable = status.days.filter((d) => d.exercises.length > 0);
  if (usable.length === 0) return null;
  return { todayKey, program: status.program, days: usable, ...weekProgress(weekKeys, status.program, sessions) };
}
