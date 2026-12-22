// Jogo, etapa J1 (15/12/2026, docs/jogo.md): regras, simulação dia a dia, leitura das outras abas e registro v10.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createBackupFile, readBackupFile } from "../../src/data/backup/backupFile.ts";
import { simulate, type DayLedger, type TaskStatus, type WaveTask } from "../../src/domain/game/engine.ts";
import { buildLedger, daysOfGame, gameStateOf, sessionVolume, type GameSources } from "../../src/domain/game/ledger.ts";
import { isGameRecord, newGameRecord, withSeen } from "../../src/domain/game/record.ts";
import { ARMOR_TIERS, equipmentFor, lossCap, recordTier, SWORD_TIERS } from "../../src/domain/game/rules.ts";
import { isRoutineCheckRecord, isRoutineItemRecord } from "../../src/domain/routine/routine.ts";
import type { RoutineCheck, RoutineItem } from "../../src/domain/routine/types.ts";
import type { DayMeal, PlanMeal } from "../../src/domain/nutrition/types.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";
import { addDays } from "../../src/domain/time/dates.ts";
import type { PersonalRecord } from "../../src/domain/training/prs.ts";
import { completeSet, finishSession, updateEntry } from "../../src/domain/training/session.ts";
import type { TrainingProgram, TrainingSession } from "../../src/domain/training/types.ts";
import { plusMin, program, prancha, start, supino, T0, TZ, unwrap } from "./fixtures/training.ts";

// ---------- Regras ----------

describe("jogo: regras", () => {
  test("escada de materiais da espada e da armadura", () => {
    const sword = (p: number) => [equipmentFor(p, SWORD_TIERS).material, equipmentFor(p, SWORD_TIERS).nextAt];
    assert.deepEqual([0, 9, 10, 24, 25, 50, 90, 149, 150, 249].map(sword), [
      ["madeira", 10],
      ["madeira", 10],
      ["pedra", 25],
      ["pedra", 25],
      ["ferro", 50],
      ["ouro", 90],
      ["diamante", 150],
      ["diamante", 150],
      ["prisma", 250],
      ["prisma", 250],
    ]);
    assert.deepEqual(equipmentFor(250, SWORD_TIERS), { material: "cromatica", tier: 7, points: 250, nextAt: null, nextMaterial: null });
    assert.equal(equipmentFor(1000, SWORD_TIERS).material, "cromatica");
    assert.deepEqual([0, 1, 2, 3, 4, 6, 9, 13].map((p) => equipmentFor(p, ARMOR_TIERS).material), ["madeira", "pedra", "ferro", "ferro", "ouro", "diamante", "prisma", "cromatica"]);
  });

  test("teto do dia: 50, menos 5 por ponto de armadura, nunca abaixo de 20", () => {
    assert.deepEqual([0, 1, 2, 6, 7, 20].map(lossCap), [50, 45, 40, 20, 20, 20]);
  });

  test("tamanho do recorde: normal, forte e insano", () => {
    const pr = (kind: PersonalRecord["kind"], value: number, previous: number): PersonalRecord => ({
      sessionId: "s",
      dayKey: "2026-12-15",
      exerciseId: "own:x",
      exerciseName: "X",
      kind,
      load: kind === "carga" ? value : 50,
      reps: kind === "repeticoes" ? value : 8,
      seconds: kind === "tempo" ? value : null,
      previous,
    });
    // O exemplo do pedido: 8 × 50 kg → 6 × 52 kg é um recorde normal (+4%).
    assert.deepEqual([52, 52.5, 54, 55, 55.5, 60].map((kg) => recordTier(pr("carga", kg, 50))), [1, 1, 2, 2, 3, 3]);
    assert.deepEqual([9, 10, 11, 12, 13, 20].map((r) => recordTier(pr("repeticoes", r, 8))), [1, 1, 2, 2, 3, 3]);
    assert.deepEqual([33, 37, 38, 40].map((s) => recordTier(pr("tempo", s, 30))), [1, 2, 3, 3]);
  });
});

// ---------- Simulação ----------

const task = (area: WaveTask["area"], status: TaskStatus, xp: number, key = `${area}-${xp}-${status}-${Math.random()}`): WaveTask => ({ key, area, name: key, status, xp });
const rotina = (status: TaskStatus) => task("rotina", status, 10);
const treino = (status: TaskStatus) => task("treino", status, 20);
const refeicao = (status: TaskStatus) => task("alimentacao", status, 5);
const day = (i: number, closed: boolean, wave: WaveTask[], extra: Partial<DayLedger> = {}): DayLedger => ({
  dayKey: addDays("2026-12-15", i),
  closed,
  wave,
  bonusXp: 0,
  bonusLoss: 0,
  forca: 0,
  foco: 0,
  sword: 0,
  ...extra,
});
/** Um dia inteiro perdido: 5 hábitos, o treino e 6 refeições (100 XP em jogo). */
const allMissed = () => [...Array.from({ length: 5 }, () => rotina("perdido")), treino("perdido"), ...Array.from({ length: 6 }, () => refeicao("perdido"))];

describe("jogo: simulação", () => {
  test("começa na onda 1, nível 1, com 100 de vida e equipamento de madeira", () => {
    const s = simulate([day(0, false, [])]);
    assert.deepEqual([s.wave, s.level, s.xp, s.xpToNext, s.hp, s.forca, s.foco, s.sword.material, s.armor.material, s.lossCap], [1, 1, 0, 150, 100, 0, 0, "madeira", "madeira", 50]);
    assert.equal(s.days[0]!.outcome, "sem-onda");
  });

  test("hoje: o que foi feito já conta; a onda limpa sobe 1 nível na hora; nada se perde antes de o dia virar", () => {
    const limpa = simulate([day(0, false, [rotina("feito"), treino("feito"), refeicao("feito")], { forca: 3, foco: 1 })]);
    assert.deepEqual([limpa.level, limpa.xp, limpa.forca, limpa.foco, limpa.hp, limpa.days[0]!.outcome], [2, 35, 3, 1, 100, "limpa"]);
    const meio = simulate([day(0, false, [rotina("feito"), treino("pendente"), refeicao("perdido")])]);
    assert.deepEqual([meio.level, meio.xp, meio.hp, meio.days[0]!.outcome, meio.days[0]!.done, meio.days[0]!.missed], [1, 10, 100, "em-andamento", 1, 1]);
  });

  test("dia que virou sem nada feito: tira no máximo 50 XP e 50 de vida, e a vida volta 10", () => {
    const s = simulate([day(0, true, [], { bonusXp: 120 }), day(1, true, allMissed()), day(2, false, [])]);
    assert.deepEqual([s.level, s.xp, s.hp], [1, 70, 60]);
    assert.deepEqual([s.days[1]!.outcome, s.days[1]!.missed, s.days[1]!.xpLost, s.days[1]!.hpLost], ["incompleta", 12, 50, 50]);
  });

  test("150 XP sobem 1 nível e a sobra fica; o nível nunca cai e a barra não fica negativa", () => {
    const s = simulate([day(0, true, [], { bonusXp: 320 }), day(1, false, [])]);
    assert.deepEqual([s.level, s.xp], [3, 20]);
    const floor = simulate([day(0, true, [], { bonusXp: 160 }), day(1, true, allMissed()), day(2, false, [])]);
    assert.deepEqual([floor.level, floor.xp, floor.days[1]!.xpLost, floor.days[1]!.hpLost], [2, 0, 10, 50]);
  });

  test("vida zerada: o herói cai, a barra de XP zera, o nível fica e a vida volta a 50", () => {
    const s = simulate([day(0, true, [], { bonusXp: 140 }), day(1, true, allMissed()), day(2, true, allMissed()), day(3, true, allMissed(), { bonusXp: 100 }), day(4, false, [])]);
    assert.deepEqual(s.days.map((d) => d.knockedOut), [false, false, false, true, false]);
    assert.deepEqual([s.level, s.xp, s.hp, s.knockouts], [1, 0, 50, 1]);
    // A onda limpa de hoje cura 30.
    const healed = simulate([day(0, true, [], { bonusXp: 140 }), day(1, true, allMissed()), day(2, true, allMissed()), day(3, true, allMissed()), day(4, false, [rotina("feito")])]);
    assert.equal(healed.hp, 80);
  });

  test("armadura: +1 a cada 5 ondas limpas, e cada ponto baixa o teto do dia em 5", () => {
    const clean = Array.from({ length: 5 }, (_, i) => day(i, true, [rotina("feito")]));
    const s = simulate([...clean, day(5, true, allMissed()), day(6, false, [])]);
    assert.deepEqual([s.cleanWaves, s.armor.material, s.armor.points, s.lossCap], [5, "pedra", 1, 45]);
    // 5 ondas limpas: +5 níveis e 50 XP; o dia perdido tira 45, não 50.
    assert.deepEqual([s.level, s.xp, s.hp, s.days[5]!.xpLost], [6, 5, 65, 45]);
  });

  test("treino coberto não tira nada, mas a onda não fica limpa", () => {
    const s = simulate([day(0, true, [rotina("feito"), treino("coberto")]), day(1, false, [])]);
    assert.deepEqual([s.level, s.xp, s.hp, s.days[0]!.outcome, s.days[0]!.xpLost], [1, 10, 100, "incompleta", 0]);
  });

  test("Força soma treinos e espada; Foco soma refeições; perdas de fora da onda também contam no teto", () => {
    const s = simulate([day(0, true, [], { forca: 6, sword: 12, foco: 4, bonusXp: 60 }), day(1, true, [], { bonusLoss: 25 }), day(2, false, [])]);
    assert.deepEqual([s.forca, s.foco, s.sword.material, s.sword.points, s.sword.nextAt, s.xp, s.hp], [18, 4, "pedra", 12, 25, 35, 85]);
    assert.equal(s.wave, 3);
  });
});

// ---------- Leitura das outras abas ----------

const WEEK = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"]; // seg a qui
const base = (over: Partial<GameSources> = {}): GameSources => ({
  startDay: WEEK[0]!,
  today: WEEK[3]!,
  timeZone: TZ,
  weekStartsOn: 1,
  routineItems: [],
  routineChecks: [],
  program: null,
  sessions: [],
  planMeals: [],
  activeDietId: null,
  dayMeals: [],
  nutritionDays: [],
  ...over,
});
const statuses = (ledger: DayLedger[], area: WaveTask["area"]) => ledger.map((d) => d.wave.filter((t) => t.area === area).map((t) => `${t.name}:${t.status}`));

function item(id: string, over: Partial<RoutineItem> = {}): RoutineItem {
  const it: RoutineItem = {
    id,
    activity: id,
    name: id,
    kind: "habito",
    period: "dia",
    times: 1,
    weekdays: null,
    dueWeekday: null,
    dueMonthDay: null,
    time: null,
    onceDate: null,
    attribute: null,
    order: 1,
    paused: false,
    createdAt: "2026-11-20T12:00:00.000Z",
    updatedAt: "2026-11-20T12:00:00.000Z",
    ...over,
  };
  assert.ok(isRoutineItemRecord(it), id);
  return it;
}
function check(itemId: string, periodKey: string, lastDay: string, count = 1): RoutineCheck {
  const c: RoutineCheck = { id: `${itemId}|${periodKey}`, itemId, periodKey, count, lastDay, lastAt: `${lastDay}T15:00:00.000Z` };
  assert.ok(isRoutineCheckRecord(c));
  return c;
}

describe("jogo: Rotina", () => {
  test("diários viram inimigos nos dias em que aparecem; pausados, de uma vez só e criados depois ficam de fora", () => {
    const items = [
      item("Ler"),
      item("Correr", { weekdays: [1, 3] }),
      item("Pausado", { paused: true }),
      item("Novo", { createdAt: "2026-12-02T15:00:00.000Z" }),
      item("Uma vez", { kind: "dever", onceDate: "2026-12-01" }),
    ];
    const checks = [check("Ler", "2026-11-30", "2026-11-30"), check("Correr", "2026-12-02", "2026-12-02"), check("Ler", "2026-12-03", "2026-12-03")];
    const ledger = buildLedger(base({ routineItems: items, routineChecks: checks }));
    assert.deepEqual(statuses(ledger, "rotina"), [
      ["Ler:feito", "Correr:perdido"],
      ["Ler:perdido"],
      ["Ler:perdido", "Correr:feito", "Novo:perdido"],
      ["Ler:feito", "Novo:pendente"],
    ]);
    assert.ok(ledger.every((d) => d.wave.every((t) => t.xp === 10)));
  });

  test("semanal e mensal dão XP no dia em que ficam feitos e tiram no fim do período; de uma vez só não tira", () => {
    const items = [
      item("Semanal", { period: "semana", dueWeekday: 0 }),
      item("Semanal feito", { period: "semana", dueWeekday: 0, times: 2 }),
      item("Mensal", { period: "mes", dueMonthDay: 0 }),
      item("Uma vez", { kind: "dever", onceDate: "2026-11-25" }),
      item("Uma vez pendente", { kind: "dever", onceDate: "2026-11-24" }),
    ];
    const checks = [check("Semanal feito", "S2026-11-23", "2026-11-26", 2), check("Uma vez", "U", "2026-12-01"), check("Mensal", "M2026-12", "2026-12-01")];
    const ledger = buildLedger(base({ startDay: "2026-11-23", today: "2026-12-02", routineItems: items, routineChecks: checks }));
    const at = (d: string) => ledger.find((x) => x.dayKey === d)!;
    assert.equal(at("2026-11-26").bonusXp, 25, "semanal feito na quinta");
    assert.equal(at("2026-11-29").bonusLoss, 25, "semanal não feito: perde no domingo, fim da semana");
    assert.equal(at("2026-11-30").bonusLoss, 50, "mensal de novembro não feito: perde no último dia do mês");
    assert.equal(at("2026-12-01").bonusXp, 50 + 10, "mensal de dezembro feito e o dever de uma vez só");
    assert.equal(ledger.reduce((n, d) => n + d.bonusLoss, 0), 75, "a semana e o mês de agora ainda não fecharam");
    // No último dia da semana, antes de o dia virar, o semanal ainda não tira nada.
    const sunday = buildLedger(base({ startDay: "2026-11-23", today: "2026-11-29", routineItems: items, routineChecks: checks }));
    assert.equal(sunday.at(-1)!.bonusLoss, 0);
  });
});

type Log = Array<{ load?: number; reps?: number; seconds?: number }>;
/** Um treino do dia `dayIndex` da ficha em `when`, com as séries registradas e concluídas, terminado 1 h depois. */
function workout(p: TrainingProgram, dayIndex: number, when: Date, logs: Record<string, Log>): TrainingSession {
  let s = start(p, dayIndex, when);
  for (const [exerciseId, sets] of Object.entries(logs)) {
    const e = s.exercises.find((x) => x.exerciseId === exerciseId)!;
    sets.forEach((patch, i) => {
      const set = s.exercises.find((x) => x.key === e.key)!.sets[i]!;
      s = unwrap(updateEntry(s, e.key, set.id, "principal", patch, when));
      s = unwrap(completeSet(s, e.key, set.id, when));
    });
  }
  return unwrap(finishSession(s, plusMin(when, 60), plusMin(when, 60)));
}
const on = (dayKey: string) => new Date(`${dayKey}T10:00:00-03:00`);

describe("jogo: Treino", () => {
  // Ficha de teste: A (peito) segunda e quinta, B (costas) terça e sexta. Meta da semana: 4.
  const p = program();

  test("dia de treino feito derruba o inimigo; treino em outro dia cobre o dia perdido e vale XP no dia em que foi feito", () => {
    const sessions = [workout(p, 0, on("2026-11-30"), { [supino.id]: [{ load: 40, reps: 10 }] }), workout(p, 1, on("2026-12-02"), {})];
    const ledger = buildLedger(base({ program: p, sessions }));
    assert.deepEqual(statuses(ledger, "treino"), [["A — Peito:feito"], ["B — Costas:coberto"], [], ["A — Peito:pendente"]]);
    assert.deepEqual(ledger.map((d) => [d.forca, d.bonusXp]), [[3, 0], [0, 0], [3, 20], [0, 0]]);
  });

  test("treino além da meta da semana não dá nada; sem ficha ativa não há inimigo de treino", () => {
    const week = ["2026-11-30", "2026-12-01", "2026-12-03", "2026-12-04"];
    // O quinto treino (sábado) bate recorde no supino, mas não conta.
    const sessions = [...week.map((d, i) => workout(p, i % 2, on(d), i === 0 ? { [supino.id]: [{ load: 40, reps: 10 }] } : {})), workout(p, 0, on("2026-12-05"), { [supino.id]: [{ load: 50, reps: 10 }] })];
    const ledger = buildLedger(base({ program: p, sessions, today: "2026-12-06" }));
    assert.equal(ledger.reduce((n, d) => n + d.forca, 0), 12, "4 treinos que contam");
    const saturday = ledger.find((d) => d.dayKey === "2026-12-05")!;
    assert.deepEqual([saturday.bonusXp, saturday.forca, saturday.sword], [0, 0, 0], "o quinto não conta, nem o recorde dele");
    assert.deepEqual(statuses(buildLedger(base({ sessions })), "treino").flat(), []);
    assert.deepEqual(statuses(buildLedger(base({ program: { ...p, archived: true }, sessions })), "treino").flat(), []);
  });

  test("espada: o maior recorde de cada exercício no treino, mais +1 pelo volume maior que o da última vez do mesmo treino", () => {
    const before = workout(p, 0, on("2026-11-23"), { [supino.id]: [{ load: 40, reps: 10 }], [prancha.id]: [{ seconds: 30 }] });
    // Segunda: supino 44 kg (+10%, forte: 2) e prancha 40 s (+33%, insano: 3); volume 440 kg × rep contra 400: +1.
    const mon = workout(p, 0, on("2026-11-30"), { [supino.id]: [{ load: 44, reps: 10 }], [prancha.id]: [{ seconds: 40 }] });
    // Quinta (hoje): supino 46 kg (+4,5%, normal: 1); volume 460 contra 440: +1.
    const thu = workout(p, 0, on("2026-12-03"), { [supino.id]: [{ load: 46, reps: 10 }] });
    assert.equal(sessionVolume(mon), 44_000 * 10);
    const ledger = buildLedger(base({ program: p, sessions: [before, mon, thu] }));
    assert.deepEqual(ledger.map((d) => d.sword), [6, 0, 0, 2]);
    const s = gameStateOf(base({ program: p, sessions: [before, mon, thu] }));
    assert.deepEqual([s.sword.points, s.forca], [8, 8 + 2 * 3]);
    // Volume menor que o da última vez, sem recorde: nada.
    const lighter = workout(p, 0, on("2026-11-30"), { [supino.id]: [{ load: 40, reps: 8 }] });
    assert.deepEqual(buildLedger(base({ program: p, sessions: [before, lighter] })).map((d) => d.sword), [0, 0, 0, 0]);
  });
});

describe("jogo: Alimentação", () => {
  const meal = (id: string, dietId: string, time: string): PlanMeal => ({ id, dietId, name: id, time, weekdays: [0, 1, 2, 3, 4, 5, 6], items: [], options: [], createdAt: "2026-11-20T12:00:00.000Z", updatedAt: "2026-11-20T12:00:00.000Z" });
  const record = (dayKey: string, planMealId: string | null, name: string, status: DayMeal["status"], time = "07:00"): DayMeal => ({
    id: `${dayKey}-${name}`,
    dayKey,
    planMealId,
    name,
    time,
    status,
    planned: [],
    items: [],
    customized: false,
    statusAt: null,
    createdAt: "2026-11-20T12:00:00.000Z",
    updatedAt: "2026-11-20T12:00:00.000Z",
  });
  const planMeals = [meal("Café", "d1", "07:00"), meal("Almoço", "d1", "12:00"), meal("Jantar", "d2", "20:00")];

  test("refeições da dieta do dia: consumida derruba e dá Foco; ignorada e extra ficam de fora; dia fechado usa só os registros", () => {
    const dayMeals = [
      record("2026-11-30", "Café", "Café", "consumida"),
      record("2026-11-30", "Almoço", "Almoço", "ignorada", "12:00"),
      record("2026-11-30", null, "Lanche extra", "consumida", "16:00"),
      record("2026-12-02", "Café", "Café", "nao-consumida"),
      record("2026-12-03", "Almoço", "Almoço", "nao-consumida", "12:00"),
    ];
    const nutritionDays = [
      { dayKey: "2026-12-01", closedAt: null, dietId: "d2" },
      { dayKey: "2026-12-02", closedAt: "2026-12-02T23:00:00.000Z", dietId: null },
    ];
    const ledger = buildLedger(base({ planMeals, activeDietId: "d1", dayMeals, nutritionDays }));
    assert.deepEqual(statuses(ledger, "alimentacao"), [["Café:feito"], ["Jantar:perdido"], ["Café:perdido"], ["Café:pendente", "Almoço:perdido"]]);
    assert.deepEqual(ledger.map((d) => d.foco), [1, 0, 0, 0]);
    assert.ok(ledger.every((d) => d.wave.every((t) => t.xp === 5)));
  });
});

describe("jogo: do início a hoje", () => {
  test("dias do jogo; início no futuro vira só hoje", () => {
    assert.deepEqual(daysOfGame("2026-12-30", "2027-01-02"), ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
    assert.deepEqual(daysOfGame("2026-12-20", "2026-12-15"), ["2026-12-15"]);
  });

  test("um dia completo de verdade: hábito, treino e refeição feitos sobem 1 nível na hora", () => {
    const p = program();
    const s = gameStateOf(
      base({
        startDay: "2026-11-30",
        today: "2026-11-30",
        routineItems: [item("Ler")],
        routineChecks: [check("Ler", "2026-11-30", "2026-11-30")],
        program: p,
        sessions: [workout(p, 0, on("2026-11-30"), {})],
        planMeals: [{ id: "Café", dietId: "d1", name: "Café", time: "07:00", weekdays: [1], items: [], options: [], createdAt: T0.toISOString(), updatedAt: T0.toISOString() }],
        activeDietId: "d1",
        dayMeals: [
          { id: "r1", dayKey: "2026-11-30", planMealId: "Café", name: "Café", time: "07:00", status: "consumida", planned: [], items: [], customized: false, statusAt: null, createdAt: T0.toISOString(), updatedAt: T0.toISOString() },
        ],
      }),
    );
    assert.deepEqual([s.wave, s.level, s.xp, s.forca, s.foco, s.days[0]!.outcome], [1, 2, 35, 3, 1, "limpa"]);
  });
});

// ---------- Registro (v10) e backup ----------

describe("jogo: registro e backup", () => {
  test("o registro começa na onda de hoje, com o nível 1 e madeira já vistos", () => {
    const r = newGameRecord("2026-12-15", T0);
    assert.ok(isGameRecord(r));
    assert.deepEqual([r.startDay, r.seen], ["2026-12-15", { level: 1, swordTier: 1, armorTier: 1 }]);
    const seen = withSeen(r, { level: 4, swordTier: 2, armorTier: 1 }, plusMin(T0, 5));
    assert.ok(isGameRecord(seen));
    assert.equal(isGameRecord({ ...r, seen: { level: 1, swordTier: 8, armorTier: 1 } }), false);
    assert.equal(isGameRecord({ ...r, startDay: "15/12/2026" }), false);
    assert.equal(isGameRecord({ ...r, extra: 1 }), false);
  });

  test("backup v11 leva o registro do jogo; backup da v9 entra sem ele", async () => {
    const game = newGameRecord("2026-12-15", T0);
    const file = await createBackupFile({ data: { settings: [defaultSettings(T0)], game: [game] }, schemaVersion: 11, appVersion: "0.6.0-dev.1", now: T0 });
    const r = await readBackupFile(JSON.stringify(file));
    assert.ok(r.ok, r.ok ? "" : (r.problem.detail ?? r.problem.message));
    if (!r.ok) return;
    assert.deepEqual(r.backup.data.game, [game]);
    const two = await createBackupFile({ data: { settings: [defaultSettings(T0)], game: [game, { ...game }] }, schemaVersion: 11, appVersion: "0.6.0-dev.1", now: T0 });
    const bad = await readBackupFile(JSON.stringify(two));
    assert.equal(bad.ok, false);
    const old = await createBackupFile({ data: { settings: [defaultSettings(T0)] }, schemaVersion: 9, appVersion: "0.5.0-dev.3", now: T0 });
    const r9 = await readBackupFile(JSON.stringify(old));
    assert.ok(r9.ok);
    if (r9.ok) assert.deepEqual([r9.backup.schemaVersion, r9.backup.data.game ?? []], [12, []]);
  });
});
