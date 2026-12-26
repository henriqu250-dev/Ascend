// Dieta pronta (13/12/2026): todos os alimentos e medidas existem no catálogo, refeições e horários iguais ao texto,
// trocas com a quantidade do texto ou a mesma energia, marcas "a conferir" onde o texto não deu quantidade.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { getCatalog } from "../../src/data/catalog/catalog.ts";
import { buildDietFromTemplate, DIET_TEMPLATES, isDietTemplateInstalled, outdatedDiet, TemplateFoodError, updateDietFromTemplate, type DietTemplate } from "../../src/domain/nutrition/dietTemplates.ts";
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

describe("Dieta em busca do shape (15/12/2026)", () => {
  const shape = DIET_TEMPLATES.find((t) => t.id === "em-busca-do-shape")!;
  const b = buildDietFromTemplate(shape, entries, [], newId, T0);
  const named = (name: string) => b.meals.find((m) => m.name === name)!;
  const swaps = (item: PlanItem) => item.alternatives.map((a) => a.name ?? a.items.map(food).join(" + "));

  test("seis refeições nos horários do texto (academia às 14h, sem lanche da manhã), todas válidas, com nome próprio", () => {
    assert.equal(b.diet.name, "Dieta em busca do shape");
    assert.ok(isDietRecord(b.diet));
    assert.deepEqual(
      b.meals.map((m) => [m.name, m.time]),
      [
        ["Café da manhã", "07:30"],
        ["Almoço", "12:00"],
        ["Pré-treino", "13:00"],
        ["Pós-treino", "16:00"],
        ["Jantar", "20:00"],
        ["Ceia (opcional)", "21:30"],
      ],
    );
    for (const m of b.meals) assert.ok(isPlanMealRecord(m), m.name);
    // Convive com a de férias, que tem o mesmo propósito: nomes diferentes, cartões independentes.
    const ferias = DIET_TEMPLATES.find((t) => t.id === "hipertrofia-ferias")!;
    assert.equal(isDietTemplateInstalled([buildDietFromTemplate(ferias, entries, [], newId, T0).diet], shape), false);
    assert.equal(isDietTemplateInstalled([b.diet], shape), true);
  });

  test("Café da manhã: 50 g de pão, 2 ovos, 238 ml de café com leite e banana, com as substituições do texto", () => {
    const items = named("Café da manhã").items;
    assert.deepEqual(
      items.map((i) => [food(i), i.amount, i.review]),
      [
        ["Pão, trigo, francês", 50, false],
        ["Ovo, de galinha, inteiro, cozido/10minutos", 100, false],
        ["Leite, vaca, integral, fluído, UHT", 119, true],
        ["Café, infusão 10%", 119, true],
        ["Banana, nanica, crua", 50, true],
      ],
    );
    assert.equal(items[2]!.amount + items[3]!.amount, 238);
    const [pao, ovos, leite, , banana] = items as [PlanItem, PlanItem, PlanItem, PlanItem, PlanItem];
    assert.deepEqual(swaps(pao), ["Pão, trigo, forma, integral", "Tapioca, sem manteiga, sem recheio", "Cuscuz, de milho, cozido com sal"]);
    assert.deepEqual(pao.alternatives[0]!.items.map((a) => [a.amount, a.portion?.count]), [[50, 2]], "2 fatias de pão de forma");
    assert.deepEqual(swaps(ovos), ["Frango, peito, sem pele, cozido", "Queijo, minas, frescal", "Leite, vaca, integral, fluído, UHT"]);
    assert.deepEqual(swaps(leite), ["Leite puro", "Vitamina de banana"]);
    assert.deepEqual(leite.alternatives[0]!.items.map((a) => a.amount), [238]);
    assert.deepEqual(swaps(banana), ["Morango, cru"]);
  });

  test("Almoço e Jantar: carboidrato, feijão e proteína com as trocas do texto, na mesma energia", () => {
    const [arroz, feijao, frango] = named("Almoço").items as [PlanItem, PlanItem, PlanItem];
    assert.deepEqual(swaps(arroz), ["Macarrão, trigo refinado, cozido, sem óleo, sem sal", "Batata, inglesa, cozida", "Mandioca, cozida", "Purê de batata"]);
    assert.deepEqual(swaps(feijao), ["Lentilha, cozida", "Ervilha, enlatada, drenada"]);
    assert.deepEqual(swaps(frango), ["Carne, bovina, patinho, sem gordura, grelhado", "Porco, lombo, assado", "Ovo, de galinha, inteiro, cozido/10minutos"]);
    const [jArroz, jFeijao, jFrango] = named("Jantar").items as [PlanItem, PlanItem, PlanItem];
    assert.deepEqual(swaps(jArroz), ["Macarrão, trigo refinado, cozido, sem óleo, sem sal", "Batata, inglesa, cozida", "Mandioca, cozida"]);
    assert.deepEqual(swaps(jFeijao), swaps(feijao));
    assert.deepEqual(swaps(jFrango), ["Carne, bovina, patinho, sem gordura, grelhado", "Carne, bovina, acém, moído, cozido", "Ovo, de galinha, inteiro, cozido/10minutos", "Porco, lombo, assado"]);
    // Sem quantidade no texto: medida caseira, a conferir.
    for (const i of [...named("Almoço").items, ...named("Jantar").items]) assert.equal(i.review, true, food(i));
  });

  test("'Escolher uma opção': a primeira é a refeição, as outras são opções da refeição inteira", () => {
    const describe = (m: PlanMeal) => [m.items.map(food), ...m.options.map((o) => o.name)];
    assert.deepEqual(describe(named("Pré-treino")), [
      ["Pão, trigo, francês", "Frango, peito, sem pele, cozido"],
      "Pão com ovos",
      "Banana com aveia",
      "Vitamina de banana com leite",
      "Tapioca com ovos",
      "Pão com queijo",
    ]);
    assert.deepEqual(describe(named("Pós-treino")), [
      ["Leite, vaca, integral, fluído, UHT", "Banana, nanica, crua", "Aveia, flocos, crua"],
      "Vitamina de morango com leite e aveia",
      "Pão com frango desfiado",
      "Pão com ovos",
      "Sanduíche de carne",
      "Leite com banana e um sanduíche",
    ]);
    assert.deepEqual(describe(named("Ceia (opcional)")), [["Leite, vaca, integral, fluído, UHT"], "Vitamina de banana", "Iogurte com morango", "Pão com queijo", "Ovos mexidos com pão"]);
    // Nenhuma quantidade dessas opções veio no texto.
    for (const m of [named("Pré-treino"), named("Pós-treino"), named("Ceia (opcional)")]) {
      assert.ok([...m.items, ...m.options.flatMap((o) => o.items)].every((i) => i.review), m.name);
    }
  });
});

describe("2027 (26/12/2026, com as porções dele)", () => {
  const plan = DIET_TEMPLATES.find((t) => t.id === "2027")!;
  const b = buildDietFromTemplate(plan, entries, [], newId, T0);
  // Nomes curtos dos alimentos do catálogo, para ler as quantidades como no texto.
  const SHORT: Record<string, string> = {
    "taco:53": "pão", "tbca:BRC0003A": "forma", "taco:488": "ovo", "tbca:BRC0044G": "leite", "taco:182": "banana", "taco:239": "morango", "taco:408": "desfiado", "taco:410": "frango",
    "taco:7": "aveia", "tbca:BRC0906B": "tapioca", "taco:463": "mussarela", "taco:467": "prato", "taco:461": "minas", "taco:3": "arroz", "taco:561": "feijão", "taco:377": "bovina", "taco:326": "moída",
    "taco:129": "aipim", "taco:91": "batata", "taco:94": "assada", "tbca:BRC0116A": "macarrão", "taco:301": "peixe", "taco:260": "azeite",
  };
  const list = (items: ReadonlyArray<{ foodId: string; amount: number }>) => items.map((i) => `${SHORT[i.foodId] ?? i.foodId} ${i.amount}`).join(" + ");
  const options = (i: number) => Object.fromEntries(b.meals[i]!.options.map((o) => [o.name, list(o.items)]));
  const swaps = (item: PlanItem) => item.alternatives.map((a) => list(a.items));
  const kcal = (items: readonly PlanItem[]) => Math.round(items.reduce((n, i) => n + (entries.get(i.foodId)!.per.kcal * i.amount) / entries.get(i.foodId)!.referenceAmount, 0));

  test("chama-se só 2027 e tem as quatro refeições do texto, no começo de cada faixa de horário, todos os dias", () => {
    assert.equal(b.diet.name, "2027");
    assert.ok(isDietRecord(b.diet));
    assert.deepEqual(b.meals.map((m) => [m.name, m.time]), [["Café da manhã", "06:30"], ["Almoço", "11:30"], ["Pós-treino", "15:30"], ["Jantar", "19:30"]]);
    for (const m of b.meals) assert.ok(isPlanMealRecord(m) && m.weekdays.length === 7, m.name);
  });

  test("a opção principal de cada refeição, com as quantidades do texto", () => {
    assert.deepEqual(b.meals.map((m) => list(m.items)), [
      "pão 50 + ovo 100 + leite 200 + banana 100",
      "arroz 220 + feijão 120 + frango 110 + azeite 5",
      "pão 50 + desfiado 70 + leite 200 + banana 100",
      "arroz 220 + feijão 120 + bovina 110 + azeite 5",
    ]);
  });

  test("as 19 alternativas, com as quantidades do texto (nas faixas, o meio)", () => {
    assert.deepEqual(options(0), {
      "Pão com frango desfiado e leite": "pão 50 + desfiado 45 + leite 200 + banana 100",
      "Aveia com banana e leite + ovos": "aveia 40 + banana 100 + leite 200 + ovo 100",
      "Pão com queijo e ovos": "pão 50 + mussarela 40 + ovo 50 + leite 200",
      "Tapioca com queijo e ovos": "tapioca 60 + mussarela 40 + ovo 50 + leite 200",
    });
    assert.deepEqual(options(1), {
      "Arroz, feijão e carne bovina": "arroz 220 + feijão 120 + bovina 110 + azeite 5",
      "Arroz, feijão e carne moída": "arroz 220 + feijão 120 + moída 115 + azeite 5",
      "Aipim com carne bovina": "aipim 200 + bovina 110 + feijão 120 + azeite 5",
      "Purê de batata com frango": "batata 390 + frango 110 + azeite 5",
      "Arroz, feijão e omelete": "arroz 220 + feijão 120 + ovo 150 + mussarela 30",
      "Macarrão com carne moída": "macarrão 205 + moída 120 + azeite 5",
    });
    assert.deepEqual(options(2), {
      "Pão com ovos e leite": "pão 50 + ovo 150 + leite 200 + banana 100",
      "Sanduíche de carne moída": "pão 50 + moída 75 + leite 200 + banana 100",
      "Vitamina de banana, aveia e leite + ovos": "leite 200 + banana 100 + aveia 40 + ovo 100",
      "Pão com queijo e ovos + morangos": "pão 50 + ovo 100 + mussarela 20 + leite 200 + morango 300",
    });
    assert.deepEqual(options(3), {
      "Macarrão com carne moída": "macarrão 205 + moída 120 + azeite 5",
      "Batata com frango": "batata 390 + frango 110 + azeite 5",
      "Aipim com carne": "aipim 200 + bovina 110 + azeite 5",
      "Arroz, feijão e omelete": "arroz 220 + feijão 120 + ovo 150 + mussarela 30",
      "Arroz com frango desfiado e queijo": "arroz 220 + desfiado 85 + mussarela 25 + azeite 5",
    });
  });

  test("o banco de substituições vira troca com a quantidade dele, não a calculada", () => {
    const [cafe, almoco, pos, jantar] = b.meals.map((m) => m.items) as [PlanItem[], PlanItem[], PlanItem[], PlanItem[]];
    const pao = ["forma 50", "aveia 40", "tapioca 60"];
    const fruta = ["morango 300", "morango 150"];
    const carbo = ["batata 390", "assada 310", "macarrão 205", "aipim 200"];
    assert.deepEqual(cafe.map(swaps), [pao, ["desfiado 45", "mussarela 40", "prato 40", "minas 50"], [], fruta]);
    assert.deepEqual(almoco.map(swaps), [carbo, [], ["bovina 110", "moída 115", "peixe 130", "ovo 150 + mussarela 30"], []]);
    assert.deepEqual(pos.map(swaps), [pao, ["ovo 150", "moída 75", "ovo 100 + mussarela 20"], [], fruta]);
    assert.deepEqual(jantar.map(swaps), [carbo, [], ["frango 110", "moída 115", "peixe 130", "ovo 150 + mussarela 30"], []]);
    const vitamina = b.meals[2]!.options[2]!.items[3]!;
    assert.deepEqual(swaps(vitamina), ["ovo 150", "desfiado 60"], "2 a 3 ovos ou 50 a 70 g de frango");
    assert.deepEqual(swaps(b.meals[2]!.options[3]!.items[4]!), ["morango 150"]);
    assert.deepEqual(swaps(b.meals[0]!.options[2]!.items[1]!), ["prato 40", "minas 50"]);
    assert.deepEqual(swaps(b.meals[1]!.options[3]!.items[0]!), ["assada 310"]);
  });

  test("com as porções dele nada fica a conferir, e a energia pela tabela fica perto do total que ele escreveu", () => {
    for (const m of b.meals) for (const i of [...m.items, ...m.options.flatMap((o) => o.items)]) assert.equal(i.review, false, `${m.name}: ${food(i)}`);
    const total = b.meals.reduce((n, m) => n + kcal(m.items), 0);
    assert.ok(Math.abs(total - 2223) < 2223 * 0.05, `total ${total}`);
    assert.doesNotMatch(JSON.stringify(plan), /creatina|beef|dark lab|whey/i);
  });

  describe("atualizar a que já está no celular", () => {
    const later = new Date("2026-12-27T12:00:00.000Z");
    // A versão publicada antes das porções, na ordem de alimentos dela: medidas provisórias, tudo a conferir.
    const item = (food: string) => ({ food, amount: { grams: 30 }, review: true as const });
    const [PAO, OVO, LEITE, NANICA, DESF, ARROZ, FEIJAO, FRANGO, AVEIA, MINAS, MORANGO] = ["taco:53", "taco:488", "tbca:BRC0044G", "taco:179", "taco:408", "taco:3", "taco:561", "taco:410", "taco:7", "taco:461", "taco:239"] as const;
    const oldPlan: DietTemplate = { id: "2027", name: "2027", source: "", meals: [
      { name: "Café da manhã", time: "06:30", items: [PAO, OVO, LEITE, NANICA].map(item) },
      { name: "Almoço", time: "11:30", items: [ARROZ, FEIJAO, FRANGO].map(item), options: [{ name: "Arroz, feijão e omelete", items: [ARROZ, FEIJAO, "taco:484"].map(item) }] },
      { name: "Pós-treino", time: "15:30", items: [PAO, DESF, LEITE, NANICA].map(item), options: [
        { name: "Vitamina de banana, aveia e leite + ovos", items: [NANICA, AVEIA, LEITE, OVO].map(item) },
        { name: "Pão com queijo e ovos + morangos", items: [PAO, MINAS, OVO, MORANGO].map(item) },
      ] },
      { name: "Jantar", time: "19:30", items: [ARROZ, FEIJAO, "taco:377"].map(item) },
    ] };
    const old = buildDietFromTemplate(oldPlan, entries, [], newId, new Date("2026-12-26T23:50:00.000Z"));
    const allItems = (meals: readonly PlanMeal[]) => meals.flatMap((m) => [...m.items, ...m.options.flatMap((o) => o.items)]);

    test("a versão sem as porções dele pede atualização, a qualquer hora; a nova, as outras e uma feita à mão, não", () => {
      assert.equal(outdatedDiet([old.diet], old.meals, plan)?.id, old.diet.id);
      const fresh = buildDietFromTemplate(plan, entries, [], newId, T0);
      assert.equal(outdatedDiet([fresh.diet], fresh.meals, plan), null, "criada já com as porções");
      assert.equal(outdatedDiet([], [], plan), null);
      const byHand = old.meals.map((m) => ({ ...m, options: [], items: m.items.map((i) => ({ ...i, review: false })) }));
      assert.equal(outdatedDiet([old.diet], byHand, plan), null, "dieta dele com o mesmo nome");
      for (const t of DIET_TEMPLATES) {
        if (t === plan) continue;
        const d = buildDietFromTemplate(t, entries, [], newId, T0);
        assert.equal(outdatedDiet([d.diet], d.meals, t), null, t.name);
      }
    });

    test("troca alimentos e quantidades e mantém refeição, horário e dias; o que ele criou à parte fica igual", () => {
      const mine = old.meals.map((m, i) => (i === 0 ? { ...m, time: "07:15", weekdays: [1, 2, 3] } : m));
      const sunday: PlanMeal = { ...mine[1]!, id: "almoco-domingo", weekdays: [0], createdAt: later.toISOString() };
      const extra: PlanMeal = { ...mine[3]!, id: "ceia", name: "Ceia" };
      const before = structuredClone([sunday, ...mine, extra]);
      const r = updateDietFromTemplate(plan, entries, old.diet, [sunday, ...mine, extra], newId, later);
      assert.deepEqual([sunday, ...mine, extra], before, "não mexe no que recebeu");
      assert.ok(isDietRecord(r.diet) && r.diet.id === old.diet.id && r.diet.createdAt === old.diet.createdAt);
      assert.deepEqual(r.meals.map((m) => [m.id, m.name, m.time, m.weekdays, m.createdAt]), mine.map((m) => [m.id, m.name, m.time, m.weekdays, m.createdAt]), "só as quatro do modelo");
      for (const m of r.meals) assert.ok(isPlanMealRecord(m), m.name);
      assert.deepEqual(r.meals.map((m) => list(m.items)), b.meals.map((m) => list(m.items)));
      assert.deepEqual(r.meals.map((m) => m.options.map((o) => [o.name, list(o.items)])), b.meals.map((m) => m.options.map((o) => [o.name, list(o.items)])));
      assert.equal(new Set(allItems(r.meals).map((i) => i.id)).size, allItems(r.meals).length);
      assert.equal(outdatedDiet([r.diet], [sunday, ...r.meals, extra], plan), null, "o cartão some, mesmo com um almoço dele ainda a conferir");
    });

    test("cada alimento que continua fica no mesmo lugar: a refeição já marcada hoje segue ligada à dieta", () => {
      const r = updateDietFromTemplate(plan, entries, old.diet, old.meals, newId, later);
      const after = new Map(allItems(r.meals).map((i) => [i.id, i.foodId]));
      for (const i of allItems(old.meals)) if (after.has(i.id) && i.foodId !== NANICA && i.foodId !== MINAS && i.foodId !== "taco:484") assert.equal(after.get(i.id), i.foodId);
      for (const m of [0, 2]) assert.equal(after.get(old.meals[m]!.items[3]!.id), "taco:182", "a prata fica no lugar da nanica");
      const vitamina = old.meals[2]!.options[0]!;
      assert.deepEqual([1, 2, 3].map((n) => after.get(vitamina.items[n]!.id)), [AVEIA, LEITE, OVO]);
      assert.ok(r.meals[2]!.options.some((o) => o.id === vitamina.id));
      // Mesmo se ele tirou o primeiro alimento antes.
      const edited = old.meals.map((m, n) => (n === 0 ? { ...m, items: m.items.slice(1) } : m));
      assert.equal(updateDietFromTemplate(plan, entries, old.diet, edited, newId, later).meals[0]!.items.find((i) => i.id === edited[0]!.items[0]!.id)!.foodId, OVO);
    });

    test("refeição que ele tirou ou renomeou não volta", () => {
      const r = updateDietFromTemplate(plan, entries, old.diet, old.meals.slice(0, 2), newId, later);
      assert.deepEqual(r.meals.map((m) => m.name), ["Café da manhã", "Almoço"]);
    });
  });
});
