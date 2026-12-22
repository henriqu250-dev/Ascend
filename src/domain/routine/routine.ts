// Regras da Rotina: em que período cada marcação conta, o que aparece em cada aba, em que ordem, o
// progresso, os rótulos e a validação da folha. Sem React e sem banco.
import { isAttributeId } from "../game/attributes.ts";
import { cleanText, invalid, isIsoDateTime, isPlainObject, ok, type FieldErrors, type ValidationResult } from "../shared/validation.ts";
import { addDays, formatDayShort, isDayKey, isTimeOfDay, timeSortKey, weekdayOfKey, weekdayShortLabel, weekStartKey, DAY_ROLLOVER_HOUR, type DayKey, type WeekStart } from "../time/dates.ts";
import {
  LAST_DAY,
  NAME_MAX,
  ROUTINE_KINDS,
  ROUTINE_PERIODS,
  TIMES_MAX,
  type RoutineCheck,
  type RoutineItem,
  type RoutineItemInput,
  type RoutineKind,
  type RoutinePeriod,
  type RoutineRow,
} from "./types.ts";

export const ONCE_KEY = "U";
/** Quanto antes do horário (min) o lembrete sobe para o topo. */
export const NEAR_MINUTES = 60;

const WEEKDAY_NAMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];
const KIND_LABEL: Record<RoutineKind, string> = { habito: "Hábito", dever: "Dever", lembrete: "Lembrete" };

export function weekdayName(weekday: number): string {
  return WEEKDAY_NAMES[weekday] ?? "";
}

/** Último dia do mês da chave. */
export function monthEnd(key: DayKey): DayKey {
  const [y, m] = key.split("-").map(Number) as [number, number];
  const next = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
  return addDays(next, -1);
}

/** Chave das marcações do período que contém `today` (o dia lógico). */
export function periodKeyOf(period: RoutinePeriod, today: DayKey, weekStartsOn: WeekStart): string {
  if (period === "dia") return today;
  if (period === "semana") return `S${weekStartKey(today, weekStartsOn)}`;
  return `M${today.slice(0, 7)}`;
}

/** Chave das marcações de um item agora (o dever de uma vez só tem uma chave só, a vida toda). */
export function checkKeyFor(item: RoutineItem, today: DayKey, weekStartsOn: WeekStart): string {
  return item.onceDate ? ONCE_KEY : periodKeyOf(item.period, today, weekStartsOn);
}

/** As chaves que interessam agora (para ler só essas marcações do banco). */
export function currentKeys(today: DayKey, weekStartsOn: WeekStart): string[] {
  return [periodKeyOf("dia", today, weekStartsOn), periodKeyOf("semana", today, weekStartsOn), periodKeyOf("mes", today, weekStartsOn), ONCE_KEY];
}

export const checkId = (itemId: string, key: string): string => `${itemId}|${key}`;

/** Primeiro e último dia do período que contém `today`. */
export function periodRange(period: RoutinePeriod, today: DayKey, weekStartsOn: WeekStart): { start: DayKey; end: DayKey } {
  if (period === "dia") return { start: today, end: today };
  if (period === "semana") {
    const start = weekStartKey(today, weekStartsOn);
    return { start, end: addDays(start, 6) };
  }
  return { start: `${today.slice(0, 7)}-01`, end: monthEnd(today) };
}

/** Se hoje é o dia do item (lembrete do diário: todo dia em que aparece; semanal e mensal: o dia dele). */
function isItsDay(item: RoutineItem, today: DayKey): boolean {
  if (item.period === "dia") return true;
  if (item.period === "semana") return item.dueWeekday === weekdayOfKey(today);
  if (item.dueMonthDay === null) return false;
  return item.dueMonthDay === LAST_DAY ? monthEnd(today) === today : Number(today.slice(8)) === item.dueMonthDay;
}

export interface RowContext {
  today: DayKey;
  weekStartsOn: WeekStart;
  /** Minutos desde a meia-noite, agora. */
  minutes: number;
}

/**
 * Itens de uma aba, na ordem da lista: a ordem escolhida, com os lembretes perto do horário em cima
 * (pelo horário). Marcar não muda a ordem.
 */
export function rowsFor(period: RoutinePeriod, items: readonly RoutineItem[], checks: readonly RoutineCheck[], ctx: RowContext): RoutineRow[] {
  const byId = new Map(checks.map((c) => [c.id, c]));
  const range = periodRange(period, ctx.today, ctx.weekStartsOn);
  const nowSort = (ctx.minutes - DAY_ROLLOVER_HOUR * 60 + 1440) % 1440;
  const rows: RoutineRow[] = [];
  for (const item of items) {
    if (item.period !== period || item.paused) continue;
    const key = checkKeyFor(item, ctx.today, ctx.weekStartsOn);
    const check = byId.get(checkId(item.id, key));
    const count = Math.min(check?.count ?? 0, item.times);
    const done = count >= item.times;
    if (item.onceDate) {
      // Aparece a partir do período da data; feito, fica marcado até o fim do período em que foi feito.
      if (item.onceDate > range.end) continue;
      if (done && check && check.lastDay < range.start) continue;
    } else if (period === "dia" && item.weekdays && !item.weekdays.includes(weekdayOfKey(ctx.today))) continue;
    const overdueSince = !done && item.onceDate && item.onceDate < ctx.today ? item.onceDate : null;
    const near = item.kind === "lembrete" && !done && item.time !== null && isItsDay(item, ctx.today) && nowSort >= timeSortKey(item.time) - NEAR_MINUTES;
    rows.push({ item, key, count, done, near, overdueSince, meta: metaLabel(item, ctx.today) });
  }
  const nearTime = (r: RoutineRow) => (r.item.time ? timeSortKey(r.item.time) : 0);
  return rows.sort((a, b) => (a.near === b.near ? (a.near ? nearTime(a) - nearTime(b) : 0) || a.item.order - b.item.order : a.near ? -1 : 1));
}

export function progressOf(rows: readonly RoutineRow[]): { done: number; total: number } {
  return { done: rows.filter((r) => r.done).length, total: rows.length };
}

/** Para o cartão do Início: o progresso e até três pendentes pelo nome (lembretes perto da hora primeiro). */
export function homeSummary(rows: readonly RoutineRow[]): { done: number; total: number; pending: string[] } {
  return { ...progressOf(rows), pending: rows.filter((r) => !r.done).slice(0, 3).map((r) => r.item.name) };
}

function weekdaysLabel(days: readonly number[]): string {
  // De segunda a domingo, como se fala.
  return [...days].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(weekdayShortLabel).join(", ");
}

function monthDayLabel(day: number): string {
  return day === LAST_DAY ? "último dia" : `dia ${day}`;
}

/** Segunda linha do item: tipo e o que importa dele ("Hábito · 3× na semana", "Dever · até dia 10"). */
export function metaLabel(item: RoutineItem, today: DayKey): string {
  const parts = [KIND_LABEL[item.kind]];
  if (item.kind === "habito" && item.times > 1) parts.push(`${item.times}× ${item.period === "dia" ? "por dia" : item.period === "semana" ? "na semana" : "no mês"}`);
  if (item.period === "dia" && item.weekdays && item.weekdays.length < 7) parts.push(weekdaysLabel(item.weekdays));
  if (item.onceDate) parts.push(item.onceDate < today ? `desde ${formatDayShort(item.onceDate).split(", ")[1]}` : (formatDayShort(item.onceDate).split(", ")[1] ?? ""));
  if (item.kind === "lembrete") {
    const day = item.period === "semana" && item.dueWeekday !== null ? weekdayName(item.dueWeekday) : item.period === "mes" && item.dueMonthDay !== null ? monthDayLabel(item.dueMonthDay) : null;
    parts.push(day ? `${day}, ${item.time ?? ""}` : (item.time ?? ""));
    return parts.join(" · ");
  }
  if (item.kind === "dever" && !item.onceDate) {
    if (item.period === "semana" && item.dueWeekday !== null) parts.push(`até ${weekdayName(item.dueWeekday)}`);
    if (item.period === "mes" && item.dueMonthDay !== null) parts.push(item.dueMonthDay === LAST_DAY ? "até o último dia" : `até dia ${item.dueMonthDay}`);
  }
  if (item.time) parts.push(item.time);
  return parts.join(" · ");
}

// ---------- Folha de criar e editar ----------

const isWeekday = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 6;
const isMonthDay = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 28;

/** Confere e normaliza o que a folha manda; os campos que não valem para o tipo e o período viram null. */
export function validateItemInput(raw: unknown): ValidationResult<RoutineItemInput> {
  if (!isPlainObject(raw)) return invalid({ name: "Dê um nome." });
  const errors: FieldErrors = {};
  const name = typeof raw.name === "string" ? cleanText(raw.name) : "";
  if (!name) errors.name = "Dê um nome.";
  else if (name.length > NAME_MAX) errors.name = `Use até ${NAME_MAX} caracteres.`;
  const kind = ROUTINE_KINDS.includes(raw.kind as RoutineKind) ? (raw.kind as RoutineKind) : "habito";
  const period = ROUTINE_PERIODS.includes(raw.period as RoutinePeriod) ? (raw.period as RoutinePeriod) : "dia";

  let times = 1;
  if (kind === "habito") {
    if (Number.isInteger(raw.times) && (raw.times as number) >= 1 && (raw.times as number) <= TIMES_MAX) times = raw.times as number;
    else errors.times = `Escolha de 1 a ${TIMES_MAX} vezes.`;
  }

  let onceDate: string | null = null;
  if (kind === "dever" && raw.onceDate !== null && raw.onceDate !== undefined) {
    if (isDayKey(raw.onceDate)) onceDate = raw.onceDate;
    else errors.onceDate = "Escolha a data.";
  }

  let weekdays: number[] | null = null;
  if (period === "dia" && !onceDate && raw.weekdays !== null && raw.weekdays !== undefined) {
    const list = Array.isArray(raw.weekdays) ? [...new Set(raw.weekdays)] : [];
    if (list.length === 0 || !list.every(isWeekday)) errors.weekdays = "Escolha ao menos um dia.";
    else if (list.length < 7) weekdays = (list as number[]).sort((a, b) => a - b);
  }

  let dueWeekday: number | null = null;
  let dueMonthDay: number | null = null;
  if (kind !== "habito" && !onceDate) {
    if (period === "semana") {
      if (isWeekday(raw.dueWeekday)) dueWeekday = raw.dueWeekday;
      else if (kind === "lembrete") errors.dueWeekday = "Escolha o dia do lembrete.";
    }
    if (period === "mes") {
      if (isMonthDay(raw.dueMonthDay)) dueMonthDay = raw.dueMonthDay;
      else if (kind === "lembrete") errors.dueMonthDay = "Escolha o dia do lembrete.";
    }
  }

  let time: string | null = null;
  if (isTimeOfDay(raw.time)) time = raw.time;
  else if (kind === "lembrete") errors.time = "Escolha o horário do lembrete.";

  if (Object.keys(errors).length) return invalid(errors);
  return ok({ name, kind, period, times, weekdays, dueWeekday, dueMonthDay, time, onceDate, attribute: isAttributeId(raw.attribute) ? raw.attribute : null });
}

export function itemFromInput(input: RoutineItemInput, at: { id: string; order: number; now: Date; activity?: string }): RoutineItem {
  const stamp = at.now.toISOString();
  return { id: at.id, activity: at.activity ?? at.id, ...input, order: at.order, paused: false, createdAt: stamp, updatedAt: stamp };
}

export function applyItemInput(item: RoutineItem, input: RoutineItemInput, now: Date): RoutineItem {
  return { ...item, ...input, updatedAt: now.toISOString() };
}

/** A marcação depois de uma mudança na contagem (0 = sem marcação; acima das vezes do item, fica nelas). */
export function nextCheck(item: RoutineItem, key: string, count: number, today: DayKey, now: Date): RoutineCheck | null {
  const c = Math.max(0, Math.min(item.times, Math.round(count)));
  if (c === 0) return null;
  return { id: checkId(item.id, key), itemId: item.id, periodKey: key, count: c, lastDay: today, lastAt: now.toISOString() };
}

/** Próximo número da ordem numa aba (o item novo vai para o fim). */
export function nextOrder(items: readonly RoutineItem[]): number {
  return items.reduce((m, i) => Math.max(m, i.order), -1) + 1;
}

/** Troca um item de lugar com o vizinho (na aba dele, entre os não pausados); devolve os que mudaram. */
export function moved(items: readonly RoutineItem[], id: string, dir: -1 | 1, now: Date): RoutineItem[] {
  const item = items.find((i) => i.id === id);
  if (!item) return [];
  const list = items.filter((i) => i.period === item.period && !i.paused).sort((a, b) => a.order - b.order);
  const at = list.findIndex((i) => i.id === id);
  const other = list[at + dir];
  if (!other) return [];
  const stamp = now.toISOString();
  return [
    { ...item, order: other.order, updatedAt: stamp },
    { ...other, order: item.order, updatedAt: stamp },
  ];
}

// ---------- Registros (banco e backup) ----------

const isString = (v: unknown): v is string => typeof v === "string";

export function isRoutineItemRecord(v: unknown): v is RoutineItem {
  if (!isPlainObject(v)) return false;
  return (
    isString(v.id) &&
    v.id.length > 0 &&
    isString(v.activity) &&
    v.activity.length > 0 &&
    isString(v.name) &&
    v.name.length > 0 &&
    v.name.length <= NAME_MAX &&
    ROUTINE_KINDS.includes(v.kind as RoutineKind) &&
    ROUTINE_PERIODS.includes(v.period as RoutinePeriod) &&
    Number.isInteger(v.times) &&
    (v.times as number) >= 1 &&
    (v.times as number) <= TIMES_MAX &&
    (v.weekdays === null || (Array.isArray(v.weekdays) && v.weekdays.length > 0 && v.weekdays.every(isWeekday))) &&
    (v.dueWeekday === null || isWeekday(v.dueWeekday)) &&
    (v.dueMonthDay === null || isMonthDay(v.dueMonthDay)) &&
    (v.time === null || isTimeOfDay(v.time)) &&
    (v.onceDate === null || isDayKey(v.onceDate)) &&
    (v.attribute === null || isAttributeId(v.attribute)) &&
    Number.isFinite(v.order) &&
    typeof v.paused === "boolean" &&
    isIsoDateTime(v.createdAt) &&
    isIsoDateTime(v.updatedAt)
  );
}

const PERIOD_KEY = /^(\d{4}-\d{2}-\d{2}|S\d{4}-\d{2}-\d{2}|M\d{4}-\d{2}|U)$/;

export function isRoutineCheckRecord(v: unknown): v is RoutineCheck {
  if (!isPlainObject(v)) return false;
  return (
    isString(v.itemId) &&
    v.itemId.length > 0 &&
    isString(v.periodKey) &&
    PERIOD_KEY.test(v.periodKey) &&
    v.id === checkId(v.itemId, v.periodKey) &&
    Number.isInteger(v.count) &&
    (v.count as number) >= 1 &&
    (v.count as number) <= TIMES_MAX &&
    isDayKey(v.lastDay) &&
    isIsoDateTime(v.lastAt) &&
    (v.asked === undefined || (Number.isInteger(v.asked) && (v.asked as number) >= 1 && (v.asked as number) <= TIMES_MAX))
  );
}
