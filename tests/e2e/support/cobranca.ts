// Backup sintético para os testes da cobrança (monstros vivos, fase 2): o jogo começou ontem, e ontem ficaram por
// fazer um hábito, uma refeição e o treino — escolhidos (pelas chaves) para virarem esqueleto, slime e lobo, os
// três monstros com quadros próprios. Hoje as mesmas tarefas voltam (e de novo viram esqueleto, slime e lobo), para
// as entradas dos três aparecerem depois da cobrança. Montado com as funções do próprio app e o checksum oficial;
// restaurado pela tela de backup, como faria quem usa o app. Nenhum dado pessoal.
import { createBackupFile, readBackupFile, serializeBackupFile } from "../../../src/data/backup/backupFile.ts";
import { addDays, type DayKey } from "../../../src/domain/time/dates.ts";
import { newGameRecord } from "../../../src/domain/game/record.ts";
import { createDiet, createPlanMeal } from "../../../src/domain/nutrition/plan.ts";
import { itemFromInput, nextCheck, validateItemInput } from "../../../src/domain/routine/routine.ts";
import { defaultSettings } from "../../../src/domain/settings/settings.ts";
import { buildCatalog } from "../../../src/domain/training/library.ts";
import { addDay, addExercises, configForNewItem, createProgram, withActiveProgram } from "../../../src/domain/training/program.ts";
import { finishSession, startSession } from "../../../src/domain/training/session.ts";
import { defaultTrainingPrefs } from "../../../src/domain/training/types.ts";
import { libraryExercises } from "../../../src/data/exercises/library.ts";
import { monstersForWave } from "../../../src/features/game/sprites/cast.ts";

const one = (key: string, area: "rotina" | "alimentacao" | "treino") => monstersForWave([{ key, area }]).get(key);

function pick(prefix: string, area: "rotina" | "alimentacao", want: string, keyOf: (id: string) => string): string {
  for (let i = 1; i < 500; i++) {
    const id = `${prefix}-${i}`;
    if (one(keyOf(id), area) === want) return id;
  }
  throw new Error(`nenhum id vira ${want}`);
}

/** Um dia (a partir de `from`) em que o treino de ontem e o de hoje viram lobo. */
export function wolfDay(from: DayKey): DayKey {
  let d = from;
  for (let i = 0; i < 400; i++) {
    if (one(`treino:${addDays(d, -1)}`, "treino") === "lobo" && one(`treino:${d}`, "treino") === "lobo") return d;
    d = addDays(d, 1);
  }
  throw new Error("nenhum dia com lobo ontem e hoje");
}

const weekday = (d: DayKey) => new Date(`${d}T12:00:00Z`).getUTCDay();

export interface CobrancaFixture {
  today: DayKey;
  yesterday: DayKey;
  name: string;
  text: string;
  keys: { habit: string; meal: string; training: (d: DayKey) => string };
}

/** `trainingDone`: o treino de hoje já foi concluído (para o golpe no lobo). */
export async function cobrancaBackup(today: DayKey, appVersion: string, opts: { trainingDone?: boolean } = {}): Promise<CobrancaFixture> {
  const yesterday = addDays(today, -1);
  // O jogo começa anteontem com o hábito feito (onda limpa): o herói chega a ontem com XP para perder, e a
  // cobrança só aparece quando há XP perdido (docs/monstros-animacao.md, seção 15).
  const start = addDays(today, -2);
  const now = new Date(`${start}T08:00:00-03:00`);
  let n = 0;
  const newId = () => `teste-${++n}`;

  const habitId = pick("habito-cobranca", "rotina", "esqueleto", (id) => `rotina:${id}`);
  const mealId = pick("refeicao-cobranca", "alimentacao", "slime", (id) => `refeicao:${id}`);
  const dietId = "dieta-cobranca";

  const input = validateItemInput({ name: "Ler 10 páginas", kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null });
  if (!input.ok) throw new Error(`hábito inválido: ${JSON.stringify(input.errors)}`);
  const habit = itemFromInput(input.value, { id: habitId, order: 0, now });

  const diet = createDiet("Dieta de teste", dietId, now);
  const meal = createPlanMeal({ name: "Café da manhã", time: "08:00", weekdays: [weekday(yesterday), weekday(today)], items: [] }, dietId, mealId, now);

  const created = createProgram({ name: "Ficha de teste", description: "" }, now, newId);
  if (!created.ok) throw new Error("ficha inválida");
  const withDay = addDay(created.value, { name: "Corrida", weekdays: [weekday(yesterday), weekday(today)], estimatedMinutes: null }, now, newId);
  if (!withDay.ok) throw new Error(`dia inválido: ${JSON.stringify(withDay.errors)}`);
  const prefs = defaultTrainingPrefs(now);
  const ex = libraryExercises()[0]!;
  const withEx = addExercises(withDay.value, withDay.value.days[0]!.id, [{ exerciseId: ex.id, config: configForNewItem(ex.measure, prefs, undefined) }], now, newId);
  if (!withEx.ok) throw new Error(`exercício inválido: ${JSON.stringify(withEx.errors)}`);
  const program = withEx.value;
  const sessions = [];
  if (opts.trainingDone) {
    const catalog = buildCatalog(libraryExercises(), [], []);
    const at = new Date(`${today}T07:00:00-03:00`);
    const started = startSession({ program, day: program.days[0]!, exerciseInfo: (id) => catalog.get(id), previous: () => undefined, now: at, timeZone: "America/Sao_Paulo", newId });
    if (!started.ok) throw new Error(`treino não começou: ${JSON.stringify(started.errors)}`);
    const done = finishSession(started.value, new Date(at.getTime() + 40 * 60_000), new Date(at.getTime() + 41 * 60_000));
    if (!done.ok) throw new Error(`treino não terminou: ${JSON.stringify(done.errors)}`);
    sessions.push(done.value);
  }

  const settings = { ...defaultSettings(now), displayName: "Ana" };
  const data = {
    settings: [settings],
    foods: [],
    foodPrefs: [],
    diets: [diet],
    mealPlan: [meal],
    dayMeals: [],
    nutritionGoals: [],
    nutritionPrefs: [{ id: "prefs", activeDietId: dietId, updatedAt: now.toISOString() }],
    nutritionDays: [],
    customExercises: [],
    exercisePrefs: [],
    trainingPrograms: [program],
    trainingPrefs: [withActiveProgram(prefs, program.id, now)],
    trainingSessions: sessions,
    routineItems: [habit],
    routineChecks: [nextCheck(habit, start, 1, start, new Date(`${start}T20:00:00-03:00`))!],
    game: [newGameRecord(start, now)],
  };
  const file = await createBackupFile({ data, schemaVersion: 10, appVersion, now: new Date(`${today}T08:00:00`) });
  const text = serializeBackupFile(file);
  const read = await readBackupFile(text);
  if (!read.ok) throw new Error(`o backup de teste não é válido: ${read.problem.message} ${read.problem.detail ?? ""}`);
  return {
    today,
    yesterday,
    name: `ascend-backup-${today}-0800.json`,
    text,
    keys: { habit: `rotina:${habitId}`, meal: `refeicao:${mealId}`, training: (d) => `treino:${d}` },
  };
}
