import { test } from "node:test";
import assert from "node:assert/strict";
import {
  applyMealEdit,
  buildDayView,
  closeDay,
  createExtraMeal,
  deleteExtraMeal,
  isDayMealRecord,
  isNutritionDayRecord,
  nextPendingMeal,
  newDayItem,
  restorePlanned,
  toggleConsumed,
  type DayContext,
  type DayChange,
} from "../../src/domain/nutrition/day.ts";
import { summarizeDay, validateGoalsForm, weekAverage, isGoalsRecord } from "../../src/domain/nutrition/history.ts";
import {
  duplicatePlanMeal,
  emptyMealForm,
  isFoodInPlan,
  isPlanMealRecord,
  mealsForDay,
  updatePlanMeal,
  validateMealForm,
  weekdaysLabel,
} from "../../src/domain/nutrition/plan.ts";
import type { DayMeal, PlanMeal } from "../../src/domain/nutrition/types.ts";
import { EMPTY_TOTALS } from "../../src/domain/nutrition/calc.ts";
import { editableFromEntry, editableFromPlanItem, type EditableItem } from "../../src/domain/nutrition/items.ts";
import { arroz, DIET, entries, entryOf, frango, leite, meal, newId, ovo, T0 } from "./fixtures/nutrition.ts";

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);
const TUE = "2026-12-01"; // terça
const almoco = meal("Almoço", "12:30", [
  [arroz, 150],
  [frango, 120],
]);
const ceia = meal("Ceia", "00:30", [[leite, 200]]);
const cafe = meal("Café da manhã", "07:00", [[ovo, 2]]);
const preTreino = meal("Pré-treino", "17:00", [[arroz, 100]], [1, 3, 5]); // seg, qua, sex
const plan = [almoco, ceia, cafe, preTreino];

function ctx(records: DayMeal[] = [], over: Partial<DayContext> = {}): DayContext {
  return { dayKey: TUE, todayKey: TUE, plan, dietId: DIET, records, entries, closed: false, ...over };
}
const edit = (over: { closed?: boolean; dayKey?: string } = {}) => ({ dayKey: over.dayKey ?? TUE, closed: over.closed ?? false, now: T0, newId });
function apply(records: DayMeal[], change: DayChange): DayMeal[] {
  const map = new Map(records.map((r) => [r.id, r]));
  for (const id of change.remove) map.delete(id);
  for (const r of change.put) map.set(r.id, r);
  return [...map.values()];
}
const viewOf = (records: DayMeal[], name: string, over: Partial<DayContext> = {}) => {
  const v = buildDayView(ctx(records, over)).meals.find((m) => m.name === name);
  assert.ok(v, `refeição ${name}`);
  return v;
};

test("plano: refeições aparecem só nos dias escolhidos, em ordem a partir das 04:00", () => {
  assert.deepEqual(mealsForDay(plan, DIET, TUE).map((m) => m.name), ["Café da manhã", "Almoço", "Ceia"]);
  assert.deepEqual(mealsForDay(plan, DIET, "2026-12-02").map((m) => m.name), ["Café da manhã", "Almoço", "Pré-treino", "Ceia"]);
  assert.equal(weekdaysLabel([1, 3, 5], 1), "seg, qua, sex");
  assert.equal(weekdaysLabel([0, 1, 2, 3, 4, 5, 6], 1), "Todos os dias");
  assert.equal(weekdaysLabel([1, 2, 3, 4, 5], 0), "Segunda a sexta");
  assert.equal(weekdaysLabel([6, 0], 1), "Fins de semana");
});

test("plano: validação de nome, horário, dias e quantidades", () => {
  const item = (id: string, foodId: string, quantityText: string): EditableItem => ({ ...editableFromEntry(entryOf(arroz), 100, null, id), foodId, quantityText });
  const bad = validateMealForm({ name: " ", time: "25:00", weekdays: [], items: [item("i1", arroz.id, "0"), item("i2", "sumiu", "10")] }, entries);
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.ok(bad.errors.name && bad.errors.time && bad.errors.weekdays);
    assert.match(bad.errors["item-i1"] ?? "", /maior que zero/);
    assert.match(bad.errors["item-i2"] ?? "", /não encontrado/);
  }
  const good = validateMealForm({ ...emptyMealForm(), name: "Jantar", time: "20:00", items: [item("i1", arroz.id, "120,5")] }, entries);
  assert.ok(good.ok);
  if (good.ok) assert.equal(good.value.items[0]?.amount, 120.5);
});

test("plano: editar, duplicar e registro válido; alimento em uso detectado", () => {
  const form = { name: almoco.name, time: "13:00", weekdays: almoco.weekdays, items: almoco.items.map((i) => editableFromPlanItem(i, entries)!) };
  const r = validateMealForm(form, entries);
  assert.ok(r.ok);
  if (!r.ok) return;
  const edited = updatePlanMeal(almoco, r.value, new Date("2026-12-02T00:00:00Z"));
  assert.equal(edited.id, almoco.id);
  assert.equal(edited.time, "13:00");
  assert.ok(isPlanMealRecord(edited));
  const copy = duplicatePlanMeal(almoco, "novo", newId, T0);
  assert.equal(copy.name, "Almoço (cópia)");
  assert.notEqual(copy.items[0]?.id, almoco.items[0]?.id);
  assert.ok(isFoodInPlan(plan, frango.id));
  assert.equal(isPlanMealRecord({ ...almoco, weekdays: [1, 1] }), false);
});

test("dia novo: refeições do plano pendentes, totais planejados e nada consumido", () => {
  const view = buildDayView(ctx());
  assert.deepEqual(view.meals.map((m) => [m.name, m.status, m.record]), [
    ["Café da manhã", "pendente", null],
    ["Almoço", "pendente", null],
    ["Ceia", "pendente", null],
  ]);
  near(view.totals.planned.kcal, 144 + 192 + 190.8 + 122);
  assert.equal(view.totals.consumed.kcal, 0);
  assert.equal(view.totals.activeMeals, 3);
  assert.equal(view.hasRecords, false);
  assert.equal(view.editable, true);
});

test("marcar como consumida soma; desmarcar subtrai e volta a acompanhar o plano", () => {
  const marked = apply([], toggleConsumed(viewOf([], "Almoço"), edit()));
  assert.equal(marked.length, 1);
  assert.equal(marked[0]?.status, "consumida");
  assert.equal(marked[0]?.statusAt, T0.toISOString());
  near(buildDayView(ctx(marked)).totals.consumed.kcal, 382.8);
  assert.equal(buildDayView(ctx(marked)).totals.consumedMeals, 1);
  const unmarked = apply(marked, toggleConsumed(viewOf(marked, "Almoço"), edit()));
  assert.equal(unmarked.length, 0, "sem ajustes, desmarcar remove o registro");
  assert.equal(buildDayView(ctx(unmarked)).totals.consumed.kcal, 0);
});

test("Não consumida conta só no planejado; Ignorada sai do planejado", () => {
  let records = apply([], applyMealEdit(viewOf([], "Ceia"), { status: "nao-consumida", items: viewOf([], "Ceia").items }, edit()));
  let t = buildDayView(ctx(records)).totals;
  near(t.planned.kcal, 648.8);
  assert.equal(t.consumed.kcal, 0);
  assert.equal(t.registeredMeals, 1);
  records = apply(records, applyMealEdit(viewOf(records, "Ceia"), { status: "ignorada", items: viewOf(records, "Ceia").items }, edit()));
  t = buildDayView(ctx(records)).totals;
  near(t.planned.kcal, 648.8 - 122);
  assert.equal(t.activeMeals, 2);
});

test("ajustar itens no dia: só aquele dia muda; 'voltar ao plano' desfaz", () => {
  const v = viewOf([], "Almoço");
  const items = [
    { ...v.items[0]!, amount: 100 },
    { ...v.items[1]!, eaten: false },
    newDayItem(entryOf(ovo), 1, null, "extra-ovo"),
  ];
  let records = apply([], applyMealEdit(v, { status: "consumida", items }, edit()));
  const r = records[0]!;
  assert.equal(r.customized, true);
  near(buildDayView(ctx(records)).totals.consumed.kcal, 128 + 72, 1e-9);
  near(buildDayView(ctx(records)).totals.planned.kcal, 648.8, 1e-9);
  assert.equal(almoco.items[0]?.amount, 150, "o plano não muda");
  records = apply(records, restorePlanned(viewOf(records, "Almoço"), edit()));
  assert.equal(records[0]?.customized, false);
  near(buildDayView(ctx(records)).totals.consumed.kcal, 382.8);
});

test("ajustado e pendente continua como registro; sem ajustes some", () => {
  const v = viewOf([], "Café da manhã");
  const records = apply([], applyMealEdit(v, { status: "pendente", items: [{ ...v.items[0]!, amount: 3 }] }, edit()));
  assert.equal(records.length, 1);
  assert.equal(records[0]?.customized, true);
  assert.equal(records[0]?.statusAt, null);
  assert.equal(apply(records, restorePlanned(viewOf(records, "Café da manhã"), edit())).length, 0);
});

test("mudar alimento ou plano atualiza pendentes de hoje, mas não registros feitos", () => {
  const records = apply([], toggleConsumed(viewOf([], "Almoço"), edit()));
  const entries2 = new Map(entries);
  entries2.set(arroz.id, { ...entryOf(arroz), per: { ...entryOf(arroz).per, kcal: 200 } });
  const plan2: PlanMeal[] = plan.map((m) => (m.id === cafe.id ? { ...m, items: [{ ...m.items[0]!, amount: 3 }] } : m));
  const view = buildDayView(ctx(records, { entries: entries2, plan: plan2 }));
  near(view.meals.find((m) => m.name === "Almoço")!.consumedTotals.kcal, 382.8, 1e-9);
  near(view.meals.find((m) => m.name === "Café da manhã")!.plannedTotals.kcal, 216);
});

test("excluir refeição do plano preserva o que já foi registrado", () => {
  const records = apply([], toggleConsumed(viewOf([], "Ceia"), edit()));
  const view = buildDayView(ctx(records, { plan: plan.filter((m) => m.id !== ceia.id) }));
  assert.deepEqual(view.meals.map((m) => m.name), ["Café da manhã", "Almoço", "Ceia"]);
  assert.equal(view.meals.find((m) => m.name === "Ceia")?.status, "consumida");
  assert.deepEqual(buildDayView(ctx([], { plan: plan.filter((m) => m.id !== ceia.id) })).meals.map((m) => m.name), ["Café da manhã", "Almoço"]);
});

test("um registro por refeição do plano no dia", () => {
  let records = apply([], toggleConsumed(viewOf([], "Almoço"), edit()));
  records = apply(records, applyMealEdit(viewOf(records, "Almoço"), { status: "nao-consumida", items: viewOf(records, "Almoço").items }, edit()));
  assert.equal(records.filter((r) => r.planMealId === almoco.id).length, 1);
  assert.equal(buildDayView(ctx(records)).meals.filter((m) => m.name === "Almoço").length, 1);
});

test("refeição extra: criar, entra no consumido, planejado zero, excluir só no dia", () => {
  const items = [newDayItem(entryOf(arroz), 50, null, "x1")];
  let records = apply([], createExtraMeal({ name: "Lanche", time: "16:00", items, consumed: true }, edit()));
  const view = buildDayView(ctx(records));
  assert.deepEqual(view.meals.map((m) => m.name), ["Café da manhã", "Almoço", "Lanche", "Ceia"]);
  near(view.totals.consumed.kcal, 64);
  near(view.totals.planned.kcal, 648.8, 1e-9);
  records = apply(records, deleteExtraMeal(viewOf(records, "Lanche")));
  assert.equal(records.length, 0);
  assert.deepEqual(deleteExtraMeal(viewOf([], "Almoço")).remove, [], "refeição do plano não é excluída pelo dia");
});

test("encerrar o dia congela as pendentes; o histórico não muda com o plano", () => {
  const records = apply([], toggleConsumed(viewOf([], "Almoço"), edit()));
  const closing = closeDay(ctx(records), T0, newId);
  assert.deepEqual(closing.put.map((r) => [r.name, r.status]), [
    ["Café da manhã", "pendente"],
    ["Ceia", "pendente"],
  ]);
  assert.ok(isNutritionDayRecord(closing.day));
  const all = [...records, ...closing.put];
  const later = buildDayView(ctx(all, { closed: true, todayKey: "2026-12-05", plan: [] }));
  assert.equal(later.meals.length, 3);
  near(later.totals.planned.kcal, 648.8, 1e-9);
  assert.equal(later.timing, "past");
  const reopened = apply(all, applyMealEdit(later.meals.find((m) => m.name === "Almoço")!, { status: "pendente", items: later.meals.find((m) => m.name === "Almoço")!.items }, edit({ closed: true })));
  assert.equal(reopened.length, 3, "em dia encerrado, voltar a pendente mantém o registro");
});

test("dias futuros são só prévia; passados podem ser editados", () => {
  assert.equal(buildDayView(ctx([], { dayKey: "2026-12-03" })).editable, false);
  assert.equal(buildDayView(ctx([], { dayKey: "2026-12-03" })).timing, "future");
  assert.equal(buildDayView(ctx([], { dayKey: "2026-11-30" })).editable, true);
});

test("próxima refeição pendente considera a virada das 04:00", () => {
  const view = buildDayView(ctx());
  assert.equal(nextPendingMeal(view, "10:00")?.name, "Almoço");
  assert.equal(nextPendingMeal(view, "23:00")?.name, "Ceia");
  assert.equal(nextPendingMeal(view, "01:00"), null);
});

test("registros gerados são válidos para o banco e o backup", () => {
  const v = viewOf([], "Almoço");
  const records = apply([], applyMealEdit(v, { status: "consumida", items: [{ ...v.items[0]!, eaten: false }, v.items[1]!] }, edit()));
  assert.ok(isDayMealRecord(records[0]));
  assert.equal(isDayMealRecord({ ...records[0], status: "comeu" }), false);
  assert.equal(isDayMealRecord({ ...records[0], dayKey: "2026-02-30" }), false);
});

test("resumo do dia, média só dos dias com registro e metas opcionais", () => {
  const records = apply([], toggleConsumed(viewOf([], "Almoço"), edit()));
  const withRecords = summarizeDay(buildDayView(ctx(records)));
  const empty = summarizeDay(buildDayView(ctx([], { dayKey: "2026-11-30" })));
  const avg = weekAverage([withRecords, empty]);
  assert.equal(avg.days, 1);
  near(avg.consumed.kcal, 382.8);
  assert.deepEqual(weekAverage([empty]), { days: 0, consumed: EMPTY_TOTALS });
  const goals = validateGoalsForm({ kcal: "2.300", protein: "", carbs: "", fat: "70,5" });
  assert.ok(goals.ok);
  if (goals.ok) assert.deepEqual(goals.value, { kcal: 2300, protein: null, carbs: null, fat: 70.5 });
  assert.equal(validateGoalsForm({ kcal: "0", protein: "", carbs: "", fat: "" }).ok, false);
  assert.ok(isGoalsRecord({ id: "goals", kcal: null, protein: null, carbs: null, fat: null, updatedAt: T0.toISOString() }));
});
