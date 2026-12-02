import { test } from "node:test";
import assert from "node:assert/strict";
import { eatenTotal, itemNutrients, itemsTotal, scaleNutrients, sumNutrients } from "../../src/domain/nutrition/calc.ts";
import {
  emptyFoodForm,
  foodFormFrom,
  hasDuplicateName,
  isFoodRecord,
  kcalConsistencyWarning,
  searchFoods,
  searchKeyOf,
  setArchived,
  snapshotOf,
  updateFood,
  validateFoodForm,
} from "../../src/domain/nutrition/food.ts";
import { formatGrams, formatKcal, parseDecimal, toInputText } from "../../src/domain/nutrition/numbers.ts";
import { arroz, frango, leite, ovo, T0 } from "./fixtures/nutrition.ts";

const near = (a: number, b: number, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

test("números no padrão brasileiro", () => {
  assert.equal(parseDecimal("12,5"), 12.5);
  assert.equal(parseDecimal("12.5"), 12.5);
  assert.equal(parseDecimal(" 150 "), 150);
  assert.equal(parseDecimal("1.234,5"), 1234.5);
  assert.equal(parseDecimal("1.000"), 1000, "ponto seguido de 3 dígitos é milhar");
  assert.equal(parseDecimal(",5"), 0.5);
  assert.equal(parseDecimal(""), null);
  assert.equal(parseDecimal("-3"), null);
  assert.equal(parseDecimal("12,"), null);
  assert.equal(parseDecimal("doze"), null);
  assert.equal(parseDecimal("1,2,3"), null);
  assert.equal(toInputText(12.5), "12,5");
  assert.equal(toInputText(1234), "1234");
  assert.equal(formatKcal(1419.6), "1.420");
  assert.equal(formatGrams(12.46), "12,5");
  assert.equal(formatGrams(3), "3");
});

test("cálculo proporcional para g, ml e unidade", () => {
  near(itemNutrients(snapshotOf(arroz, 150)).kcal, 192);
  near(itemNutrients(snapshotOf(arroz, 150)).carbs, 42.15);
  near(itemNutrients(snapshotOf(leite, 300)).kcal, 183); // 122 kcal por 200 ml
  near(itemNutrients(snapshotOf(ovo, 2)).protein, 12.6); // por unidade
  assert.deepEqual(scaleNutrients({ kcal: 100, protein: 1, carbs: 1, fat: 1 }, 100, 0), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
});

test("somas de muitos itens não acumulam erro relevante", () => {
  const items = Array.from({ length: 1000 }, () => snapshotOf(arroz, 33.3));
  near(itemsTotal(items).kcal, 128 * 0.333 * 1000, 1e-6);
  const total = sumNutrients([
    { kcal: 0.1, protein: 0.2, carbs: 0.3, fat: 0.4 },
    { kcal: 0.2, protein: 0.1, carbs: 0, fat: 0 },
  ]);
  near(total.kcal, 0.3);
});

test("consumido soma só os itens marcados como comidos", () => {
  const items = [
    { ...snapshotOf(arroz, 100), id: "a", eaten: true },
    { ...snapshotOf(frango, 100), id: "b", eaten: false },
  ];
  near(eatenTotal(items).kcal, 128);
});

test("formulário de alimento: valores válidos com vírgula", () => {
  const r = validateFoodForm({ ...emptyFoodForm("  Feijão   carioca "), kcal: "76", protein: "4,8", carbs: "13,6", fat: "0,5" });
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.value, { name: "Feijão carioca", unit: "g", referenceAmount: 100, per: { kcal: 76, protein: 4.8, carbs: 13.6, fat: 0.5 }, notes: "" });
});

test("formulário de alimento: cada erro diz o motivo", () => {
  const r = validateFoodForm({ name: "", unit: "g", referenceAmount: "0", kcal: "", protein: "abc", carbs: "2000", fat: "1", notes: "" });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.match(r.errors.name ?? "", /nome/);
    assert.match(r.errors.referenceAmount ?? "", /maior que zero/);
    assert.match(r.errors.kcal ?? "", /Informe/);
    assert.match(r.errors.protein ?? "", /números/);
    assert.match(r.errors.carbs ?? "", /no máximo/);
  }
});

test("em gramas, macronutrientes não podem passar do peso da porção; em ml e unidade, não há essa regra", () => {
  const base = { ...emptyFoodForm("X"), referenceAmount: "10", kcal: "90", protein: "5", carbs: "5", fat: "1" };
  const g = validateFoodForm(base);
  assert.equal(g.ok, false);
  if (!g.ok) assert.match(g.errors.fat ?? "", /peso da porção/);
  assert.ok(validateFoodForm({ ...base, unit: "ml" }).ok);
  assert.ok(validateFoodForm({ ...base, unit: "un" }).ok);
});

test("aviso de consistência das kcal não bloqueia e só aparece com diferença grande", () => {
  assert.equal(kcalConsistencyWarning({ kcal: 128, protein: 2.5, carbs: 28.1, fat: 0.2 }), null);
  assert.match(kcalConsistencyWarning({ kcal: 500, protein: 2.5, carbs: 28.1, fat: 0.2 }) ?? "", /cerca de 124 kcal/);
});

test("busca ignora acentos e maiúsculas; prefixos primeiro; arquivados escondidos", () => {
  assert.equal(searchKeyOf("Feijão Carioca"), "feijao carioca");
  const foods = [arroz, frango, ovo, leite, setArchived({ ...ovo, id: "x", name: "Ovo caipira", searchKey: "ovo caipira" }, true, T0)];
  assert.deepEqual(searchFoods(foods, "FRANGO").map((f) => f.name), ["Peito de frango grelhado"]);
  assert.deepEqual(searchFoods(foods, "o").map((f) => f.name)[0], "Ovo");
  assert.equal(searchFoods(foods, "caipira").length, 0);
  assert.equal(searchFoods(foods, "caipira", { includeArchived: true }).length, 1);
  const used = { ...leite, lastUsedAt: "2026-12-01T12:00:00.000Z" };
  assert.equal(searchFoods([arroz, used], "")[0]?.name, "Leite integral", "sem busca, o usado por último vem primeiro");
});

test("editar alimento preserva id e criação; registro válido para o banco", () => {
  const later = new Date("2026-12-02T10:00:00Z");
  const r = validateFoodForm({ ...foodFormFrom(arroz), name: "Arroz branco" });
  assert.ok(r.ok);
  if (!r.ok) return;
  const edited = updateFood(arroz, r.value, later);
  assert.equal(edited.id, arroz.id);
  assert.equal(edited.createdAt, arroz.createdAt);
  assert.equal(edited.searchKey, "arroz branco");
  assert.ok(isFoodRecord(edited));
  assert.equal(isFoodRecord({ ...edited, per: { kcal: -1, protein: 0, carbs: 0, fat: 0 } }), false);
  assert.equal(isFoodRecord({ ...edited, extra: true }), false);
  assert.ok(hasDuplicateName([arroz, frango], "arroz COZIDO"));
  assert.equal(hasDuplicateName([arroz], "Arroz cozido", arroz.id), false);
});
