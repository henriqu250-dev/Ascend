// Jogo: junta o que o jogo lê das outras abas (sem mudar nada) e o registro do jogo.
// Na primeira visita, o jogo começa: o registro é criado com o dia de hoje (onda 1).
import type { AppServices } from "../../app/services.ts";
import { buildLedger, type GameSources } from "../../domain/game/ledger.ts";
import { emptySeen, seenForDay, type EncounterSeen } from "../../domain/game/encontro.ts";
import { simulate, type DayLedger, type GameState } from "../../domain/game/engine.ts";
import { daysToFreeze, type GameDay } from "../../domain/game/days.ts";
import { routineAwardKey, type JournalChange } from "../../domain/game/journal.ts";
import { newGameRecord, withCurve, type GameRecord } from "../../domain/game/record.ts";
import { settingsStore } from "../../app/state.ts";
import { checkId, checkKeyFor, ONCE_KEY, periodKeyOf } from "../../domain/routine/routine.ts";
import type { RoutineItem } from "../../domain/routine/types.ts";
import { addDays, deviceTimeZone, logicalDayKey, type DayKey, type WeekStart } from "../../domain/time/dates.ts";

/** Chaves das marcações da Rotina de todos os períodos do jogo (dias, semanas e meses), mais as de uma vez só. */
export function routineKeysFor(startDay: DayKey, today: DayKey, weekStartsOn: WeekStart): string[] {
  const keys = new Set<string>([ONCE_KEY]);
  for (let d = startDay; d <= today; d = addDays(d, 1)) {
    keys.add(periodKeyOf("dia", d, weekStartsOn));
    keys.add(periodKeyOf("semana", d, weekStartsOn));
    keys.add(periodKeyOf("mes", d, weekStartsOn));
  }
  return [...keys];
}

export interface LoadedGame {
  record: GameRecord;
  sources: GameSources;
  state: GameState;
  /** Os dias do jogo, do primeiro a hoje, com o XP de atributo de cada um. */
  days: GameDay[];
  /** O dia anterior (para a cobrança: os monstros das tarefas perdidas ontem). */
  yesterday: DayLedger | null;
  /** O que este aparelho já mostrou hoje na aba Jogo. */
  seen: EncounterSeen;
}

/** O registro do que já foi mostrado; se não der para ler, começa do zero (no pior caso uma entrada repete). */
async function loadSeen(services: AppServices, today: DayKey): Promise<EncounterSeen> {
  try {
    return seenForDay(await services.encounter.load(), today);
  } catch {
    return emptySeen(today);
  }
}

/** Primeiro dia possível do histórico de treinos (para os recordes compararem com tudo o que já foi feito). */
const HISTORY_START = "2000-01-01";

export async function loadGame(services: AppServices, now: Date, timeZone: string, weekStartsOn: WeekStart): Promise<LoadedGame> {
  const today = logicalDayKey(now, timeZone);
  const stored = (await services.game.load()) ?? (await services.game.save(newGameRecord(today, now)));
  const record = withCurve(stored, today, now);
  if (record !== stored) await services.game.save(record);
  const start = record.startDay <= today ? record.startDay : today;
  const [routine, nutrition, dayMeals, training, sessions, frozen, journal] = await Promise.all([
    services.routine.loadAll(routineKeysFor(start, today, weekStartsOn)),
    services.nutrition.loadAll(),
    services.nutrition.rangeRecords(start, today),
    services.training.loadAll(now),
    services.training.sessionsInRange(HISTORY_START, today),
    services.gameDays.load(),
    services.gameJournal.load(),
  ]);
  const program = training.programs.find((p) => p.id === training.prefs.activeProgramId && !p.archived) ?? null;
  const sources: GameSources = {
    startDay: start,
    today,
    timeZone,
    weekStartsOn,
    routineItems: routine.items,
    routineChecks: routine.checks,
    program,
    sessions,
    planMeals: nutrition.plan,
    activeDietId: nutrition.prefs?.activeDietId ?? null,
    dayMeals,
    nutritionDays: nutrition.days,
    frozen,
    journal,
    curveFrom: record.curveFrom,
  };
  const ledger = buildLedger(sources);
  const closing = daysToFreeze(ledger, frozen, now);
  await services.gameDays.save(closing, today);
  // O diário de um dia só sai depois que o dia está gravado.
  const written = new Set([...frozen, ...closing.map((c) => c.next)].map((f) => f.dayKey));
  const spent = journal.flatMap((r) => (r.kind === "dia" && r.dayKey < today && written.has(r.dayKey) ? [r.dayKey] : []));
  if (spent.length > 0) await services.gameJournal.prune(spent);
  return { record, sources, state: simulate(ledger, record.curveFrom), days: ledger, yesterday: ledger.at(-2) ?? null, seen: await loadSeen(services, today) };
}

/**
 * Grava os dias que viraram, se o jogo já começou. Roda ao abrir o app, na virada, depois de importar um backup e antes
 * de mudar um item da Rotina. Rodar de novo não muda nada. Se não der para gravar agora, o resto do app segue e a
 * próxima vez tenta de novo.
 */
export async function ensureGameDays(services: AppServices, now = new Date()): Promise<void> {
  try {
    if ((await services.game.load()) !== null) await loadGame(services, now, deviceTimeZone(), settingsStore.get()?.weekStartsOn ?? 1);
    ensuredFor = logicalDayKey(now, deviceTimeZone());
  } catch {
    // a próxima vez tenta de novo
  }
}

let ensuredFor: DayKey | null = null;
let closing: Promise<void> | null = null;

/**
 * Antes de marcar ou desmarcar um item: se o dia virou com o app aberto e ainda não foi gravado, grava primeiro.
 * Fora desse momento não espera nada. Toques seguidos esperam a mesma gravação, na ordem em que vieram.
 */
export function closePastDays(services: AppServices): Promise<void> | null {
  if (!closing && ensuredFor === logicalDayKey(new Date(), deviceTimeZone())) return null;
  closing ??= ensureGameDays(services).finally(() => (closing = null));
  return closing;
}

/**
 * Antes de editar, pausar ou excluir uma tarefa: fecha os dias que viraram e guarda no diário o que ela já rendeu hoje e
 * o que o dia pedia dela. Devolve o jogo como estava, ou null se ele ainda não começou.
 */
export async function keepBeforeChange(services: AppServices, item: RoutineItem, how: { newName?: string; deleted?: boolean } = {}): Promise<LoadedGame | null> {
  if ((await services.game.load()) === null) return null;
  const tz = deviceTimeZone();
  const game = await loadGame(services, new Date(), tz, settingsStore.get()?.weekStartsOn ?? 1);
  const { today, weekStartsOn, routineChecks } = game.sources;
  const day = game.days.at(-1)!;
  const periodKey = checkKeyFor(item, today, weekStartsOn);
  const award = day.awards.find((a) => a.key === routineAwardKey(item, periodKey));
  const check = routineChecks.find((c) => c.id === checkId(item.id, periodKey));
  const task = day.wave.find((t) => t.key === `rotina:${item.id}`);
  const change: JournalChange = {
    activity: item.activity,
    // Uma tarefa criada hoje pode sair de hoje sem deixar rastro; a que já existia faz parte do dia.
    duty: task && logicalDayKey(new Date(item.createdAt), tz) < today ? { itemId: item.id, name: item.name, times: item.times } : null,
    award: award && check ? { ...award, checkId: check.id, count: Math.min(check.count, item.times), task: task?.status === "feito" ? task : null } : null,
  };
  const names = how.deleted ? [item.name] : how.newName !== undefined && how.newName !== item.name ? [item.name] : null;
  await services.gameJournal.record(today, change, names, how.deleted === true);
  return game;
}
