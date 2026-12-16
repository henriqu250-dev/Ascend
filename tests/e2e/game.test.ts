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

/** Espera a tela do jogo desenhar e devolve o canvas (a descrição dele diz tudo o que está desenhado). */
async function stage(): Promise<Locator> {
  const canvas = page.locator(".game-stage canvas[role=img]");
  await canvas.waitFor();
  return canvas;
}
const sceneLabel = async () => (await stage()).getAttribute("aria-label");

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
  test("a aba Jogo é a quinta da navegação e abre do zero em tela cheia: onda 1, nível 1, vida cheia, começando hoje", async () => {
    await go("#/inicio");
    assert.equal(await gameRecord(), null, "nada do jogo é gravado antes de abrir a aba");
    const nav = page.getByRole("navigation", { name: "Navegação principal" });
    assert.deepEqual(await nav.getByRole("link").allInnerTexts(), ["Início", "Alimentação", "Treino", "Rotina", "Jogo"]);
    await nav.getByRole("link", { name: "Jogo" }).click();
    await page.waitForSelector('[data-route="jogo"]');
    assert.equal(await screenTitle(page), "Jogo");
    assert.equal(await sceneLabel(), "Onda 1, nível 1. Nenhum inimigo hoje. Placar 0 a 0. Vida 100 de 100. XP 0 de 150. 0 moedas.");
    const record = await gameRecord();
    assert.equal(record?.startDay, logicalToday(), "o jogo começa no dia em que a aba é aberta");
    assert.equal(await page.evaluate(() => document.documentElement.dataset.area), "neutra", "o Jogo não pega a cor de nenhuma área");

    // Tela cheia: o desenho cobre tudo, do topo até a barra de navegação, de lado a lado.
    const viewport = page.viewportSize()!;
    const navBox = (await nav.boundingBox())!;
    const canvas = (await (await stage()).boundingBox())!;
    assert.equal(Math.round(canvas.x), 0);
    assert.equal(Math.round(canvas.y), 0);
    assert.ok(canvas.width >= viewport.width - 1, `largura ${canvas.width} de ${viewport.width}`);
    assert.ok(canvas.y + canvas.height >= navBox.y - 1, `o desenho termina em ${canvas.y + canvas.height}, a barra começa em ${navBox.y}`);
    assert.equal(await page.locator(".screen-header, .card").count(), 0, "sem cabeçalho nem cartões do app por cima");
  });

  test("um hábito de hoje vira monstro; tocar mostra a tarefa e leva à Rotina; marcar derruba: placar, XP e onda limpa", async () => {
    await go("#/rotina");
    await page.getByRole("button", { name: "Novo hábito, dever ou lembrete" }).click();
    const sheet = page.getByRole("dialog");
    await sheet.getByLabel("Nome").fill("Beber água");
    await sheet.getByRole("button", { name: "Salvar" }).click();
    await sheet.waitFor({ state: "hidden" });

    await go("#/jogo");
    assert.equal(await sceneLabel(), "Onda 1, nível 1. 0 de 1 inimigo derrubado. Placar 0 a 0. Vida 100 de 100. XP 0 de 150. 0 moedas.");
    const monster = page.getByRole("button", { name: "Beber água: Rotina, 10 XP, de pé" });
    assert.equal(await monster.getAttribute("aria-pressed"), "false");
    await monster.click();
    assert.equal(await monster.getAttribute("aria-pressed"), "true");
    assert.equal(await page.locator(".game-stage [role=status]").innerText(), "Beber água: Rotina, 10 XP, de pé.");
    // Tocar fora fecha; tocar de novo abre.
    await page.getByRole("button", { name: "Fechar detalhes do monstro" }).click({ position: { x: 10, y: 200 } });
    assert.equal(await monster.getAttribute("aria-pressed"), "false");
    await monster.click();
    await page.getByRole("link", { name: "Abrir Beber água na aba Rotina" }).click();
    await page.waitForSelector('[data-route="rotina"]');

    const ck = page.locator(".routine__item").filter({ hasText: "Beber água" }).locator(".ck");
    await ck.click();
    await page.waitForFunction((el) => (el as HTMLElement).dataset.state === "feito", await ck.elementHandle(), { timeout: 5000 });

    await go("#/jogo");
    assert.equal(await sceneLabel(), "Onda 1, nível 2. 1 de 1 inimigo derrubado. Placar 1 a 0. Vida 100 de 100. XP 10 de 150. 1 moeda. Onda limpa!");
    assert.equal(await page.getByRole("button", { name: "Beber água: Rotina, 10 XP, derrubado" }).count(), 1);
  });

  test("o botão da espada abre o Equipamento (espada, armadura e o que falta) e o de voltar retorna ao combate", async () => {
    await go("#/jogo");
    await stage();
    await page.getByRole("link", { name: "Equipamento: espada e armadura" }).click();
    await page.waitForFunction(() => location.hash === "#/jogo/equipamento");
    assert.equal(await screenTitle(page), "Equipamento");
    assert.equal(
      await sceneLabel(),
      "Espada de madeira: poder 0, +0 de Força. 0 de 10 pontos para Pedra. Armadura de madeira: 0 pontos; um dia ruim tira no máximo 50 XP e 50 de vida. Faltam 4 ondas limpas para Pedra.",
      "a onda limpa de hoje já conta para a armadura",
    );
    await page.getByRole("link", { name: "Voltar ao combate" }).click();
    await page.waitForFunction(() => location.hash === "#/jogo");
    assert.match((await sceneLabel()) ?? "", /^Onda 1, nível 2\./);
  });

  test("o botão da casinha abre a Casa: nome, nível, vida, XP com o que falta, atributos e últimas ondas", async () => {
    await saveDisplayName(page, server.url, "Ana");
    await go("#/jogo");
    await stage();
    await page.getByRole("link", { name: "Casa: personagem, nível, vida e XP" }).click();
    await page.waitForFunction(() => location.hash === "#/jogo/casa");
    assert.equal(await screenTitle(page), "Casa");
    assert.match(
      (await sceneLabel()) ?? "",
      /^Ana, nível 2, com espada de madeira e armadura de madeira\. Vida 100 de 100\. XP 10 de 150, faltam 140 para o nível 3\. Força 0, Foco 0, 1 onda limpa, 0 quedas, 0 chefes derrotados\. Próximo chefe no nível 10\. Últimas ondas: \d+ [a-z]{3} onda limpa\.$/,
    );
    await page.getByRole("link", { name: "Voltar ao combate" }).click();
    await page.waitForFunction(() => location.hash === "#/jogo");
  });

  test("o botão da lojinha abre os bichinhos com preço; sem moedas suficientes não compra, e os sem desenho ficam para depois", async () => {
    await go("#/jogo");
    await stage();
    await page.getByRole("link", { name: "Lojinha de bichinhos" }).click();
    await page.waitForFunction(() => location.hash === "#/jogo/loja");
    assert.match((await sceneLabel()) ?? "", /^Lojinha\. 1 moeda\. Patinho: 2 moedas, Capivara: em breve, Gato: 3 moedas, /);
    const cells = page.locator(".game-stage button[aria-pressed]");
    assert.deepEqual(await cells.evaluateAll((b) => b.map((x) => x.getAttribute("aria-label"))), [
      "Patinho, 2 moedas",
      "Capivara, 2 moedas",
      "Gato, 3 moedas",
      "Raposa, 3 moedas",
      "Cachorro caramelo, 5 moedas",
      "Biscoito, 7 moedas",
      "Dragãozinho, 10 moedas",
      "Panda, 12 moedas",
      "Lobo espiritual, 15 moedas",
    ]);
    await page.getByRole("button", { name: "Gato, 3 moedas" }).click();
    const action = page.getByRole("button", { name: "Faltam 2" });
    assert.equal(await action.getAttribute("aria-disabled"), "true", "1 moeda não compra o gato");
    await page.getByRole("button", { name: "Capivara, 2 moedas" }).click();
    assert.equal(await page.getByRole("button", { name: "Em breve" }).getAttribute("aria-disabled"), "true");
    await page.getByRole("link", { name: "Voltar ao combate" }).click();
    await page.waitForFunction(() => location.hash === "#/jogo");
  });

  test("cenário vivo e leve: repinta no ritmo do ambiente, rápido mesmo com a CPU 4× mais lenta, e muda com o tempo", async () => {
    await go("#/jogo");
    const canvas = await stage();
    await page.waitForTimeout(1200); // cenário carregado e eventos da visita terminados
    const stats = () => page.evaluate(() => { const s = (globalThis as unknown as { __ascendPaint: { frames: number; totalMs: number; maxMs: number } }).__ascendPaint; return { frames: s.frames, avg: s.totalMs / Math.max(1, s.frames) }; });
    const reset = () => page.evaluate(() => (globalThis as unknown as { __ascendPaint: { reset(): void } }).__ascendPaint.reset());
    const shot1 = await canvas.screenshot();
    await reset();
    await page.waitForTimeout(2000);
    const calm = await stats();
    assert.ok(calm.frames >= 25 && calm.frames <= 60, `ambiente: 2 s com ${calm.frames} quadros (pede 24 por segundo, não 60)`);
    const shot2 = await canvas.screenshot();
    assert.ok(!shot1.equals(shot2), "o cenário mudou sozinho (vento, chama, vaga-lumes)");
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await reset();
    await page.waitForTimeout(3000);
    const slow = await stats();
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 1 });
    await cdp.detach();
    assert.ok(slow.frames >= 30, `CPU 4× mais lenta ainda anima (${slow.frames} quadros em 3 s)`);
    assert.ok(slow.avg < 25, `CPU 4× mais lenta: ${slow.avg.toFixed(1)} ms por quadro em média`);
  });

  test("com \"reduzir movimento\", o combate é um quadro parado (nada repinta à toa)", async () => {
    const still = await browser.newContext({ ...MOBILE, reducedMotion: "reduce" });
    const p = await still.newPage();
    const errs = trackErrors(p);
    try {
      await p.goto(`${server.url}/#/jogo`);
      await p.locator(".game-stage canvas[role=img]").waitFor();
      await p.waitForTimeout(1500);
      const count = () => p.evaluate(() => (globalThis as unknown as { __ascendPaint: { frames: number } }).__ascendPaint.frames);
      const a = await count();
      assert.ok(a >= 1, "pintou o quadro parado");
      await p.waitForTimeout(1500);
      assert.equal(await count(), a, "parado: nenhum quadro novo");
      assert.deepEqual(errs, []);
    } finally {
      await still.close();
    }
  });

  test("funciona offline depois da primeira visita", async () => {
    await go("#/jogo");
    await waitForServiceWorkerControl(page);
    await context.setOffline(true);
    await page.reload();
    assert.match((await sceneLabel()) ?? "", /^Onda 1, nível 2\. 1 de 1 inimigo derrubado\./);
    await go("#/jogo/casa");
    assert.match((await sceneLabel()) ?? "", /^Ana, nível 2/);
    await context.setOffline(false);
  });

  test("as quatro telas cabem no celular: sem rolagem, alvos de toque de 40px, pixels nítidos", async () => {
    for (const hash of ["#/jogo", "#/jogo/equipamento", "#/jogo/casa", "#/jogo/loja"]) {
      await go(hash);
      const canvas = await stage();
      const a = await auditLayout(page);
      assert.ok(a.overflowX <= 0, `${hash}: transborda ${a.overflowX}px`);
      assert.deepEqual(a.smallTargets, [], `${hash}: alvos de toque pequenos`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1), true, `${hash}: a página não rola`);
      // Cada pixel da arte vira um quadrado inteiro de pixels da tela (sem borrar).
      const px = await canvas.evaluate((c) => ({ w: (c as HTMLCanvasElement).width, cssW: c.getBoundingClientRect().width, dpr: devicePixelRatio, style: getComputedStyle(c).imageRendering }));
      assert.ok(Math.abs(px.w - px.cssW * px.dpr) < 0.5, `${hash}: canvas ${px.w} para ${px.cssW}px × ${px.dpr}`);
      assert.equal(px.style, "pixelated");
    }
  });

  test("nenhum erro no console", () => {
    assert.deepEqual(errors, []);
  });
});
