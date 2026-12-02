// Alimentação no app real: do zero até histórico, com dia lógico (relógio simulado), backup, offline e Android.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, BrowserContext, Page } from "playwright";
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
const WED_0400 = new Date("2026-12-02T04:00:00-03:00");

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

async function go(hash: string) {
  await page.goto(`${server.url}/${hash}`);
  await page.waitForSelector('[data-route="alimentacao"] .nutrition__section');
}

const dialog = (name: string) => page.getByRole("dialog", { name, exact: true });
const summaryKcal = async () => ((await page.locator(".nutri-summary__kcal").textContent()) ?? "").trim();
const summaryRef = async () => ((await page.locator(".nutri-summary__ref").textContent()) ?? "").trim();

async function addFood(name: string, ref: string, kcal: string, p: string, c: string, g: string, unit?: "Mililitros" | "Unidade") {
  await go("#/alimentacao/alimentos");
  const button = page.getByRole("button", { name: /^(Novo alimento|Cadastrar primeiro alimento)$/ });
  await button.click();
  const d = dialog("Novo alimento");
  await d.getByLabel("Nome", { exact: true }).fill(name);
  if (unit) await d.locator("label", { hasText: unit }).click();
  await d.getByLabel("Porção de referência").fill(ref);
  await d.getByLabel("Calorias", { exact: true }).fill(kcal);
  await d.getByLabel("Proteínas").fill(p);
  await d.getByLabel("Carboidratos").fill(c);
  await d.getByLabel("Gorduras").fill(g);
  await d.getByRole("button", { name: "Cadastrar alimento" }).click();
  await d.waitFor({ state: "hidden" });
}

async function pickFood(search: string, foodName: string, amount: string) {
  await page.getByRole("button", { name: "Adicionar alimento" }).last().click();
  const picker = dialog("Adicionar alimento");
  await picker.getByLabel("Buscar alimento").fill(search);
  await picker.getByRole("button", { name: new RegExp(`^${foodName}`) }).click();
  const amountSheet = dialog(foodName);
  await amountSheet.getByLabel("Quantidade", { exact: true }).fill(amount);
  await amountSheet.getByRole("button", { name: "Adicionar", exact: true }).click();
  await amountSheet.waitFor({ state: "hidden" });
}

async function addMeal(name: string, time: string, items: Array<[string, string, string]>, offDays: string[] = []) {
  await go("#/alimentacao/plano");
  await page.getByRole("button", { name: /^(Nova refeição|Criar primeira refeição)$/ }).click();
  const d = dialog("Nova refeição");
  await d.getByLabel("Nome", { exact: true }).fill(name);
  await d.getByLabel("Horário", { exact: true }).fill(time);
  for (const day of offDays) await d.getByRole("button", { name: day, exact: true }).click();
  for (const [search, food, amount] of items) await pickFood(search, food, amount);
  await d.getByRole("button", { name: "Criar refeição" }).click();
  await d.waitFor({ state: "hidden" });
}

async function chooseStatus(d: ReturnType<typeof dialog>, label: string) {
  await d.locator("label", { hasText: new RegExp(`^${label}$`) }).click();
}

async function mealNames() {
  return page.locator(".meal-row__name").allTextContents();
}

describe("Do zero até o dia registrado", () => {
  test("o app começa sem nenhuma refeição predefinida", async () => {
    await go("#/alimentacao");
    assert.ok(await page.getByText("Seu plano de refeições está vazio").isVisible());
    await go("#/alimentacao/plano");
    assert.equal(await page.locator(".glist__row").count(), 0);
  });

  test("cadastro de alimento: erros explicados e valores com vírgula", async () => {
    await go("#/alimentacao/alimentos");
    await page.getByRole("button", { name: "Cadastrar primeiro alimento" }).click();
    const d = dialog("Novo alimento");
    await d.getByRole("button", { name: "Cadastrar alimento" }).click();
    assert.ok(await d.getByText("Dê um nome ao alimento.").isVisible());
    assert.ok(await d.getByText("Informe um valor.").first().isVisible());
    await d.getByLabel("Nome", { exact: true }).fill("Teste");
    await d.getByLabel("Porção de referência").fill("10");
    await d.getByLabel("Calorias", { exact: true }).fill("90");
    await d.getByLabel("Proteínas").fill("5");
    await d.getByLabel("Carboidratos").fill("5");
    await d.getByLabel("Gorduras").fill("1");
    await d.getByRole("button", { name: "Cadastrar alimento" }).click();
    assert.ok(await d.getByText("Proteínas, carboidratos e gorduras somam mais que o peso da porção.").isVisible());
    await d.getByRole("button", { name: "Cancelar" }).click();
    await d.waitFor({ state: "hidden" });

    await addFood("Arroz cozido", "100", "128", "2,5", "28,1", "0,2");
    await addFood("Frango grelhado", "100", "159", "32", "0", "2,5");
    await addFood("Leite integral", "200", "122", "6,4", "9,6", "6,6", "Mililitros");
    await go("#/alimentacao/alimentos");
    assert.deepEqual(await page.locator(".glist__title").allTextContents(), ["Arroz cozido", "Frango grelhado", "Leite integral"]);
    assert.ok(await page.getByText("200 ml: 122 kcal, P 6,4 g, C 9,6 g, G 6,6 g").isVisible());
    await page.getByLabel("Buscar alimento").fill("FRANGO");
    assert.deepEqual(await page.locator(".glist__title").allTextContents(), ["Frango grelhado"]);
  });

  test("plano montado do zero: ordem a partir das 04:00 e dias da semana", async () => {
    await addMeal("Almoço", "12:30", [
      ["arroz", "Arroz cozido", "150"],
      ["frango", "Frango grelhado", "120"],
    ]);
    await addMeal("Ceia", "00:30", [["leite", "Leite integral", "200"]]);
    await addMeal("Café da manhã", "07:00", [["leite", "Leite integral", "300"]]);
    await addMeal("Pré-treino", "17:00", [["arroz", "Arroz cozido", "100"]], ["ter", "qui", "sáb", "dom"]);
    await go("#/alimentacao/plano");
    assert.deepEqual(await page.locator(".glist__title").allTextContents(), ["Café da manhã", "Almoço", "Pré-treino", "Ceia"]);
    assert.ok(await page.getByText("seg, qua, sex, 1 item, ≈ 128 kcal").isVisible());
    assert.ok(await page.getByText("Todos os dias, 2 itens, ≈ 383 kcal").isVisible());
  });

  test("o dia mostra só as refeições daquele dia da semana, com o planejado", async () => {
    await go("#/alimentacao");
    assert.deepEqual(await mealNames(), ["Café da manhã", "Almoço", "Ceia"], "terça não tem pré-treino");
    assert.equal(await summaryKcal(), "0 kcal");
    assert.equal(await summaryRef(), "de 688 kcal planejadas");
  });

  test("marcar soma, desmarcar subtrai; não consumida e ignorada mudam só o que devem", async () => {
    await page.getByRole("button", { name: "Marcar Almoço como consumida" }).click();
    await page.getByRole("button", { name: "Desmarcar Almoço" }).waitFor();
    assert.equal(await summaryKcal(), "383 kcal");
    assert.ok(await page.getByText("1 de 3 refeições consumidas. Valores estimados.").isVisible());
    await page.getByRole("button", { name: "Desmarcar Almoço" }).click();
    await page.getByRole("button", { name: "Marcar Almoço como consumida" }).waitFor();
    assert.equal(await summaryKcal(), "0 kcal");

    await page.locator(".meal-row__main", { hasText: "Ceia" }).click();
    let d = dialog("Ceia");
    await chooseStatus(d, "Ignorada");
    await d.getByRole("button", { name: "Salvar refeição" }).click();
    await d.waitFor({ state: "hidden" });
    assert.equal(await summaryRef(), "de 566 kcal planejadas");

    await page.locator(".meal-row__main", { hasText: "Café da manhã" }).click();
    d = dialog("Café da manhã");
    await chooseStatus(d, "Não consumida");
    await d.getByRole("button", { name: "Salvar refeição" }).click();
    await d.waitFor({ state: "hidden" });
    assert.equal(await summaryKcal(), "0 kcal");
    assert.equal(await summaryRef(), "de 566 kcal planejadas");
  });

  test("ajustar o que foi comido muda só este dia; 'voltar ao plano' desfaz", async () => {
    await page.locator(".meal-row__main", { hasText: "Almoço" }).click();
    const d = dialog("Almoço");
    await chooseStatus(d, "Consumida");
    await d.getByLabel("Comi Frango grelhado").uncheck();
    await d.getByLabel("Quantidade de Arroz cozido").fill("100");
    await d.getByRole("button", { name: "Salvar refeição" }).click();
    await d.waitFor({ state: "hidden" });
    assert.equal(await summaryKcal(), "128 kcal");
    assert.ok(await page.getByText("Ajustada no dia").isVisible());
    await go("#/alimentacao/plano");
    assert.ok(await page.getByText("Todos os dias, 2 itens, ≈ 383 kcal").isVisible(), "o plano não mudou");

    await go("#/alimentacao");
    await page.locator(".meal-row__main", { hasText: "Almoço" }).click();
    await dialog("Almoço").getByRole("button", { name: "Voltar ao plano" }).click();
    await dialog("Almoço").waitFor({ state: "hidden" });
    assert.equal(await summaryKcal(), "383 kcal");
    assert.equal(await page.getByText("Ajustada no dia").count(), 0);
  });

  test("refeição extra entra no consumido e pode ser excluída só do dia", async () => {
    await page.getByRole("button", { name: "Refeição extra" }).click();
    const d = dialog("Refeição extra");
    await d.getByRole("button", { name: "Lanche da manhã" }).click();
    await d.getByLabel("Horário", { exact: true }).fill("10:00");
    await pickFood("arroz", "Arroz cozido", "50");
    await d.getByRole("button", { name: "Registrar refeição" }).click();
    await d.waitFor({ state: "hidden" });
    assert.deepEqual(await mealNames(), ["Café da manhã", "Lanche da manhã", "Almoço", "Ceia"]);
    assert.equal(await summaryKcal(), "447 kcal");

    await page.locator(".meal-row__main", { hasText: "Lanche da manhã" }).click();
    await dialog("Lanche da manhã").getByRole("button", { name: "Excluir refeição extra" }).click();
    await dialog('Excluir "Lanche da manhã"?').getByRole("button", { name: "Excluir refeição" }).click();
    await dialog('Excluir "Lanche da manhã"?').waitFor({ state: "hidden" });
    assert.deepEqual(await mealNames(), ["Café da manhã", "Almoço", "Ceia"]);
    assert.equal(await summaryKcal(), "383 kcal");
  });

  test("dias futuros são prévia; dias passados podem ser editados", async () => {
    await page.getByRole("button", { name: "Dia seguinte" }).click();
    await page.getByText("Prévia do plano.").waitFor();
    assert.equal(await page.locator(".meal-row__toggle").count(), 0);
    assert.deepEqual(await mealNames(), ["Café da manhã", "Almoço", "Pré-treino", "Ceia"], "quarta tem pré-treino");
    await page.getByRole("button", { name: "Hoje", exact: true }).click();
    await page.getByRole("button", { name: "Dia anterior" }).click();
    await page.locator(".day-nav__label", { hasText: "Ontem" }).waitFor();
    assert.equal(await page.locator(".meal-row__toggle").count(), 4, "segunda tem pré-treino e é editável");
  });
});

describe("Dia lógico (virada às 04:00)", () => {
  test("às 02:30 ainda é o dia anterior: o registro fica nele; às 04:00 começa o dia novo", async () => {
    await page.clock.setFixedTime(WED_0230);
    await go("#/alimentacao");
    assert.ok(await page.getByText("terça-feira, 1 de dezembro").isVisible());
    await page.locator(".meal-row__main", { hasText: "Ceia" }).click();
    const d = dialog("Ceia");
    await chooseStatus(d, "Consumida");
    await d.getByRole("button", { name: "Salvar refeição" }).click();
    await d.waitFor({ state: "hidden" });
    const dayKeys = await page.evaluate(
      () =>
        new Promise<string[]>((resolve) => {
          const req = indexedDB.open("ascend");
          req.onsuccess = () => {
            const get = req.result.transaction("dayMeals").objectStore("dayMeals").getAll();
            get.onsuccess = () => resolve((get.result as Array<{ name: string; dayKey: string; status: string }>).filter((r) => r.name === "Ceia").map((r) => `${r.dayKey}:${r.status}`));
          };
        }),
    );
    assert.deepEqual(dayKeys, ["2026-12-01:consumida"]);
    await page.goto(`${server.url}/#/inicio`);
    await page.waitForSelector('[data-route="inicio"]');
    assert.ok(await page.getByText("terça-feira, 1 de dezembro").isVisible(), "o Início também mostra o dia lógico");

    await page.clock.setFixedTime(WED_0400);
    await go("#/alimentacao");
    assert.ok(await page.getByText("quarta-feira, 2 de dezembro").isVisible());
    assert.deepEqual(await mealNames(), ["Café da manhã", "Almoço", "Pré-treino", "Ceia"]);
    assert.equal(await summaryKcal(), "0 kcal");
    await page.getByRole("button", { name: "Dia anterior" }).click();
    await page.locator(".day-nav__label", { hasText: "Ontem" }).waitFor();
    assert.equal(await summaryKcal(), "505 kcal", "terça: almoço + ceia");
  });

  test("dia encerrado não muda quando o plano muda", async () => {
    await go("#/alimentacao/plano");
    await page.getByRole("button", { name: /^Almoço/ }).click();
    const d = dialog("Editar refeição");
    await d.getByLabel("Horário", { exact: true }).fill("13:00");
    await d.getByLabel("Quantidade de Arroz cozido").fill("200");
    await d.getByRole("button", { name: "Salvar refeição" }).click();
    await d.waitFor({ state: "hidden" });
    await go("#/alimentacao?dia=2026-12-01");
    assert.equal(await summaryRef(), "de 688 kcal planejadas", "terça manteve o planejado de antes da mudança");
    assert.ok(await page.locator(".meal-row", { hasText: "Almoço" }).getByText("12:30").isVisible(), "registro manteve o horário");
    await go("#/alimentacao");
    assert.ok(await page.locator(".meal-row", { hasText: "Almoço" }).getByText("13:00").isVisible(), "hoje acompanha o plano");
  });
});

describe("Edição e exclusão", () => {
  test("alimento no plano não pode ser excluído, só arquivado; refeição excluída preserva o histórico", async () => {
    await go("#/alimentacao/alimentos");
    await page.getByRole("button", { name: /^Leite integral/ }).click();
    let d = dialog("Editar alimento");
    assert.ok(await d.getByText("Este alimento está no plano de refeições: pode ser arquivado, mas não excluído.").isVisible());
    assert.equal(await d.getByRole("button", { name: "Excluir alimento" }).count(), 0);
    await d.getByRole("button", { name: "Arquivar alimento" }).click();
    await page.getByText("Alimento arquivado.").waitFor();
    assert.deepEqual(await page.locator(".glist__title").allTextContents(), ["Arroz cozido", "Frango grelhado"]);
    await go("#/alimentacao/plano");
    assert.ok(await page.getByText("Todos os dias, 1 item, ≈ 183 kcal").isVisible(), "o plano continua usando o alimento arquivado");
    await go("#/alimentacao/alimentos");
    await page.getByLabel("Mostrar arquivados").check();
    await page.getByRole("button", { name: /^Leite integral/ }).click();
    d = dialog("Editar alimento");
    await d.getByRole("button", { name: "Restaurar alimento" }).click();
    await page.getByText("Alimento restaurado.").waitFor();
    assert.deepEqual((await page.locator('[aria-label="Alimentos"] .glist__title').allTextContents()).sort(), ["Arroz cozido", "Frango grelhado", "Leite integral"]);

    await go("#/alimentacao/plano");
    await page.getByRole("button", { name: /^Ceia/ }).click();
    d = dialog("Editar refeição");
    await d.getByRole("button", { name: "Excluir do plano" }).click();
    await dialog('Excluir "Ceia" do plano?').getByRole("button", { name: "Excluir refeição" }).click();
    await dialog('Excluir "Ceia" do plano?').waitFor({ state: "hidden" });
    assert.deepEqual(await page.locator(".glist__title").allTextContents(), ["Café da manhã", "Almoço", "Pré-treino"]);
    await go("#/alimentacao");
    assert.deepEqual(await mealNames(), ["Café da manhã", "Almoço", "Pré-treino"]);
    await go("#/alimentacao?dia=2026-12-01");
    assert.ok((await mealNames()).includes("Ceia"), "a ceia consumida na terça continua no histórico");

    await go("#/alimentacao/plano");
    await page.getByRole("button", { name: /^Pré-treino/ }).click();
    await dialog("Editar refeição").getByRole("button", { name: "Duplicar refeição" }).click();
    await page.getByText("Pré-treino (cópia)").waitFor();
  });
});

describe("Histórico e metas", () => {
  test("metas opcionais aparecem só como referência; histórico mostra a semana", async () => {
    await go("#/alimentacao");
    await page.getByRole("button", { name: "Metas" }).click();
    const d = dialog("Metas");
    assert.equal(await d.getByLabel("Calorias", { exact: true }).inputValue(), "", "metas começam vazias");
    await d.getByLabel("Calorias", { exact: true }).fill("2.000");
    await d.getByRole("button", { name: "Salvar metas" }).click();
    await d.waitFor({ state: "hidden" });
    assert.match(await summaryRef(), /meta de 2\.000/);

    await go("#/alimentacao/historico");
    assert.ok(await page.locator(".week-bars").isVisible());
    await page.locator(".history__avg").waitFor();
    assert.match((await page.locator(".history__avg").textContent()) ?? "", /Média de 1 dia com registros\./);
    const rows = await page.locator(".glist__row").allTextContents();
    assert.ok(rows.some((r) => r.startsWith("Ontem") && r.includes("505 de 688 kcal")), rows.join(" / "));
    await page.getByRole("button", { name: "Semana anterior" }).click();
    await page.getByText("Nenhum dia com registros nesta semana.").waitFor();
  });
});

describe("Persistência, backup, offline e Android", () => {
  test("os dados sobrevivem à recarga e funcionam offline", async () => {
    await go("#/alimentacao");
    await waitForServiceWorkerControl(page);
    await context.setOffline(true);
    await page.reload();
    await page.waitForSelector('[data-route="alimentacao"] .nutrition__section');
    assert.deepEqual(await mealNames(), ["Café da manhã", "Almoço", "Pré-treino", "Pré-treino (cópia)"]);
    await page.getByRole("button", { name: "Marcar Café da manhã como consumida" }).click();
    await page.getByRole("button", { name: "Desmarcar Café da manhã" }).waitFor();
    assert.equal(await summaryKcal(), "183 kcal");
    await context.setOffline(false);
  });

  test("backup leva e traz todos os dados da alimentação", async () => {
    await page.goto(`${server.url}/#/ajustes`);
    await page.waitForSelector('[data-route="ajustes"]');
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar backup" }).click()]);
    const text = readFileSync(await download.path(), "utf8");
    const read = await readBackupFile(text);
    assert.ok(read.ok);
    if (read.ok) {
      assert.equal(read.backup.counts.foods, 3);
      assert.equal(read.backup.counts.mealPlan, 4);
      assert.ok((read.backup.counts.dayMeals ?? 0) >= 4);
      assert.equal(read.backup.counts.nutritionGoals, 1);
    }

    await go("#/alimentacao/plano");
    await page.getByRole("button", { name: /^Pré-treino \(cópia\)/ }).click();
    await dialog("Editar refeição").getByRole("button", { name: "Excluir do plano" }).click();
    await dialog('Excluir "Pré-treino (cópia)" do plano?').getByRole("button", { name: "Excluir refeição" }).click();
    await page.getByText("Refeição excluída do plano.").waitFor();

    await page.goto(`${server.url}/#/ajustes`);
    await page.waitForSelector('[data-route="ajustes"]');
    await page.getByTestId("backup-file-input").setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: Buffer.from(text) });
    const preview = dialog("Substituir dados por este backup?");
    await preview.getByRole("row", { name: /Plano de refeições/ }).waitFor();
    assert.equal(await preview.getByRole("row", { name: /Plano de refeições/ }).locator("td").allTextContents().then((t) => t.join(" | ")), "3 refeições | 4 refeições");
    await preview.getByRole("button", { name: "Substituir dados" }).click();
    await page.getByText("Backup importado. Seus dados foram restaurados.").waitFor();
    await go("#/alimentacao/plano");
    assert.ok(await page.getByText("Pré-treino (cópia)").isVisible(), "a refeição voltou com o backup");
  });

  test("o voltar do Android fecha a folha aberta sem sair da tela", async () => {
    await go("#/alimentacao/plano");
    await page.getByRole("button", { name: "Nova refeição" }).click();
    await dialog("Nova refeição").waitFor();
    await page.goBack();
    await dialog("Nova refeição").waitFor({ state: "hidden" });
    assert.equal(new URL(page.url()).hash, "#/alimentacao/plano");
    assert.ok(await page.getByRole("button", { name: "Nova refeição" }).isVisible());
  });

  test("Início mostra o resumo real da alimentação", async () => {
    await page.goto(`${server.url}/#/inicio`);
    await page.waitForSelector('[data-route="inicio"]');
    assert.ok(await page.getByText(/^183 de .* kcal, próxima: Almoço às 13:00$/).isVisible());
  });
});

describe("Layout com dados", () => {
  test("telas da alimentação sem transbordo, com alvos e textos adequados em 360 e 1280 px", async () => {
    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const hash of ["#/alimentacao", "#/alimentacao/plano", "#/alimentacao/alimentos", "#/alimentacao/historico"]) {
        await go(hash);
        const a = await auditLayout(page);
        assert.ok(a.overflowX <= 0, `${hash} @${width}: transborda ${a.overflowX}px`);
        assert.ok(a.minFont.size >= 13, `${hash} @${width}: texto de ${a.minFont.size}px ("${a.minFont.text}")`);
        assert.deepEqual(a.smallTargets, [], `${hash} @${width}`);
      }
      // Navegadores de dia e de semana: anterior, rótulo e seguinte na mesma linha, nessa ordem.
      for (const [hash, prev, next, label] of [
        ["#/alimentacao", "Dia anterior", "Dia seguinte", ".day-nav__label"],
        ["#/alimentacao/historico", "Semana anterior", "Semana seguinte", ".week-nav__label"],
      ] as const) {
        await go(hash);
        const box = async (l: ReturnType<Page["locator"]>) => (await l.boundingBox())!;
        const [p, n, t] = [await box(page.getByRole("button", { name: prev })), await box(page.getByRole("button", { name: next })), await box(page.locator(label))];
        assert.ok(p.x + p.width <= t.x + 1 && t.x + t.width <= n.x + 1, `${hash} @${width}: ordem horizontal`);
        assert.ok(Math.abs(p.y - n.y) < 2 && t.height < 40, `${hash} @${width}: mesma linha (rótulo com ${t.height}px de altura)`);
      }
    }
    await page.setViewportSize({ width: 390, height: 844 });
  });

  test("nenhum erro de JavaScript na jornada da alimentação", () => {
    assert.deepEqual(errors, []);
  });
});
