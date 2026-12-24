// Jogo: junta o que o jogo lê das outras abas (sem mudar nada) e o registro do jogo.
// Na primeira visita, o jogo começa: o registro é criado com o dia de hoje (onda 1).
import type { AppServices } from "../../app/services.ts";
import { buildLedger, type GameSources } from "../../domain/game/ledger.ts";
import { activitiesOf, alreadyShown, eventsOfToday, type TodayEvent } from "../../domain/game/eventos.ts";
import { emptySeen, seenForDay, type EncounterSeen } from "../../domain/game/encontro.ts";
import { simulate, type DayLedger, type GameState } from "../../domain/game/engine.ts";
import { CLOCK_GUARD_DAYS, daysToFreeze, type FrozenDay, type GameDay } from "../../domain/game/days.ts";
import { missionCoins, type MissionRecord } from "../../domain/game/missoes.ts";
import { gearOf, spentOf } from "../../domain/game/itens.ts";
import { reopenedChanges, type IdentitySources, type JournalChange, type JournalRecord } from "../../domain/game/journal.ts";
import { newGameRecord, withCurve, type GameRecord } from "../../domain/game/record.ts";
import { settingsStore } from "../../app/state.ts";
import { currentKeys, ONCE_KEY, periodKeyOf } from "../../domain/routine/routine.ts";
import type { RoutineCheck, RoutineItem } from "../../domain/routine/types.ts";
import { addDays, deviceTimeZone, logicalDayKey, type DayKey, type WeekStart } from "../../domain/time/dates.ts";

/**
 * Chaves das marcações da Rotina de todos os períodos do jogo (dias, semanas e meses), mais as de uma vez só. As semanas
 * vão com os dois inícios: o que foi marcado antes de trocar o ajuste continua valendo.
 */
export function routineKeysFor(startDay: DayKey, today: DayKey): string[] {
  const keys = new Set<string>([ONCE_KEY]);
  for (let d = startDay; d <= today; d = addDays(d, 1)) {
    keys.add(periodKeyOf("dia", d, 1));
    keys.add(periodKeyOf("semana", d, 1));
    keys.add(periodKeyOf("semana", d, 0));
    keys.add(periodKeyOf("mes", d, 1));
  }
  return [...keys];
}

export interface LoadedGame {
  /** As missões secundárias oferecidas até hoje. */
  missions: MissionRecord[];
  /** Saldo: o que níveis, chefes e missões deram, menos o que foi gasto na Lojinha. */
  coins: number;
  record: GameRecord;
  sources: GameSources;
  state: GameState;
  /** Os dias do jogo, do primeiro a hoje, com o XP de atributo de cada um. */
  days: GameDay[];
  /** O dia anterior (para a cobrança: os monstros das tarefas perdidas ontem). */
  yesterday: DayLedger | null;
  /** O que este aparelho já mostrou hoje na aba Jogo. */
  seen: EncounterSeen;
  /** As atividades feitas hoje e o estado da luta de cada uma. */
  events: TodayEvent[];
}

/** O registro do que já foi mostrado; se não der para ler, começa do zero (no pior caso uma entrada repete). */
async function loadSeen(services: AppServices, today: DayKey): Promise<EncounterSeen> {
  try {
    return seenForDay(await services.encounter.load(), today);
  } catch {
    return emptySeen(today);
  }
}

/**
 * O registro de eventos fica igual ao que as atividades dizem. Ele só decide que lutas mostrar: se não der para gravar, o
 * jogo abre com o mesmo XP e as mesmas moedas, sem lutas a mais, e a próxima vez tenta de novo.
 */
async function syncEvents(services: AppServices, ledger: readonly GameDay[], sources: GameSources, seen: EncounterSeen, now: Date): Promise<TodayEvent[]> {
  try {
    const done = activitiesOf(ledger, sources);
    const events = eventsOfToday(done, await services.gameEvents.sync(done, sources.today, now), sources.today);
    const shown = alreadyShown(events, (foe) => seen.statuses[foe] === "feito");
    if (shown.length === 0) return events;
    await services.gameEvents.present(shown, now);
    return events.map((e) => (shown.includes(e.id) ? { ...e, state: "apresentado" } : e));
  } catch {
    return [];
  }
}

/** Primeiro dia possível do histórico de treinos (para os recordes compararem com tudo o que já foi feito). */
const HISTORY_START = "2000-01-01";

interface RoutineOfGame {
  start: DayKey;
  today: DayKey;
  items: RoutineItem[];
  checks: RoutineCheck[];
  frozen: FrozenDay[];
  journal: JournalRecord[];
}

/** Só a Rotina e o que o jogo já guardou dela. Se o relógio voltou, os dias que vão ser reabertos passam antes para o diário. */
async function readRoutine(services: AppServices, record: GameRecord, today: DayKey, weekStartsOn: WeekStart): Promise<RoutineOfGame> {
  const start = record.startDay <= today ? record.startDay : today;
  const [{ items, checks }, frozen, journal] = await Promise.all([services.routine.loadAll(routineKeysFor(start, today)), services.gameDays.load(), services.gameJournal.load()]);
  const reopened = frozen.filter((f) => f.dayKey >= today && f.dayKey <= addDays(today, CLOCK_GUARD_DAYS));
  if (reopened.length === 0) return { start, today, items, checks, frozen, journal };
  await services.gameJournal.reopen(reopened.map((f) => ({ dayKey: f.dayKey, changes: reopenedChanges(f, items, checks, journal, weekStartsOn) })));
  await services.gameDays.save([], today);
  return { start, today, items, checks, frozen: frozen.filter((f) => !reopened.includes(f)), journal: await services.gameJournal.load() };
}

/** O jogo visto só pela Rotina: para proteger uma tarefa, sem precisar do Treino nem da Alimentação. */
const routineOnly = (r: RoutineOfGame, timeZone: string, weekStartsOn: WeekStart): GameDay[] =>
  buildLedger({
    startDay: r.start,
    today: r.today,
    timeZone,
    weekStartsOn,
    routineItems: r.items,
    routineChecks: r.checks,
    frozen: r.frozen,
    journal: r.journal,
    program: null,
    sessions: [],
    planMeals: [],
    activeDietId: null,
    dayMeals: [],
    nutritionDays: [],
  });

export async function loadGame(services: AppServices, now: Date, timeZone: string, weekStartsOn: WeekStart): Promise<LoadedGame> {
  const today = logicalDayKey(now, timeZone);
  const stored = (await services.game.load()) ?? (await services.game.save(newGameRecord(today, now)));
  const record = stored.curveFrom === null ? ((await services.game.update((r) => withCurve(r, today, now))) ?? stored) : stored;
  const start = record.startDay <= today ? record.startDay : today;
  // As outras abas primeiro: se alguma não puder ser lida, nada do jogo é mudado.
  const [nutrition, dayMeals, training, sessions, missions] = await Promise.all([
    services.nutrition.loadAll(),
    services.nutrition.rangeRecords(start, today),
    services.training.loadAll(now),
    services.training.sessionsInRange(HISTORY_START, today),
    services.missions.load(),
  ]);
  const { items, checks, frozen, journal } = await readRoutine(services, record, today, weekStartsOn);
  const program = training.programs.find((p) => p.id === training.prefs.activeProgramId && !p.archived) ?? null;
  const sources: GameSources = {
    startDay: start,
    today,
    timeZone,
    weekStartsOn,
    routineItems: items,
    routineChecks: checks,
    program,
    sessions,
    planMeals: nutrition.plan,
    activeDietId: nutrition.prefs?.activeDietId ?? null,
    dayMeals,
    nutritionDays: nutrition.days,
    frozen,
    journal,
    missions,
    curveFrom: record.curveFrom,
  };
  const ledger = buildLedger(sources);
  const closing = daysToFreeze(ledger, frozen, now);
  await services.gameDays.save(closing, today);
  // O diário de um dia dura o mesmo que a proteção do relógio: enquanto o dia ainda pode ser reaberto, ele fica.
  const written = new Set([...frozen, ...closing.map((c) => c.next)].map((f) => f.dayKey));
  const oldest = addDays(today, -CLOCK_GUARD_DAYS);
  const spent = journal.filter((r) => (r.kind === "dia" && r.dayKey < oldest && written.has(r.dayKey)) || (r.kind === "rotina" && (r.dayKey >= today || written.has(r.dayKey))));
  if (spent.length > 0) await services.gameJournal.prune(spent.map((r) => r.id));
  const state = simulate(ledger, record.curveFrom, gearOf(record).changes);
  const seen = await loadSeen(services, today);
  const events = await syncEvents(services, ledger, sources, seen, now);
  return { record, sources, missions, coins: state.coinsEarned - spentOf(record) + missionCoins(missions), state, days: ledger, yesterday: ledger.at(-2) ?? null, seen, events };
}

/**
 * Grava os dias que viraram, se o jogo já começou. Roda ao abrir o app, na virada, depois de importar um backup e antes
 * de mudar um item da Rotina. Rodar de novo não muda nada. Se não der para gravar agora, o resto do app segue e a
 * próxima vez tenta de novo.
 */
export async function ensureGameDays(services: AppServices, now = new Date()): Promise<void> {
  ensured = null;
  try {
    if ((await services.game.load()) !== null) await loadGame(services, now, deviceTimeZone(), settingsStore.get()?.weekStartsOn ?? 1);
    ensured = { db: services.db, day: logicalDayKey(now, deviceTimeZone()) };
  } catch {
    // a próxima vez tenta de novo
  }
}

let ensured: { db: unknown; day: DayKey } | null = null;
let closing: Promise<void> | null = null;

const isEnsured = (services: AppServices, now: Date): boolean => ensured !== null && ensured.db === services.db && ensured.day === logicalDayKey(now, deviceTimeZone());

/**
 * Antes de mudar qualquer coisa da Rotina: se o dia virou com o app aberto e ainda não foi gravado, grava primeiro.
 * Fora desse momento não espera nada. Toques seguidos esperam a mesma gravação, na ordem em que vieram.
 */
export function closePastDays(services: AppServices, now = new Date()): Promise<void> | null {
  if (!closing && isEnsured(services, now)) return null;
  closing ??= ensureGameDays(services, now)
    .then(() => (isEnsured(services, now) ? undefined : keepPastRoutine(services, now)))
    .finally(() => (closing = null));
  return closing;
}

/** O Treino ou a Alimentação não pôde ser lido: a Rotina dos dias que viraram fica guardada como está, até dar para gravar o dia. */
async function keepPastRoutine(services: AppServices, now: Date): Promise<void> {
  const record = await services.game.load();
  if (record === null) return;
  const tz = deviceTimeZone();
  const weekStartsOn = settingsStore.get()?.weekStartsOn ?? 1;
  const routine = await readRoutine(services, record, logicalDayKey(now, tz), weekStartsOn);
  const known = new Set([...routine.frozen, ...routine.journal.filter((r) => r.kind === "rotina")].map((r) => r.dayKey));
  const days = routineOnly(routine, tz, weekStartsOn).filter((d) => d.closed && !known.has(d.dayKey));
  if (days.length > 0) await services.gameJournal.keepRoutine(days);
}

/**
 * Antes de editar, pausar ou excluir uma tarefa: fecha os dias que viraram e guarda no diário o que ela já rendeu hoje, o
 * que o dia pedia dela, o nome que ela deixa e, na exclusão, como ela estava. Só lê a Rotina e o que o jogo guardou dela.
 */
export async function keepBeforeChange(services: AppServices, item: RoutineItem, how: { newName?: string; deleted?: boolean } = {}, now = new Date()): Promise<void> {
  await closePastDays(services, now);
  const tz = deviceTimeZone();
  const today = logicalDayKey(now, tz);
  const weekStartsOn = settingsStore.get()?.weekStartsOn ?? 1;
  const current = await services.routine.loadAll(currentKeys(today, weekStartsOn));
  if (!current.items.some((i) => i.id === item.id)) return; // outra aba acabou de excluir: o diário já tem o que ela deixou
  const record = await services.game.load();
  let change: JournalChange | null = null;
  if (record !== null) {
    const routine = await readRoutine(services, record, today, weekStartsOn);
    const day = routineOnly(routine, tz, weekStartsOn).at(-1)!;
    const checks = routine.checks.filter((c) => c.itemId === item.id);
    const award = day.awards.find((a) => a.key.startsWith(`rotina:${item.activity}|`));
    const check = award && checks.find((c) => award.key.endsWith(`|${c.periodKey}`) || award.key.includes(`|${c.periodKey}@`));
    const task = day.wave.find((t) => t.key === `rotina:${item.id}`);
    change = {
      activity: item.activity,
      // Uma tarefa criada hoje pode sair de hoje sem deixar rastro; a que já existia faz parte do dia.
      duty: task && logicalDayKey(new Date(item.createdAt), tz) < today ? { itemId: item.id, name: item.name, times: item.times } : null,
      award: award && check ? { ...award, checkId: check.id, count: Math.min(check.count, item.times), task: task?.status === "feito" && check.periodKey === today ? task : null } : null,
    };
  }
  const deleted = how.deleted
    ? {
        itemId: item.id,
        name: item.name,
        period: item.period,
        times: item.times,
        onceDate: item.onceDate,
        at: now.toISOString(),
        checks: current.checks.filter((c) => c.itemId === item.id),
      }
    : null;
  const left = deleted || (how.newName !== undefined && how.newName !== item.name) ? { activity: item.activity, name: item.name, deleted } : null;
  if (change || left) await services.gameJournal.record(today, change, left);
}

/** O que diz quem é cada atividade: as tarefas excluídas e o que cada uma já rendeu. */
export async function identitySources(services: AppServices, items: readonly RoutineItem[], now = new Date()): Promise<IdentitySources> {
  const [records, closed] = await Promise.all([services.gameJournal.load(), services.gameDays.load()]);
  return { records, closed, items, today: logicalDayKey(now, deviceTimeZone()), weekStartsOn: settingsStore.get()?.weekStartsOn ?? 1 };
}
