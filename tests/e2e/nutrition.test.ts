// Alimentação no app real: catálogo, alimentos próprios, dietas salvas, dia, painel, backup, offline e Android.
// Relógio simulado (terça, 01/12/2026, 10:00). Valores esperados vêm da TACO/TBCA embutidas no app.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { readBackupFile } from "../../src/data/backup/backupFile.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, waitForServiceWorkerControl } from "./support/app.ts";
import { auditLayout } from "./support/layout.ts";

let browser: Browser;
let server: StaticServer;
let context: BrowserContext;
let page: Page;
let errors: string[];

const TUE_10H = new Date("2026-12-01T10:00:00-03:00");
const WED_0230 = new Date("2026-12-02T02:30:00-03:00");

before(async () => {
  server = await startServer(buildApp("nutrition").dir);
  browser = await launchBrowser();
  context = await browser.newContext({ ...MOBILE, acceptDownloads: true });
  page = await context.newPage();
  errors = trackErrors(page);
  await page.clock.setFixedTime(TUE_10H);
});

after(async () => {
  await context?.close();
  await browser?.close();
  await server?.close();
});

/**
 * Abre uma tela da Alimentação e espera o app mostrá-la.
 * - Uma folha fechada há pouco ainda tira a sua entrada do histórico (history.back adiado). Navegar antes disso deixava
 *   a volta chegar depois e mostrar a tela de baixo: era a falha às vezes do teste offline, que recarregava em Alimentos.
 * - Trocar só o hash é navegação no mesmo documento: o goto volta na hora, com a tela anterior ainda montada
 *   (o seletor abaixo casa com ela). Então espera o hashchange; o React desenha nele mesmo (useSyncExternalStore).
 */
async function go(hash: string) {
  await page.waitForFunction(
    () => !(history.state && (history.state as Record<string, unknown>).ascendSheet) || document.querySelector("dialog[open]") !== null,
  );
  const target = new URL(`${server.url}/${hash}`).href;
  const sameDocument = await page.evaluate((t) => location.href !== t && location.href.split("#")[0] === t.split("#")[0], target);
  if (sameDocument) {
    await page.evaluate(() => {
      (window as unknown as { __goHash: Promise<void> }).__goHash = new Promise((resolve) =>
        addEventListener("hashchange", () => setTimeout(resolve, 0), { once: true }),
      );
    });
  }
  await page.goto(target);
  if (sameDocument) await page.evaluate(() => (window as unknown as { __goHash: Promise<void> }).__goHash);
  await page.waitForSelector('[data-route="alimentacao"] .nutrition__section');
}

const dialog = (name: string) => page.getByRole("dialog", { name, exact: true });
/** Texto como aparece na tela (com espaços entre blocos). */
const text = async (l: Locator) => (await l.innerText()).replace(/\s+/g, " ").trim();
const summaryKcal = () => text(page.locator(".nutri-summary__kcal").first());

/** Adicionar alimento: buscar, escolher, quantidade (medida ou gramas) e confirmar. Devolve o valor calculado mostrado antes de confirmar. */
async function addFood(scope: Locator, search: string, name: RegExp, how: { measure?: string; count?: string; grams?: string } = {}) {
  await scope.getByRole("button", { name: "Adicionar alimento" }).click();
  const picker = dialog("Adicionar alimento");
  await picker.getByLabel("Buscar alimento").fill(search);
  await picker.getByRole("button", { name }).first().click();
  const sheet = page.getByRole("dialog").filter({ has: page.locator(".amount") });
  if (how.grams) {
    if ((await sheet.getByRole("button", { name: "gramas", exact: true }).count()) > 0) await sheet.getByRole("button", { name: "gramas", exact: true }).click();
    await sheet.getByLabel("Quantidade", { exact: true }).fill(how.grams);
  }
  if (how.measure) await sheet.getByRole("button", { name: new RegExp(`^${how.measure} \\(`) }).click();
  if (how.count) await sheet.getByRole("button", { name: `${how.count}×`, exact: true }).click();
  const shown = await text(sheet.locator(".amount__kcal"));
  await sheet.getByRole("button", { name: "Adicionar", exact: true }).click();
  await sheet.waitFor({ state: "hidden" });
  return shown;
}

describe("Catálogo e alimentos próprios", () => {
  test("começa sem dieta nem refeição; o catálogo já vem com os alimentos da TACO e da TBCA", async () => {
    await go("#/alimentacao");
    assert.ok(await page.getByRole("heading", { name: "Monte sua dieta" }).isVisible());
    await go("#/alimentacao/dietas");
    assert.ok(await page.getByRole("heading", { name: "Monte sua dieta" }).isVisible());
    await go("#/alimentacao/alimentos");
    assert.ok(await page.getByText("Todos (597)").isVisible());
    assert.ok(await page.getByText("Seus (0)").isVisible());
  });

  test("busca sem acento mostra o valor por 100 g, a fonte e a medida caseira documentada", async () => {
    await page.getByLabel("Buscar alimento").fill("pao frances");
    const first = page.locator(".glist__row").first();
    assert.match(await text(first), /^Pão, trigo, francês TACO 100 g: 300 kcal, P 8 g, C 58,6 g, G 3,1 g/);
    await first.click();
    const d = dialog("Pão, trigo, francês");
    assert.match(await text(d), /TACO 4ª ed\. \(NEPA\/UNICAMP\), alimento nº 53/);
    assert.match(await text(d), /unidade média: 50 g/);
    assert.match(await text(d), /TBCA BRC0002A/);
    await d.getByRole("button", { name: "Fechar" }).click();
    await d.waitFor({ state: "hidden" });
  });

  test("alimento próprio: só calorias basta; erros explicados; medida própria; aparece na busca", async () => {
    await page.getByLabel("Buscar alimento").fill("");
    await page.getByRole("button", { name: "Novo alimento" }).click();
    const d = dialog("Novo alimento");
    assert.equal(await d.getByLabel("Porção de referência").inputValue(), "100", "referência padrão de 100 g");
    await d.getByRole("button", { name: "Cadastrar alimento" }).click();
    assert.ok(await d.getByText("Dê um nome ao alimento.").isVisible());
    assert.ok(await d.getByText("Informe um valor.").isVisible());
    await d.getByLabel("Nome", { exact: true }).fill("Granola da casa");
    await d.getByLabel("Calorias", { exact: true }).fill("420");
    await d.getByRole("button", { name: "Adicionar medida" }).click();
    await d.getByLabel("Medida", { exact: true }).fill("xícara");
    await d.getByLabel("Quanto pesa (g)").fill("40");
    assert.ok(await d.getByText("Não informado: proteínas, carboidratos, gorduras.", { exact: false }).isVisible());
    await d.getByRole("button", { name: "Cadastrar alimento" }).click();
    await d.waitFor({ state: "hidden" });
    await page.getByText("Seus (1)").click();
    assert.match(await text(page.locator(".glist__row").first()), /^Granola da casa Seu alimento 100 g: 420 kcal, P –, C –, G –\. Sem proteínas, carboidratos, gorduras\./);
  });
});

describe("Montar a dieta", () => {
  test("do Dia até a primeira refeição: buscar, escolher, quantidade em medida, valor calculado antes de confirmar", async () => {
    await go("#/alimentacao");
    await page.getByRole("link", { name: "Criar dieta" }).click();
    const nova = dialog("Nova dieta");
    await nova.getByRole("button", { name: "Dia de treino" }).click();
    await nova.getByRole("button", { name: "Criar dieta" }).click();
    const meal = dialog("Nova refeição");
    await meal.waitFor();
    await meal.getByRole("button", { name: "Café da manhã" }).click();
    await meal.getByLabel("Horário", { exact: true }).fill("07:00");
    // 2 pães franceses = 2 × 50 g (TBCA) = 100 g → 300 kcal (TACO).
    assert.equal(await addFood(meal, "pao frances", /^Pão, trigo, francês/, { count: "2" }), "≈ 300 kcal");
    assert.equal(await addFood(meal, "ovo cozido", /^Ovo, de galinha, inteiro, cozido/, { count: "2" }), "≈ 146 kcal");
    assert.equal(await addFood(meal, "granola", /^Granola da casa/), "≈ 168 kcal");
    assert.match(await text(meal.locator(".meal-form__total")), /^Total da refeição ≈ 614 kcal, P ≥ 21,3 g/);
    assert.ok(await meal.getByText("2 × unidade média (100 g)").first().isVisible());
    await meal.getByRole("button", { name: "Criar refeição" }).click();
    await meal.waitFor({ state: "hidden" });
  });

  test("segunda refeição em gramas; cru e cozido não se confundem; total da dieta", async () => {
    await page.getByRole("button", { name: "Nova refeição" }).click();
    const meal = dialog("Nova refeição");
    await meal.getByRole("button", { name: "Almoço" }).click();
    await meal.getByLabel("Horário", { exact: true }).fill("12:30");
    assert.equal(await addFood(meal, "arroz branco", /^Arroz, tipo 1, cozido/, { grams: "150" }), "≈ 192 kcal");
    assert.equal(await addFood(meal, "feijao carioca", /^Feijão, carioca, cozido/, { measure: "concha cheia" }), "≈ 106 kcal");
    assert.equal(await addFood(meal, "frango peito grelhado", /^Frango, peito, sem pele, grelhado/, { grams: "120" }), "≈ 191 kcal");
    await meal.getByRole("button", { name: "Criar refeição" }).click();
    await meal.waitFor({ state: "hidden" });
    // 614 + 192 + 106,4 + 190,8 = 1.103,2
    assert.equal(await summaryKcal(), "≈ 1.103 kcal");
    assert.deepEqual(await page.locator(".glist__title").allTextContents(), ["Café da manhã", "Almoço"]);
  });

  test("editar refeição: mudar quantidade e excluir alimento atualizam os totais na hora e depois de salvar", async () => {
    await page.getByRole("button", { name: /^Almoço/ }).click();
    const d = dialog("Editar refeição");
    await d.getByLabel("Quantidade de Arroz, tipo 1, cozido").fill("200");
    assert.match(await text(d.locator(".meal-form__total")), /^Total da refeição ≈ 553 kcal/);
    await d.getByRole("button", { name: "Remover Feijão, carioca, cozido" }).click();
    assert.match(await text(d.locator(".meal-form__total")), /^Total da refeição ≈ 447 kcal/);
    await d.getByRole("button", { name: "Salvar refeição" }).click();
    await d.waitFor({ state: "hidden" });
    assert.equal(await summaryKcal(), "≈ 1.061 kcal");
  });
});

describe("O dia", () => {
  test("a dieta ativa vale no dia; marcar soma; distribuição por refeição", async () => {
    await go("#/alimentacao");
    assert.match(await text(page.locator(".diet-bar")), /Dieta Dia de treino ativa/);
    assert.equal(await summaryKcal(), "0 kcal");
    assert.match(await text(page.locator(".nutri-summary__ref").first()), /de 1\.061 kcal planejadas/);
    assert.match(await text(page.locator(".distribution")), /Por refeição \(planejado\)/);
    await page.getByRole("button", { name: "Marcar Café da manhã como consumida" }).click();
    await page.getByRole("button", { name: "Desmarcar Café da manhã" }).waitFor();
    assert.equal(await summaryKcal(), "614 kcal");
    assert.match(await text(page.locator(".distribution")), /Por refeição \(consumido\) 07:00 Café da manhã 614 kcal, 100%/);
  });

  test("adicionar alimento numa refeição do dia muda só o dia; macros sem dado aparecem como mínimo", async () => {
    await page.locator(".meal-row__main", { hasText: "Almoço" }).click();
    const d = dialog("Almoço");
    await d.locator("label", { hasText: /^Consumida$/ }).click();
    assert.equal(await addFood(d, "banana prata", /^Banana, prata, crua/), "≈ 39 kcal");
    await d.getByRole("button", { name: "Salvar refeição" }).click();
    await d.waitFor({ state: "hidden" });
    // 614 + 256 + 190,8 + 39,2 = 1.100 (a gravação é assíncrona: espera o resumo atualizar)
    await page.locator(".nutri-summary__kcal").first().filter({ hasText: "1.100 kcal" }).waitFor({ timeout: 5000 }).catch(() => undefined);
    assert.equal(await summaryKcal(), "1.100 kcal");
    assert.ok(await page.getByText("Ajustada no dia").isVisible());
    assert.match(await text(page.locator(".nutri-summary__macros")), /Proteínas ≥ 65,2 g/);
    assert.match(await text(page.locator(".nutri-summary")), /1 alimento não informa proteínas, carboidratos e gorduras: esses totais são um mínimo\./);
    await go("#/alimentacao/dietas");
    await page.getByRole("link", { name: /^Dia de treino/ }).click();
    assert.equal(await summaryKcal(), "≈ 1.061 kcal", "a dieta não mudou");
  });

  test("metas opcionais mostram o progresso", async () => {
    await go("#/alimentacao");
    await page.getByRole("button", { name: "Metas" }).click();
    const d = dialog("Metas");
    assert.equal(await d.getByLabel("Calorias", { exact: true }).inputValue(), "");
    await d.getByLabel("Calorias", { exact: true }).fill("2.200");
    await d.getByLabel("Proteínas").fill("130");
    await d.getByRole("button", { name: "Salvar metas" }).click();
    await d.waitFor({ state: "hidden" });
    assert.match(await text(page.locator(".nutri-summary__ref").first()), /meta de 2\.200/);
    assert.equal(await page.getByRole("progressbar", { name: "Calorias em relação à meta" }).getAttribute("aria-valuenow"), "50");
    assert.equal(await page.getByRole("progressbar", { name: "Proteínas em relação à meta" }).count(), 1);
    assert.equal(await page.getByRole("progressbar", { name: "Gorduras em relação à meta" }).count(), 0, "sem meta, sem barra");
  });
});

describe("Dietas salvas e reutilizadas", () => {
  test("outra dieta, escolhida só para um dia futuro", async () => {
    await go("#/alimentacao/dietas");
    await page.getByRole("button", { name: "Nova dieta" }).click();
    await dialog("Nova dieta").getByRole("button", { name: "Dia de descanso" }).click();
    await dialog("Nova dieta").getByRole("button", { name: "Criar dieta" }).click();
    const meal = dialog("Nova refeição");
    await meal.getByLabel("Nome", { exact: true }).fill("Jantar");
    await meal.getByLabel("Horário", { exact: true }).fill("19:00");
    assert.equal(await addFood(meal, "macarrao cozido", /^Macarrão, trigo refinado, cozido/, { grams: "200" }), "≈ 202 kcal");
    await meal.getByRole("button", { name: "Criar refeição" }).click();
    await meal.waitFor({ state: "hidden" });

    await go("#/alimentacao?dia=2026-12-02");
    assert.match(await text(page.locator(".diet-bar")), /Dia de treino ativa/);
    await page.getByRole("button", { name: "Trocar" }).click();
    await dialog("Dieta deste dia").getByRole("button", { name: /^Dia de descanso/ }).click();
    await dialog("Dieta deste dia").waitFor({ state: "hidden" });
    assert.match(await text(page.locator(".diet-bar")), /Dia de descanso só neste dia/);
    assert.deepEqual(await page.locator(".meal-row__name").allTextContents(), ["Jantar"]);
    assert.ok(await page.getByText(/^Prévia\./).isVisible());
    await go("#/alimentacao");
    assert.deepEqual(await page.locator(".meal-row__name").allTextContents(), ["Café da manhã", "Almoço"], "hoje continua na dieta ativa");
  });

  test("salvar o dia como dieta, para repetir depois", async () => {
    await page.getByRole("button", { name: "Salvar como dieta" }).click();
    const d = dialog("Salvar o dia como dieta");
    await d.getByLabel("Nome da dieta").fill("Meu dia");
    await d.getByRole("button", { name: "Salvar dieta" }).click();
    await d.waitFor({ state: "hidden" });
    await go("#/alimentacao/dietas");
    assert.deepEqual(await page.locator(".glist__title").allTextContents(), ["Dia de treino", "Dia de descanso", "Meu dia"]);
    await page.getByRole("link", { name: /^Meu dia/ }).click();
    // O que foi comido: café inteiro + almoço ajustado com banana (614 + 486).
    assert.equal(await summaryKcal(), "≈ 1.100 kcal");
  });

  test("histórico da semana usa os registros do dia, com macros mínimos quando falta dado", async () => {
    await go("#/alimentacao/historico");
    await page.locator(".history__avg").waitFor();
    assert.match(await text(page.locator(".history__avg")), /^≈ 1\.100 kcal por dia, P ≥ 65,2 g, .* Média de 1 dia com registros\.$/);
    assert.ok(await page.getByRole("link", { name: /^Hoje 1\.100 de 1\.061 kcal, 2 de 2 refeições/ }).isVisible());
  });

  test("alimento próprio usado em dieta não pode ser excluído (só arquivado)", async () => {
    await go("#/alimentacao/alimentos");
    await page.getByText("Seus (1)").click();
    await page.getByRole("button", { name: /^Granola da casa/ }).click();
    const d = dialog("Editar alimento");
    assert.match(await text(d), /Usado em .*Café da manhã \(Dia de treino\)/);
    assert.equal(await d.getByRole("button", { name: "Excluir alimento" }).count(), 0);
    await d.getByRole("button", { name: "Cancelar" }).click();
  });
});

describe("Persistência, backup, offline, virada do dia e Android", () => {
  test("tudo continua depois de recarregar, inclusive offline", async () => {
    await go("#/alimentacao");
    await waitForServiceWorkerControl(page);
    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector(".meal-list");
    assert.equal(await summaryKcal(), "1.100 kcal");
    await page.getByRole("button", { name: "Desmarcar Café da manhã" }).click();
    await page.getByRole("button", { name: "Marcar Café da manhã como consumida" }).waitFor();
    assert.equal(await summaryKcal(), "486 kcal");
    await page.getByRole("button", { name: "Marcar Café da manhã como consumida" }).click();
    await page.getByRole("button", { name: "Desmarcar Café da manhã" }).waitFor();
    await context.setOffline(false);
    await go("#/alimentacao?dia=2026-12-02");
    assert.match(await text(page.locator(".diet-bar")), /Dia de descanso só neste dia/);
  });

  test("backup leva dietas, refeições, registros, alimentos próprios e escolhas; importar desfaz uma exclusão", async () => {
    await page.goto(`${server.url}/#/ajustes`);
    await page.waitForSelector('[data-route="ajustes"]');
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar backup" }).click()]);
    const file = readFileSync(await download.path(), "utf8");
    const read = await readBackupFile(file);
    assert.ok(read.ok);
    if (read.ok) {
      assert.equal(read.backup.schemaVersion, 13);
      const c = read.backup.counts;
      assert.deepEqual([c.foods, c.diets, c.mealPlan, c.dayMeals, c.nutritionPrefs, c.nutritionDays, c.nutritionGoals], [1, 3, 5, 2, 1, 1, 1]);
      assert.ok((c.foodPrefs ?? 0) >= 6, "uso dos alimentos (recentes)");
    }

    await go("#/alimentacao/dietas");
    await page.getByRole("link", { name: /^Dia de descanso/ }).click();
    await page.getByRole("button", { name: "Excluir dieta" }).click();
    await dialog('Excluir "Dia de descanso"?').getByRole("button", { name: "Excluir dieta" }).click();
    await page.getByText("Dieta excluída.").waitFor();
    assert.deepEqual(await page.locator(".glist__title").allTextContents(), ["Dia de treino", "Meu dia"]);

    await page.goto(`${server.url}/#/ajustes`);
    await page.waitForSelector('[data-route="ajustes"]');
    await page.getByTestId("backup-file-input").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(file) });
    const preview = dialog("Substituir dados por este backup?");
    await preview.getByRole("row", { name: /^Dietas/ }).waitFor();
    assert.equal((await preview.getByRole("row", { name: /^Dietas/ }).locator("td").allTextContents()).join(" | "), "2 dietas | 3 dietas");
    await preview.getByRole("button", { name: "Substituir dados" }).click();
    await page.getByText("Backup importado. Seus dados foram restaurados.").waitFor();
    await go("#/alimentacao/dietas");
    assert.deepEqual(await page.locator(".glist__title").allTextContents(), ["Dia de treino", "Dia de descanso", "Meu dia"]);
  });

  test("o \"⋯\" ao lado do nome da dieta duplica e exclui sem rolar a tela (13/12/2026)", async () => {
    await go("#/alimentacao/dietas");
    await page.getByRole("link", { name: /^Dia de treino/ }).click();
    await page.getByRole("button", { name: "Opções da dieta" }).click();
    let menu = dialog("Dia de treino");
    assert.deepEqual(await menu.getByRole("button").allInnerTexts(), ["Renomear", "Duplicar dieta", "Excluir dieta"]);
    await menu.getByRole("button", { name: "Duplicar dieta" }).click();
    await page.getByText("Dieta duplicada.").waitFor();
    await go("#/alimentacao/dietas");
    assert.deepEqual(await page.locator(".glist__title").allTextContents(), ["Dia de treino", "Dia de descanso", "Dia de treino (cópia)", "Meu dia"]);

    await page.getByRole("link", { name: /^Dia de treino \(cópia\)/ }).click();
    // O botão fica no topo, à vista, sem rolar.
    const more = page.getByRole("button", { name: "Opções da dieta" });
    const box = (await more.boundingBox())!;
    assert.ok(box.y + box.height < (page.viewportSize()?.height ?? 0) / 2, `no alto da tela: y=${box.y}`);
    await more.click();
    menu = dialog("Dia de treino (cópia)");
    await menu.getByRole("button", { name: "Excluir dieta" }).click();
    await dialog('Excluir "Dia de treino (cópia)"?').getByRole("button", { name: "Excluir dieta" }).click();
    await page.getByText("Dieta excluída.").waitFor();
    // O aviso aparece antes da troca de tela; espera a lista voltar.
    await page.getByRole("link", { name: /^Meu dia/ }).waitFor();
    assert.deepEqual(await page.locator(".glist__title").allTextContents(), ["Dia de treino", "Dia de descanso", "Meu dia"]);
  });

  test("às 02:30 ainda é o dia anterior (virada às 04:00)", async () => {
    await page.clock.setFixedTime(WED_0230);
    await go("#/alimentacao");
    await page.reload();
    await page.waitForSelector(".meal-list");
    assert.ok(await page.getByText("terça-feira, 1 de dezembro").isVisible());
    assert.equal(await summaryKcal(), "1.100 kcal");
    await page.clock.setFixedTime(TUE_10H);
    await page.reload();
    await page.waitForSelector(".meal-list");
  });

  test("o voltar do Android fecha só a folha de cima", async () => {
    await go("#/alimentacao/dietas");
    await page.getByRole("link", { name: /^Dia de treino/ }).click();
    await page.getByRole("button", { name: "Nova refeição" }).click();
    await dialog("Nova refeição").getByRole("button", { name: "Adicionar alimento" }).click();
    await dialog("Adicionar alimento").waitFor();
    await page.goBack();
    await dialog("Adicionar alimento").waitFor({ state: "hidden" });
    assert.ok(await dialog("Nova refeição").isVisible(), "a refeição continua aberta");
    await page.goBack();
    await dialog("Nova refeição").waitFor({ state: "hidden" });
    assert.match(new URL(page.url()).hash, /^#\/alimentacao\/dietas\?dieta=/);
  });
});

describe("Celular e desktop", () => {
  test("telas sem transbordo, alvos de toque e texto legível em 360 e 1280 px, com dados", async () => {
    const dietHash = `#/alimentacao/dietas?dieta=${await page.evaluate(() => new URLSearchParams(location.hash.split("?")[1]).get("dieta"))}`;
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const hash of ["#/alimentacao", "#/alimentacao/dietas", dietHash, "#/alimentacao/alimentos", "#/alimentacao/historico"]) {
        await go(hash);
        const a = await auditLayout(page);
        assert.ok(a.overflowX <= 0, `${hash} @${width}: transborda ${a.overflowX}px`);
        assert.ok(a.minFont.size >= 13, `${hash} @${width}: texto de ${a.minFont.size}px ("${a.minFont.text}")`);
        assert.deepEqual(a.smallTargets, [], `${hash} @${width}`);
      }
    }
    // A etapa de quantidade, aberta, no menor celular.
    await page.setViewportSize({ width: 360, height: 740 });
    await go(dietHash);
    await page.getByRole("button", { name: /^Almoço/ }).click();
    await dialog("Editar refeição").getByRole("button", { name: "Adicionar alimento" }).click();
    await dialog("Adicionar alimento").getByLabel("Buscar alimento").fill("arroz branco");
    await dialog("Adicionar alimento").getByRole("button", { name: /^Arroz, tipo 1, cozido/ }).click();
    const sheet = dialog("Arroz, tipo 1, cozido");
    await sheet.locator(".amount").waitFor();
    const box = await sheet.boundingBox();
    assert.ok(box && box.width <= 360, "a folha cabe na largura");
    const scroll = await sheet.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
    assert.ok(scroll.sw <= scroll.cw, "nada transborda na folha de quantidade");
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test("nenhum erro de JavaScript na jornada", () => {
    assert.deepEqual(errors, []);
  });
});
