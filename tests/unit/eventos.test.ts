// Etapa 7 (docs/rpg-etapa7.md): os eventos das atividades, como cálculo puro. Um evento por recompensa, com identificador,
// categoria, data e hora, origem e estado; conferir de novo não muda nada, e o evento nunca carrega XP nem moeda.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { activitiesOf, isGameEvent, presented, reconcile, windowStart, type ActivityDone, type GameEvent } from "../../src/domain/game/eventos.ts";
import { buildLedger, type GameSources } from "../../src/domain/game/ledger.ts";
import type { MissionRecord } from "../../src/domain/game/missoes.ts";
import type { DayMeal, PlanMeal } from "../../src/domain/nutrition/types.ts";
import type { RoutineCheck, RoutineItem } from "../../src/domain/routine/types.ts";
import { finishSession } from "../../src/domain/training/session.ts";
import type { TrainingSession } from "../../src/domain/training/types.ts";
import { plusMin, program, start, TZ, unwrap } from "./fixtures/training.ts";

const AT = "2026-11-20T12:00:00.000Z";
const NOW = new Date("2026-12-03T18:00:00.000Z");
const on = (d: string) => new Date(`${d}T10:00:00-03:00`);
const p = program(); // A (peito) segunda e quinta, B (costas) terça e sexta
const workout = (i: number, d: string): TrainingSession => unwrap(finishSession(start(p, i, on(d)), plusMin(on(d), 60), plusMin(on(d), 60)));
const base = (o: Partial<GameSources> = {}): GameSources => ({ startDay: "2026-11-30", today: "2026-12-03", timeZone: TZ, weekStartsOn: 1, routineItems: [], routineChecks: [], program: null, sessions: [], planMeals: [], activeDietId: null, dayMeals: [], nutritionDays: [], curveFrom: "2026-11-30", ...o });
const item = (id: string, o: Partial<RoutineItem> = {}): RoutineItem => ({ id, activity: `a-${id}`, name: id, kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: null, order: 0, paused: false, createdAt: AT, updatedAt: AT, ...o });
const check = (id: string, periodKey: string, day: string): RoutineCheck => ({ id: `${id}|${periodKey}`, itemId: id, periodKey, count: 1, lastDay: day, lastAt: `${day}T15:30:00.000Z` });
const meal = (id: string): PlanMeal => ({ id, dietId: "d", name: id, time: "07:00", weekdays: [0, 1, 2, 3, 4, 5, 6], items: [], options: [], createdAt: AT, updatedAt: AT });
const eaten = (day: string, planMealId: string | null, status: DayMeal["status"] = "consumida"): DayMeal => ({ id: `${day}-${planMealId}`, dayKey: day, planMealId, name: planMealId ?? "Lanche", time: "07:00", status, planned: [], items: [], customized: false, statusAt: `${day}T11:00:00.000Z`, createdAt: AT, updatedAt: AT });
const mission: MissionRecord = { id: "missao:2026-12-02", day: "2026-12-02", mission: "agua", npc: "mago", title: "Um copo d'água", objective: "Beber", attribute: "vitalidade", xp: 15, coins: 1, expiresOn: null, status: "concluida", offeredAt: AT, completedOn: "2026-12-03", updatedAt: "2026-12-03T14:00:00.000Z" };
const doneIn = (src: GameSources): ActivityDone[] => activitiesOf(buildLedger(src), src);
const brief = (a: ActivityDone) => [a.id, a.category, a.origin, a.name, a.dayKey, a.at, a.foe, a.wave, a.xp];
const settle = (stored: readonly GameEvent[], done: readonly ActivityDone[], today = "2026-12-03", now = NOW): GameEvent[] => {
  const all = new Map(stored.map((e) => [e.id, e]));
  for (const e of reconcile(stored, new Set(all.keys()), done, today, now)) all.set(e.id, e);
  return [...all.values()];
};

describe("eventos: uma atividade, um evento", () => {
  test("cada tipo de atividade tem identificador, categoria, data, hora e origem, e diz quem ela é na luta", () => {
    const thu = workout(0, "2026-12-03");
    const src = base({
      routineItems: [item("Ler"), item("Faxina", { period: "semana" }), item("Contas", { period: "mes" }), item("Banco", { kind: "dever", onceDate: "2026-12-03" })],
      routineChecks: [check("Ler", "2026-12-03", "2026-12-03"), check("Faxina", "S2026-11-30", "2026-12-03"), check("Contas", "M2026-12", "2026-12-03"), check("Banco", "U", "2026-12-03")],
      program: p, sessions: [thu], planMeals: [meal("Café")], activeDietId: "d", dayMeals: [eaten("2026-12-03", "Café")], missions: [mission],
    });
    const T = "2026-12-03T15:30:00.000Z";
    const D = "2026-12-03";
    assert.deepEqual(doneIn(src).map(brief).sort(), [
      ["missao:2026-12-02", "missao", "vila", "Um copo d'água", D, "2026-12-03T14:00:00.000Z", "missao:2026-12-02", false, 15],
      ["refeicao:Café|2026-12-03", "refeicao", "alimentacao", "Café", D, "2026-12-03T11:00:00.000Z", "refeicao:Café", true, 5],
      ["rotina:a-Banco|U@Banco", "habito", "rotina", "Banco", D, T, "rotina:a-Banco|U@Banco", false, 10],
      ["rotina:a-Contas|M2026-12", "habito", "rotina", "Contas", D, T, "rotina:a-Contas|M2026-12", false, 50],
      ["rotina:a-Faxina|S2026-11-30", "habito", "rotina", "Faxina", D, T, "rotina:a-Faxina|S2026-11-30", false, 25],
      ["rotina:a-Ler|2026-12-03", "habito", "rotina", "Ler", D, T, "rotina:Ler", true, 10],
      [`treino:${thu.id}`, "treino", "treino", "A — Peito", D, thu.finishedAt, "treino:2026-12-03", true, 20],
    ]);
  });

  test("treino em outro dia da semana é um evento fora da onda; dois no mesmo dia: só o primeiro é o inimigo do dia", () => {
    const wed = workout(1, "2026-12-02");
    assert.deepEqual(doneIn(base({ today: "2026-12-02", program: p, sessions: [wed] })).map((a) => [a.id, a.foe, a.wave, a.xp]), [[`treino:${wed.id}`, `treino:${wed.id}`, false, 20]]);
    const [first, second] = [workout(0, "2026-12-03"), workout(1, "2026-12-03")];
    assert.deepEqual(doneIn(base({ program: p, sessions: [first, second] })).map((a) => [a.foe, a.wave]), [["treino:2026-12-03", true], [`treino:${second.id}`, false]]);
  });

  test("o que não rende não vira evento: treino além da meta ou sem ficha ativa, refeição extra, refeição não consumida", () => {
    const week = ["2026-11-30", "2026-12-01", "2026-12-03", "2026-12-04", "2026-12-05"].map((d, i) => workout(i % 2, d));
    const done = doneIn(base({ today: "2026-12-05", program: p, sessions: week }));
    assert.equal(done.length, 4);
    assert.ok(!done.some((a) => a.id === `treino:${week[4]!.id}`));
    assert.deepEqual(doneIn(base({ sessions: week })), []);
    assert.deepEqual(doneIn(base({ planMeals: [meal("Café")], activeDietId: "d", dayMeals: [eaten("2026-12-03", null), eaten("2026-12-03", "Café", "nao-consumida")] })), []);
  });

  test("toda recompensa tem o seu evento e todo evento tem a sua recompensa, uma vez só", () => {
    const src = base({
      routineItems: [item("Ler"), item("Correr", { weekdays: [1, 3] }), item("Faxina", { period: "semana" })],
      routineChecks: ["2026-11-30", "2026-12-01", "2026-12-03"].map((d) => check("Ler", d, d)).concat(check("Correr", "2026-12-02", "2026-12-02"), check("Faxina", "S2026-11-30", "2026-12-01")),
      program: p, sessions: [workout(0, "2026-11-30"), workout(1, "2026-12-02")], planMeals: [meal("Café"), meal("Almoço")], activeDietId: "d", dayMeals: [eaten("2026-12-01", "Café"), eaten("2026-12-03", "Almoço")], missions: [mission],
    });
    const awards = buildLedger(src).flatMap((d) => d.awards.map((a) => `${d.dayKey} ${a.key} ${a.xp}`));
    const events = doneIn(src).map((a) => `${a.dayKey} ${a.id} ${a.xp}`);
    assert.deepEqual(events, awards);
    assert.equal(new Set(doneIn(src).map((a) => a.id)).size, awards.length);
  });
});

describe("eventos: conferir com o que está gravado", () => {
  const ler: ActivityDone = { id: "rotina:a|2026-12-03", category: "habito", origin: "rotina", name: "Ler", dayKey: "2026-12-03", at: "2026-12-03T15:30:00.000Z", foe: "rotina:Ler", wave: true, xp: 10 };
  const [one] = settle([], [ler]);

  test("a atividade de hoje nasce pendente, com a hora do gesto; a de antes, encerrada; nada carrega XP nem moeda", () => {
    assert.deepEqual(one, { id: ler.id, category: "habito", origin: "rotina", name: "Ler", dayKey: "2026-12-03", at: ler.at, state: "pendente", shownAt: null, updatedAt: NOW.toISOString() });
    assert.equal(settle([], [{ ...ler, dayKey: "2026-12-02" }])[0]!.state, "encerrado");
    assert.ok(isGameEvent(one));
  });

  test("conferir de novo não muda nada, quantas vezes for", () => {
    assert.deepEqual(reconcile([one!], new Set([one!.id]), [ler, ler], "2026-12-03", new Date("2026-12-03T23:00:00.000Z")), []);
    const shown = presented(one!, NOW)!;
    assert.deepEqual([shown.state, shown.shownAt], ["apresentado", NOW.toISOString()]);
    assert.equal(presented(shown, NOW), null, "apresentar de novo não faz nada");
    assert.deepEqual(reconcile([shown], new Set([shown.id]), [ler], "2026-12-03", NOW), []);
  });

  test("desmarcar desfaz; marcar de novo volta a esperar a luta, a não ser que ela já tenha sido apresentada", () => {
    const undone = settle([one!], []);
    assert.equal(undone[0]!.state, "desfeito");
    assert.deepEqual(settle(undone, []), undone);
    const later = { ...ler, at: "2026-12-03T17:00:00.000Z" };
    assert.deepEqual(settle(undone, [later]).map((e) => [e.state, e.at]), [["pendente", later.at]]);
    const shown = presented(one!, NOW)!;
    const again = settle(settle([shown], []), [later]);
    assert.deepEqual(again.map((e) => [e.state, e.shownAt]), [["apresentado", shown.shownAt]]);
  });

  test("o dia virou: a luta que faltava é encerrada; a apresentada fica como está", () => {
    assert.equal(settle([one!], [ler], "2026-12-04")[0]!.state, "encerrado");
    const shown = presented(one!, NOW)!;
    assert.deepEqual(settle([shown], [ler], "2026-12-04"), [shown]);
    // sem abrir o app por meses
    assert.equal(settle([one!], [ler], "2027-03-04")[0]!.state, "encerrado");
    assert.ok(windowStart("2027-03-04") > ler.dayKey);
  });

  test("semanal desmarcada na segunda e feita na quarta: é o mesmo evento, agora na quarta", () => {
    const week = { ...ler, id: "rotina:a|S2026-11-30", dayKey: "2026-11-30", wave: false };
    const undone = settle(settle([], [week], "2026-11-30"), [], "2026-11-30");
    const e = settle(undone, [{ ...week, dayKey: "2026-12-02" }], "2026-12-02");
    assert.deepEqual(e.map((x) => [x.dayKey, x.state]), [["2026-12-02", "pendente"]]);
  });

  test("relógio atrasado: um evento de um dia que ainda não chegou não é tocado", () => {
    assert.deepEqual(reconcile([one!], new Set([one!.id]), [], "2026-12-01", NOW), []);
    assert.deepEqual(reconcile([one!], new Set([one!.id]), [ler], "2026-12-01", NOW), []);
  });

  test("registro inválido é recusado", () => {
    const bad: unknown[] = [null, {}, { ...one, id: "treino:x" }, { ...one, origin: "vila" }, { ...one, state: "novo" }, { ...one, at: "ontem" }, { ...one, dayKey: "3/12" }, { ...one, state: "apresentado" }, { ...one, state: "encerrado", shownAt: AT }, { ...one, name: "" }];
    for (const v of bad) assert.equal(isGameEvent(v), false, JSON.stringify(v));
  });
});
