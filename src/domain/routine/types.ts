// Rotina (escopo aprovado em 13/12/2026, docs/rotina-escopo.md): hábitos, deveres e lembretes em
// Diário, Semanal e Mensal, com o check que carrega e vira check.
import type { AttributeId } from "../game/attributes.ts";
import type { DayKey, TimeOfDay } from "../time/dates.ts";

export type RoutineKind = "habito" | "dever" | "lembrete";
export type RoutinePeriod = "dia" | "semana" | "mes";

export const ROUTINE_KINDS: readonly RoutineKind[] = ["habito", "dever", "lembrete"];
export const ROUTINE_PERIODS: readonly RoutinePeriod[] = ["dia", "semana", "mes"];

export const NAME_MAX = 60;
export const TIMES_MAX = 20;
/** Dia do mês que quer dizer "último dia do mês". */
export const LAST_DAY = 0;

export interface RoutineItem {
  id: string;
  /**
   * A atividade que o item é, para o XP: não muda com o nome, o período nem as vezes. É o próprio id, ou o da tarefa
   * excluída que este item continua.
   */
  activity: string;
  name: string;
  kind: RoutineKind;
  period: RoutinePeriod;
  /** Vezes no período (só o hábito passa de 1). */
  times: number;
  /** Diário: dias da semana (0 = domingo); null = todos. */
  weekdays: number[] | null;
  /** Semanal: o prazo do dever ou o dia do lembrete (0 = domingo). */
  dueWeekday: number | null;
  /** Mensal: o prazo do dever ou o dia do lembrete (1–28; LAST_DAY = último dia). */
  dueMonthDay: number | null;
  /** Horário (obrigatório no lembrete). */
  time: TimeOfDay | null;
  /** Dever de uma vez só: a data (aparece a partir do período dela e fica até ser feito). */
  onceDate: DayKey | null;
  /** O atributo do herói que o item evolui; null = nenhum escolhido (vale Disciplina). */
  attribute: AttributeId | null;
  order: number;
  paused: boolean;
  createdAt: string;
  updatedAt: string;
}

/** Marcações de um item num período (desmarcar tudo apaga o registro). */
export interface RoutineCheck {
  /** `${itemId}|${periodKey}` */
  id: string;
  itemId: string;
  /** Dia ("2026-12-13"), semana ("S2026-12-07"), mês ("M2026-12") ou "U" (dever de uma vez só). */
  periodKey: string;
  count: number;
  /** Dia lógico e momento da última marcação. */
  lastDay: DayKey;
  lastAt: string;
  /** Quantas vezes eram pedidas quando a tarefa mudou de período (some quando ela volta ou é marcada de novo). */
  asked?: number;
}

/** O que a folha de criar e editar entrega (já validado). */
export interface RoutineItemInput {
  name: string;
  kind: RoutineKind;
  period: RoutinePeriod;
  times: number;
  weekdays: number[] | null;
  dueWeekday: number | null;
  dueMonthDay: number | null;
  time: TimeOfDay | null;
  onceDate: DayKey | null;
  attribute: AttributeId | null;
}

/** Um item como aparece na lista de um período. */
export interface RoutineRow {
  item: RoutineItem;
  /** Chave das marcações deste item agora. */
  key: string;
  count: number;
  done: boolean;
  /** Lembrete perto do horário (a partir de 1 h antes), ainda por fazer: sobe para o topo. */
  near: boolean;
  /** Dever de uma vez só com a data já passada, ainda por fazer. */
  overdueSince: DayKey | null;
  meta: string;
}
