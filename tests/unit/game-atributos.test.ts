// RPG, Etapa 1 (21/12/2026, docs/rpg-etapa1-plano.md): curvas aprovadas, os seis atributos, uma atividade para um
// atributo só, sem XP duplicado, e o histórico de evolução.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { ATTRIBUTES, attributeFromTotal, attributeStates, evolutionHistory, radarScale, type Award } from "../../src/domain/game/attributes.ts";
import { daysToFreeze, isFrozenDay } from "../../src/domain/game/days.ts";
import { simulate, type DayLedger } from "../../src/domain/game/engine.ts";
import { buildLedger, type GameSources } from "../../src/domain/game/ledger.ts";
import { attributeCost, levelCost } from "../../src/domain/game/rules.ts";
import type { DayMeal, PlanMeal } from "../../src/domain/nutrition/types.ts";
import { itemFromInput, nextCheck, validateItemInput } from "../../src/domain/routine/routine.ts";
import type { RoutineItem, RoutineItemInput } from "../../src/domain/routine/types.ts";
import { addDays } from "../../src/domain/time/dates.ts";
import { finishSession } from "../../src/domain/training/session.ts";
import { plusMin, program, start, TZ, unwrap } from "./fixtures/training.ts";

const MON = "2026-11-30";
const at = (day: string, time = "10:00:00") => new Date(`${day}T${time}-03:00`);
const base = (over: Partial<GameSources> = {}): GameSources => ({
  startDay: MON, today: "2026-12-03", timeZone: TZ, weekStartsOn: 1, routineItems: [], routineChecks: [], program: null, sessions: [], planMeals: [], activeDietId: null, dayMeals: [], nutritionDays: [], ...over,
});
const item = (id: string, over: Partial<RoutineItemInput> = {}): RoutineItem =>
  itemFromInput({ name: id, kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: null, ...over }, { id, order: 0, now: at("2026-11-20") });
const day = (i: number, bonusXp: number, closed = true): DayLedger => ({ dayKey: addDays(MON, i), closed, wave: [], bonusXp, bonusLoss: 0, forca: 0, foco: 0, sword: 0 });

describe("curvas aprovadas", () => {
  test("nível geral: 150 + 10 por nível; atributo: 50 + 10 por nível", () => {
    assert.deepEqual([1, 2, 10, 30].map(levelCost), [150, 160, 240, 440]);
    assert.deepEqual([1, 2, 10, 30].map(attributeCost), [50, 60, 140, 340]);
  });

  test("os custos são de um nível para o outro: XP exato sobe com a barra zerada; vários níveis de uma vez", () => {
    const pick = (total: number) => { const a = attributeFromTotal("forca", total); return [a.level, a.xp, a.xpMax]; };
    assert.deepEqual([0, 49, 50, 109, 110, 810].map(pick), [[1, 0, 50], [1, 49, 50], [2, 0, 60], [2, 59, 60], [3, 0, 70], [10, 0, 140]]);
    const s = simulate([day(0, 1710, false)], MON);
    assert.deepEqual([s.level, s.xp, s.xpMax, s.xpToNext], [10, 0, 240, 240]);
  });

  test("a troca de curva não muda nível nem XP: dias antes dela custam 150, os de depois a fórmula nova", () => {
    const before = [day(0, 700), day(1, 490, false)];
    const old = simulate(before);
    assert.deepEqual([old.level, old.xp, old.xpMax], [8, 140, 150]);
    const same = simulate(before, addDays(MON, 2));
    assert.deepEqual(same, old, "enquanto a curva nova não começa, nada muda");
    const next = simulate([day(0, 700), day(1, 490), day(2, 0, false)], addDays(MON, 2));
    assert.deepEqual([next.level, next.xp, next.xpMax, next.coinsEarned], [8, 140, 220, old.coinsEarned]);
    assert.deepEqual([80, 79].map((xp) => simulate([day(0, 700), day(1, 490), day(2, xp, false)], addDays(MON, 2)).level), [9, 8]);
  });

  test("dia perfeito continua valendo um nível inteiro, além do XP", () => {
    const perfect: DayLedger = { ...day(0, 0, false), wave: [{ key: "a", area: "rotina", name: "a", status: "feito", xp: 10 }] };
    const s = simulate([perfect], MON);
    assert.deepEqual([s.level, s.xp, s.xpMax], [2, 10, 160]);
  });
});

describe("cada atividade no seu atributo", () => {
  const xpOf = (src: GameSources) => Object.fromEntries(attributeStates(buildLedger(src)).filter((a) => a.total > 0).map((a) => [a.id, a.total]));

  test("item da Rotina: o atributo escolhido, ou Disciplina; diário 10, semanal 25, mensal 50, uma vez pelo período", () => {
    const items = [
      item("Arrumar"), item("Estudar", { attribute: "inteligencia" }), item("Ler", { attribute: "sabedoria", period: "semana", times: 2 }),
      item("Visitar", { attribute: "social", period: "mes" }), item("Conta", { kind: "dever", onceDate: "2026-12-01" }), item("Pela metade", { attribute: "social", times: 3 }),
    ];
    const checks = [
      nextCheck(items[0]!, MON, 1, MON, at(MON))!, nextCheck(items[1]!, MON, 1, MON, at(MON))!, nextCheck(items[2]!, `S${MON}`, 2, "2026-12-02", at(MON))!,
      nextCheck(items[3]!, "M2026-12", 1, "2026-12-01", at(MON))!, nextCheck(items[4]!, "U", 1, "2026-12-01", at(MON))!, nextCheck(items[5]!, MON, 2, MON, at(MON))!,
    ];
    assert.deepEqual(xpOf(base({ routineItems: items, routineChecks: checks })), { inteligencia: 10, sabedoria: 25, disciplina: 20, social: 50 });
    const awards = buildLedger(base({ routineItems: items, routineChecks: checks })).flatMap((d) => d.awards);
    assert.equal(new Set(awards.map((a) => a.key)).size, awards.length, "cada atividade aparece uma vez, num atributo só");
  });

  test("treino que conta dá 20 a Força (no dia ou compensando); além da meta da semana, nada", () => {
    const p = program();
    const days = [MON, "2026-12-01", "2026-12-02", "2026-12-04", "2026-12-05"];
    const sessions = days.map((d, i) => unwrap(finishSession(start(p, i % 2, at(d)), plusMin(at(d), 60), plusMin(at(d), 60))));
    assert.deepEqual(xpOf(base({ program: p, sessions, today: "2026-12-06" })), { forca: 80 }, "meta de 4 na semana");
  });

  test("refeição consumida dá 5 a Vitalidade; ignorada, não consumida e extra, nada; registro repetido conta uma vez", () => {
    const meal = (id: string): PlanMeal => ({ id, dietId: "d", name: id, time: "07:00", weekdays: [0, 1, 2, 3, 4, 5, 6], items: [], options: [], createdAt: "2026-11-20T12:00:00.000Z", updatedAt: "2026-11-20T12:00:00.000Z" });
    const rec = (id: string, planMealId: string | null, status: DayMeal["status"]): DayMeal => ({ id, dayKey: MON, planMealId, name: id, time: "07:00", status, planned: [], items: [], customized: false, statusAt: null, createdAt: "2026-11-20T12:00:00.000Z", updatedAt: "2026-11-20T12:00:00.000Z" });
    const src = base({ planMeals: ["a", "b", "c"].map(meal), activeDietId: "d", dayMeals: [rec("1", "a", "consumida"), rec("2", "a", "consumida"), rec("3", "b", "ignorada"), rec("4", "c", "nao-consumida"), rec("5", null, "consumida")] });
    assert.deepEqual(xpOf(src), { vitalidade: 5 });
    assert.equal(buildLedger({ ...src, curveFrom: MON })[0]!.wave.filter((t) => t.status === "feito").length, 1);
    const days = buildLedger(src);
    assert.deepEqual(days[0]!.awards.map((x) => x.key), [`refeicao:a|${MON}`], "uma chave por refeição e dia");
    assert.ok(daysToFreeze(days, [], at("2026-12-03")).every((c) => isFrozenDay(c.next)), "o dia com registro repetido pode ser gravado");
  });

  test("a mesma chave em dois dias conta uma vez só", () => {
    const a: Award = { key: "rotina:x|S2026-11-30", attribute: "social", xp: 25 };
    assert.equal(attributeStates([{ awards: [a] }, { awards: [a] }]).find((s) => s.id === "social")!.total, 25);
  });

  test("a folha: atributo válido é guardado; ausente ou estranho vira 'nenhum escolhido'", () => {
    const get = (attribute: unknown) => { const r = validateItemInput({ name: "x", kind: "habito", period: "dia", times: 1, weekdays: null, attribute }); return r.ok ? r.value.attribute : "erro"; };
    assert.deepEqual([get("social"), get(undefined), get("carisma")], ["social", null, null]);
  });
});

describe("radar e histórico", () => {
  test("L3: a queda aparece separada da perda do dia, e o saldo é o que a barra de fato somou", () => {
    const miss = (i: number, bonusXp: number): DayLedger => ({ ...day(i, bonusXp), wave: Array.from({ length: 5 }, (_, n) => ({ key: `r${n}`, area: "rotina" as const, name: "x", status: "perdido" as const, xp: 10 })) });
    const days = [miss(0, 60), miss(1, 0), miss(2, 100)].map((d) => ({ ...d, awards: [] }));
    const s = simulate(days, MON);
    const rows = evolutionHistory(days, s.days).reverse().map((e) => [e.xpGained, e.xpLost, e.xpFall, e.balance]);
    assert.deepEqual(rows, [[60, 50, null, 10], [0, 10, null, -10], [100, 50, 50, 0]]);
    assert.equal(rows.reduce((n, r) => n + (r[3] as number), 0), s.xp, "sem subida de nível, a soma dos saldos é a barra");
    const empty = [miss(0, 0), miss(1, 0), miss(2, 0)].map((d) => ({ ...d, awards: [] }));
    assert.deepEqual(evolutionHistory(empty, simulate(empty, MON).days).map((e) => [e.dayKey, e.xpFall]), [[addDays(MON, 2), 0]], "queda com a barra vazia também é mostrada");
  });

  test("seis atributos; escala no múltiplo de 5 acima do maior nível", () => {
    const none = attributeStates([]);
    assert.deepEqual(none.map((s) => [s.id, s.level]), ATTRIBUTES.map((a) => [a, 1]));
    const top = (total: number) => radarScale([attributeFromTotal("forca", total)]);
    assert.deepEqual([top(0), top(260), top(350), top(810)], [5, 5, 10, 10]);
  });

  test("um registro por dia com mudança, do mais recente ao mais antigo, com as subidas de nível", () => {
    const days = [{ ...day(0, 160), awards: [{ key: "a", attribute: "forca" as const, xp: 60 }] }, { ...day(1, 0), awards: [] }, { ...day(2, 10, false), awards: [{ key: "b", attribute: "social" as const, xp: 10 }] }];
    assert.deepEqual(evolutionHistory(days, simulate(days, MON).days), [
      { dayKey: addDays(MON, 2), xpGained: 10, xpLost: 0, xpFall: null, balance: 10, from: 2, to: 2, attributes: [{ id: "social", xp: 10, from: 1, to: 1 }], withdrawn: [] },
      { dayKey: MON, xpGained: 160, xpLost: 0, xpFall: null, balance: 160, from: 1, to: 2, attributes: [{ id: "forca", xp: 60, from: 1, to: 2 }], withdrawn: [] },
    ]);
  });
});
