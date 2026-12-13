// Planejado × realizado na semana, treino de hoje e próximo treino da ficha ativa.
// Tudo calculado na leitura a partir das sessões: nada derivado é guardado.
import { weekdayOfKey, type DayKey } from "../time/dates.ts";
import type { ProgramDay, TrainingProgram, TrainingSession } from "./types.ts";

export interface WeekDayPlan {
  dayKey: DayKey;
  /** Sessões concluídas neste dia lógico, em ordem de início. */
  done: TrainingSession[];
  /** Dias da ficha ativa planejados para este dia da semana. */
  planned: ProgramDay[];
  /** Há uma sessão em andamento ou pausada iniciada neste dia. */
  active: boolean;
}

const byStart = (a: TrainingSession, b: TrainingSession) => Date.parse(a.startedAt) - Date.parse(b.startedAt);

export function weekPlan(dayKeys: readonly DayKey[], program: TrainingProgram | null, sessions: readonly TrainingSession[]): WeekDayPlan[] {
  return dayKeys.map((dayKey) => {
    const weekday = weekdayOfKey(dayKey);
    return {
      dayKey,
      done: sessions.filter((s) => s.dayKey === dayKey && s.status === "concluida").sort(byStart),
      planned: program && !program.archived ? program.days.filter((d) => d.weekdays.includes(weekday)) : [],
      active: sessions.some((s) => s.dayKey === dayKey && s.status !== "concluida"),
    };
  });
}

/**
 * Próximo treino: o dia da ficha depois do dia da sessão concluída mais recente dessa ficha
 * (voltando ao primeiro no fim); sem sessões, ou se aquele dia não existe mais, o primeiro dia.
 */
export function nextProgramDay(program: TrainingProgram, sessions: readonly TrainingSession[]): ProgramDay | null {
  if (program.days.length === 0) return null;
  const last = sessions
    .filter((s) => s.status === "concluida" && s.programId === program.id && s.finishedAt !== null)
    .sort((a, b) => Date.parse(b.finishedAt as string) - Date.parse(a.finishedAt as string))[0];
  const index = last ? program.days.findIndex((d) => d.id === last.dayId) : -1;
  return program.days[index < 0 ? 0 : (index + 1) % program.days.length] ?? null;
}

/** Cartão de hoje (Treino e Início), por ordem de prioridade (seção 10 do escopo). */
export type TodayStatus =
  | { kind: "ativo"; session: TrainingSession }
  | { kind: "concluido"; sessions: TrainingSession[] }
  | { kind: "planejado"; program: TrainingProgram; days: ProgramDay[] }
  | { kind: "proximo"; program: TrainingProgram; day: ProgramDay }
  | { kind: "sem-ficha" }
  | { kind: "ficha-vazia"; program: TrainingProgram };

export interface TodayInput {
  todayKey: DayKey;
  activeSession: TrainingSession | null;
  program: TrainingProgram | null;
  /** Sessões recentes (ao menos as de hoje e as da ficha ativa). */
  sessions: readonly TrainingSession[];
}

export function todayStatus({ todayKey, activeSession, program, sessions }: TodayInput): TodayStatus {
  if (activeSession && activeSession.status !== "concluida") return { kind: "ativo", session: activeSession };
  const doneToday = sessions.filter((s) => s.dayKey === todayKey && s.status === "concluida").sort(byStart);
  if (doneToday.length > 0) return { kind: "concluido", sessions: doneToday };
  if (!program || program.archived) return { kind: "sem-ficha" };
  const plannedToday = program.days.filter((d) => d.weekdays.includes(weekdayOfKey(todayKey)));
  if (plannedToday.length > 0) return { kind: "planejado", program, days: plannedToday };
  const next = nextProgramDay(program, sessions);
  return next ? { kind: "proximo", program, day: next } : { kind: "ficha-vazia", program };
}
