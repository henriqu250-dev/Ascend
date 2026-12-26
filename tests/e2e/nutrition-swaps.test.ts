// Dieta pronta e trocas de alimento (13/12/2026), no Chrome real:
// - banco v6 com dieta e registros vira v7 (trocas e opções vazias; itens do dia com a origem);
// - o cartão "Dieta pronta" cria a dieta; no Dia, tocar no pão francês troca por pão integral e "Feito" marca;
// - trocar de novo e voltar ao original volta ao plano; opção da Ceia troca a refeição inteira;
// - no editor da dieta, "Trocas" tira e adiciona trocas com a quantidade equivalente; "a conferir" sai ao mudar a quantidade;
// - backup leva as trocas e as opções.
// Relógio simulado (terça, 01/12/2026, 10:00). Valores vêm da TACO/TBCA embutidas no app.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { readBackupFile } from "../../src/data/backup/backupFile.ts";
import type { PlanMeal } from "../../src/domain/nutrition/types.ts";
import { buildHarness, launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp } from "./support/app.ts";
import { auditLayout } from "./support/layout.ts";
import type { Harness } from "./harness/harness.ts";

type W = { __harness: Harness };

let browser: Browser;
let appServer: StaticServer;
let harnessServer: StaticServer;
let context: BrowserContext;
let page: Page;
let errors: string[];

const TUE_10H = new Date("2026-12-01T10:00:00-03:00");

before(async () => {
  appServer = await startServer(buildApp("nutrition-swaps").dir);
  harnessServer = await startServer(buildHarness());
  browser = await launchBrowser();
  context = await browser.newContext({ ...MOBILE, acceptDownloads: true });
  page = await context.newPage();
  errors = trackErrors(page);
  await page.clock.setFixedTime(TUE_10H);
});

after(async () => {
  await context?.close();
  await browser?.close();
  await appServer?.close();
  await harnessServer?.close();
});

describe("Trocas: banco", () => {
  test("banco v6 com dieta e registros vira v7: trocas e opções vazias; itens do dia ganham a origem (extras não)", async () => {
    const h = await browser.newPage();
    try {
      await h.goto(`${harnessServer.url}/index.html`);
      await h.waitForSelector("body[data-ready=true]", { state: "attached" });
      const r = await h.evaluate(async () => {
        const x = (window as unknown as W).__harness;
        const at = "2026-12-01T10:00:00.000Z";
        const snap = { foodId: "taco:3", name: "Arroz, tipo 1, cozido", unit: "g", referenceAmount: 100, per: { kcal: 128, protein: 2.5, carbs: 28.1, fat: 0.2 }, amount: 85, portion: null };
        const v6 = await x.openDatabase({ name: "t-v6-v7", migrations: x.MIGRATIONS.slice(0, 6) });
        await v6.transaction(["diets", "mealPlan", "dayMeals"], "readwrite", async (tx) => {
          await x.requestToPromise(tx.objectStore("diets").put({ id: "d1", name: "Minha dieta", createdAt: at, updatedAt: at }));
          await x.requestToPromise(tx.objectStore("mealPlan").put({ id: "m1", dietId: "d1", name: "Almoço", time: "12:00", weekdays: [2], items: [{ id: "i1", foodId: "taco:3", amount: 85, portion: null }], createdAt: at, updatedAt: at }));
          const day = (id: string, planMealId: string | null) => ({ id, dayKey: "2026-11-30", planMealId, name: "Almoço", time: "12:00", status: "consumida", planned: planMealId ? [snap] : [], items: [{ ...snap, id: "i1", eaten: true }], customized: false, statusAt: at, createdAt: at, updatedAt: at });
          await x.requestToPromise(tx.objectStore("dayMeals").put(day("r1", "m1")));
          await x.requestToPromise(tx.objectStore("dayMeals").put(day("r2", null)));
        });
        v6.close();
        // Até a v7 (a migração deste teste); a v8 (aviso do treino) tem o teste dela em training-reminder.test.ts.
        const v7 = await x.openDatabase({ name: "t-v6-v7", migrations: x.MIGRATIONS.slice(0, 7) });
        const repo = x.createNutritionRepository(v7);
        const all = await repo.loadAll();
        const records = await repo.dayRecords("2026-11-30");
        const schema = await x.readSchemaInfo(v7);
        v7.close();
        return { version: v7.version, plan: all.plan, slots: records.map((d) => [d.id, d.items.map((i) => i.slot)]).sort(), history: schema?.history.map((s) => [s.from, s.to]) };
      });
      assert.equal(r.version, 7);
      assert.deepEqual(r.history, [[0, 6], [6, 7]]);
      assert.deepEqual((r.plan as PlanMeal[]).map((m) => [m.items.map((i) => [i.id, i.review, i.alternatives]), m.options]), [[[["i1", false, []]], []]]);
      assert.deepEqual(r.slots, [["r1", ["i1"]], ["r2", [null]]]);
    } finally {
      await h.close();
    }
  });
});

async function go(hash: string) {
  await sheetsSettled();
  await page.goto(`${appServer.url}/${hash}`);
  await page.waitForSelector('[data-route="alimentacao"] .nutrition__section');
}

/** Uma folha fechada ainda tira a sua entrada do histórico um instante depois: espera antes de navegar ou abrir outra. */
const sheetsSettled = () =>
  page.waitForFunction(() => !(history.state && (history.state as Record<string, unknown>).ascendSheet) || document.querySelector("dialog[open]") !== null);

const dialog = (name: string) => page.getByRole("dialog", { name, exact: true });
const text = async (l: Locator) => (await l.innerText()).replace(/\s+/g, " ").trim();
const mealRow = (name: string) => page.locator(".meal-row", { has: page.locator(".meal-row__name", { hasText: new RegExp(`^${name}$`) }) });
const itemNames = (scope: Locator) => scope.locator(".items__name").allInnerTexts().then((l) => l.map((s) => s.trim()));

async function openMeal(name: string): Promise<Locator> {
  await sheetsSettled();
  await mealRow(name).locator(".meal-row__main").click();
  const d = dialog(name);
  await d.waitFor();
  return d;
}

describe("Dieta pronta e trocas no app", () => {
  test("o cartão 'Dieta pronta' cria a dieta com as 6 refeições e some depois", async () => {
    await page.goto(`${appServer.url}/#/alimentacao/dietas`);
    await page.waitForSelector('[data-route="alimentacao"] .nutrition__section[data-section="dietas"]');
    const card = page.getByRole("region", { name: "Dieta pronta: Hipertrofia e alimentação equilibrada" });
    await card.waitFor();
    assert.match(await text(card), /Café da manhã 07:00, Lanche da manhã 09:30, Almoço 12:00, Lanche da tarde \/ pré-treino 15:00, Jantar \/ pós-treino 18:00, Ceia 21:00/);
    await card.getByRole("button", { name: "Adicionar às minhas dietas" }).click();
    await page.getByText('"Hipertrofia e alimentação equilibrada" está nas suas dietas.').waitFor();
    await page.locator(".diet-head__name", { hasText: "Hipertrofia e alimentação equilibrada" }).waitFor();
    // Primeira dieta: vira a ativa, como "Nova dieta".
    assert.match(await text(page.locator(".diet-head")), /Dieta ativa/);
    await go("#/alimentacao/dietas");
    await page.locator(".glist__title", { hasText: "Hipertrofia e alimentação equilibrada" }).waitFor();
    assert.equal(await card.count(), 0, "o cartão some quando a dieta já existe");
  });

  test("a versão de férias tem cartão próprio, vira outra dieta e não troca a ativa", async () => {
    const card = page.getByRole("region", { name: "Dieta pronta: Dieta de férias — Hipertrofia" });
    await card.waitFor();
    assert.match(await text(card), /Café da manhã 08:00, Lanche da manhã 10:30, Almoço 12:30, Pré-treino 14:30, Jantar \/ pós-treino 17:30, Ceia 21:00/);
    assert.match(await text(card), /opções da refeição inteira \(Café da manhã, Lanche da manhã, Pré-treino, Jantar \/ pós-treino, Ceia\)/);
    await card.getByRole("button", { name: "Adicionar às minhas dietas" }).click();
    await page.getByText('"Dieta de férias — Hipertrofia" está nas suas dietas.').waitFor();
    await page.locator(".diet-head__name", { hasText: "Dieta de férias — Hipertrofia" }).waitFor();
    // Já existe uma ativa: a de férias espera você escolher.
    assert.equal(await page.getByRole("button", { name: "Usar como dieta ativa" }).count(), 1);
    await go("#/alimentacao/dietas");
    assert.deepEqual(await page.locator(".glist__title").allInnerTexts(), ["Hipertrofia e alimentação equilibrada", "Dieta de férias — Hipertrofia"]);
    assert.deepEqual(await page.locator(".diet-template").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))), ["Dieta pronta: Dieta em busca do shape", "Dieta pronta: 2027"], "faltam a de 15/12 e a 2027");
  });

  test("'Dieta em busca do shape' (15/12/2026): cartão próprio com os horários do texto; vira a terceira dieta", async () => {
    const card = page.getByRole("region", { name: "Dieta pronta: Dieta em busca do shape" });
    await card.waitFor();
    assert.match(await text(card), /Café da manhã 07:30, Almoço 12:00, Pré-treino 13:00, Pós-treino 16:00, Jantar 20:00, Ceia \(opcional\) 21:30/);
    assert.match(await text(card), /opções da refeição inteira \(Pré-treino, Pós-treino, Ceia \(opcional\)\)/);
    await card.getByRole("button", { name: "Adicionar às minhas dietas" }).click();
    await page.getByText('"Dieta em busca do shape" está nas suas dietas.').waitFor();
    await page.locator(".diet-head__name", { hasText: "Dieta em busca do shape" }).waitFor();
    assert.equal(await page.getByRole("button", { name: "Usar como dieta ativa" }).count(), 1, "a ativa continua a escolar");
    await go("#/alimentacao/dietas");
    assert.deepEqual(await page.locator(".glist__title").allInnerTexts(), ["Hipertrofia e alimentação equilibrada", "Dieta de férias — Hipertrofia", "Dieta em busca do shape"]);
    assert.deepEqual(await page.locator(".diet-template").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))), ["Dieta pronta: 2027"]);
  });

  test("'2027' (26/12/2026): entra pelo cartão, não troca a ativa, e no Dia mostra as quatro refeições e as opções", async () => {
    const card = page.getByRole("region", { name: "Dieta pronta: 2027" });
    assert.match(await text(card), /Café da manhã 06:30, Almoço 11:30, Pós-treino 15:30, Jantar 19:30/);
    if (process.env.DIETA_SHOTS) await card.screenshot({ path: `${process.env.DIETA_SHOTS}/1-cartao.png` });
    await card.getByRole("button", { name: "Adicionar às minhas dietas" }).click();
    await page.getByText('"2027" está nas suas dietas.').waitFor();
    await page.locator(".diet-head__name", { hasText: "2027" }).waitFor();
    if (process.env.DIETA_SHOTS) await page.screenshot({ path: `${process.env.DIETA_SHOTS}/2-dieta.png`, fullPage: true });
    // Ativa por um momento, confere o Dia, e volta para a escolar, que os testes seguintes usam.
    await page.getByRole("button", { name: "Usar como dieta ativa" }).click();
    await page.locator(".diet-head").getByText("Dieta ativa").waitFor();
    await go("#/alimentacao");
    await mealRow("Pós-treino").waitFor();
    assert.deepEqual(await page.locator(".meal-row__name").allInnerTexts(), ["Café da manhã", "Almoço", "Pós-treino", "Jantar"]);
    if (process.env.DIETA_SHOTS) await page.screenshot({ path: `${process.env.DIETA_SHOTS}/3-dia.png`, fullPage: true });
    const sheet = await openMeal("Almoço");
    assert.doesNotMatch(await text(sheet), /a conferir/);
    for (const o of ["Principal", "Arroz, feijão e carne bovina", "Arroz, feijão e carne moída", "Aipim com carne bovina", "Purê de batata com frango", "Arroz, feijão e omelete", "Macarrão com carne moída"]) assert.equal(await sheet.getByText(o, { exact: true }).count(), 1, o);
    if (process.env.DIETA_SHOTS) await page.screenshot({ path: `${process.env.DIETA_SHOTS}/4-almoco.png` });
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden" });
    await go("#/alimentacao/dietas");
    await page.locator(".glist__title", { hasText: "Hipertrofia e alimentação equilibrada" }).click();
    await page.getByRole("button", { name: "Usar como dieta ativa" }).click();
    await page.locator(".diet-head").getByText("Dieta ativa").waitFor();
    await go("#/alimentacao/dietas");
    assert.equal(await page.locator(".glist__title").count(), 4);
    assert.equal(await page.locator(".diet-template").count(), 0, "as quatro já estão nas dietas");
  });

  test("a 2027 adicionada antes das porções: 'Atualizar porções' troca as quantidades no lugar, e o que já foi marcado hoje continua", async () => {
    const read = <T,>(store: string) => page.evaluate((name) => new Promise<unknown>((ok) => {
      const open = indexedDB.open("ascend");
      open.onsuccess = () => { const q = open.result.transaction(name).objectStore(name).getAll(); q.onsuccess = () => { open.result.close(); ok(q.result); }; };
    }), store) as Promise<T[]>;
    const write = (rows: Record<string, unknown[]>) => page.evaluate((all) => new Promise<void>((ok, no) => {
      const open = indexedDB.open("ascend");
      open.onsuccess = () => {
        const t = open.result.transaction(Object.keys(all), "readwrite");
        for (const [name, list] of Object.entries(all)) for (const row of list) t.objectStore(name).put(row);
        t.oncomplete = () => { open.result.close(); ok(); };
        t.onerror = () => no(t.error);
      };
    }), rows);
    // Volta a dieta gravada para como a versão anterior a deixava: quantidades provisórias, a conferir, sem azeite.
    const diet = (await read<{ id: string; name: string }>("diets")).find((d) => d.name === "2027")!;
    const oldMeals = (await read<PlanMeal>("mealPlan")).filter((m) => m.dietId === diet.id).map((m) => ({ ...m, items: m.items.slice(0, 3).map((x) => ({ ...x, amount: 30, portion: null, review: true })) }));
    const [prefs] = await read<object>("nutritionPrefs");
    await write({ diets: [{ ...diet, updatedAt: "2026-12-01T12:00:00.000Z" }], mealPlan: oldMeals, nutritionPrefs: [{ ...prefs, activeDietId: diet.id }] });
    const breakfast = async () => (await read<{ name: string; status: string; planMealId: string }>("dayMeals")).filter((m) => m.planMealId === oldMeals.find((x) => x.name === "Café da manhã")!.id);
    await page.reload();
    await go("#/alimentacao");
    await mealRow("Almoço").waitFor();
    await mealRow("Café da manhã").getByRole("button", { name: "Marcar Café da manhã como consumida" }).click();
    await mealRow("Café da manhã").getByRole("button", { name: "Desmarcar Café da manhã" }).waitFor();
    const kept = await breakfast();
    assert.deepEqual(kept.map((m) => m.status), ["consumida"]);

    await go("#/alimentacao/dietas");
    const card = page.getByRole("region", { name: "Porções novas: 2027" });
    await card.waitFor();
    if (process.env.DIETA_SHOTS) await card.screenshot({ path: `${process.env.DIETA_SHOTS}/5-atualizar.png` });
    await card.getByRole("button", { name: "Atualizar porções" }).click();
    await page.getByText('"2027" está com as porções novas.').waitFor();
    if (process.env.DIETA_SHOTS) await page.screenshot({ path: `${process.env.DIETA_SHOTS}/6-dieta-nova.png`, fullPage: true });
    await go("#/alimentacao");
    await mealRow("Almoço").waitFor();
    assert.deepEqual(await page.locator(".meal-row__name").allInnerTexts(), ["Café da manhã", "Almoço", "Pós-treino", "Jantar"], "nenhuma refeição em dobro");
    assert.deepEqual(await breakfast(), kept, "o café já marcado não muda");
    const sheet = await openMeal("Almoço");
    assert.deepEqual(await itemNames(sheet), ["Arroz, tipo 1, cozido", "Feijão, carioca, cozido", "Frango, peito, sem pele, grelhado", "Azeite, de oliva, extra virgem"]);
    assert.match(await text(sheet), /592 kcal/);
    if (process.env.DIETA_SHOTS) await page.screenshot({ path: `${process.env.DIETA_SHOTS}/7-almoco.png` });
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden" });
    await go("#/alimentacao/dietas");
    await page.locator(".glist__title", { hasText: "2027" }).waitFor();
    assert.equal(await page.locator(".diet-template").count(), 0, "o cartão não volta");
    // Desfaz a marcação e devolve a escolar como ativa, para os testes seguintes.
    await go("#/alimentacao");
    await mealRow("Café da manhã").getByRole("button", { name: "Desmarcar Café da manhã" }).click();
    await mealRow("Café da manhã").getByRole("button", { name: "Marcar Café da manhã como consumida" }).waitFor();
    await go("#/alimentacao/dietas");
    await page.locator(".glist__title", { hasText: "Hipertrofia e alimentação equilibrada" }).click();
    await page.getByRole("button", { name: "Usar como dieta ativa" }).click();
    await page.locator(".diet-head").getByText("Dieta ativa").waitFor();
  });

  test("no Dia, tocar no pão francês mostra as trocas; pão integral entra no lugar e 'Feito' marca o Café da manhã", async () => {
    await go("#/alimentacao");
    const sheet = await openMeal("Café da manhã");
    assert.deepEqual(await itemNames(sheet), ["Pão, trigo, francês", "Ovo, de galinha, inteiro, cozido/10minutos", "Leite, vaca, integral, fluído, UHT", "Mamão, Formosa, cru"]);
    // O que o texto não trouxe aparece "a conferir".
    assert.match(await text(sheet.locator(".items__row").nth(1)), /a conferir/);

    await sheet.getByRole("button", { name: "Trocar Pão, trigo, francês" }).click();
    const swap = dialog("Trocar Pão, trigo, francês");
    await swap.waitFor();
    const choices = swap.getByRole("list", { name: "Trocas de Pão, trigo, francês" }).getByRole("button");
    assert.deepEqual((await choices.allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim()), [
      "Pão, trigo, francês (da dieta) 1 × unidade média (50 g) ≈ 150 kcal, P 4 g, C 29,3 g, G 1,6 g",
      "Pão, trigo, forma, integral 2 × fatia média (50 g) ≈ 127 kcal, P 4,7 g, C 25 g, G 1,9 g. Proteína +1 g",
    ]);
    assert.equal(await choices.first().getAttribute("aria-current"), "true", "o da dieta está em uso");
    await choices.nth(1).click();
    await swap.waitFor({ state: "hidden" });

    assert.deepEqual((await itemNames(sheet)).slice(0, 2), ["Pão, trigo, forma, integral", "Ovo, de galinha, inteiro, cozido/10minutos"], "mesma posição");
    assert.match(await text(sheet.locator(".items__row").first()), /troca de Pão, trigo, francês/);
    await sheet.getByRole("button", { name: "Feito" }).click();
    await page.getByText("Feito: Café da manhã.").waitFor();
    await sheet.waitFor({ state: "hidden" });

    // A lista relê o dia do banco depois que a folha fecha: espera a linha mudar antes de ler.
    const row = mealRow("Café da manhã");
    await row.getByRole("button", { name: "Desmarcar Café da manhã" }).waitFor();
    assert.equal(await row.getByRole("button", { name: "Desmarcar Café da manhã" }).getAttribute("aria-pressed"), "true");
    assert.match(await text(row), /Consumida 4 itens, ≈ 448 kcal Ajustada no dia/);
  });

  test("trocar de novo e voltar ao da dieta: a refeição volta a ser igual ao plano", async () => {
    const sheet = await openMeal("Café da manhã");
    await sheet.getByRole("button", { name: "Trocar Pão, trigo, forma, integral" }).click();
    const swap = dialog("Trocar Pão, trigo, francês");
    await swap.getByRole("button", { name: /^Pão, trigo, francês \(da dieta\)/ }).click();
    await swap.waitFor({ state: "hidden" });
    assert.equal((await itemNames(sheet))[0], "Pão, trigo, francês");
    assert.doesNotMatch(await text(sheet.locator(".items__row").first()), /troca de/);
    // Já consumida: o botão principal volta a ser "Salvar refeição".
    assert.equal(await sheet.getByRole("button", { name: "Feito" }).count(), 0);
    await sheet.getByRole("button", { name: "Salvar refeição" }).click();
    await sheet.waitFor({ state: "hidden" });
    await mealRow("Café da manhã").filter({ hasNotText: "Ajustada no dia" }).waitFor();
    assert.match(await text(mealRow("Café da manhã")), /Consumida 4 itens, ≈ 471 kcal$/);
  });

  test("Ceia: a opção da refeição inteira troca todos os alimentos", async () => {
    const sheet = await openMeal("Ceia");
    const options = sheet.getByRole("list", { name: "Opção da refeição" }).getByRole("button");
    assert.deepEqual(
      (await options.allInnerTexts()).map((t) => t.split("\n")[0]!.trim()),
      ["Principal", "Iogurte natural com fruta", "Sanduíche de queijo", "Vitamina de banana com leite", "Pão com ovos"],
    );
    assert.equal(await options.first().getAttribute("aria-current"), "true");
    await sheet.getByRole("button", { name: /^Vitamina de banana com leite/ }).click();
    assert.deepEqual(await itemNames(sheet), ["Leite, vaca, integral, fluído, UHT", "Banana, nanica, crua"]);
    assert.equal(await options.nth(3).getAttribute("aria-current"), "true");
    await sheet.getByRole("button", { name: "Feito" }).click();
    await sheet.waitFor({ state: "hidden" });
    await mealRow("Ceia").getByRole("button", { name: "Desmarcar Ceia" }).waitFor();
    // 200 g de leite (130 kcal) + 1 banana (46 kcal).
    assert.match(await text(mealRow("Ceia")), /Consumida 2 itens, ≈ 176 kcal Ajustada no dia/);
  });

  test("editor da dieta: 'Trocas' tira e adiciona trocas com a quantidade equivalente; 'a conferir' sai ao mudar a quantidade", async () => {
    await go("#/alimentacao/dietas");
    await page.getByRole("link", { name: /^Hipertrofia e alimentação equilibrada/ }).click();
    await page.getByRole("button", { name: /^Almoço/ }).click();
    const editor = dialog("Editar refeição");
    await editor.waitFor();
    const rice = editor.locator(".items__row").first();
    assert.match(await text(rice), /^Arroz, tipo 1, cozido a conferir/);

    await editor.getByRole("button", { name: "Trocas (3) de Arroz, tipo 1, cozido" }).click();
    const alts = dialog("Trocas de Arroz, tipo 1, cozido");
    await alts.waitFor();
    const titles = () => alts.locator(".alternatives__title").allInnerTexts();
    assert.deepEqual(await titles(), ["Macarrão, trigo refinado, cozido, sem óleo, sem sal", "Batata, inglesa, cozida", "Mandioca, cozida"]);
    await alts.getByRole("button", { name: "Tirar a troca Mandioca, cozida" }).click();
    assert.deepEqual(await titles(), ["Macarrão, trigo refinado, cozido, sem óleo, sem sal", "Batata, inglesa, cozida"]);

    await alts.getByRole("button", { name: "Adicionar troca" }).click();
    const picker = dialog("Adicionar troca");
    await picker.getByLabel("Buscar alimento").fill("cuscuz milho");
    await picker.getByRole("button", { name: /^Cuscuz, de milho, cozido com sal/ }).click();
    // 1 escumadeira de arroz (85 g = 108,8 kcal) ≈ 96 g de cuscuz → 95 g.
    const chosen = dialog("Cuscuz, de milho, cozido com sal");
    assert.equal(await chosen.getByLabel("Quantidade", { exact: true }).inputValue(), "95");
    await chosen.getByRole("button", { name: "Adicionar troca" }).click();
    await alts.waitFor();
    assert.deepEqual(await titles(), ["Macarrão, trigo refinado, cozido, sem óleo, sem sal", "Batata, inglesa, cozida", "Cuscuz, de milho, cozido com sal"]);
    await alts.getByRole("button", { name: "Pronto" }).click();
    await alts.waitFor({ state: "hidden" });

    await editor.getByLabel("Quantidade de Arroz, tipo 1, cozido").fill("2");
    assert.doesNotMatch(await text(rice), /a conferir/);
    await editor.getByRole("button", { name: "Salvar refeição" }).click();
    await page.getByText("Refeição atualizada.").waitFor();
    await editor.waitFor({ state: "hidden" });

    // Guardado: reabre com 3 trocas e sem "a conferir" no arroz; no Dia, a troca nova aparece.
    await sheetsSettled();
    await page.getByRole("button", { name: /^Almoço/ }).click();
    await editor.waitFor();
    assert.equal(await editor.getByRole("button", { name: "Trocas (3) de Arroz, tipo 1, cozido" }).count(), 1);
    assert.doesNotMatch(await text(editor.locator(".items__row").first()), /a conferir/);
    await page.keyboard.press("Escape");
    await editor.waitFor({ state: "hidden" });

    await go("#/alimentacao");
    const lunch = await openMeal("Almoço");
    await lunch.getByRole("button", { name: "Trocar Arroz, tipo 1, cozido" }).click();
    const swap = dialog("Trocar Arroz, tipo 1, cozido");
    assert.equal(await swap.getByRole("button", { name: /^Cuscuz, de milho, cozido com sal 95 g/ }).count(), 1);
    await swap.getByRole("button", { name: "Cancelar" }).click();
    await swap.waitFor({ state: "hidden" });
    await page.keyboard.press("Escape");
    await lunch.waitFor({ state: "hidden" });
  });

  test("backup leva as trocas e as opções da refeição", async () => {
    await sheetsSettled();
    await page.goto(`${appServer.url}/#/ajustes`);
    await page.waitForSelector('[data-route="ajustes"]');
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar backup" }).click()]);
    const read = await readBackupFile(readFileSync(await download.path(), "utf8"));
    assert.ok(read.ok, read.ok ? "" : (read.problem.detail ?? read.problem.message));
    if (!read.ok) return;
    assert.equal(read.backup.schemaVersion, 14);
    // As quatro dietas prontas estão no backup; as conferências abaixo são da escolar.
    const diets = read.backup.data.diets as Array<{ id: string; name: string }>;
    assert.deepEqual(diets.map((d) => d.name).sort(), ["2027", "Dieta de férias — Hipertrofia", "Dieta em busca do shape", "Hipertrofia e alimentação equilibrada"]);
    const school = diets.find((d) => d.name === "Hipertrofia e alimentação equilibrada")!.id;
    const all = read.backup.data.mealPlan as PlanMeal[];
    assert.equal(all.length, 22, "6 refeições em cada uma das três primeiras e 4 na 2027");
    const plan = all.filter((m) => m.dietId === school);
    assert.equal(plan.length, 6);
    const ceia = plan.find((m) => m.name === "Ceia")!;
    assert.equal(ceia.options.length, 4);
    const almoco = plan.find((m) => m.name === "Almoço")!;
    assert.equal(almoco.items[0]!.alternatives.length, 3);
    assert.equal(almoco.items[0]!.review, false);
  });

  test("no menor celular (360 px): nada transborda, alvos de toque com 40 px e nenhum erro", async () => {
    await page.setViewportSize({ width: 360, height: 800 });
    // Folhas abertas: medem o que está nelas (trocas, opções, "Trocas (N)").
    const measure = () =>
      page.evaluate(() => {
        const d = Array.from(document.querySelectorAll<HTMLDialogElement>("dialog[open]")).pop()!;
        const small = Array.from(d.querySelectorAll<HTMLElement>(".option-list__item, .items__alts, .items__info"))
          .filter((el) => el.getBoundingClientRect().height < 40)
          .map((el) => (el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 30));
        return { overflow: d.scrollWidth - d.clientWidth, small };
      });

    await go("#/alimentacao");
    const a = await auditLayout(page);
    assert.ok(a.overflowX <= 0, `Dia transborda ${a.overflowX}px`);
    assert.deepEqual(a.smallTargets, []);
    const sheet = await openMeal("Ceia");
    assert.deepEqual(await measure(), { overflow: 0, small: [] }, "Ceia com as opções");
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden" });
    const breakfast = await openMeal("Café da manhã");
    await breakfast.getByRole("button", { name: "Trocar Pão, trigo, francês" }).click();
    await dialog("Trocar Pão, trigo, francês").waitFor();
    assert.deepEqual(await measure(), { overflow: 0, small: [] }, "trocas do pão");
    await page.keyboard.press("Escape");
    await page.keyboard.press("Escape");
    await breakfast.waitFor({ state: "hidden" });

    await go("#/alimentacao/dietas");
    await page.getByRole("link", { name: /^Hipertrofia e alimentação equilibrada/ }).click();
    const b = await auditLayout(page);
    assert.ok(b.overflowX <= 0, `dieta transborda ${b.overflowX}px`);
    await page.getByRole("button", { name: /^Café da manhã/ }).click();
    await dialog("Editar refeição").waitFor();
    assert.deepEqual(await measure(), { overflow: 0, small: [] }, "editor com 'Trocas (N)'");
    await page.keyboard.press("Escape");
    assert.deepEqual(errors, []);
  });
});
