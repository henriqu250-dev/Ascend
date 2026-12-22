// Datas e horários no fuso do aparelho. Todas as funções recebem o fuso explicitamente para serem testáveis.
//
// Dia lógico: o dia do ASCEND vira às 04:00. Tudo que acontece entre 00:00 e 03:59 pertence ao dia
// anterior (decisão do proprietário, 02/12/2026). "Hoje" em todas as telas é o dia lógico.

/** Chave de dia no formato AAAA-MM-DD. */
export type DayKey = string;

/** Hora local em que o dia lógico começa. */
export const DAY_ROLLOVER_HOUR = 4;

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";
}

interface Parts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

const partsFormatters = new Map<string, Intl.DateTimeFormat>();

function partsIn(date: Date, timeZone: string): Parts {
  let fmt = partsFormatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    partsFormatters.set(timeZone, fmt);
  }
  const map: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) map[p.type] = p.value;
  return { year: Number(map.year), month: Number(map.month), day: Number(map.day), hour: Number(map.hour), minute: Number(map.minute) };
}

const pad = (n: number) => String(n).padStart(2, "0");

function keyToUtcNoon(key: DayKey): Date {
  const [y, m, d] = key.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d, 12));
}

function utcToKey(d: Date): DayKey {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function isDayKey(value: unknown): value is DayKey {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && utcToKey(keyToUtcNoon(value)) === value;
}

/** Data de calendário (sem virada), ex.: para nomes de arquivo. */
export function dayKey(date: Date, timeZone: string): DayKey {
  const p = partsIn(date, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function addDays(key: DayKey, days: number): DayKey {
  const d = keyToUtcNoon(key);
  d.setUTCDate(d.getUTCDate() + days);
  return utcToKey(d);
}

/** Dia da semana da chave: 0 = domingo … 6 = sábado. */
export function weekdayOfKey(key: DayKey): number {
  return keyToUtcNoon(key).getUTCDay();
}

/** Dia lógico de um momento: antes das 04:00 ainda é o dia anterior. */
export function logicalDayKey(date: Date, timeZone: string, rolloverHour = DAY_ROLLOVER_HOUR): DayKey {
  const p = partsIn(date, timeZone);
  const key = `${p.year}-${pad(p.month)}-${pad(p.day)}`;
  return p.hour < rolloverHour ? addDays(key, -1) : key;
}

/** Diferença em dias lógicos (b − a). */
export function daysBetween(a: Date, b: Date, timeZone: string): number {
  return daysBetweenKeys(logicalDayKey(a, timeZone), logicalDayKey(b, timeZone));
}

export function daysBetweenKeys(a: DayKey, b: DayKey): number {
  return Math.round((keyToUtcNoon(b).getTime() - keyToUtcNoon(a).getTime()) / 86_400_000);
}

/** Saudação pelo relógio real: 5h–11h59 bom dia, 12h–17h59 boa tarde, demais boa noite. */
export function greetingFor(date: Date, timeZone: string): string {
  return { manha: "Bom dia", tarde: "Boa tarde", noite: "Boa noite" }[dayPeriod(date, timeZone)];
}

export type DayPeriod = "manha" | "tarde" | "noite";

export function dayPeriod(date: Date, timeZone: string): DayPeriod {
  const { hour } = partsIn(date, timeZone);
  return hour >= 5 && hour < 12 ? "manha" : hour >= 12 && hour < 18 ? "tarde" : "noite";
}

const longFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" });
const shortWeekdayFmt = new Intl.DateTimeFormat("pt-BR", { timeZone: "UTC", weekday: "short" });
const SHORT_LABELS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"] as const;

/** Ex.: "terça-feira, 1 de dezembro". */
export function formatDayLong(key: DayKey): string {
  return longFmt.format(keyToUtcNoon(key));
}

/** Ex.: "ter, 01/12". */
export function formatDayShort(key: DayKey): string {
  const [, m, d] = key.split("-");
  return `${SHORT_LABELS[weekdayOfKey(key)]}, ${d}/${m}`;
}

/** Ex.: "1 dez". */
export function formatDayCompact(key: DayKey): string {
  const [, m, d] = key.split("-").map(Number) as [number, number, number];
  return `${d} ${MONTHS[m - 1]}`;
}

/** "Hoje", "Ontem", "Amanhã" ou a data curta. */
export function relativeDayLabel(key: DayKey, todayKey: DayKey): string {
  const diff = daysBetweenKeys(todayKey, key);
  if (diff === 0) return "Hoje";
  if (diff === -1) return "Ontem";
  if (diff === 1) return "Amanhã";
  return formatDayShort(key);
}

/** Data por extenso do dia lógico do momento informado. */
export function formatLongDate(date: Date, timeZone: string): string {
  return formatDayLong(logicalDayKey(date, timeZone));
}

/** Ex.: "21:40" (relógio real). */
export function formatTime(date: Date, timeZone: string): string {
  const p = partsIn(date, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Ex.: "01/12/2026 às 21:40" (relógio real). */
export function formatDateTime(date: Date, timeZone: string): string {
  const p = partsIn(date, timeZone);
  return `${pad(p.day)}/${pad(p.month)}/${p.year} às ${pad(p.hour)}:${pad(p.minute)}`;
}

/** "hoje", "ontem" ou "há N dias", em dias lógicos. */
export function relativeDays(past: Date, now: Date, timeZone: string): string {
  const diff = daysBetween(past, now, timeZone);
  if (diff <= 0) return "hoje";
  if (diff === 1) return "ontem";
  return `há ${diff} dias`;
}

// ---------- Semanas ----------

export type WeekStart = 0 | 1;

export interface WeekDay {
  key: DayKey;
  shortLabel: string;
  dayOfMonth: number;
  isToday: boolean;
}

/** Primeiro dia da semana que contém `key`. */
export function weekStartKey(key: DayKey, weekStartsOn: WeekStart): DayKey {
  return addDays(key, -((weekdayOfKey(key) - weekStartsOn + 7) % 7));
}

/** Os 7 dias da semana que contém `key`. */
export function weekOfKey(key: DayKey, weekStartsOn: WeekStart, todayKey: DayKey): WeekDay[] {
  const start = weekStartKey(key, weekStartsOn);
  return Array.from({ length: 7 }, (_, i) => {
    const k = addDays(start, i);
    return { key: k, shortLabel: SHORT_LABELS[weekdayOfKey(k)] ?? "", dayOfMonth: Number(k.slice(8)), isToday: k === todayKey };
  });
}

/** Semana do dia lógico atual. */
export function weekOf(date: Date, weekStartsOn: WeekStart, timeZone: string): WeekDay[] {
  const today = logicalDayKey(date, timeZone);
  return weekOfKey(today, weekStartsOn, today);
}

/** Dias da semana (0–6) na ordem de exibição, começando em `weekStartsOn`. */
export function weekdayOrder(weekStartsOn: WeekStart): number[] {
  return Array.from({ length: 7 }, (_, i) => (weekStartsOn + i) % 7);
}

export function weekdayShortLabel(weekday: number): string {
  return SHORT_LABELS[weekday] ?? "";
}

export function weekdayLongLabel(weekday: number): string {
  return shortWeekdayFmt.format(new Date(Date.UTC(2026, 10, 29 + weekday, 12))).replace(".", "");
}

// ---------- Horários (HH:MM) ----------

export type TimeOfDay = string;

export function isTimeOfDay(value: unknown): value is TimeOfDay {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function minutesOf(time: TimeOfDay): number {
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));
}

/** Posição do horário no dia lógico: 04:00 é o início e 03:59 o fim. */
export function timeSortKey(time: TimeOfDay, rolloverHour = DAY_ROLLOVER_HOUR): number {
  return (minutesOf(time) - rolloverHour * 60 + 1440) % 1440;
}

export function compareTimes(a: TimeOfDay, b: TimeOfDay): number {
  return timeSortKey(a) - timeSortKey(b);
}
