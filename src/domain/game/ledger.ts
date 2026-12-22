// Jogo: o que cada dia vale, lido dos dados das outras abas sem mudar nada (docs/jogo.md).
// Rotina, Treino e Alimentação entram como estão guardados; daqui sai um DayLedger por dia, do início do jogo a hoje.
import { mealsForDay } from "../nutrition/plan.ts";
import type { DayMeal, MealStatus, NutritionDay, PlanMeal } from "../nutrition/types.ts";
import { checkId, ONCE_KEY, periodKeyOf, periodRange, rowsFor } from "../routine/routine.ts";
import type { RoutineCheck, RoutineItem } from "../routine/types.ts";
import { addDays, compareTimes, logicalDayKey, weekdayOfKey, weekStartKey, type DayKey, type TimeOfDay, type WeekStart } from "../time/dates.ts";
import { toGrams } from "../training/loads.ts";
import { personalRecords } from "../training/prs.ts";
import { isRecordedSet } from "../training/session.ts";
import type { TrainingProgram, TrainingSession } from "../training/types.ts";
import { DEFAULT_ATTRIBUTE, type AttributeId } from "./attributes.ts";
import { isTrainingKey, mergeFrozen, type FrozenDay, type GameDay } from "./days.ts";
import { simulate, type GameState, type TaskStatus } from "./engine.ts";
import { GAME, recordTier } from "./rules.ts";

export interface GameSources {
  /** O dia em que o jogo começou. */
  startDay: DayKey;
  /** O dia lógico de agora (vira às 04:00). */
  today: DayKey;
  timeZone: string;
  weekStartsOn: WeekStart;
  routineItems: readonly RoutineItem[];
  routineChecks: readonly RoutineCheck[];
  /** A ficha ativa (vale para os dias passados também). */
  program: TrainingProgram | null;
  sessions: readonly TrainingSession[];
  planMeals: readonly PlanMeal[];
  activeDietId: string | null;
  dayMeals: readonly DayMeal[];
  nutritionDays: readonly NutritionDay[];
  /** Os dias já gravados: valem no lugar do que as abas dizem agora. */
  frozen?: readonly FrozenDay[];
  /** O primeiro dia da curva nova de XP (null: ainda a antiga). */
  curveFrom?: DayKey | null;
}

/** Os dias do jogo, do início a hoje. */
export function daysOfGame(startDay: DayKey, today: DayKey): DayKey[] {
  if (startDay > today) return [today];
  const days: DayKey[] = [];
  for (let d = startDay; d <= today; d = addDays(d, 1)) days.push(d);
  return days;
}

type Ledger = Map<DayKey, GameDay>;
type Frozen = ReadonlyMap<DayKey, FrozenDay>;

/** Soma XP a um atributo no dia; a mesma chave não entra duas vezes. */
function award(day: GameDay, key: string, attribute: AttributeId, xp: number): void {
  if (!day.awards.some((a) => a.key === key)) day.awards.push({ key, attribute, xp });
}

export function buildLedger(src: GameSources): GameDay[] {
  const days = daysOfGame(src.startDay, src.today);
  const ledger: Ledger = new Map(days.map((d) => [d, { dayKey: d, closed: d < src.today, wave: [], bonusXp: 0, bonusLoss: 0, forca: 0, foco: 0, sword: 0, awards: [] }]));
  // Só dias que já viraram: se o relógio voltou, o dia de hoje não vale como fechado.
  const frozen: Frozen = new Map((src.frozen ?? []).filter((f) => f.dayKey < src.today).map((f) => [f.dayKey, f]));
  routineInto(ledger, days, src, frozen);
  trainingInto(ledger, src, frozen);
  mealsInto(ledger, days, src);
  return days.map((d) => {
    const fresh = ledger.get(d)!;
    const f = frozen.get(d);
    return f ? mergeFrozen(f, fresh) : fresh;
  });
}

export const gameStateOf = (src: GameSources): GameState => simulate(buildLedger(src), src.curveFrom ?? null);

// ---------- Rotina ----------

function routineInto(ledger: Ledger, days: readonly DayKey[], src: GameSources, frozen: Frozen): void {
  // Um semanal, mensal ou de uma vez só que já deu XP num dia fechado não dá de novo se for desmarcado e refeito.
  const given = new Set([...frozen.values()].flatMap((f) => f.awards.map((a) => a.key)));
  const attributeOf = (item: RoutineItem): AttributeId => item.attribute ?? DEFAULT_ATTRIBUTE;
  const createdDay = (item: RoutineItem) => logicalDayKey(new Date(item.createdAt), src.timeZone);
  const checks = new Map(src.routineChecks.map((c) => [c.id, c]));

  // Diários: os inimigos da onda.
  const daily = src.routineItems.filter((i) => i.period === "dia" && i.onceDate === null);
  for (const d of days) {
    const day = ledger.get(d)!;
    const existing = daily.filter((i) => createdDay(i) <= d);
    for (const row of rowsFor("dia", existing, src.routineChecks, { today: d, weekStartsOn: src.weekStartsOn, minutes: 0 })) {
      day.wave.push({ key: `rotina:${row.item.id}`, area: "rotina", name: row.item.name, status: row.done ? "feito" : day.closed ? "perdido" : "pendente", xp: GAME.rotinaXp.dia });
      if (row.done) award(day, `rotina:${checkId(row.item.id, d)}`, attributeOf(row.item), GAME.rotinaXp.dia);
    }
  }

  // Semanais, mensais e de uma vez só: XP no dia em que ficam feitos; perda no fim do período (menos os de uma vez só).
  for (const item of src.routineItems) {
    if (item.period === "dia" && item.onceDate === null) continue;
    const value = GAME.rotinaXp[item.period];
    const give = (check: RoutineCheck) =>
      addTo(ledger, check.lastDay, (day) => {
        day.bonusXp += value;
        award(day, `rotina:${check.id}`, attributeOf(item), value);
      });
    if (item.onceDate !== null) {
      const check = checks.get(checkId(item.id, ONCE_KEY));
      if (check && check.count >= item.times && !given.has(`rotina:${check.id}`)) give(check);
      continue;
    }
    const seen = new Set<string>();
    for (const d of days) {
      const key = periodKeyOf(item.period, d, src.weekStartsOn);
      if (seen.has(key)) continue;
      seen.add(key);
      if (given.has(`rotina:${checkId(item.id, key)}`)) continue;
      const check = checks.get(checkId(item.id, key));
      if (check && check.count >= item.times) {
        give(check);
        continue;
      }
      const { end } = periodRange(item.period, d, src.weekStartsOn);
      const endDay = ledger.get(end);
      if (endDay && endDay.closed && !item.paused && createdDay(item) <= end) endDay.bonusLoss += value;
    }
  }
}

function addTo(ledger: Ledger, dayKey: DayKey, apply: (day: GameDay) => void): void {
  const day = ledger.get(dayKey);
  if (day) apply(day);
}

// ---------- Treino ----------

const finishedAt = (s: TrainingSession) => s.finishedAt ?? s.startedAt;
const chronological = (a: TrainingSession, b: TrainingSession) => (a.dayKey === b.dayKey ? finishedAt(a).localeCompare(finishedAt(b)) : a.dayKey < b.dayKey ? -1 : 1);

/** Volume do treino em gramas × repetições (séries que contam, sem aquecimento). */
export function sessionVolume(s: TrainingSession): number {
  let total = 0;
  for (const e of s.exercises) {
    for (const set of e.sets) {
      if (set.warmup || !isRecordedSet(set, e.measure)) continue;
      for (const x of set.entries) if (x.load !== null && x.load > 0 && x.reps !== null) total += toGrams(x.load) * x.reps;
    }
  }
  return total;
}

function trainingInto(ledger: Ledger, src: GameSources, frozen: Frozen): void {
  // Num dia fechado, vale o treino que estava na ficha naquele dia, e quem já contou continua contando primeiro.
  const counted = new Set([...frozen.values()].flatMap((f) => f.awards.filter((a) => isTrainingKey(a.key)).map((a) => a.key)));
  const countedFirst = (a: TrainingSession, b: TrainingSession) => Number(counted.has(`treino:${b.id}`)) - Number(counted.has(`treino:${a.id}`));
  const plannedName = (d: DayKey): string | null => {
    const f = frozen.get(d);
    if (f) return f.ledger.wave.find((t) => t.area === "treino")?.name ?? null;
    return programDaysOn(d)[0]?.name ?? null;
  };
  const program = src.program && !src.program.archived ? src.program : null;
  const concluded = src.sessions.filter((s) => s.status === "concluida").sort(chronological);
  const inGame = concluded.filter((s) => ledger.has(s.dayKey));
  const programDaysOn = (d: DayKey) => (program ? program.days.filter((pd) => pd.weekdays.includes(weekdayOfKey(d))) : []);

  const weekStarts = [...new Set([...ledger.keys()].map((d) => weekStartKey(d, src.weekStartsOn)))];
  const credited: TrainingSession[] = [];
  for (const ws of weekStarts) {
    // A meta conta os dias de treino da semana a partir do início do jogo (inclusive os que ainda vêm).
    const weekDays = Array.from({ length: 7 }, (_, i) => addDays(ws, i)).filter((d) => d >= src.startDay);
    const planned = weekDays.filter((d) => plannedName(d) !== null);
    const hits = new Map<DayKey, TrainingSession>();
    const others: TrainingSession[] = [];
    for (const s of inGame.filter((x) => weekStartKey(x.dayKey, src.weekStartsOn) === ws).sort(countedFirst)) {
      if (planned.includes(s.dayKey) && !hits.has(s.dayKey)) hits.set(s.dayKey, s);
      else others.push(s);
    }
    // Treino em outro dia conta até a meta; além dela, não dá nada.
    const compensations = others.slice(0, Math.max(0, planned.length - hits.size));
    credited.push(...hits.values(), ...compensations);
    for (const s of [...hits.values(), ...compensations]) addTo(ledger, s.dayKey, (day) => award(day, `treino:${s.id}`, "forca", GAME.treinoXp));
    const missed = planned.filter((d) => !hits.has(d) && ledger.get(d)?.closed === true);
    const covered = new Set(missed.slice(0, compensations.length));
    for (const d of planned) {
      const day = ledger.get(d);
      if (!day) continue;
      const status: TaskStatus = hits.has(d) ? "feito" : covered.has(d) ? "coberto" : day.closed ? "perdido" : "pendente";
      day.wave.push({ key: `treino:${d}`, area: "treino", name: plannedName(d)!, status, xp: GAME.treinoXp });
      if (status === "feito") day.forca += GAME.treinoForca;
    }
    for (const s of compensations) {
      addTo(ledger, s.dayKey, (day) => {
        day.bonusXp += GAME.treinoXp;
        day.forca += GAME.treinoForca;
      });
    }
  }
  swordInto(ledger, concluded, credited);
}

/** Espada: o maior recorde de cada exercício em cada treino que conta, mais +1 pelo volume maior que o da última vez. */
function swordInto(ledger: Ledger, concluded: readonly TrainingSession[], credited: readonly TrainingSession[]): void {
  const creditedIds = new Set(credited.map((s) => s.id));
  const best = new Map<string, { dayKey: DayKey; tier: number }>();
  for (const r of personalRecords(concluded)) {
    if (!creditedIds.has(r.sessionId)) continue;
    const key = `${r.sessionId}|${r.exerciseId}`;
    const tier = recordTier(r);
    if ((best.get(key)?.tier ?? 0) < tier) best.set(key, { dayKey: r.dayKey, tier });
  }
  for (const { dayKey, tier } of best.values()) addTo(ledger, dayKey, (day) => (day.sword += tier));

  for (const s of credited) {
    if (s.dayId === null) continue;
    const index = concluded.findIndex((x) => x.id === s.id);
    const previous = concluded.slice(0, index).filter((x) => x.dayId === s.dayId).at(-1);
    if (previous && sessionVolume(s) > sessionVolume(previous)) addTo(ledger, s.dayKey, (day) => (day.sword += 1));
  }
}

// ---------- Alimentação ----------

function mealsInto(ledger: Ledger, days: readonly DayKey[], src: GameSources): void {
  const nutritionDays = new Map(src.nutritionDays.map((n) => [n.dayKey, n]));
  const recordsByDay = new Map<DayKey, DayMeal[]>();
  for (const m of src.dayMeals) {
    if (m.planMealId === null) continue; // refeição extra: fora do jogo
    recordsByDay.set(m.dayKey, [...(recordsByDay.get(m.dayKey) ?? []), m]);
  }
  for (const d of days) {
    const day = ledger.get(d)!;
    const nd = nutritionDays.get(d);
    const records = recordsByDay.get(d) ?? [];
    const meals: Array<{ id: string; name: string; time: TimeOfDay; status: MealStatus }> = records.map((r) => ({ id: r.planMealId!, name: r.name, time: r.time, status: r.status }));
    if (!nd?.closedAt) {
      const withRecord = new Set(records.map((r) => r.planMealId));
      for (const pm of mealsForDay(src.planMeals, nd?.dietId ?? src.activeDietId, d)) {
        if (!withRecord.has(pm.id)) meals.push({ id: pm.id, name: pm.name, time: pm.time, status: "pendente" });
      }
    }
    for (const meal of meals.sort((a, b) => compareTimes(a.time, b.time))) {
      if (meal.status === "ignorada") continue;
      // Da curva nova em diante, dois registros da mesma refeição no mesmo dia contam uma vez só.
      if (src.curveFrom && d >= src.curveFrom && day.wave.some((t) => t.key === `refeicao:${meal.id}`)) continue;
      const status: TaskStatus = meal.status === "consumida" ? "feito" : meal.status === "nao-consumida" || day.closed ? "perdido" : "pendente";
      day.wave.push({ key: `refeicao:${meal.id}`, area: "alimentacao", name: meal.name, status, xp: GAME.refeicaoXp });
      if (status === "feito") {
        day.foco += GAME.refeicaoFoco;
        award(day, `refeicao:${meal.id}|${d}`, "vitalidade", GAME.refeicaoXp);
      }
    }
  }
}
