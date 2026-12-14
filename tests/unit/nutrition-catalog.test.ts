// Catálogo (TACO/TBCA), busca, medidas caseiras, dietas salvas e a migração da Alimentação para a v4.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createBackupFile, readBackupFile } from "../../src/data/backup/backupFile.ts";
import { getCatalog } from "../../src/data/catalog/catalog.ts";
import { CATALOG_PORTIONS, CATALOG_ROWS } from "../../src/data/catalog/catalogData.ts";
import { LATEST_VERSION, MIGRATIONS } from "../../src/data/db/migrations.ts";
import { catalogSourceLabel } from "../../src/domain/nutrition/catalog.ts";
import { buildDayView, dietForDay, isNutritionDayRecord, mealDistribution, toggleConsumed, type DayChange } from "../../src/domain/nutrition/day.ts";
import { buildEntries, entryFromCatalog, searchEntries, snapshotOf } from "../../src/domain/nutrition/entries.ts";
import { itemValues } from "../../src/domain/nutrition/calc.ts";
import { describeQuantity, editableFromEntry, editableValues, parseQuantity, toBaseUnit, toPortion } from "../../src/domain/nutrition/items.ts";
import { copyName, createDiet, dietFromDay, duplicateDiet, isDietRecord, isPlanMealRecord, validateDietName } from "../../src/domain/nutrition/plan.ts";
import type { DayMeal } from "../../src/domain/nutrition/types.ts";
import { defaultSettings } from "../../src/domain/settings/settings.ts";
import { buildCatalog } from "../../tools/catalog/sources.ts";
import { arroz, DIET, entries as customEntries, food, frango, meal, newId, T0 } from "./fixtures/nutrition.ts";

const catalog = getCatalog();
const all = buildEntries(catalog.foods, [arroz], new Map());
const near = (a: number | null, b: number, eps = 1e-9) => assert.ok(a !== null && Math.abs(a - b) <= eps, `${a} ≉ ${b}`);
const find = (q: string) => searchEntries(all.values(), q, { limit: 10 }).map((e) => e.name);
const findCatalog = (q: string) => searchEntries(all.values(), q, { limit: 10, kind: "catalog" }).map((e) => e.name);

describe("Catálogo de alimentos", () => {
  test("o catálogo do app é exatamente o gerado das fontes conferidas (duas transcrições da TACO + TBCA)", () => {
    const built = buildCatalog();
    assert.deepEqual(built.problems, []);
    assert.deepEqual(
      CATALOG_ROWS.map((r) => [...r]),
      built.foods.map((f) => [f.id, f.name, f.group, f.kcal, f.protein, f.fat, f.carbs]),
    );
    assert.equal(catalog.foods.length, 597);
    assert.equal(new Set(catalog.foods.map((f) => f.id)).size, catalog.foods.length);
  });

  test("valores conferidos com a publicação da TACO (4ª ed., Tabela 1, por 100 g)", () => {
    // [id, kcal, proteína, gorduras, carboidratos] como impressos na TACO.
    const printed: Array<[string, number, number, number, number]> = [
      ["taco:3", 128, 2.5, 0.2, 28.1], // Arroz, tipo 1, cozido
      ["taco:53", 300, 8.0, 3.1, 58.6], // Pão, trigo, francês
      ["taco:182", 98, 1.3, 0.1, 26.0], // Banana, prata, crua
      ["taco:410", 159, 32.0, 2.5, 0.0], // Frango, peito, sem pele, grelhado
      ["taco:463", 330, 22.6, 25.2, 3.0], // Queijo, mozarela
      ["taco:488", 146, 13.3, 9.5, 0.6], // Ovo, de galinha, inteiro, cozido/10minutos
      ["taco:561", 76, 4.8, 0.5, 13.6], // Feijão, carioca, cozido
    ];
    for (const [id, kcal, protein, fat, carbs] of printed) {
      const f = catalog.byId.get(id);
      assert.ok(f, id);
      assert.deepEqual(f.per, { kcal, protein, carbs, fat }, `${id} ${f.name}`);
    }
  });

  test("referência de 100 g, fonte identificada em cada alimento", () => {
    for (const f of catalog.foods) {
      assert.equal(f.referenceAmount, 100);
      assert.equal(f.unit, "g");
      assert.ok(Number.isFinite(f.per.kcal) && f.per.kcal >= 0, f.id);
      for (const k of ["protein", "carbs", "fat"] as const) assert.ok(typeof f.per[k] === "number" && f.per[k]! >= 0, `${f.id} ${k}`);
    }
    assert.equal(catalogSourceLabel(catalog.byId.get("taco:3")!), "TACO 4ª ed. (NEPA/UNICAMP), alimento nº 3");
    assert.match(catalogSourceLabel(catalog.byId.get("tbca:BRC0044G")!), /^TBCA \(USP\/FoRC\), código BRC0044G$/);
  });

  test("cobre os grupos pedidos: grãos, carnes bovina, de frango e suína, ovos, pães, leite e derivados, frutas, massas e cereais", () => {
    const count = (prefix: string) => catalog.foods.filter((f) => f.name.startsWith(prefix)).length;
    for (const [prefix, min] of [
      ["Arroz", 6],
      ["Feijão", 10],
      ["Carne, bovina", 40],
      ["Frango", 20],
      ["Porco", 8],
      ["Ovo", 5],
      ["Pão", 6],
      ["Leite", 5],
      ["Queijo", 5],
      ["Banana", 5],
      ["Macarrão", 3],
      ["Aveia", 1],
    ] as const) {
      assert.ok(count(prefix) >= min, `${prefix}: ${count(prefix)}`);
    }
  });

  test("cru e cozido são alimentos diferentes, com valores diferentes", () => {
    const cozido = catalog.byId.get("taco:3")!;
    const cru = catalog.byId.get("taco:4")!;
    assert.equal(cozido.name, "Arroz, tipo 1, cozido");
    assert.equal(cru.name, "Arroz, tipo 1, cru");
    assert.ok(cru.per.kcal > 2 * cozido.per.kcal);
    assert.equal(findCatalog("arroz cozido")[0], "Arroz, tipo 1, cozido");
    assert.ok(!findCatalog("arroz cozido").some((n) => / cru$/.test(n)), "a busca por cozido não traz crus");
    assert.ok(findCatalog("arroz cru").every((n) => n.includes("cru")));
    assert.equal(findCatalog("arroz cru")[0], "Arroz, tipo 1, cru");
    assert.ok(findCatalog("feijao carioca")[0]?.endsWith("cozido"), "sem pedir cru, o preparado vem antes");
  });

  test("medidas caseiras: todas com peso documentado e fonte; pão francês = 50 g (TBCA)", () => {
    for (const [id, list] of Object.entries(CATALOG_PORTIONS)) {
      assert.ok(catalog.byId.has(id), id);
      for (const [label, grams, source] of list) {
        assert.ok(label.length > 0 && grams > 0, `${id} ${label}`);
        assert.match(source, /^TBCA BRC\w+ — /);
      }
    }
    const pao = catalog.byId.get("taco:53")!;
    assert.deepEqual(
      pao.portions.map((p) => [p.label, p.amount]),
      [["unidade média", 50]],
    );
    assert.match(pao.portions[0]!.source, /TBCA BRC0002A/);
  });
});

describe("Busca", () => {
  test("sem acentos, palavras em qualquer ordem e apelidos comuns", () => {
    assert.equal(find("pao frances")[0], "Pão, trigo, francês");
    assert.equal(find("frances pao")[0], "Pão, trigo, francês");
    assert.equal(find("arroz branco")[0], "Arroz, tipo 1, cozido");
    assert.ok(find("FEIJAO CARIOCA").includes("Feijão, carioca, cozido"));
    assert.deepEqual(find("xyzw"), []);
  });

  test("seus alimentos aparecem junto e com prioridade; sem busca, os usados recentemente", () => {
    assert.equal(find("arroz")[0], "Arroz cozido", "o alimento próprio vem antes");
    const withUse = buildEntries(catalog.foods, [], new Map([["taco:53", { foodId: "taco:53", lastUsedAt: "2026-12-01T12:00:00.000Z", useCount: 3, portions: [] }]]));
    assert.deepEqual(
      searchEntries(withUse.values(), "").map((e) => e.id),
      ["taco:53"],
    );
  });
});

describe("Quantidade em gramas ou medidas", () => {
  const pao = entryFromCatalog(catalog.byId.get("taco:53")!);
  const unidade = pao.portions[0]!;

  test("2 unidades de pão francês = 100 g = 300 kcal", () => {
    const item = { ...editableFromEntry(pao, 50, { label: unidade.label, amount: unidade.amount, count: 1 }, "i"), quantityText: "2" };
    const parsed = parseQuantity(item);
    assert.ok(!("error" in parsed));
    if ("error" in parsed) return;
    assert.equal(parsed.amount, 100);
    assert.deepEqual(parsed.portion, { label: "unidade média", amount: 50, count: 2 });
    near(editableValues(item).kcal, 300);
    assert.equal(describeQuantity(parsed.amount, "g", parsed.portion), "2 × unidade média (100 g)");
  });

  test("trocar entre gramas e medidas não muda a quantidade", () => {
    const grams = { ...editableFromEntry(pao, 130, null, "i"), quantityText: "130" };
    const asUnits = toPortion(grams, unidade);
    assert.equal(asUnits.quantityText, "2,6");
    const back = toBaseUnit(asUnits);
    assert.equal(back.quantityText, "130");
    near(editableValues(back).kcal, editableValues(grams).kcal);
    // 1/3 de medida: o texto mostra 2 casas, o número guardado é o digitado × peso da medida.
    const third = { ...editableFromEntry(pao, 50, { label: "unidade média", amount: 50, count: 1 }, "i"), quantityText: "0,33" };
    const p = parseQuantity(third);
    assert.ok(!("error" in p) && Math.abs(p.amount - 16.5) < 1e-9);
  });

  test("trocar de uma medida para outra guarda a quantidade exata, mesmo com o texto arredondado", () => {
    const arrozCozido = entryFromCatalog(catalog.byId.get("taco:3")!);
    const [colher, , escumadeira] = arrozCozido.portions;
    assert.deepEqual([colher?.label, colher?.amount, escumadeira?.label, escumadeira?.amount], ["colher de servir cheia", 55, "escumadeira cheia", 85]);
    const umaColher = editableFromEntry(arrozCozido, 55, { label: colher!.label, amount: colher!.amount, count: 1 }, "i");
    const emEscumadeira = toPortion(umaColher, escumadeira!);
    assert.equal(emEscumadeira.quantityText, "0,65", "o texto mostra 2 casas");
    const p = parseQuantity(emEscumadeira);
    assert.ok(!("error" in p));
    if ("error" in p) return;
    assert.equal(p.amount, 55, "mas a quantidade continua 55 g, não 55,25 g");
    near(editableValues(emEscumadeira).kcal, 128 * 0.55);
    // Ao editar o texto, vale o que foi digitado.
    const p2 = parseQuantity({ ...emEscumadeira, quantityText: "1" });
    assert.ok(!("error" in p2) && p2.amount === 85);
    // Reabrir um item salvo com medida fracionada não muda a quantidade.
    const reopened = editableFromEntry(arrozCozido, 55, { label: "escumadeira cheia", amount: 85, count: 55 / 85 }, "j");
    const p3 = parseQuantity(reopened);
    assert.ok(!("error" in p3) && p3.amount === 55);
  });

  test("snapshot guarda a medida e os valores; o histórico não depende do catálogo", () => {
    const snap = snapshotOf(pao, 100, { label: "unidade média", amount: 50, count: 2 });
    assert.deepEqual(snap.per, { kcal: 300, protein: 8, carbs: 58.6, fat: 3.1 });
    near(itemValues(snap).kcal, 300);
  });

  test("quantidade inválida explica o motivo", () => {
    const base = editableFromEntry(pao, 100, null, "i");
    assert.deepEqual(parseQuantity({ ...base, quantityText: "" }), { error: "Informe a quantidade." });
    assert.deepEqual(parseQuantity({ ...base, quantityText: "0" }), { error: "Precisa ser maior que zero." });
    assert.deepEqual(parseQuantity({ ...base, quantityText: "abc" }), { error: "Use apenas números." });
  });
});

describe("Dietas salvas", () => {
  const diet = createDiet("Dia de treino", "d-treino", T0);
  const almoco = meal("Almoço", "12:30", [[arroz, 150], [frango, 120]], undefined, diet.id);
  const ceia = meal("Ceia", "22:00", [[arroz, 50]], undefined, diet.id);

  test("nome obrigatório, sem repetir; cópias com nome livre", () => {
    assert.equal(validateDietName("  ", [diet]).ok, false);
    assert.equal(validateDietName("dia de TREINO", [diet]).ok, false);
    assert.ok(validateDietName("Dia de treino", [diet], diet.id).ok, "renomear para o mesmo nome");
    assert.equal(copyName("Dia de treino", [diet]), "Dia de treino (cópia)");
    assert.equal(copyName("Dia de treino", [diet, createDiet("Dia de treino (cópia)", "x", T0)]), "Dia de treino (cópia 2)");
    assert.ok(isDietRecord(diet));
  });

  test("duplicar copia todas as refeições com ids novos", () => {
    const copy = duplicateDiet(diet, [almoco, ceia], [diet], newId, T0);
    assert.equal(copy.diet.name, "Dia de treino (cópia)");
    assert.deepEqual(copy.meals.map((m) => m.name), ["Almoço", "Ceia"]);
    assert.ok(copy.meals.every((m) => m.dietId === copy.diet.id && m.id !== almoco.id && m.id !== ceia.id && isPlanMealRecord(m)));
    assert.notEqual(copy.meals[0]!.items[0]!.id, almoco.items[0]!.id);
  });

  test("salvar um dia como dieta: o que foi comido nas consumidas, o planejado nas demais, sem as ignoradas", () => {
    const ctx = { dayKey: "2026-12-01", todayKey: "2026-12-01", plan: [almoco, ceia], dietId: diet.id, records: [] as DayMeal[], entries: customEntries, closed: false };
    const first = buildDayView(ctx);
    const almocoView = first.meals.find((m) => m.name === "Almoço")!;
    const change: DayChange = toggleConsumed({ ...almocoView, items: [almocoView.items[0]!, { ...almocoView.items[1]!, eaten: false }] }, { dayKey: ctx.dayKey, closed: false, now: T0, newId });
    const view = buildDayView({ ...ctx, records: change.put });
    const saved = dietFromDay(view.meals, "Meu dia", newId, T0);
    assert.deepEqual(
      saved.meals.map((m) => [m.name, m.items.map((i) => i.foodId)]),
      [
        ["Almoço", [arroz.id]],
        ["Ceia", [arroz.id]],
      ],
    );
    assert.ok(saved.meals.every(isPlanMealRecord));
  });

  test("dieta do dia: a escolhida para ele ou a ativa", () => {
    assert.equal(dietForDay(undefined, "ativa"), "ativa");
    assert.equal(dietForDay({ dayKey: "2026-12-01", closedAt: null, dietId: "outra" }, "ativa"), "outra");
    assert.equal(dietForDay({ dayKey: "2026-12-01", closedAt: T0.toISOString(), dietId: null }, "ativa"), "ativa");
    assert.ok(isNutritionDayRecord({ dayKey: "2026-12-01", closedAt: null, dietId: "outra" }));
    assert.equal(isNutritionDayRecord({ dayKey: "2026-12-01", closedAt: null, dietId: null }), false, "registro vazio não existe");
  });

  test("distribuição por refeição: planejado enquanto nada foi consumido, depois o consumido", () => {
    const ctx = { dayKey: "2026-12-01", todayKey: "2026-12-01", plan: [almoco, ceia], dietId: diet.id, records: [] as DayMeal[], entries: customEntries, closed: false };
    const planned = mealDistribution(buildDayView(ctx));
    assert.equal(planned.basis, "planejado");
    near(planned.total, 192 + 190.8 + 64);
    near(planned.meals.reduce((s, m) => s + m.share, 0), 1);
    const change = toggleConsumed(buildDayView(ctx).meals.find((m) => m.name === "Ceia")!, { dayKey: ctx.dayKey, closed: false, now: T0, newId });
    const consumed = mealDistribution(buildDayView({ ...ctx, records: change.put }));
    assert.equal(consumed.basis, "consumido");
    assert.deepEqual(consumed.meals.map((m) => [m.name, m.share]), [["Ceia", 1]]);
  });
});

describe("Migração da Alimentação para a v4", () => {
  test("a v4 segue no histórico; o esquema atual é o 9 (descanso mínimo do treino)", () => {
    assert.equal(LATEST_VERSION, 9);
  });

  test("backup da Fase 1 (v3) é convertido: plano vira a dieta ativa, medidas e macros opcionais passam a existir", async () => {
    // Registros exatamente como a v3 gravava (sem dietas, sem medidas, com "usado por último" no alimento).
    const at = T0.toISOString();
    const foodV3 = { id: "f1", name: "Arroz cozido", searchKey: "arroz cozido", unit: "g", referenceAmount: 100, per: { kcal: 128, protein: 2.5, carbs: 28.1, fat: 0.2 }, notes: "", archived: false, createdAt: at, updatedAt: at, lastUsedAt: at };
    const mealV3 = { id: "m1", name: "Almoço", time: "12:30", weekdays: [1, 3, 5], items: [{ id: "i1", foodId: "f1", amount: 150 }], createdAt: at, updatedAt: at };
    const snap = { foodId: "f1", name: "Arroz cozido", unit: "g", referenceAmount: 100, per: { kcal: 128, protein: 2.5, carbs: 28.1, fat: 0.2 }, amount: 150 };
    const dayV3 = { id: "r1", dayKey: "2026-11-30", planMealId: "m1", name: "Almoço", time: "12:30", status: "consumida", planned: [snap], items: [{ ...snap, id: "i1", eaten: true }], customized: false, statusAt: at, createdAt: at, updatedAt: at };
    const file = await createBackupFile({
      data: { settings: [defaultSettings(T0)], foods: [foodV3], mealPlan: [mealV3], dayMeals: [dayV3], nutritionGoals: [], nutritionDays: [{ dayKey: "2026-11-30", closedAt: at }] },
      schemaVersion: 3,
      appVersion: "0.2.0",
      now: T0,
    });
    const read = await readBackupFile(JSON.stringify(file));
    assert.ok(read.ok, read.ok ? "" : (read.problem.detail ?? read.problem.message));
    if (!read.ok) return;
    const d = read.backup.data;
    assert.deepEqual(d.diets, [{ id: "dieta-inicial", name: "Minha dieta", createdAt: at, updatedAt: at }]);
    assert.deepEqual(d.nutritionPrefs, [{ id: "prefs", activeDietId: "dieta-inicial", updatedAt: at }]);
    // Lido hoje, o backup passa por todas as versões: a v7 acrescenta trocas e opções vazias.
    assert.deepEqual((d.mealPlan as Array<{ dietId: string; weekdays: number[]; items: unknown[] }>)[0], {
      ...mealV3,
      dietId: "dieta-inicial",
      items: [{ id: "i1", foodId: "f1", amount: 150, portion: null, review: false, alternatives: [] }],
      options: [],
    });
    assert.deepEqual(d.foods, [{ id: "f1", name: "Arroz cozido", searchKey: "arroz cozido", unit: "g", referenceAmount: 100, per: foodV3.per, notes: "", archived: false, createdAt: at, updatedAt: at, portions: [] }]);
    assert.deepEqual(d.foodPrefs, [{ foodId: "f1", lastUsedAt: at, useCount: 1, portions: [] }]);
    assert.equal((d.dayMeals as DayMeal[])[0]!.items[0]!.portion, null);
    // Item de refeição da dieta: a origem (slot) é o próprio id, para as trocas funcionarem no dia.
    assert.equal((d.dayMeals as DayMeal[])[0]!.items[0]!.slot, "i1");
    assert.deepEqual(d.nutritionDays, [{ dayKey: "2026-11-30", closedAt: at, dietId: null }]);
  });

  test("sem plano na v3, nenhuma dieta é inventada", () => {
    const v4 = MIGRATIONS.find((m) => m.version === 4)!;
    const out = v4.upgradeBackupData({ settings: [], foods: [], mealPlan: [], dayMeals: [], nutritionGoals: [], nutritionDays: [] });
    assert.deepEqual(out.diets, []);
    assert.deepEqual(out.nutritionPrefs, []);
  });

  test("backup v4 recusa refeição de dieta inexistente e alimento desconhecido; aceita alimento do catálogo", async () => {
    const diet = createDiet("Minha dieta", "d1", T0);
    const ok = meal("Almoço", "12:30", [[arroz, 100]], undefined, "d1");
    const catalogItem = { ...ok, id: "m2", items: [{ id: "c1", foodId: "taco:3", amount: 150, portion: null }] };
    const base = { settings: [defaultSettings(T0)], foods: [arroz], foodPrefs: [], diets: [diet], mealPlan: [ok, catalogItem], dayMeals: [], nutritionGoals: [], nutritionPrefs: [], nutritionDays: [] };
    const read = async (data: Record<string, unknown[]>) => readBackupFile(JSON.stringify(await createBackupFile({ data, schemaVersion: 4, appVersion: "0.3.0", now: T0 })));
    assert.ok((await read(base)).ok);
    const noDiet = await read({ ...base, diets: [] });
    assert.ok(!noDiet.ok && /dieta que não está no backup/.test(noDiet.problem.detail ?? ""));
    const unknown = await read({ ...base, mealPlan: [{ ...ok, items: [{ id: "z", foodId: "taco:99999", amount: 10, portion: null }] }] });
    assert.ok(!unknown.ok && /alimento que não está no backup/.test(unknown.problem.detail ?? ""));
    void DIET;
    void food;
  });
});
