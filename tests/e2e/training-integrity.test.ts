// Etapa 1 — integridade dos registros no app real (aprovada em 11/12/2026), sobre a rotina
// "Push Pull Legs e Upper Lower" (seu programa no Lyfta, 12/12/2026):
// série vazia pede confirmação e fica "sem registro"; nada é preenchido no primeiro treino; a carga
// sugerida vem só da mesma série do mesmo dia da mesma ficha (rosca do Pull não aparece no Upper);
// repetições nunca são preenchidas; resumo, histórico e evolução contam só séries registradas;
// filtro por dia na evolução; recarregar no meio do treino; backup num aparelho limpo.
// Relógio simulado: terça, 08/12/2026 (Pull às 10:00, Upper às 14:00) e quarta, 09/12 (Pull).
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp } from "./support/app.ts";
import { auditLayout } from "./support/layout.ts";

let browser: Browser;
let server: StaticServer;
let context: BrowserContext;
let page: Page;
let errors: string[];
let backup: { name: string; text: string };

before(async () => {
  server = await startServer(buildApp("integridade").dir);
  browser = await launchBrowser();
  context = await browser.newContext({ ...MOBILE });
  page = await context.newPage();
  errors = trackErrors(page);
  await page.clock.setFixedTime(new Date("2026-12-08T08:00:00-03:00"));
});

after(async () => {
  await context?.close();
  await browser?.close();
  await server?.close();
});

const at = (iso: string, p: Page = page) => p.clock.setFixedTime(new Date(iso));

async function go(hash: string, p: Page = page) {
  const url = `${server.url}/${hash}`;
  if (p.url() === url) await p.reload();
  else await p.goto(url);
  await p.waitForSelector('[data-route="treino"] .training__section');
}

const text = async (l: Locator) => (await l.innerText()).replace(/\s+/g, " ").trim();
const dialog = (name: string, p: Page = page) => p.getByRole("dialog", { name, exact: true });
const card = (name: string, p: Page = page) => p.getByRole("region", { name, exact: true });
const titles = (p: Page = page) => p.locator(".glist__row .glist__title");
async function expectTitles(expected: string[], p: Page = page) {
  const deadline = Date.now() + 5000;
  let last: string[] = [];
  while (Date.now() < deadline) {
    last = await titles(p).allInnerTexts();
    if (JSON.stringify(last) === JSON.stringify(expected)) return;
    await p.waitForTimeout(50);
  }
  assert.deepEqual(last, expected);
}

const load = (c: Locator, n: number) => c.getByRole("textbox", { name: new RegExp(`^Carga( extra)? da série ${n}, em kg$`) });
const reps = (c: Locator, n: number) => c.getByRole("textbox", { name: `Repetições da série ${n}` });
const check = (c: Locator, n: number) => c.getByRole("button", { name: new RegExp(`^(Concluir|Desfazer) série ${n}( \\(sem registro\\))?$`) });

async function skipRest(p: Page = page) {
  const bar = p.locator(".rest-bar");
  if (await bar.isVisible()) {
    await bar.getByRole("button", { name: "Pular" }).click();
    await bar.waitFor({ state: "hidden" });
  }
}

async function startDay(name: string, p: Page = page) {
  await go("#/treino/fichas", p);
  await p.getByRole("link", { name: /^Push Pull Legs e Upper Lower/ }).click();
  await p.getByRole("link", { name: new RegExp(`^${name}`) }).click();
  await p.getByRole("heading", { name, exact: true }).waitFor();
  await p.getByRole("button", { name: "Iniciar treino" }).click();
  await p.locator(".session").waitFor();
  assert.equal(await text(p.locator(".session-head__day")), name);
}

async function finishWorkout(p: Page = page) {
  await p.getByRole("button", { name: "Finalizar", exact: true }).click();
  await dialog("Finalizar treino?", p).getByRole("button", { name: "Finalizar agora" }).click();
  await p.getByText("Treino concluído").waitFor();
}

const PROGRAM = "Push Pull Legs e Upper Lower";
const TBAR = "Remada cavalinho com apoio no peito";
const ROSCA = "Rosca direta na polia";

describe("Primeiro Pull: nada preenchido e séries sem registro", () => {
  test("adicionar a rotina pronta", async () => {
    await go("#/treino/fichas");
    await card(`Rotina pronta: ${PROGRAM}`).getByRole("button", { name: "Adicionar às minhas fichas" }).click();
    await page.getByRole("heading", { name: PROGRAM, exact: true }).waitFor();
    await page.waitForFunction(() => location.hash.includes("ficha=")); // só então o app terminou de abrir a ficha
  });

  test("primeiro treino: carga e repetições vazias, a meta só como dica, Anterior vazio", async () => {
    await at("2026-12-08T10:00:00-03:00");
    await startDay("Pull");
    for (const c of await page.locator(".sx").all()) {
      for (const input of await c.getByRole("textbox").all()) assert.equal(await input.inputValue(), "", "nenhum valor inventado");
      assert.equal(await c.locator(".sx__legend").count(), 0, "sem sugestão, sem legenda");
      assert.equal(await c.locator(".sx__input--suggested").count(), 0);
    }
    const rosca = card(ROSCA);
    assert.equal(await reps(rosca, 1).getAttribute("placeholder"), "3–7");
    assert.equal(await rosca.getByLabel("Sem registro anterior").count(), 5);
  });

  test("✓ numa série vazia pede confirmação; Voltar não conclui; confirmar conclui sem registro", async () => {
    const tbar = card(TBAR);
    await check(tbar, 1).click();
    const ask = dialog("Concluir sem registro?");
    await ask.waitFor();
    assert.match(await text(ask), /A série 1 de Remada cavalinho com apoio no peito está sem carga e sem repetições\./);
    assert.match(await text(ask), /não entra no volume, nos recordes, na evolução nem no Anterior/);
    await ask.getByRole("button", { name: "Voltar e preencher" }).click();
    await ask.waitFor({ state: "hidden" });
    assert.equal(await check(tbar, 1).getAttribute("aria-label"), "Concluir série 1");
    assert.equal(await check(tbar, 1).getAttribute("aria-pressed"), "false");
    assert.equal(await page.locator(".rest-bar").count(), 0, "nada foi concluído: sem descanso");
    assert.equal(await text(page.locator(".session-head__count")), "0 de 15 séries");

    await check(tbar, 1).click();
    await ask.getByRole("button", { name: "Concluir sem registro" }).click();
    await ask.waitFor({ state: "hidden" });
    assert.equal(await check(tbar, 1).getAttribute("aria-label"), "Desfazer série 1 (sem registro)");
    assert.equal(await check(tbar, 1).getAttribute("aria-pressed"), "true");
    assert.match(await text(tbar.locator(".sx__flag")), /^Série 1 sem registro: não conta no volume, nos recordes nem na evolução\. Preencha para registrar\.$/);
    assert.equal(await load(tbar, 1).inputValue(), "", "nenhum valor inventado");
    assert.equal(await reps(tbar, 1).inputValue(), "");
    await page.locator(".rest-bar").waitFor();
    await skipRest();
  });

  test("série parcial (só a carga) também pergunta e fica sem registro", async () => {
    const tbar = card(TBAR);
    await load(tbar, 2).fill("40");
    await check(tbar, 2).click();
    const ask = dialog("Concluir sem registro?");
    assert.match(await text(ask), /A série 2 de Remada cavalinho com apoio no peito está sem repetições\./);
    await ask.getByRole("button", { name: "Concluir sem registro" }).click();
    await ask.waitFor({ state: "hidden" });
    assert.equal(await check(tbar, 2).getAttribute("aria-label"), "Desfazer série 2 (sem registro)");
    await skipRest();
  });

  test("série com carga e repetições conclui direto; preencher depois registra a série vazia", async () => {
    const rosca = card(ROSCA);
    await load(rosca, 1).fill("30");
    await reps(rosca, 1).fill("12");
    await check(rosca, 1).click();
    assert.equal(await dialog("Concluir sem registro?").count(), 0);
    assert.equal(await check(rosca, 1).getAttribute("aria-label"), "Desfazer série 1");
    await skipRest();

    const tbar = card(TBAR);
    await load(tbar, 1).fill("50");
    await reps(tbar, 1).fill("10");
    assert.equal(await check(tbar, 1).getAttribute("aria-label"), "Desfazer série 1", "preenchida depois: virou registrada");
    assert.equal(await tbar.locator(".sx__flag").count(), 1, "só a série 2 continua sem registro");
    assert.equal(await text(page.locator(".session-head__count")), "3 de 15 séries");
  });

  test("layout em 360 px com séries sem registro", async () => {
    await page.setViewportSize({ width: 360, height: 800 });
    const a = await auditLayout(page);
    assert.ok(a.overflowX <= 0, `transborda ${a.overflowX}px`);
    assert.ok(a.minFont.size >= 13, `texto de ${a.minFont.size}px ("${a.minFont.text}")`);
    assert.deepEqual(a.smallTargets, []);
    await page.setViewportSize(MOBILE.viewport!);
  });

  test("recarregar no meio do treino mantém registradas e sem registro", async () => {
    await page.waitForTimeout(300);
    await page.reload();
    await page.locator(".session").waitFor();
    const tbar = card(TBAR);
    assert.equal(await load(tbar, 1).inputValue(), "50");
    assert.equal(await check(tbar, 1).getAttribute("aria-label"), "Desfazer série 1");
    assert.equal(await load(tbar, 2).inputValue(), "40");
    assert.equal(await check(tbar, 2).getAttribute("aria-label"), "Desfazer série 2 (sem registro)");
    assert.equal(await check(card(ROSCA), 1).getAttribute("aria-label"), "Desfazer série 1");
  });

  test("resumo conta só as registradas e mostra as sem registro à parte", async () => {
    await finishWorkout();
    assert.deepEqual(await page.locator(".result-stats dd").allInnerTexts(), ["0 s", "2", "1 sem registro", "2", "860 kg"], "50×10 + 30×12; os 40 kg sem repetições não contam");
    const tbar = page.locator(".result-item").filter({ hasText: TBAR });
    assert.match(await text(tbar), /^Remada cavalinho com apoio no peito 1 série, melhor 50 kg × 10, 1 sem registro /);
    assert.match(await text(tbar), /Sem registro \(40 kg/);
    await page.getByText(/Séries e volume contam só as séries registradas/).waitFor();
    await go("#/treino");
    assert.match(await text(card("Treino de hoje")), /Pull .*2 séries, 1 sem registro/);
  });
});

describe("Mesmo exercício em dias diferentes", () => {
  test("Upper no mesmo dia: a rosca do Pull não aparece (nem Anterior, nem carga)", async () => {
    await at("2026-12-08T14:00:00-03:00");
    await startDay("Upper");
    const rosca = card(ROSCA);
    assert.equal(await rosca.getByLabel("Sem registro anterior").count(), 5);
    for (const n of [1, 2, 3, 4, 5]) assert.equal(await load(rosca, n).inputValue(), "");
    const tbar = card(TBAR);
    assert.equal(await load(tbar, 1).inputValue(), "", "a remada do Pull também não vale para o Upper");
    assert.equal(await tbar.getByLabel("Sem registro anterior").count(), 4);

    await load(rosca, 1).fill("20");
    await reps(rosca, 1).fill("6");
    await check(rosca, 1).click();
    await skipRest();
    // Um exercício só com série sem registro não entra em "Exercícios treinados".
    const supino = card("Supino deitado articulado");
    await check(supino, 1).click();
    await dialog("Concluir sem registro?").getByRole("button", { name: "Concluir sem registro" }).click();
    await skipRest();
    await finishWorkout();
  });

  test("próximo Pull: carga da mesma série como sugestão (cinza), repetições vazias, série sem registro não sugere", async () => {
    await at("2026-12-09T08:00:00-03:00");
    await startDay("Pull");
    const rosca = card(ROSCA);
    await rosca.getByRole("button", { name: "Usar o anterior na série 1: 30 × 12" }).waitFor();
    assert.equal(await load(rosca, 1).inputValue(), "30");
    assert.match((await load(rosca, 1).getAttribute("class")) ?? "", /sx__input--suggested/);
    assert.equal(await reps(rosca, 1).inputValue(), "", "repetições nunca são preenchidas");
    assert.equal(await load(rosca, 2).inputValue(), "", "série 2 não foi feita: nada sugerido");
    assert.equal(await text(rosca.locator(".sx__legend")), "Carga em cinza é sugestão do último registro deste dia. Ao concluir a série, ela vale como confirmada.");

    const tbar = card(TBAR);
    assert.equal(await load(tbar, 1).inputValue(), "50");
    assert.equal(await load(tbar, 2).inputValue(), "", "40 kg sem repetições não é registro: não vira sugestão");
    assert.equal(await tbar.getByLabel("Sem registro anterior").count(), 3, "séries 2 a 4 sem Anterior");

    // A sugestão sozinha não basta: faltam as repetições.
    await check(rosca, 1).click();
    const ask = dialog("Concluir sem registro?");
    assert.match(await text(ask), /está sem repetições\./);
    await ask.getByRole("button", { name: "Voltar e preencher" }).click();
    await ask.waitFor({ state: "hidden" });
    await reps(rosca, 1).fill("11");
    await check(rosca, 1).click();
    assert.equal(await check(rosca, 1).getAttribute("aria-label"), "Desfazer série 1");
    assert.doesNotMatch((await load(rosca, 1).getAttribute("class")) ?? "", /sx__input--suggested/, "ao concluir, a sugestão vale como confirmada");
    await skipRest();
    await finishWorkout();
    assert.match(await text(page.locator(".result-item").filter({ hasText: ROSCA })), /1 série, melhor 30 kg × 11/);
  });
});

describe("Histórico e evolução", () => {
  test("lista de treinos e exercícios treinados contam só séries registradas", async () => {
    await go("#/treino/historico");
    const list = page.getByRole("list", { name: "Treinos concluídos" });
    await list.locator(".glist__title").first().waitFor();
    assert.deepEqual(await list.locator(".glist__title").allInnerTexts(), ["Pull", "Upper", "Pull"]);
    const details = await list.locator(".glist__detail").allInnerTexts();
    assert.match(details[1]!, new RegExp(`1 série, 1 sem registro, ${PROGRAM}`));
    assert.match(details[2]!, new RegExp(`2 séries, 1 sem registro, ${PROGRAM}`));
    const trained = await page.getByRole("list", { name: "Exercícios treinados" }).locator(".glist__title").allInnerTexts();
    assert.deepEqual([...trained].sort((a, b) => a.localeCompare(b, "pt-BR")), [TBAR, ROSCA], "o supino só com série sem registro não entra");
  });

  test("evolução: cada execução diz ficha e dia; filtro por dia", async () => {
    await go("#/treino/historico");
    await page.getByRole("list", { name: "Exercícios treinados" }).getByRole("link", { name: ROSCA }).click();
    await page.getByRole("heading", { name: ROSCA, exact: true }).waitFor();
    const filter = page.getByRole("group", { name: "Filtrar por dia" });
    assert.deepEqual(await filter.getByRole("button").allInnerTexts(), ["Todos os dias", "Pull", "Upper"]);
    assert.equal(await filter.getByRole("button", { name: "Todos os dias" }).getAttribute("aria-pressed"), "true");
    await expectTitles(["30 kg × 11", "20 kg × 6", "30 kg × 12"]);
    assert.deepEqual(await page.locator(".glist__detail").allInnerTexts(), [`1 série, Pull · ${PROGRAM}`, `1 série, Upper · ${PROGRAM}`, `1 série, Pull · ${PROGRAM}`]);

    await filter.getByRole("button", { name: "Upper" }).click();
    await expectTitles(["20 kg × 6"]);
    assert.equal(await filter.getByRole("button", { name: "Upper" }).getAttribute("aria-pressed"), "true");
    assert.equal(await text(page.locator(".result-stats")), "Maior carga 20 kg × 6 ter, 08/12 Mais repetições numa série 6 ter, 08/12");

    await filter.getByRole("button", { name: "Pull" }).click();
    await expectTitles(["30 kg × 11", "30 kg × 12"]);
    assert.match(await text(page.locator(".result-stats")), /^Maior carga 30 kg × 12 ter, 08\/12 Mais repetições numa série 12 ter, 08\/12$/);

    await page.setViewportSize({ width: 360, height: 800 });
    const a = await auditLayout(page);
    assert.ok(a.overflowX <= 0, `transborda ${a.overflowX}px`);
    assert.deepEqual(a.smallTargets, []);
    await page.setViewportSize(MOBILE.viewport!);
  });

  test("evolução da remada: a execução mostra a série sem registro à parte; recordes só com a registrada", async () => {
    await go("#/treino/historico");
    await page.getByRole("list", { name: "Exercícios treinados" }).getByRole("link", { name: TBAR }).click();
    await page.getByRole("heading", { name: TBAR, exact: true }).waitFor();
    assert.equal(await page.getByRole("group", { name: "Filtrar por dia" }).count(), 0, "um dia só: sem filtro");
    await expectTitles(["50 kg × 10"]);
    assert.deepEqual(await page.locator(".glist__detail").allInnerTexts(), [`1 série (+1 sem registro), Pull · ${PROGRAM}`]);
    assert.match(await text(page.locator(".result-stats")), /^Maior carga 50 kg × 10 /);
  });
});

describe("Backup", () => {
  test("exportar e restaurar num aparelho limpo mantém as séries sem registro e as sugestões", async () => {
    await page.goto(`${server.url}/#/ajustes`);
    await page.waitForSelector('[data-route="ajustes"]');
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar backup" }).click()]);
    backup = { name: download.suggestedFilename(), text: readFileSync((await download.path())!, "utf8") };
    assert.equal((JSON.parse(backup.text) as { counts: Record<string, number> }).counts.trainingSessions, 3);

    const fresh = await browser.newContext({ ...MOBILE });
    const p = await fresh.newPage();
    const freshErrors = trackErrors(p);
    await at("2026-12-10T08:00:00-03:00", p);
    await p.goto(`${server.url}/#/ajustes`);
    await p.waitForSelector('[data-route="ajustes"]');
    const [chooser] = await Promise.all([p.waitForEvent("filechooser"), p.getByRole("button", { name: "Importar backup" }).click()]);
    await chooser.setFiles({ name: backup.name, mimeType: "application/json", buffer: Buffer.from(backup.text) });
    await dialog("Substituir dados por este backup?", p).getByRole("button", { name: "Substituir dados" }).click();
    await p.getByText("Backup importado. Seus dados foram restaurados.").waitFor();
    await p.waitForFunction(() => !(history.state && (history.state as Record<string, unknown>).ascendSheet));

    await go("#/treino/historico", p);
    const list = p.getByRole("list", { name: "Treinos concluídos" });
    await list.locator(".glist__title").first().waitFor();
    assert.match((await list.locator(".glist__detail").allInnerTexts())[2]!, /2 séries, 1 sem registro/);
    await list.getByRole("link").last().click();
    await p.getByRole("heading", { name: "Pull", exact: true }).waitFor();
    assert.deepEqual(await p.locator(".result-stats dd").allInnerTexts(), ["0 s", "2", "1 sem registro", "2", "860 kg"]);

    await startDay("Pull", p);
    const rosca = card(ROSCA, p);
    assert.equal(await load(rosca, 1).inputValue(), "30", "último Pull: 30 × 11");
    assert.equal(await reps(rosca, 1).inputValue(), "");
    const tbar = card(TBAR, p);
    assert.equal(await load(tbar, 1).inputValue(), "50", "o Pull de 09/12 não registrou a remada: vale o de 08/12");
    assert.equal(await load(tbar, 2).inputValue(), "");
    assert.deepEqual(freshErrors, []);
    await fresh.close();
  });

  test("nenhum erro de JavaScript", () => {
    assert.deepEqual(errors, []);
  });
});
