// Jogo: junta o que o jogo lê das outras abas (sem mudar nada) e o registro do jogo.
// Na primeira visita, o jogo começa: o registro é criado com o dia de hoje (onda 1).
import type { AppServices } from "../../app/services.ts";
import { buildLedger, type GameSources } from "../../domain/game/ledger.ts";
import { emptySeen, seenForDay, type EncounterSeen } from "../../domain/game/encontro.ts";
import { simulate, type DayLedger, type GameState } from "../../domain/game/engine.ts";
import { newGameRecord, type GameRecord } from "../../domain/game/record.ts";
import { ONCE_KEY, periodKeyOf } from "../../domain/routine/routine.ts";
import { addDays, logicalDayKey, type DayKey, type WeekStart } from "../../domain/time/dates.ts";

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
  const record = (await services.game.load()) ?? (await services.game.save(newGameRecord(today, now)));
  const start = record.startDay <= today ? record.startDay : today;
  const [routine, nutrition, dayMeals, training, sessions] = await Promise.all([
    services.routine.loadAll(routineKeysFor(start, today, weekStartsOn)),
    services.nutrition.loadAll(),
    services.nutrition.rangeRecords(start, today),
    services.training.loadAll(now),
    services.training.sessionsInRange(HISTORY_START, today),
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
  };
  const ledger = buildLedger(sources);
  return { record, sources, state: simulate(ledger), yesterday: ledger.at(-2) ?? null, seen: await loadSeen(services, today) };
}
