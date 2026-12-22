// O diário do jogo (Etapa 1.1, docs/rpg-etapa1-1.md; store `gameJournal`). Os números continuam saindo das outras abas;
// aqui fica só o que uma edição apagaria:
// - o dia aberto: o que uma tarefa editada hoje já tinha rendido, e o que o dia já pedia dela;
// - as atividades excluídas ou renomeadas, para reconhecer uma tarefa criada de novo.
import type { RoutineItem, RoutinePeriod } from "../routine/types.ts";
import { ONCE_KEY, periodRange } from "../routine/routine.ts";
import { isPlainObject } from "../shared/validation.ts";
import { addDays, isDayKey, type DayKey, type WeekStart } from "../time/dates.ts";
import { isAttributeId, type AttributeId, type Award } from "./attributes.ts";
import type { WaveTask } from "./engine.ts";
import { GAME } from "./rules.ts";

/** O XP que a tarefa já tinha rendido hoje quando foi editada: vale como foi. */
export interface KeptAward {
  key: string;
  attribute: AttributeId;
  xp: number;
  /** A marcação que rendeu e quantas vezes ela tinha; desmarcar abaixo disso devolve o XP. */
  checkId: string;
  count: number;
  /** O inimigo derrubado (itens diários); null nos semanais, mensais e de uma vez só. */
  task: WaveTask | null;
}

/** O que o dia pedia da tarefa diária antes da primeira edição de hoje. */
export interface DayDuty {
  itemId: string;
  name: string;
  times: number;
}

export interface JournalChange {
  activity: string;
  duty: DayDuty | null;
  award: KeptAward | null;
}

export interface JournalDay {
  id: string;
  kind: "dia";
  dayKey: DayKey;
  changes: JournalChange[];
}

export interface JournalActivity {
  id: string;
  kind: "atividade";
  activity: string;
  /** Os nomes que ela já teve, normalizados. */
  names: string[];
  /** O dia em que a tarefa foi excluída; null se só mudou de nome. */
  deletedOn: DayKey | null;
}

export type JournalRecord = JournalDay | JournalActivity;

export const journalDayId = (day: DayKey): string => `dia:${day}`;
export const journalActivityId = (activity: string): string => `atividade:${activity}`;

// ---------- Identidade e proteção contra XP repetido ----------

const PREFIX = "rotina:";

/** A chave do XP de um item num período. Uma tarefa de uma vez só criada de novo é outra vez dela. */
export function routineAwardKey(item: Pick<RoutineItem, "id" | "activity">, periodKey: string): string {
  return `${PREFIX}${item.activity}|${periodKey}${periodKey === ONCE_KEY && item.id !== item.activity ? `@${item.id}` : ""}`;
}

interface Range {
  start: DayKey;
  end: DayKey;
}

const inside = (day: DayKey, r: Range): boolean => day >= r.start && day <= r.end;

/** O trecho do calendário que um XP já dado cobre: o dia, a semana ou o mês da chave dele. */
function rangeOfAward(a: Pick<Award, "key" | "xp">, day: DayKey, weekStartsOn: WeekStart): Range {
  const period = a.key.slice(a.key.lastIndexOf("|") + 1);
  if (period.startsWith("S")) return { start: period.slice(1), end: addDays(period.slice(1), 6) };
  if (period.startsWith("M")) return periodRange("mes", `${period.slice(1)}-01`, weekStartsOn);
  if (period.startsWith(ONCE_KEY)) {
    const value = (Object.keys(GAME.rotinaXp) as RoutinePeriod[]).find((p) => GAME.rotinaXp[p] === a.xp) ?? "dia";
    return periodRange(value, day, weekStartsOn);
  }
  return { start: day, end: day };
}

/**
 * O XP que cada atividade já rendeu, com o trecho que ele cobre. Uma atividade não rende duas vezes no mesmo trecho,
 * qualquer que seja o período dela agora: quem rendeu na segunda como diária não rende de novo como semanal nessa
 * semana, nem como mensal nesse mês, e quem rendeu como mensal não rende como diária até o mês virar.
 */
export class AwardedSpans {
  private readonly spans = new Map<string, Array<Range & { key: string; day: DayKey }>>();
  private readonly weekStartsOn: WeekStart;
  constructor(weekStartsOn: WeekStart) {
    this.weekStartsOn = weekStartsOn;
  }
  add(day: DayKey, a: Pick<Award, "key" | "xp">): void {
    if (!a.key.startsWith(PREFIX)) return;
    const activity = a.key.slice(PREFIX.length, a.key.lastIndexOf("|"));
    const list = this.spans.get(activity) ?? [];
    list.push({ key: a.key, day, ...rangeOfAward(a, day, this.weekStartsOn) });
    this.spans.set(activity, list);
  }
  has(activity: string, key: string, day: DayKey, range: Range): boolean {
    return (this.spans.get(activity) ?? []).some((s) => s.key === key || inside(s.day, range) || inside(day, s));
  }
}

export const normalName = (name: string): string =>
  name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();

/** O último dia em que cada atividade rendeu, nos dias fechados e no diário. */
function lastAwards(records: readonly JournalRecord[], closed: ReadonlyArray<{ dayKey: DayKey; awards: readonly Award[] }>): Map<string, DayKey> {
  const last = new Map<string, DayKey>();
  const see = (key: string, day: DayKey) => {
    if (!key.startsWith(PREFIX)) return;
    const activity = key.slice(PREFIX.length, key.lastIndexOf("|"));
    if ((last.get(activity) ?? "") < day) last.set(activity, day);
  };
  for (const d of closed) for (const a of d.awards) see(a.key, d.dayKey);
  for (const r of records) if (r.kind === "dia") for (const c of r.changes) if (c.award) see(c.award.key, r.dayKey);
  return last;
}

/**
 * A atividade que uma tarefa nova continua: entre as excluídas que tiveram esse nome, a que rendeu por último. O nome só serve para religar com uma
 * tarefa que não existe mais; duas tarefas vivas com o mesmo nome são duas atividades, cada uma com o XP dela.
 */
export function deletedActivityNamed(
  name: string,
  records: readonly JournalRecord[],
  closed: ReadonlyArray<{ dayKey: DayKey; awards: readonly Award[] }>,
  items: readonly RoutineItem[],
): string | null {
  const alive = new Set(items.map((i) => i.activity));
  const wanted = normalName(name);
  const last = lastAwards(records, closed);
  const rank = (r: JournalActivity) => `${last.get(r.activity) ?? "0000-00-00"} ${r.deletedOn}`;
  const found = records
    .filter((r): r is JournalActivity => r.kind === "atividade" && r.deletedOn !== null && !alive.has(r.activity) && r.names.includes(wanted))
    .sort((a, b) => (rank(a) < rank(b) ? 1 : -1));
  return found[0]?.activity ?? null;
}

// ---------- Mudanças no diário ----------

/** Junta uma edição ao dia: vale o que o dia pedia antes da primeira, e o XP que já tinha sido ganho. */
export function withChange(day: JournalDay | null, dayKey: DayKey, change: JournalChange): JournalDay {
  const base: JournalDay = day ?? { id: journalDayId(dayKey), kind: "dia", dayKey, changes: [] };
  const old = base.changes.find((c) => c.activity === change.activity);
  if (!old) return { ...base, changes: [...base.changes, change] };
  return { ...base, changes: base.changes.map((c) => (c === old ? { ...c, award: c.award ?? change.award } : c)) };
}

/** Desmarcou a tarefa que tinha rendido: o XP guardado sai (null = nada a mudar). */
export function withoutAward(day: JournalDay, activity: string, checkId: string, count: number): JournalDay | null {
  const hit = day.changes.find((c) => c.activity === activity && c.award?.checkId === checkId && count < c.award.count);
  return hit ? { ...day, changes: day.changes.map((c) => (c === hit ? { ...c, award: null } : c)) } : null;
}

export function withNames(record: JournalActivity | null, activity: string, names: readonly string[], deletedOn: DayKey | null): JournalActivity {
  return {
    id: journalActivityId(activity),
    kind: "atividade",
    activity,
    names: [...new Set([...(record?.names ?? []), ...names.map(normalName)])],
    deletedOn: deletedOn ?? record?.deletedOn ?? null,
  };
}

// ---------- Registros (banco e backup) ----------

const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const isCount = (v: unknown): boolean => Number.isInteger(v) && (v as number) >= 1;

const isDuty = (v: unknown): boolean => isPlainObject(v) && isText(v.itemId) && isText(v.name) && isCount(v.times);

function isKeptTask(v: unknown): boolean {
  return isPlainObject(v) && isText(v.key) && v.area === "rotina" && isText(v.name) && v.status === "feito" && typeof v.xp === "number" && v.xp >= 0;
}

function isKeptAward(v: unknown): boolean {
  if (!isPlainObject(v) || !isText(v.key) || !v.key.startsWith(PREFIX) || !v.key.includes("|")) return false;
  return isAttributeId(v.attribute) && isCount(v.xp) && isText(v.checkId) && isCount(v.count) && (v.task === null || isKeptTask(v.task));
}

const isChange = (v: unknown): boolean => isPlainObject(v) && isText(v.activity) && (v.duty === null || isDuty(v.duty)) && (v.award === null || isKeptAward(v.award));

export function isJournalRecord(v: unknown): v is JournalRecord {
  if (!isPlainObject(v)) return false;
  if (v.kind === "dia") {
    if (!isDayKey(v.dayKey) || v.id !== journalDayId(v.dayKey) || !Array.isArray(v.changes) || !v.changes.every(isChange)) return false;
    return new Set(v.changes.map((c: JournalChange) => c.activity)).size === v.changes.length;
  }
  if (v.kind !== "atividade" || !isText(v.activity) || v.id !== journalActivityId(v.activity)) return false;
  return Array.isArray(v.names) && v.names.length > 0 && v.names.every(isText) && (v.deletedOn === null || isDayKey(v.deletedOn));
}
