import { test } from "node:test";
import assert from "node:assert/strict";
import { addValues, EMPTY_TOTALS, eatenTotal, hasMissing, itemsTotal, itemValues, scaleValues, sumTotals } from "../../src/domain/nutrition/calc.ts";
import { snapshotOf } from "../../src/domain/nutrition/entries.ts";
import {
  emptyFoodForm,
  foodFormFrom,
  hasDuplicateName,
  isFoodRecord,
  kcalConsistencyWarning,
  missingMacros,
  searchKeyOf,
  updateFood,
  validateFoodForm,
} from "../../src/domain/nutrition/food.ts";
import { formatGrams, formatKcal, formatMacros, formatMacroValue, parseDecimal, toInputText } from "../../src/domain/nutrition/numbers.ts";
import { arroz, entryOf, food, frango, leite, ovo, T0 } from "./fixtures/nutrition.ts";

const near = (a: number | null, b: number, eps = 1e-9) => assert.ok(a !== null && Math.abs(a - b) <= eps, `${a} ≉ ${b}`);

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

test("cálculo proporcional: valor por 100 g × quantidade ÷ 100 (e por porção de referência em ml e unidade)", () => {
  // Exemplo do pedido: arroz cozido 128 kcal/100 g, 200 g → 256 kcal.
  near(itemValues(snapshotOf(entryOf(arroz), 200)).kcal, 256);
  near(itemValues(snapshotOf(entryOf(arroz), 150)).carbs, 42.15);
  near(itemValues(snapshotOf(entryOf(leite), 300)).kcal, 183); // 122 kcal por 200 ml
  near(itemValues(snapshotOf(entryOf(ovo), 2)).protein, 12.6); // por unidade
  assert.deepEqual(scaleValues({ kcal: 100, protein: 1, carbs: null, fat: 1 }, 100, 0), { kcal: 0, protein: 0, carbs: null, fat: 0 });
});

test("somas de muitos itens não acumulam erro relevante; arredondamento só na exibição", () => {
  const items = Array.from({ length: 1000 }, () => snapshotOf(entryOf(arroz), 33.3));
  near(itemsTotal(items).kcal, 128 * 0.333 * 1000, 1e-6);
  near(addValues(addValues(EMPTY_TOTALS, { kcal: 0.1, protein: 0.2, carbs: 0.3, fat: 0.4 }), { kcal: 0.2, protein: 0.1, carbs: 0, fat: 0 }).kcal, 0.3, 1e-12);
});

test("consumido soma só os itens marcados como comidos", () => {
  const items = [
    { ...snapshotOf(entryOf(arroz), 100), id: "a", eaten: true },
    { ...snapshotOf(entryOf(frango), 100), id: "b", eaten: false },
  ];
  near(eatenTotal(items).kcal, 128);
});

test("macronutriente não informado não vira zero escondido: o total indica quantos itens não têm o dado", () => {
  const barra = food("Barra de cereal (só calorias)", [90, null, null, null], "un", 1);
  const t = itemsTotal([snapshotOf(entryOf(arroz), 100), snapshotOf({ ...entryOf(arroz), id: barra.id, name: barra.name, unit: "un", referenceAmount: 1, per: barra.per }, 2)]);
  near(t.kcal, 128 + 180);
  near(t.protein, 2.5);
  assert.deepEqual(t.missing, { protein: 1, carbs: 1, fat: 1 });
  assert.ok(hasMissing(t));
  assert.equal(formatMacros(t), "P ≥ 2,5 g, C ≥ 28,1 g, G ≥ 0,2 g");
  assert.equal(formatMacros(barra.per), "P –, C –, G –");
  assert.equal(formatMacroValue(null), "não informado");
  assert.deepEqual(sumTotals([t, t]).missing, { protein: 2, carbs: 2, fat: 2 });
  assert.deepEqual(missingMacros(barra.per), ["proteínas", "carboidratos", "gorduras"]);
});

test("alimento próprio: padrão 100 g; só calorias é aceito; valores com vírgula", () => {
  assert.equal(emptyFoodForm().referenceAmount, "100");
  assert.equal(emptyFoodForm().unit, "g");
  const r = validateFoodForm({ ...emptyFoodForm("  Feijão   carioca "), kcal: "76", protein: "4,8", carbs: "13,6", fat: "0,5" });
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.value, { name: "Feijão carioca", unit: "g", referenceAmount: 100, per: { kcal: 76, protein: 4.8, carbs: 13.6, fat: 0.5 }, portions: [], notes: "" });
  const onlyKcal = validateFoodForm({ ...emptyFoodForm("Bolo da padaria"), kcal: "380" });
  assert.ok(onlyKcal.ok);
  if (onlyKcal.ok) assert.deepEqual(onlyKcal.value.per, { kcal: 380, protein: null, carbs: null, fat: null });
});

test("alimento próprio: cada erro diz o motivo", () => {
  const r = validateFoodForm({ ...emptyFoodForm(""), referenceAmount: "0", kcal: "", protein: "abc", carbs: "2000", fat: "1" });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.match(r.errors.name ?? "", /nome/);
    assert.match(r.errors.referenceAmount ?? "", /maior que zero/);
    assert.match(r.errors.kcal ?? "", /Informe/);
    assert.match(r.errors.protein ?? "", /números/);
    assert.match(r.errors.carbs ?? "", /no máximo/);
  }
});

test("alimento próprio: medidas (fatia = 25 g) validadas; não há medidas para alimento contado em unidades", () => {
  const base = { ...emptyFoodForm("Pão da casa"), kcal: "260" };
  const ok = validateFoodForm({ ...base, portions: [{ id: "p1", label: " fatia ", amount: "25" }] });
  assert.ok(ok.ok);
  if (ok.ok) assert.deepEqual(ok.value.portions, [{ id: "p1", label: "fatia", amount: 25 }]);
  const bad = validateFoodForm({
    ...base,
    portions: [
      { id: "a", label: "", amount: "25" },
      { id: "b", label: "Fatia", amount: "0" },
      { id: "c", label: "fatia", amount: "20" },
    ],
  });
  assert.equal(bad.ok, false);
  if (!bad.ok) {
    assert.match(bad.errors["portion-a"] ?? "", /nome à medida/);
    assert.match(bad.errors["portion-b"] ?? "", /maior que zero/);
    assert.match(bad.errors["portion-c"] ?? "", /Já existe/);
  }
  const un = validateFoodForm({ ...base, unit: "un", referenceAmount: "1", portions: [{ id: "x", label: "caixa", amount: "10" }] });
  assert.ok(un.ok);
  if (un.ok) assert.deepEqual(un.value.portions, []);
});

test("em gramas, macronutrientes não podem passar do peso da porção; em ml e unidade, não há essa regra", () => {
  const base = { ...emptyFoodForm("X"), referenceAmount: "10", kcal: "90", protein: "5", carbs: "5", fat: "1" };
  const g = validateFoodForm(base);
  assert.equal(g.ok, false);
  if (!g.ok) assert.match(g.errors.fat ?? "", /peso da porção/);
  assert.ok(validateFoodForm({ ...base, unit: "ml" }).ok);
  assert.ok(validateFoodForm({ ...base, unit: "un" }).ok);
});

test("aviso de consistência das kcal não bloqueia, só aparece com diferença grande e só com todos os macros", () => {
  assert.equal(kcalConsistencyWarning({ kcal: 128, protein: 2.5, carbs: 28.1, fat: 0.2 }), null);
  assert.match(kcalConsistencyWarning({ kcal: 500, protein: 2.5, carbs: 28.1, fat: 0.2 }) ?? "", /cerca de 124 kcal/);
  assert.equal(kcalConsistencyWarning({ kcal: 500, protein: null, carbs: 28.1, fat: 0.2 }), null);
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
  assert.ok(isFoodRecord({ ...edited, per: { kcal: 10, protein: null, carbs: null, fat: null } }), "macros não informados são válidos");
  assert.equal(isFoodRecord({ ...edited, per: { kcal: -1, protein: 0, carbs: 0, fat: 0 } }), false);
  assert.equal(isFoodRecord({ ...edited, per: { kcal: null, protein: 0, carbs: 0, fat: 0 } }), false, "calorias são obrigatórias");
  assert.equal(isFoodRecord({ ...edited, extra: true }), false);
  assert.ok(hasDuplicateName([arroz, frango], "arroz COZIDO"));
  assert.equal(hasDuplicateName([arroz], "Arroz cozido", arroz.id), false);
  assert.equal(searchKeyOf("Feijão Carioca"), "feijao carioca");
  void T0;
});
