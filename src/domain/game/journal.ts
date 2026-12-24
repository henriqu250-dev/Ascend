// O diário do jogo (Etapa 1.1, docs/rpg-etapa1-1.md; store `gameJournal`). Os números continuam saindo das outras abas;
// aqui fica só o que uma edição apagaria:
// - o dia aberto: o que uma tarefa editada hoje já tinha rendido, e o que o dia já pedia dela;
// - as atividades excluídas ou renomeadas, para perguntar se uma tarefa criada de novo é a mesma;
// - a parte da Rotina de um dia que virou e ainda não pôde ser gravado inteiro.
import { ROUTINE_PERIODS, type RoutineCheck, type RoutineItem, type RoutinePeriod } from "../routine/types.ts";
import { checkId, isRoutineCheckRecord, ONCE_KEY, periodKeyOf, periodRange, rowsFor } from "../routine/routine.ts";
import { isIsoDateTime, isPlainObject } from "../shared/validation.ts";
import { addDays, isDayKey, type DayKey, type WeekStart } from "../time/dates.ts";
import { DEFAULT_ATTRIBUTE, isAttributeId, type AttributeId, type Award } from "./attributes.ts";
import { isDayPart, type FrozenDay, type GameDay } from "./days.ts";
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
  /** Como a tarefa estava ao ser excluída (os registros mais antigos não têm). */
  last?: DeletedTask;
}

/** A tarefa excluída, com as marcações dos períodos que ainda corriam: se ela voltar, volta como estava. */
export interface DeletedTask {
  itemId: string;
  name: string;
  period: RoutinePeriod;
  times: number;
  onceDate: DayKey | null;
  at: string;
  checks: RoutineCheck[];
}

/** A Rotina de um dia que virou enquanto o resto do jogo não podia ser lido. Sai quando o dia é gravado. */
export interface JournalRoutine {
  id: string;
  kind: "rotina";
  dayKey: DayKey;
  day: GameDay;
}

export type JournalRecord = JournalDay | JournalActivity | JournalRoutine;

export const journalDayId = (day: DayKey): string => `dia:${day}`;
export const journalRoutineId = (day: DayKey): string => `rotina:${day}`;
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

export const activityOf = (key: string): string => key.slice(PREFIX.length, key.lastIndexOf("|"));
export const periodOf = (key: string): string => key.slice(key.lastIndexOf("|") + 1);

/** O trecho do calendário de uma chave de semana ou de mês; null nas outras. */
export function rangeOfKey(periodKey: string): Range | null {
  if (periodKey.startsWith("S")) return { start: periodKey.slice(1), end: addDays(periodKey.slice(1), 6) };
  if (periodKey.startsWith("M")) return periodRange("mes", `${periodKey.slice(1)}-01`, 1);
  return null;
}

/** O trecho do calendário que um XP já dado cobre: o dia, a semana ou o mês da chave dele. */
function rangeOfAward(a: Pick<Award, "key" | "xp">, day: DayKey, weekStartsOn: WeekStart): Range {
  const period = periodOf(a.key);
  const range = rangeOfKey(period);
  if (range) return range;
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
    const range = rangeOfAward(a, day, this.weekStartsOn);
    // Um XP antigo gravado fora do período da chave (falha P7) conta só no período dele.
    const list = this.spans.get(activityOf(a.key)) ?? [];
    list.push({ key: a.key, day: inside(day, range) ? day : range.end, ...range });
    this.spans.set(activityOf(a.key), list);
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

// ---------- A mesma atividade? ----------

/** Uma tarefa excluída que teve o nome pedido. O nome só sugere: quem diz se é a mesma é o usuário. */
export interface IdentityCandidate {
  activity: string;
  /** O nome que ela tinha quando foi excluída. */
  name: string;
  period: RoutinePeriod | null;
  deletedOn: DayKey;
  last: DeletedTask | null;
  earned: Earned;
}

/** O que uma atividade já rendeu, para dizer quando ela volta a render. */
export interface Earned {
  activity: string;
  awards: ReadonlyArray<{ dayKey: DayKey; key: string; xp: number }>;
  today: DayKey;
  weekStartsOn: WeekStart;
}

export interface IdentitySources {
  records: readonly JournalRecord[];
  closed: ReadonlyArray<{ dayKey: DayKey; awards: readonly Award[] }>;
  items: readonly RoutineItem[];
  today: DayKey;
  weekStartsOn: WeekStart;
}

/** Tudo o que uma atividade já rendeu, nos dias fechados e no diário. */
export function awardsOf(src: Pick<IdentitySources, "records" | "closed">, activity: string): Array<{ dayKey: DayKey; key: string; xp: number }> {
  const out = src.closed.flatMap((d) => d.awards.map((a) => ({ dayKey: d.dayKey, key: a.key, xp: a.xp })));
  for (const r of src.records) {
    if (r.kind === "dia") for (const { award } of r.changes) if (award) out.push({ dayKey: r.dayKey, key: award.key, xp: award.xp });
    if (r.kind === "rotina") out.push(...r.day.awards.map((a) => ({ dayKey: r.dayKey, key: a.key, xp: a.xp })));
  }
  return out.filter((a) => a.key.startsWith(PREFIX) && activityOf(a.key) === activity);
}

/**
 * As tarefas excluídas que tiveram esse nome (sem contar acentos, maiúsculas e espaços), a excluída por último primeiro.
 * Com `item` (renomear), só as excluídas antes de ele nascer: duas tarefas que existiram ao mesmo tempo são diferentes.
 */
export function identityCandidates(name: string, src: IdentitySources, item: RoutineItem | null = null): IdentityCandidate[] {
  const alive = new Set(src.items.map((i) => i.activity));
  const wanted = normalName(name);
  const at = (r: JournalActivity) => r.last?.at ?? `${r.deletedOn}T00:00:00.000Z`;
  return src.records
    .filter((r): r is JournalActivity & { deletedOn: DayKey } => r.kind === "atividade" && r.deletedOn !== null && !alive.has(r.activity) && r.names.includes(wanted))
    .filter((r) => item === null || at(r) <= item.createdAt)
    .sort((a, b) => (at(a) < at(b) ? 1 : -1))
    .map((r) => ({
      activity: r.activity,
      name: r.last?.name ?? r.names.at(-1)!,
      period: r.last?.period ?? null,
      deletedOn: r.deletedOn,
      last: r.last ?? null,
      earned: { activity: r.activity, awards: awardsOf(src, r.activity), today: src.today, weekStartsOn: src.weekStartsOn },
    }));
}

/** O primeiro dia, de hoje em diante, em que a atividade pode render com esse período. */
export function earnsAgainOn({ activity, awards, today, weekStartsOn }: Earned, period: RoutinePeriod): DayKey {
  const spans = new AwardedSpans(weekStartsOn);
  for (const a of awards) spans.add(a.dayKey, a);
  let day = today;
  // Um XP cobre no máximo um mês: dois meses de folga bastam.
  for (let i = 0; i < 62 && spans.has(activity, `${PREFIX}${activity}|${periodKeyOf(period, day, weekStartsOn)}`, day, periodRange(period, day, weekStartsOn)); i++) day = addDays(day, 1);
  return day;
}

/** As marcações com que a mesma tarefa volta: as dos períodos que ainda correm. */
export function returningChecks(last: DeletedTask | null, item: RoutineItem, today: DayKey, now: Date): RoutineCheck[] {
  if (!last) return [];
  return last.checks
    .filter((c) => (c.periodKey === ONCE_KEY ? last.onceDate !== null && last.onceDate === item.onceDate : inside(today, rangeOfKey(c.periodKey) ?? { start: c.periodKey, end: c.periodKey })))
    .map((c) => {
      const moved = { ...c, id: checkId(item.id, c.periodKey), itemId: item.id };
      // Só a marcação do período em que a tarefa volta pode ser concluída por ela pedir menos vezes.
      return keyKind(c.periodKey) === (item.onceDate !== null ? ONCE_KEY : item.period) ? completedByEdit(moved, last.times, item.times, today, now) : moved;
    });
}

/** De que período é uma chave de marcação. */
const keyKind = (periodKey: string): RoutinePeriod | typeof ONCE_KEY => (periodKey === ONCE_KEY ? ONCE_KEY : periodKey.startsWith("S") ? "semana" : periodKey.startsWith("M") ? "mes" : "dia");

/**
 * Diminuir as vezes até o que já estava feito conclui a tarefa, e o gesto é o de agora: a marcação passa a ser de hoje.
 * `before` é quanto ela pedia; se a tarefa andou por outro período, vale o que pedia quando saiu deste.
 */
export function completedByEdit(check: RoutineCheck, before: number, after: number, today: DayKey, now: Date): RoutineCheck {
  const { asked, ...rest } = check;
  if (check.count < (asked ?? before) && check.count >= after) return { ...rest, lastDay: today, lastAt: now.toISOString() };
  return asked === undefined ? check : rest;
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

export function withName(record: JournalActivity | null, activity: string, name: string, deleted: { on: DayKey; last: DeletedTask } | null): JournalActivity {
  const last = deleted?.last ?? record?.last;
  return {
    id: journalActivityId(activity),
    kind: "atividade",
    activity,
    names: [...new Set([...(record?.names ?? []), normalName(name)])],
    deletedOn: deleted?.on ?? record?.deletedOn ?? null,
    ...(last ? { last } : {}),
  };
}

/** A atividade continua noutra tarefa: o XP de hoje e o que o dia pedia passam para ela (null = nada a mudar). */
export function continuedBy(day: JournalDay, activity: string, itemId: string): JournalDay | null {
  if (!day.changes.some((c) => c.activity === activity)) return null;
  const moved = (c: JournalChange): JournalChange => ({
    ...c,
    duty: c.duty && { ...c.duty, itemId },
    award: c.award && { ...c.award, checkId: checkId(itemId, periodOf(c.award.checkId)), task: c.award.task && { ...c.award.task, key: `${PREFIX}${itemId}` } },
  });
  return { ...day, changes: day.changes.map((c) => (c.activity === activity ? moved(c) : c)) };
}

/**
 * O relógio voltou e um dia já gravado vai ser reaberto: o que ele valia e as tarefas de agora já não contam (excluídas ou
 * editadas depois) vai para o diário, para o dia continuar valendo o mesmo.
 */
export function reopenedChanges(f: FrozenDay, items: readonly RoutineItem[], checks: readonly RoutineCheck[], records: readonly JournalRecord[], weekStartsOn: WeekStart): JournalChange[] {
  const gone = new Map(records.flatMap((r) => (r.kind === "atividade" && r.last ? [[r.activity, r.last] as const] : [])));
  const changes = new Map<string, JournalChange>();
  const change = (activity: string) => {
    const c = changes.get(activity) ?? { activity, duty: null, award: null };
    changes.set(activity, c);
    return c;
  };
  const rows = new Set(rowsFor("dia", items, checks, { today: f.dayKey, weekStartsOn, minutes: 0 }).filter((r) => r.item.onceDate === null).map((r) => r.item.id));
  /** Se a tarefa, como está agora, ainda usa essa chave (o período ou o dia da semana pode ter mudado). */
  const uses = (i: RoutineItem, key: string) => (i.onceDate !== null ? key === ONCE_KEY : i.period === "dia" ? key === f.dayKey && rows.has(i.id) : key.startsWith(i.period === "semana" ? "S" : "M"));
  for (const a of f.awards) {
    if (!a.key.startsWith(PREFIX)) continue;
    const activity = activityOf(a.key);
    const periodKey = periodOf(a.key).split("@")[0]!;
    const item = items.find((i) => i.activity === activity);
    const itemId = item?.id ?? gone.get(activity)?.itemId ?? activity;
    const check = checks.find((c) => c.id === checkId(itemId, periodKey));
    const counts = item && check && check.count >= item.times && check.lastDay === f.dayKey && uses(item, periodKey) && GAME.rotinaXp[item.period] === a.xp && (item.attribute ?? DEFAULT_ATTRIBUTE) === a.attribute;
    if (counts) continue;
    const task = f.ledger.wave.find((t) => t.key === `${PREFIX}${itemId}` && t.status === "feito") ?? null;
    change(activity).award = { ...a, checkId: checkId(itemId, periodKey), count: Math.max(1, Math.min(check?.count ?? 1, item?.times ?? 1)), task: periodKey === f.dayKey ? task : null };
  }
  for (const t of f.ledger.wave) {
    const itemId = t.key.slice(PREFIX.length);
    if (t.area !== "rotina" || t.status === "feito" || rows.has(itemId)) continue;
    const activity = items.find((i) => i.id === itemId)?.activity ?? [...gone].find(([, last]) => last.itemId === itemId)?.[0] ?? itemId;
    change(activity).duty = { itemId, name: t.name, times: 1 };
  }
  return [...changes.values()];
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

function isDeletedTask(v: unknown): boolean {
  if (!isPlainObject(v) || !isText(v.itemId) || !isText(v.name) || !isCount(v.times) || !isIsoDateTime(v.at)) return false;
  if (!ROUTINE_PERIODS.includes(v.period as RoutinePeriod) || (v.onceDate !== null && !isDayKey(v.onceDate))) return false;
  return Array.isArray(v.checks) && v.checks.every((c) => isRoutineCheckRecord(c) && c.itemId === v.itemId);
}

export function isJournalRecord(v: unknown): v is JournalRecord {
  if (!isPlainObject(v)) return false;
  if (v.kind === "dia") {
    if (!isDayKey(v.dayKey) || v.id !== journalDayId(v.dayKey) || !Array.isArray(v.changes) || !v.changes.every(isChange)) return false;
    return new Set(v.changes.map((c: JournalChange) => c.activity)).size === v.changes.length;
  }
  if (v.kind === "rotina") return isDayKey(v.dayKey) && v.id === journalRoutineId(v.dayKey) && isPlainObject(v.day) && v.day.dayKey === v.dayKey && isDayPart(v.day);
  if (v.kind !== "atividade" || !isText(v.activity) || v.id !== journalActivityId(v.activity)) return false;
  if (v.last !== undefined && !isDeletedTask(v.last)) return false;
  return Array.isArray(v.names) && v.names.length > 0 && v.names.every(isText) && (v.deletedOn === null || isDayKey(v.deletedOn));
}
