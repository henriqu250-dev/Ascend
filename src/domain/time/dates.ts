// Datas no fuso do aparelho. Todas as funções recebem o fuso explicitamente para serem testáveis.

/** Chave de dia no formato AAAA-MM-DD, sempre no fuso informado. */
export type DayKey = string;

export function deviceTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo";
}

interface Parts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  weekday: number; // 0 = domingo
}

const WEEKDAY_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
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
      weekday: "short",
      hourCycle: "h23",
    });
    partsFormatters.set(timeZone, fmt);
  }
  const map: Record<string, string> = {};
  for (const p of fmt.formatToParts(date)) map[p.type] = p.value;
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    weekday: WEEKDAY_INDEX[map.weekday ?? "Sun"] ?? 0,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

export function dayKey(date: Date, timeZone: string): DayKey {
  const p = partsIn(date, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Saudação pelo horário local: 5h–11h59 bom dia, 12h–17h59 boa tarde, demais boa noite. */
export function greetingFor(date: Date, timeZone: string): string {
  const { hour } = partsIn(date, timeZone);
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

/** Ex.: "terça-feira, 1 de dezembro". */
export function formatLongDate(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone, weekday: "long", day: "numeric", month: "long" }).format(date);
}

/** Ex.: "21:40". */
export function formatTime(date: Date, timeZone: string): string {
  const p = partsIn(date, timeZone);
  return `${pad(p.hour)}:${pad(p.minute)}`;
}

/** Ex.: "01/12/2026 às 21:40". */
export function formatDateTime(date: Date, timeZone: string): string {
  const p = partsIn(date, timeZone);
  return `${pad(p.day)}/${pad(p.month)}/${p.year} às ${pad(p.hour)}:${pad(p.minute)}`;
}

function keyToUtcNoon(key: DayKey): Date {
  const [y, m, d] = key.split("-").map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d, 12));
}

/** Diferença em dias de calendário entre duas datas, no fuso informado (b − a). */
export function daysBetween(a: Date, b: Date, timeZone: string): number {
  const ms = keyToUtcNoon(dayKey(b, timeZone)).getTime() - keyToUtcNoon(dayKey(a, timeZone)).getTime();
  return Math.round(ms / 86_400_000);
}

/** "hoje", "ontem" ou "há N dias". */
export function relativeDays(past: Date, now: Date, timeZone: string): string {
  const diff = daysBetween(past, now, timeZone);
  if (diff <= 0) return "hoje";
  if (diff === 1) return "ontem";
  return `há ${diff} dias`;
}

export type WeekStart = 0 | 1;

export interface WeekDay {
  key: DayKey;
  shortLabel: string;
  dayOfMonth: number;
  isToday: boolean;
}

const SHORT_LABELS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"] as const;

/** Os 7 dias da semana que contém `date`, começando no domingo (0) ou na segunda (1). */
export function weekOf(date: Date, weekStartsOn: WeekStart, timeZone: string): WeekDay[] {
  const todayKey = dayKey(date, timeZone);
  const { weekday } = partsIn(date, timeZone);
  const offset = (weekday - weekStartsOn + 7) % 7;
  const start = keyToUtcNoon(todayKey).getTime() - offset * 86_400_000;
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start + i * 86_400_000);
    const key = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    return {
      key,
      shortLabel: SHORT_LABELS[d.getUTCDay()] ?? "",
      dayOfMonth: d.getUTCDate(),
      isToday: key === todayKey,
    };
  });
}
