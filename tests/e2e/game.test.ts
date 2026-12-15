// Jogo, etapa J2 (15/12/2026, docs/jogo.md), no app real: a aba Jogo nasce do zero no primeiro acesso;
// marcar um hábito na Rotina derruba o inimigo (placar, XP, nível); os atalhos da espada e da casinha
// abrem o Equipamento e a Casa; funciona offline; nada transborda; nenhum erro no console.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, saveDisplayName, screenTitle, waitForServiceWorkerControl } from "./support/app.ts";
import { auditLayout } from "./support/layout.ts";

let browser: Browser;
let server: StaticServer;
let context: BrowserContext;
let page: Page;
let errors: string[];

before(async () => {
  server = await startServer(buildApp("jogo").dir);
  browser = await launchBrowser();
  context = await browser.newContext({ ...MOBILE });
  page = await context.newPage();
  errors = trackErrors(page);
});

after(async () => {
  await context?.close();
  await browser?.close();
  await server?.close();
});

const text = async (l: Locator) => (await l.innerText()).replace(/\s+/g, " ").trim();

async function go(hash: string) {
  const url = `${server.url}/${hash}`;
  if (page.url() === url) await page.reload();
  else await page.goto(url);
  await page.waitForSelector(`[data-route="${hash.replace(/^#\//, "").split("/")[0] || "inicio"}"]`);
}

/** Espera a onda montar (some o carregamento) e devolve a cena. */
async function wave(): Promise<Locator> {
  await page.locator(".game__scene canvas[role=img]").waitFor();
  return page.locator(".game__scene canvas[role=img]");
}
const stat = (name: string) => page.locator(".game__stats div").filter({ has: page.locator("dt", { hasText: new RegExp(`^${name}$`) }) }).locator("dd");
const enemy = (name: string) => page.locator(".game__enemy").filter({ hasText: name });

/** O dia lógico de hoje em São Paulo (vira às 04:00), como o app calcula. */
function logicalToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)!.value;
  const day = new Date(`${get("year")}-${get("month")}-${get("day")}T12:00:00Z`);
  if (Number(get("hour")) < 4) day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

async function gameRecord(): Promise<{ id: string; startDay: string } | null> {
  return page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("ascend");
        req.onsuccess = () => {
          const db = req.result;
          const get = db.transaction("game", "readonly").objectStore("game").get("game");
          get.onsuccess = () => {
            db.close();
            resolve(get.result ?? null);
          };
          get.onerror = () => reject(get.error);
        };
        req.onerror = () => reject(req.error);
      }),
  );
}

describe("Jogo", () => {
  test("a aba Jogo é a quinta da navegação e abre do zero: onda 1, nível 1, vida cheia, começando hoje", async () => {
    await go("#/inicio");
    assert.equal(await gameRecord(), null, "nada do jogo é gravado antes de abrir a aba");
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    assert.deepEqual(await nav.getByRole("link").allInnerTexts(), ["Início", "Alimentação", "Treino", "Rotina", "Jogo"]);
    await nav.getByRole("link", { name: "Jogo" }).click();
    await page.waitForSelector('[data-route="jogo"]');
    assert.equal(await screenTitle(page), "Jogo");
    assert.equal(await (await wave()).getAttribute("aria-label"), "Onda 1, nível 1. Nenhum inimigo hoje.");
    assert.equal(await stat("XP").innerText(), "0/150");
    assert.equal(await stat("Vida").innerText(), "100/100");
    assert.equal(await stat("Força").innerText(), "0");
    assert.equal(await stat("Foco").innerText(), "0");
    assert.equal(await text(page.locator("#game-enemies")), "Nenhum inimigo hoje");
    const record = await gameRecord();
    assert.equal(record?.startDay, logicalToday(), "o jogo começa no dia em que a aba é aberta");
    assert.equal(await page.locator(".game__wave").count(), 1, "uma onda só: a de hoje");
    assert.equal(await page.evaluate(() => document.documentElement.dataset.area), "neutra", "o Jogo não pega a cor de nenhuma área");
  });

  test("um hábito de hoje vira inimigo; marcar na Rotina derruba: placar, XP e onda limpa (+1 nível)", async () => {
    await go("#/rotina");
    await page.getByRole("button", { name: "Novo hábito, dever ou lembrete" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("Nome").fill("Beber água");
    await sheet.getByRole("button", { name: "Salvar" }).click();
    await sheet.waitFor({ state: "hidden" });

    await go("#/jogo");
    assert.equal(await (await wave()).getAttribute("aria-label"), "Onda 1, nível 1. 0 de 1 inimigo derrubado.");
    assert.equal(await text(enemy("Beber água")), "Beber água Rotina, 10 XP de pé");
    assert.equal(await page.getByRole("img", { name: "0 derrubados, 0 perdidos" }).count(), 1, "placar 0 × 0");

    // Tocar no inimigo leva à aba da tarefa.
    await enemy("Beber água").click();
    await page.waitForSelector('[data-route="rotina"]');
    const ck = page.locator(".routine__item").filter({ hasText: "Beber água" }).locator(".ck");
    await ck.click();
    await page.waitForFunction((el) => (el as HTMLElement).dataset.state === "feito", await ck.elementHandle(), { timeout: 5000 });

    await go("#/jogo");
    assert.equal(await (await wave()).getAttribute("aria-label"), "Onda 1, nível 2. 1 de 1 inimigo derrubado.");
    assert.equal(await text(enemy("Beber água")), "Beber água Rotina, 10 XP derrubado");
    assert.equal(await page.getByRole("img", { name: "1 derrubado, 0 perdidos" }).count(), 1, "placar 1 × 0");
    assert.equal(await stat("XP").innerText(), "10/150");
    assert.equal(await stat("Vida").innerText(), "100/100");
    assert.equal(await page.getByText("Onda limpa! +1 nível.").count(), 1);
    assert.equal(await page.locator(".game__wave").getAttribute("data-outcome"), "limpa");
  });

  test("o atalho da espada abre o Equipamento: espada e armadura de madeira e a escada de materiais", async () => {
    await go("#/jogo");
    await wave();
    await page.getByRole("link", { name: "Equipamento: espada e armadura" }).click();
    await page.waitForSelector('[data-route="jogo"] .game__gear');
    assert.equal(new URL(page.url()).hash, "#/jogo/equipamento");
    assert.equal(await screenTitle(page), "Equipamento");
    assert.deepEqual(await page.locator(".game__gear h2").allInnerTexts(), ["Espada de madeira", "Armadura de madeira"]);
    const sword = page.getByRole("region", { name: "Espada de madeira" });
    assert.match(await text(sword), /Poder 0: \+0 de Força\. 0 de 10 pontos para Pedra\./);
    const steps = sword.getByRole("list", { name: "Materiais da espada" }).getByRole("listitem");
    assert.deepEqual(await steps.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))), ["Madeira, atual", "Pedra", "Ferro", "Ouro", "Diamante", "Prisma", "Cromática"]);
    const armor = page.getByRole("region", { name: "Armadura de madeira" });
    assert.match(await text(armor), /0 pontos de armadura\. Um dia ruim tira no máximo 50 XP e 50 de vida\. Faltam 4 ondas limpas para Pedra\./, "uma onda limpa já conta");
    await page.getByRole("link", { name: "Onda de hoje" }).click();
    await page.waitForSelector(".game__scene");
    assert.equal(new URL(page.url()).hash, "#/jogo");
  });

  test("o atalho da casinha abre a Casa: nome, nível, vida e XP com o que falta", async () => {
    await saveDisplayName(page, server.url, "Ana");
    await go("#/jogo");
    await wave();
    await page.getByRole("link", { name: "Casa: personagem, nível, vida e XP" }).click();
    await page.waitForSelector('[data-route="jogo"] .game__house');
    assert.equal(new URL(page.url()).hash, "#/jogo/casa");
    assert.equal(await screenTitle(page), "Casa");
    assert.equal(await page.locator("#house-name").innerText(), "Ana");
    assert.equal(await page.getByRole("img", { name: "Nível 2" }).count(), 1);
    assert.equal(await page.getByRole("img", { name: "Ana com espada de madeira e armadura de madeira" }).count(), 1);
    const vida = page.getByRole("progressbar", { name: "Vida" });
    const xp = page.getByRole("progressbar", { name: "XP" });
    assert.equal(await vida.getAttribute("aria-valuetext"), "100 de 100");
    assert.equal(await xp.getAttribute("aria-valuetext"), "10 de 150, faltam 140 para o nível 3");
    assert.equal(await stat("Ondas limpas").innerText(), "1");
    assert.equal(await stat("Quedas").innerText(), "0");
  });

  test("funciona offline depois da primeira visita", async () => {
    await go("#/jogo");
    await waitForServiceWorkerControl(page);
    await context.setOffline(true);
    await page.reload();
    assert.equal(await (await wave()).getAttribute("aria-label"), "Onda 1, nível 2. 1 de 1 inimigo derrubado.");
    await go("#/jogo/casa");
    await page.locator(".game__house").waitFor();
    await context.setOffline(false);
  });

  test("as três telas cabem no celular: sem rolagem lateral, texto legível, alvos de toque de 40px", async () => {
    for (const hash of ["#/jogo", "#/jogo/equipamento", "#/jogo/casa"]) {
      await go(hash);
      await page.locator(".game .game__panel").first().waitFor();
      const a = await auditLayout(page);
      assert.ok(a.overflowX <= 0, `${hash}: transborda ${a.overflowX}px`);
      assert.ok(a.minFont.size >= 13, `${hash}: texto de ${a.minFont.size}px ("${a.minFont.text}")`);
      assert.deepEqual(a.smallTargets, [], `${hash}: alvos de toque pequenos`);
      // A cena ocupa a largura do painel (não fica estreita no meio).
      if (hash === "#/jogo") {
        const box = await page.locator(".game__scene").boundingBox();
        const canvas = await page.locator(".game__scene canvas[role=img]").boundingBox();
        assert.ok(box && canvas && canvas.width >= box.width - 8, `cena com ${canvas?.width}px num quadro de ${box?.width}px`);
      }
    }
  });

  test("nenhum erro no console", () => {
    assert.deepEqual(errors, []);
  });
});
