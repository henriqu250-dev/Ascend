// Trocas de alimento e opções da refeição (v7): quantidade equivalente, escolhas, aplicar e desfazer,
// migração dos dados antigos e validação de backup.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createBackupFile, readBackupFile } from "../../src/data/backup/backupFile.ts";
import { getCatalog } from "../../src/data/catalog/catalog.ts";
import { applyMealEdit, buildDayView, restorePlanned, type EditContext } from "../../src/domain/nutrition/day.ts";
import { buildEntries } from "../../src/domain/nutrition/entries.ts";
import { parseEditableItems, type EditableItem } from "../../src/domain/nutrition/items.ts";
import { createDiet, foodUsage, isFoodInPlan, isPlanMealRecord } from "../../src/domain/nutrition/plan.ts";
import {
  applyMealOption,
  applySwap,
  currentChoiceKey,
  currentOptionKey,
  equivalentQuantity,
  mealOptionChoices,
  swapChoices,
} from "../../src/domain/nutrition/swaps.ts";
import type { PlanMeal } from "../../src/domain/nutrition/types.ts";
import { editableFromDayItem } from "../../src/domain/nutrition/items.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";
import { arroz, DIET, entries, foods, frango, leite, meal, newId, ovo, T0 } from "./fixtures/nutrition.ts";

const catalog = buildEntries(getCatalog().foods, [], new Map());
const cat = (id: string) => catalog.get(id)!;

describe("quantidade equivalente (mesma energia)", () => {
  test("1 pão francês (150 kcal) = 2,5 fatias de pão de forma integral, arredondado em meia fatia", () => {
    const q = equivalentQuantity(150, cat("taco:52"));
    assert.deepEqual(q.portion, { label: "fatia média", amount: 25, count: 2.5 });
    assert.equal(q.amount, 62.5);
  });

  test("sem medida contável, arredonda a cada 5 g: 100 g de frango grelhado = 75 g de patinho grelhado", () => {
    const q = equivalentQuantity(159, cat("taco:377"));
    assert.deepEqual(q, { amount: 75, portion: null });
  });

  test("nunca fica abaixo de meia medida ou de 5 g; sem energia, volta à porção de referência", () => {
    assert.equal(equivalentQuantity(1, cat("taco:53")).portion?.count, 0.5);
    assert.equal(equivalentQuantity(1, cat("taco:3")).amount, 5);
    assert.deepEqual(equivalentQuantity(0, cat("taco:3")), { amount: 100, portion: null });
  });
});

// Almoço com arroz (trocas: frango, ou leite + ovo) e frango; opção "Só ovos".
function lunch(): PlanMeal {
  const m = meal("Almoço", "12:00", [[arroz, 100], [frango, 100]]);
  m.items[0]!.alternatives = [
    { id: "alt-frango", name: null, items: [{ foodId: frango.id, amount: 80, portion: null }] },
    { id: "alt-combo", name: "Leite com ovo", items: [{ foodId: leite.id, amount: 200, portion: null }, { foodId: ovo.id, amount: 1, portion: null }] },
    { id: "alt-sumiu", name: null, items: [{ foodId: "nao-existe", amount: 10, portion: null }] },
  ];
  m.options = [{ id: "op-ovos", name: "Só ovos", items: [{ id: "op-ovos-1", foodId: ovo.id, amount: 3, portion: null, review: true, alternatives: [{ id: "alt-ovo-frango", name: null, items: [{ foodId: frango.id, amount: 100, portion: null }] }] }] }];
  return m;
}

const ctx = (): EditContext => ({ dayKey: "2026-12-01", closed: false, now: T0, newId });

function dayItems(plan: PlanMeal): EditableItem[] {
  const view = buildDayView({ dayKey: "2026-12-01", todayKey: "2026-12-01", plan: [plan], dietId: DIET, records: [], entries, closed: false });
  return view.meals[0]!.items.map(editableFromDayItem);
}

describe("trocas de um alimento no dia", () => {
  test("cada item do dia nasce com o id do item da dieta como origem", () => {
    const plan = lunch();
    assert.deepEqual(dayItems(plan).map((i) => i.slot), plan.items.map((i) => i.id));
  });

  test("escolhas: o original e as trocas; troca com alimento que não existe fica de fora", () => {
    const plan = lunch();
    const choices = swapChoices(plan, plan.items[0]!.id, entries);
    assert.deepEqual(choices.map((c) => [c.key, c.title, c.isOriginal]), [
      ["original", "Arroz cozido", true],
      ["alt-frango", "Peito de frango grelhado", false],
      ["alt-combo", "Leite com ovo", false],
    ]);
    assert.equal(Math.round(choices[1]!.totals.kcal), 127);
    assert.deepEqual(swapChoices(plan, plan.items[1]!.id, entries), [], "item sem trocas");
    assert.deepEqual(swapChoices(plan, null, entries), [], "alimento acrescentado no dia");
  });

  test("troca com dois alimentos entra na mesma posição; voltar ao original deixa a refeição igual ao plano", () => {
    const plan = lunch();
    const slot = plan.items[0]!.id;
    const choices = swapChoices(plan, slot, entries);
    const swapped = applySwap(dayItems(plan), slot, choices[2]!, newId);
    assert.deepEqual(swapped.map((i) => [i.name, i.slot]), [["Leite integral", slot], ["Ovo", slot], ["Peito de frango grelhado", plan.items[1]!.id]]);
    assert.equal(currentChoiceKey(swapped, slot, choices), "alt-combo");

    const view = buildDayView({ dayKey: "2026-12-01", todayKey: "2026-12-01", plan: [plan], dietId: DIET, records: [], entries, closed: false }).meals[0]!;
    const save = (items: EditableItem[]) => {
      const parsed = parseEditableItems(items);
      assert.ok(parsed.ok);
      return applyMealEdit(view, { status: "consumida", items: parsed.ok ? parsed.items : [] }, ctx()).put[0]!;
    };
    const record = save(swapped);
    assert.equal(record.customized, true, "trocado = ajustado no dia");
    assert.deepEqual(record.items.map((i) => i.slot), [slot, slot, plan.items[1]!.id]);

    // Troca de novo e depois volta ao original.
    const again = applySwap(swapped, slot, choices[1]!, newId);
    const back = applySwap(again, slot, choices[0]!, newId);
    assert.equal(currentChoiceKey(back, slot, choices), "original");
    assert.equal(save(back).customized, false, "igual ao plano: não é mais ajuste");
  });

  test("Voltar ao plano mantém a origem dos itens, para poder trocar de novo", () => {
    const plan = lunch();
    const view = buildDayView({ dayKey: "2026-12-01", todayKey: "2026-12-01", plan: [plan], dietId: DIET, records: [], entries, closed: false }).meals[0]!;
    const swapped = applySwap(dayItems(plan), plan.items[0]!.id, swapChoices(plan, plan.items[0]!.id, entries)[1]!, newId);
    const parsed = parseEditableItems(swapped);
    assert.ok(parsed.ok);
    const record = applyMealEdit(view, { status: "consumida", items: parsed.ok ? parsed.items : [] }, ctx()).put[0]!;
    const recordView = { ...view, record, status: record.status, items: record.items, customized: true };
    const restored = restorePlanned(recordView, ctx(), plan).put[0]!;
    assert.deepEqual(restored.items.map((i) => [i.id, i.slot]), plan.items.map((i) => [i.id, i.id]));
    assert.equal(restored.customized, false);
    // Sem a refeição da dieta, volta igual, só sem origem.
    assert.deepEqual(restorePlanned(recordView, ctx()).put[0]!.items.map((i) => i.slot), [null, null]);
  });
});

describe("opções da refeição inteira", () => {
  test("Principal e as opções; trocar a refeição inteira e reconhecer a opção em uso, mesmo com troca dentro dela", () => {
    const plan = lunch();
    const options = mealOptionChoices(plan, entries);
    assert.deepEqual(options.map((o) => o.name), ["Principal", "Só ovos"]);
    assert.equal(currentOptionKey(dayItems(plan), plan), "principal");

    const eggs = applyMealOption(options[1]!, newId);
    assert.deepEqual(eggs.map((i) => [i.name, i.slot]), [["Ovo", "op-ovos-1"]]);
    assert.equal(currentOptionKey(eggs, plan), "op-ovos");
    const swappedInside = applySwap(eggs, "op-ovos-1", swapChoices(plan, "op-ovos-1", entries)[1]!, newId);
    assert.equal(currentOptionKey(swappedInside, plan), "op-ovos");

    // Alimento acrescentado à mão: não é mais uma opção pronta.
    assert.equal(currentOptionKey([...eggs, { ...eggs[0]!, id: "x", slot: null }], plan), null);
    assert.deepEqual(mealOptionChoices(meal("Jantar", "20:00", [[arroz, 50]]), entries), [], "sem opções");
  });
});

describe("dados v7", () => {
  test("alimento usado só numa troca ou numa opção conta como usado na dieta", () => {
    const plan = lunch();
    const only = { ...plan, items: [{ ...plan.items[1]!, alternatives: [{ id: "a", name: null, items: [{ foodId: leite.id, amount: 100, portion: null }] }] }], options: [] };
    assert.equal(isFoodInPlan([only], leite.id), true);
    assert.deepEqual(foodUsage([only], [createDiet("Treino", DIET, T0)], leite.id), ["Almoço (Treino)"]);
    assert.equal(isFoodInPlan([{ ...plan, items: [], options: [] }], ovo.id), false);
  });

  test("refeição com id de item repetido entre a principal e uma opção, ou troca vazia, é recusada", () => {
    const plan = lunch();
    assert.equal(isPlanMealRecord(plan), true);
    assert.equal(isPlanMealRecord({ ...plan, options: [{ ...plan.options[0]!, items: [{ ...plan.options[0]!.items[0]!, id: plan.items[0]!.id }] }] }), false);
    assert.equal(isPlanMealRecord({ ...plan, items: [{ ...plan.items[0]!, alternatives: [{ id: "v", name: null, items: [] }] }] }), false);
  });

  async function read(data: Record<string, unknown[]>, schemaVersion: number) {
    return readBackupFile(JSON.stringify(await createBackupFile({ data: { settings: [defaultSettings(T0)], ...data }, schemaVersion, appVersion: "0.6.0", now: T0 })));
  }

  test("backup da v6 ganha trocas e opções vazias; itens do dia ganham a origem (extras ficam sem)", async () => {
    const at = T0.toISOString();
    const mealV6 = { id: "m1", dietId: "d1", name: "Almoço", time: "12:00", weekdays: [1], items: [{ id: "i1", foodId: arroz.id, amount: 100, portion: null }], createdAt: at, updatedAt: at };
    const snap = { foodId: arroz.id, name: "Arroz cozido", unit: "g", referenceAmount: 100, per: arroz.per, amount: 100, portion: null };
    const day = (id: string, planMealId: string | null) => ({ id, dayKey: "2026-12-01", planMealId, name: "Almoço", time: "12:00", status: "consumida", planned: planMealId ? [snap] : [], items: [{ ...snap, id: "i1", eaten: true }], customized: false, statusAt: at, createdAt: at, updatedAt: at });
    const r = await read({ foods, diets: [createDiet("Treino", "d1", T0)], mealPlan: [mealV6], dayMeals: [day("r1", "m1"), day("r2", null)] }, 6);
    assert.ok(r.ok, r.ok ? "" : (r.problem.detail ?? r.problem.message));
    if (!r.ok) return;
    assert.equal(r.backup.schemaVersion, 14);
    assert.deepEqual(r.backup.data.mealPlan, [{ ...mealV6, items: [{ ...mealV6.items[0], review: false, alternatives: [] }], options: [] }]);
    assert.deepEqual((r.backup.data.dayMeals as Array<{ items: Array<{ slot: string | null }> }>).map((d) => d.items[0]!.slot), ["i1", null]);
  });

  test("backup recusa troca ou opção com alimento que não está no backup", async () => {
    const plan = { ...lunch(), dietId: "d1", options: [] };
    plan.items[0]!.alternatives = [{ id: "a", name: null, items: [{ foodId: "sumiu", amount: 10, portion: null }] }];
    const r = await read({ foods, diets: [createDiet("Treino", "d1", T0)], mealPlan: [plan] }, 7);
    assert.ok(!r.ok);
    if (r.ok) return;
    assert.match(r.problem.detail ?? r.problem.message, /usa um alimento que não está no backup/);
  });
});
