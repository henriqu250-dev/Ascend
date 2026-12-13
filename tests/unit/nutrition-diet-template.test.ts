// Dieta pronta (13/12/2026): todos os alimentos e medidas existem no catálogo, refeições e horários iguais ao texto,
// trocas com a quantidade do texto ou a mesma energia, marcas "a conferir" onde o texto não deu quantidade.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { getCatalog } from "../../src/data/catalog/catalog.ts";
import { buildDietFromTemplate, DIET_TEMPLATES, isDietTemplateInstalled, TemplateFoodError, type DietTemplate } from "../../src/domain/nutrition/dietTemplates.ts";
import { buildEntries } from "../../src/domain/nutrition/entries.ts";
import { isDietRecord, isPlanMealRecord } from "../../src/domain/nutrition/plan.ts";
import type { PlanItem, PlanMeal } from "../../src/domain/nutrition/types.ts";

const entries = buildEntries(getCatalog().foods, [], new Map());
const T0 = new Date("2026-12-13T16:30:00.000Z");
let seq = 0;
const newId = () => `id-${++seq}`;
const template = DIET_TEMPLATES[0]!;
const built = buildDietFromTemplate(template, entries, [], newId, T0);
const mealNamed = (name: string) => built.meals.find((m) => m.name === name)!;
const food = (item: Pick<PlanItem, "foodId">) => entries.get(item.foodId)!.name;

test("seis refeições com os nomes e horários do texto, todas válidas", () => {
  assert.equal(built.diet.name, "Hipertrofia e alimentação equilibrada");
  assert.ok(isDietRecord(built.diet));
  assert.deepEqual(
    built.meals.map((m) => [m.name, m.time]),
    [
      ["Café da manhã", "07:00"],
      ["Lanche da manhã", "09:30"],
      ["Almoço", "12:00"],
      ["Lanche da tarde / pré-treino", "15:00"],
      ["Jantar / pós-treino", "18:00"],
      ["Ceia", "21:00"],
    ],
  );
  for (const m of built.meals) assert.ok(isPlanMealRecord(m), m.name);
  assert.ok(built.meals.every((m) => m.dietId === built.diet.id && m.weekdays.length === 7));
});

test("Café da manhã: quantidades do texto e trocas com a quantidade do texto", () => {
  const cafe = mealNamed("Café da manhã");
  assert.deepEqual(cafe.items.map((i) => [food(i), i.amount, i.portion?.count ?? null]), [
    ["Pão, trigo, francês", 50, 1],
    ["Ovo, de galinha, inteiro, cozido/10minutos", 100, 2],
    ["Leite, vaca, integral, fluído, UHT", 200, null],
    ["Mamão, Formosa, cru", 100, null],
  ]);
  const [pao, ovo, leite, mamao] = cafe.items as [PlanItem, PlanItem, PlanItem, PlanItem];
  assert.deepEqual(pao.alternatives[0]!.items, [{ foodId: "taco:52", amount: 50, portion: { label: "fatia média", amount: 25, count: 2 } }], "2 fatias de pão integral");
  // 2 ovos cozidos = 146 kcal; omelete de queijo tem 268 kcal/100 g → 54,5 g → 55 g.
  assert.deepEqual(ovo.alternatives[0]!.items, [{ foodId: "taco:484", amount: 55, portion: null }]);
  assert.equal(leite.alternatives[0]!.name, "Vitamina de fruta com leite");
  assert.deepEqual(leite.alternatives[0]!.items.map((i) => i.foodId), ["tbca:BRC0044G", "taco:179"]);
  assert.deepEqual(mamao.alternatives.map((a) => [a.items[0]!.foodId, a.items[0]!.portion?.count]), [["taco:179", 1], ["taco:222", 1]], "1 banana ou 1 maçã");
});

test("trocas sem quantidade no texto usam a mesma energia, arredondada na medida", () => {
  const tarde = mealNamed("Lanche da tarde / pré-treino");
  const pao = tarde.items[0]!;
  // 1 pão francês = 150 kcal → 2,5 fatias de pão integral; 1 tapioca (60 g = 173 kcal); cuscuz 135 g.
  assert.deepEqual(pao.alternatives.map((a) => [a.items[0]!.foodId, a.items[0]!.amount, a.items[0]!.portion?.count ?? null]), [
    ["taco:52", 62.5, 2.5],
    ["tbca:BRC0906B", 60, 1],
    ["taco:533", 135, null],
  ]);
  const almoco = mealNamed("Almoço");
  // 100 g de frango grelhado (159 kcal) → 75 g de patinho grelhado ou de lombo assado.
  assert.deepEqual(almoco.items[2]!.alternatives.map((a) => [a.items[0]!.foodId, a.items[0]!.amount]), [["taco:377", 75], ["taco:432", 75]]);
});

test("opções da refeição inteira: iogurte no Lanche da manhã e as quatro da Ceia", () => {
  assert.deepEqual(mealNamed("Lanche da manhã").options.map((o) => o.name), ["Iogurte com aveia e fruta"]);
  const ceia = mealNamed("Ceia");
  assert.deepEqual(ceia.items.map(food), ["Leite, vaca, integral, fluído, UHT", "Aveia, flocos, crua"]);
  assert.deepEqual(ceia.options.map((o) => [o.name, o.items.map(food)]), [
    ["Iogurte natural com fruta", ["Iogurte, natural", "Banana, nanica, crua"]],
    ["Sanduíche de queijo", ["Pão, trigo, francês", "Queijo, minas, frescal"]],
    ["Vitamina de banana com leite", ["Leite, vaca, integral, fluído, UHT", "Banana, nanica, crua"]],
    ["Pão com ovos", ["Pão, trigo, francês", "Ovo, de galinha, inteiro, cozido/10minutos"]],
  ]);
});

test("'a conferir' só onde o texto não trouxe quantidade ou preparo", () => {
  const flagged = (m: PlanMeal) => m.items.filter((i) => i.review).map(food);
  assert.deepEqual(flagged(mealNamed("Café da manhã")), ["Ovo, de galinha, inteiro, cozido/10minutos", "Mamão, Formosa, cru"]);
  assert.deepEqual(flagged(mealNamed("Almoço")).length, 5);
  assert.equal(mealNamed("Café da manhã").items[0]!.review, false, "pão francês: 1 unidade no texto");
  assert.equal(mealNamed("Ceia").items[0]!.review, false, "leite: 200 ml no texto");
});

test("adicionar de novo cria uma cópia; o cartão some quando a dieta existe", () => {
  assert.equal(isDietTemplateInstalled([], template), false);
  assert.equal(isDietTemplateInstalled([built.diet], template), true);
  const again = buildDietFromTemplate(template, entries, [built.diet], newId, T0);
  // Mesmo limite de 40 letras do "Duplicar dieta": o nome encurta para caber o "(cópia)".
  assert.equal(again.diet.name, "Hipertrofia e alimentação equili (cópia)");
  const ids = new Set([...built.meals, ...again.meals].flatMap((m) => [m.id, ...m.items.map((i) => i.id)]));
  assert.equal(ids.size, built.meals.length * 2 + built.meals.reduce((n, m) => n + m.items.length, 0) * 2, "ids novos");
});

test("alimento ou medida que não existe no catálogo é erro, não um item inventado", () => {
  const bad = (food: string, measure: string): DietTemplate => ({ id: "x", name: "X", source: "", meals: [{ name: "A", time: "07:00", items: [{ food, amount: { measure, count: 1 } }] }] });
  assert.throws(() => buildDietFromTemplate(bad("taco:999999", "unidade média"), entries, [], newId, T0), TemplateFoodError);
  assert.throws(() => buildDietFromTemplate(bad("taco:53", "xícara"), entries, [], newId, T0), TemplateFoodError);
});

describe("versão de férias (13/12/2026)", () => {
  const ferias = DIET_TEMPLATES.find((t) => t.id === "hipertrofia-ferias")!;
  const b = buildDietFromTemplate(ferias, entries, [], newId, T0);
  const named = (name: string) => b.meals.find((m) => m.name === name)!;

  test("seis refeições nos horários de férias, todas válidas, com nome próprio", () => {
    assert.equal(b.diet.name, "Dieta de férias — Hipertrofia");
    assert.deepEqual(
      b.meals.map((m) => [m.name, m.time]),
      [
        ["Café da manhã", "08:00"],
        ["Lanche da manhã", "10:30"],
        ["Almoço", "12:30"],
        ["Pré-treino", "14:30"],
        ["Jantar / pós-treino", "17:30"],
        ["Ceia", "21:00"],
      ],
    );
    for (const m of b.meals) assert.ok(isPlanMealRecord(m), m.name);
    // As duas dietas convivem: instalar uma não esconde o cartão da outra.
    assert.equal(isDietTemplateInstalled([built.diet], ferias), false);
    assert.equal(isDietTemplateInstalled([built.diet, b.diet], ferias), true);
  });

  test("alternativas do texto viram opções da refeição inteira, com os pratos pelos ingredientes", () => {
    assert.deepEqual(named("Café da manhã").options.map((o) => [o.name, o.items.map(food)]), [
      ["Panqueca de banana e aveia", ["Banana, nanica, crua", "Ovo, de galinha, inteiro, cozido/10minutos", "Aveia, flocos, crua"]],
    ]);
    assert.deepEqual(named("Lanche da manhã").options.map((o) => o.name), ["Pão com queijo", "Sanduíche de frango desfiado", "Leite com fruta", "Pão com ovos"]);
    assert.deepEqual(named("Pré-treino").options.map((o) => o.name), ["Pão integral com ovos", "Panqueca de banana e aveia", "Sanduíche de carne desfiada", "Iogurte com fruta e aveia"]);
    assert.deepEqual(named("Jantar / pós-treino").options.map((o) => [o.name, o.items.map(food)]), [
      ["Frango com purê de batata", ["Frango, peito, sem pele, grelhado", "Batata, inglesa, cozida"]],
      ["Macarrão com carne moída", ["Macarrão, trigo refinado, cozido, sem óleo, sem sal", "Carne, bovina, acém, moído, cozido"]],
      ["Arroz com lombo suíno", ["Arroz, tipo 1, cozido", "Porco, lombo, assado"]],
      ["Escondidinho de frango com mandioca", ["Frango, peito, sem pele, cozido", "Mandioca, cozida"]],
    ]);
    assert.deepEqual(named("Ceia").options.map((o) => o.name), ["Iogurte com frutas", "Vitamina de banana", "Pão com queijo", "Ovos mexidos com pão"]);
    // Quantidades que o texto não deu (pratos montados pelos ingredientes) ficam "a conferir".
    assert.ok(named("Jantar / pós-treino").options.every((o) => o.items.every((i) => i.review)));
  });

  test("Almoço: alternativas de carboidrato e de proteína com a mesma energia", () => {
    const [arroz, , frango] = named("Almoço").items as [PlanItem, PlanItem, PlanItem];
    // 1 escumadeira de arroz (108,8 kcal) → 140 g de batata-doce cozida (77 kcal/100 g).
    assert.deepEqual(arroz.alternatives.map((a) => [a.items[0]!.foodId, a.items[0]!.amount]), [["tbca:BRC0116A", 110], ["taco:91", 210], ["taco:88", 140], ["taco:129", 85]]);
    // 100 g de frango grelhado (159 kcal) → 2 ovos cozidos (146 kcal).
    assert.deepEqual(frango.alternatives.map((a) => [a.items[0]!.foodId, a.items[0]!.amount, a.items[0]!.portion?.count ?? null]), [["taco:377", 75, null], ["taco:432", 75, null], ["taco:488", 100, 2]]);
  });
});
