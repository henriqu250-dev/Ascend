// O dia fechado (RPG, Etapa 1): quando o dia vira, o que ele valeu fica gravado e não muda mais. Pausar, editar ou
// excluir um item da Rotina, trocar de dieta ou de ficha só vale de hoje em diante. A única mudança aceita depois é um
// treino: o que começou antes das 04:00 e terminou depois, e o que cobre um dia perdido da mesma semana.
import { isIsoDateTime, isPlainObject } from "../shared/validation.ts";
import { addDays, isDayKey, type DayKey } from "../time/dates.ts";
import { isAttributeId, type Award } from "./attributes.ts";
import type { DayLedger, TaskStatus, WaveTask } from "./engine.ts";
import { GAME } from "./rules.ts";

/** O valor de um dia para o jogo, com o XP de atributo que ele deu. */
export interface GameDay extends DayLedger {
  awards: Award[];
}

/** Um dia gravado (store `gameDays`, chave `dayKey`). */
export interface FrozenDay {
  dayKey: DayKey;
  ledger: DayLedger;
  awards: Award[];
  closedAt: string;
}

export const isTrainingKey = (key: string): boolean => key.startsWith("treino:");

const RANK: Record<TaskStatus, number> = { pendente: 0, perdido: 0, coberto: 1, feito: 2 };

/** O dia gravado, com os treinos que passaram a contar depois (nunca piora, nunca perde nada). */
export function mergeFrozen(frozen: FrozenDay, fresh: GameDay): GameDay {
  const had = new Set(frozen.awards.map((a) => a.key));
  const late = fresh.awards.filter((a) => isTrainingKey(a.key) && !had.has(a.key));
  let hits = 0;
  const wave = frozen.ledger.wave.map((t) => {
    if (t.area !== "treino") return t;
    const now = fresh.wave.find((x) => x.key === t.key);
    if (!now || RANK[now.status] <= RANK[t.status]) return t;
    if (now.status === "feito") hits += 1;
    return { ...t, status: now.status };
  });
  const l = frozen.ledger;
  return {
    ...l,
    wave,
    bonusXp: l.bonusXp + Math.max(0, late.length - hits) * GAME.treinoXp,
    forca: l.forca + late.length * GAME.treinoForca,
    sword: late.length > 0 ? Math.max(l.sword, fresh.sword) : l.sword,
    awards: [...frozen.awards, ...late],
  };
}

/**
 * Proteção contra relógio errado. Dias vazios só são gravados se houve alguma atividade nos últimos 30 dias (um relógio
 * adiantado em meses não fecha dias que não existiram); depois de uma ausência maior, a próxima atividade grava todos.
 * E um dia gravado que ainda não virou (o relógio estava adiantado em alguns dias) é reaberto.
 */
export const CLOCK_GUARD_DAYS = 30;

export interface DayChange {
  next: FrozenDay;
  /** O que estava gravado; null quando o dia ainda não tinha sido fechado. */
  base: FrozenDay | null;
}

function split(day: GameDay): { ledger: DayLedger; awards: Award[] } {
  const { awards, ...ledger } = day;
  return { ledger, awards };
}

/** O que falta gravar: os dias que viraram e ainda não estão gravados, e os que ganharam um treino. */
export function daysToFreeze(days: readonly GameDay[], frozen: readonly FrozenDay[], now: Date): DayChange[] {
  const stored = new Map(frozen.map((f) => [f.dayKey, f]));
  const out: DayChange[] = [];
  const today = days.at(-1)?.dayKey;
  const active = days.filter((d) => d.awards.length > 0 || d.bonusXp > 0).at(-1)?.dayKey ?? days[0]?.dayKey;
  const recent = today !== undefined && active !== undefined && addDays(active, CLOCK_GUARD_DAYS) >= today;
  for (const day of days) {
    if (!day.closed || (!recent && day.dayKey > active!)) continue;
    const base = stored.get(day.dayKey) ?? null;
    const part = split(day);
    if (!base) {
      out.push({ next: { dayKey: day.dayKey, ...part, closedAt: now.toISOString() }, base });
    } else if (part.awards.length !== base.awards.length || part.ledger.wave.some((t, i) => t.status !== base.ledger.wave[i]!.status)) {
      out.push({ next: { ...base, ...part }, base });
    }
  }
  return out;
}

// ---------- Registros (banco e backup) ----------

const isCount = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v) && v >= 0;
const isText = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const STATUSES: readonly unknown[] = ["feito", "perdido", "coberto", "pendente"];
const AREAS: readonly unknown[] = ["rotina", "treino", "alimentacao"];

const isTask = (v: unknown): v is WaveTask => isPlainObject(v) && isText(v.key) && typeof v.name === "string" && AREAS.includes(v.area) && STATUSES.includes(v.status) && isCount(v.xp);
const isAward = (v: unknown): v is Award => isPlainObject(v) && isText(v.key) && isAttributeId(v.attribute) && isCount(v.xp);

/** O que um dia fechado valeu, com o XP de atributo dele. */
export function isDayPart(l: Record<string, unknown>): boolean {
  if (l.closed !== true || !Array.isArray(l.wave) || !l.wave.every(isTask)) return false;
  if (l.withdrawn !== undefined && !(Array.isArray(l.withdrawn) && l.withdrawn.every((w) => isPlainObject(w) && isText(w.key) && isText(w.name)))) return false;
  if (![l.bonusXp, l.bonusLoss, l.forca, l.foco, l.sword].every(isCount)) return false;
  return Array.isArray(l.awards) && l.awards.every(isAward) && new Set(l.awards.map((a: Award) => a.key)).size === l.awards.length;
}

export function isFrozenDay(v: unknown): v is FrozenDay {
  if (!isPlainObject(v) || !isDayKey(v.dayKey) || !isIsoDateTime(v.closedAt) || !isPlainObject(v.ledger)) return false;
  return v.ledger.dayKey === v.dayKey && isDayPart({ ...v.ledger, awards: v.awards });
}
