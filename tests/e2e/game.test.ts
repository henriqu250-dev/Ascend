// Jogo, etapa J2 (15/12/2026, docs/jogo.md), no app real: a aba Jogo nasce do zero no primeiro acesso;
// marcar um hábito na Rotina derruba o inimigo (placar, XP, nível); os atalhos da espada e da casinha
// abrem o Equipamento e a Casa; funciona offline; nada transborda; nenhum erro no console.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, passOffer, saveDisplayName, screenTitle, waitForServiceWorkerControl, sheetSettled } from "./support/app.ts";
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
  await sheetSettled(page);
  const url = `${server.url}/${hash}`;
  if (page.url() === url) await page.reload();
  else await page.goto(url);
  await page.waitForSelector(`[data-route="${hash.replace(/^#\//, "").split("/")[0] || "inicio"}"]`);
  if (hash === "#/jogo") await passOffer(page);
}

/** Espera a tela do jogo desenhar e devolve o canvas (a descrição dele diz tudo o que está desenhado). */
async function stage(): Promise<Locator> {
  const canvas = page.locator(".game-stage canvas[role=img]");
  await canvas.waitFor();
  return canvas;
}
const sceneLabel = async () => (await stage()).getAttribute("aria-label");

/** O título da tela vira `want` (ou falha mostrando o que ficou). */
async function titleIs(want: string): Promise<void> {
  await page.waitForFunction((w) => document.querySelector("[data-screen-title]")?.textContent?.trim() === w, want, { timeout: 5000 }).catch(() => {});
  assert.equal(await screenTitle(page), want);
}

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


// ---------- monstros vivos (fase 1): o que já foi mostrado fica guardado ----------

type Encounter = { started: string[]; presenting: boolean };
const encounterOf = (p: Page): Promise<Encounter> =>
  p.evaluate(() => {
    const e = (globalThis as unknown as { __ascendEncounter?: Encounter }).__ascendEncounter;
    return { started: [...(e?.started ?? [])], presenting: e?.presenting ?? false };
  });

/** O registro do que este aparelho já mostrou hoje (store meta, chave game-encounter). */
async function seenRecord(p: Page): Promise<{ dayKey: string; entered: string[]; statuses: Record<string, string> } | null> {
  return p.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const req = indexedDB.open("ascend");
        req.onsuccess = () => {
          const db = req.result;
          const get = db.transaction("meta", "readonly").objectStore("meta").get("game-encounter");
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

async function goOn(p: Page, hash: string) {
  await sheetSettled(p);
  const url = `${server.url}/${hash}`;
  if (p.url() === url) await p.reload();
  else await p.goto(url);
  await p.waitForSelector(`[data-route="${hash.replace(/^#\//, "").split("/")[0] || "inicio"}"]`);
  if (hash === "#/jogo") await passOffer(p);
}

/** Cria um hábito de hoje na Rotina (e espera a folha fechar de vez, com o histórico já de volta). */
async function newHabit(p: Page, name: string) {
  await goOn(p, "#/rotina");
  await p.getByRole("button", { name: "Novo hábito, dever ou lembrete" }).click();
  const sheet = p.getByRole("dialog");
  await sheet.getByLabel("Nome").fill(name);
  await sheet.getByRole("button", { name: "Salvar" }).click();
  await sheet.waitFor({ state: "hidden" });
  await p.waitForFunction(() => !(history.state && (history.state as Record<string, unknown>).ascendSheet));
}

async function markDone(p: Page, name: string) {
  await goOn(p, "#/rotina");
  const ck = p.locator(".routine__item").filter({ hasText: name }).locator(".ck");
  await ck.click();
  await p.waitForFunction((el) => (el as HTMLElement).dataset.state === "feito", await ck.elementHandle(), { timeout: 5000 });
}

/** Espera a apresentação acabar com o ato `id` começado. */
async function waitStarted(p: Page, id: string) {
  await p.waitForFunction(
    (want) => {
      const e = (globalThis as unknown as { __ascendEncounter?: Encounter }).__ascendEncounter;
      return !!e && e.started.includes(want) && !e.presenting;
    },
    id,
    { timeout: 15000 },
  );
}

const newKeys = (before: string[] | undefined, after: string[] | undefined) => (after ?? []).filter((k) => !(before ?? []).includes(k));

/** Repete `check` até dar verdadeiro (ou falha depois de `ms`). */
async function poll(check: () => Promise<boolean>, what: string, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (await check()) return;
    await new Promise((ok) => setTimeout(ok, 100));
  }
  assert.fail(`esperou demais: ${what}`);
}

/** Erros do console das páginas abertas pelos testes dos monstros (conferidos no último teste). */
const extraErrors: string[][] = [];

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
    assert.equal(await sceneLabel(), "Onda 1, nível 2. 1 de 1 inimigo derrubado. Placar 1 a 0. Vida 100 de 100. XP 10 de 160. 1 moeda. Onda limpa!");
    assert.equal(await page.getByRole("button", { name: "Beber água: Rotina, 10 XP, derrubado" }).count(), 1);
  });

  test("o botão da espada abre o Equipamento (espada, armadura e o que falta) e o de voltar retorna ao combate", async () => {
    await go("#/jogo");
    await stage();
    await page.getByRole("link", { name: "Equipamento: espada e armadura" }).click();
    await page.waitForFunction(() => location.hash === "#/jogo/equipamento");
    // o link troca o endereço na hora; o título troca no "hashchange", um instante depois (com a cena animando,
    // às vezes depois da leitura): espera o título, que continua sendo conferido
    await titleIs("Equipamento");
    const slots = page.locator(".slot");
    await slots.first().waitFor();
    assert.deepEqual(await slots.evaluateAll((l) => l.map((x) => x.getAttribute("aria-label"))), ["Elmo: vazio", "Armadura: Túnica do Herói", "Botas: vazio", "Arma: Espada de Treino", "Escudo: vazio", "Acessório: vazio"]);
    await page.getByRole("button", { name: /^Arma: / }).click();
    await page.locator("dialog[open]").getByText("0 de 10 pontos de recorde para Pedra").waitFor();
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    await page.getByRole("button", { name: /^Armadura: / }).click();
    await page.locator("dialog[open]").getByText("Faltam 4 ondas limpas para Pedra").waitFor(); // a onda limpa de hoje já conta
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => !document.querySelector("dialog[open]"));
    await page.getByRole("link", { name: "Jogo", exact: true }).first().click();
    await page.waitForFunction(() => location.hash === "#/jogo");
    assert.match((await sceneLabel()) ?? "", /^Onda 1, nível 2\./);
  });

  test("o botão da casinha abre a Casa: nome, nível, vida, XP com o que falta, atributos e últimas ondas", async () => {
    await saveDisplayName(page, server.url, "Ana");
    await go("#/jogo");
    await stage();
    await page.getByRole("link", { name: "Casa: personagem, nível, vida e XP" }).click();
    await page.waitForFunction(() => location.hash === "#/jogo/casa");
    // o link troca o endereço na hora; o título troca no "hashchange", um instante depois (com a cena animando,
    // às vezes depois da leitura): espera o título, que continua sendo conferido
    await titleIs("Casa");
    assert.match(
      (await sceneLabel()) ?? "",
      /^Ana, nível 2, com Túnica do Herói e Espada de Treino\. Vida 100 de 100\. XP 10 de 160, faltam 150 para o nível 3\. Força nível 1, Inteligência nível 1, Sabedoria nível 1, Disciplina nível 1, Social nível 1, Vitalidade nível 1\. 1 onda limpa, 0 quedas, 0 chefes derrotados\. Próximo chefe no nível 10\. Últimas ondas: \d+ [a-z]{3} onda limpa\.$/,
    );
    await page.getByRole("link", { name: "Voltar ao combate" }).click();
    await page.waitForFunction(() => location.hash === "#/jogo");
  });

  test("tocar no mercador abre a loja; sem moedas suficientes não compra, e o que não tem preço só se olha", async () => {
    await go("#/jogo");
    await stage();
    await page.getByRole("link", { name: "Mercador: ver a loja" }).click();
    await page.waitForFunction(() => location.hash === "#/jogo/loja");
    await page.getByRole("button", { name: "Companheiros", exact: true }).click();
    const cards = page.getByRole("list", { name: "Companheiros" }).getByRole("button");
    await cards.first().waitFor();
    assert.deepEqual(await cards.evaluateAll((b) => b.map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ").trim())).then((l) => l.slice(0, 5)), [
      "Gato Místico 3 moedas",
      "Raposa Mágica 3 moedas",
      "Pequeno Dragão 10 moedas",
      "Lobo Companheiro 15 moedas",
      "Rara Coruja Sábia 24 moedas",
    ]);
    await page.getByRole("button", { name: /^Gato Místico/ }).click();
    const sheet = page.getByRole("dialog", { name: "Gato Místico" });
    assert.equal(await sheet.getByRole("button", { name: "Faltam 2 moedas" }).isDisabled(), true, "1 moeda não compra o gato");
    await page.keyboard.press("Escape");
    await sheet.waitFor({ state: "hidden" });
    await cards.filter({ hasText: "Pinguim de Gelo" }).click();
    const soon = page.getByRole("dialog", { name: "Pinguim de Gelo" });
    await soon.getByText("Bloqueado: o preço ainda não foi definido.").waitFor();
    assert.equal(await soon.getByRole("button", { name: /Comprar|Faltam/ }).count(), 0);
    await page.keyboard.press("Escape");
    await soon.waitFor({ state: "hidden" });
    await page.getByRole("link", { name: "Fechar a loja e voltar à batalha" }).click();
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
    // o combate cartoon espera a 30 quadros por segundo (Etapa 3; antes eram 24): a folga é a da medição
    assert.ok(calm.frames >= 25 && calm.frames <= 66, `ambiente: 2 s com ${calm.frames} quadros (pede 30 por segundo, não 60)`);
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

  test("o combate e a Casa cabem no celular: sem rolagem, alvos de toque de 40px, pixels nítidos", async () => {
    for (const hash of ["#/jogo", "#/jogo/casa"]) {
      await go(hash);
      const canvas = await stage();
      const a = await auditLayout(page);
      assert.ok(a.overflowX <= 0, `${hash}: transborda ${a.overflowX}px`);
      assert.deepEqual(a.smallTargets, [], `${hash}: alvos de toque pequenos`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollHeight <= window.innerHeight + 1), true, `${hash}: a página não rola`);
      // Cada pixel da arte vira um quadrado inteiro de pixels da tela (sem borrar).
      const px = await canvas.evaluate((c) => ({ w: (c as HTMLCanvasElement).width, cssW: c.getBoundingClientRect().width, dpr: devicePixelRatio, style: getComputedStyle(c).imageRendering }));
      assert.ok(Math.abs(px.w - px.cssW * px.dpr) < 0.5, `${hash}: canvas ${px.w} para ${px.cssW}px × ${px.dpr}`);
      // o combate já é cartoon (Etapa 3), com a arte suavizada; as salas ainda são em pixel art
      assert.equal(px.style, hash === "#/jogo" ? "auto" : "pixelated");
    }
  });


  test("monstros vivos: a entrada de um monstro novo começa uma vez e não repete ao recarregar", async () => {
    await newHabit(page, "Ler 10 páginas");
    const before = (await seenRecord(page))?.entered;
    await go("#/jogo");
    await poll(async () => newKeys(before, (await seenRecord(page))?.entered).length > 0 && !(await encounterOf(page)).presenting, "a entrada do monstro novo");
    const record = await seenRecord(page);
    const added = newKeys(before, record?.entered);
    assert.equal(added.length, 1, "um monstro novo entrou");
    const enc = await encounterOf(page);
    assert.equal(enc.started.filter((id) => id === `entrada:${added[0]}`).length, 1);
    assert.equal(record?.dayKey, logicalToday());
    await page.reload();
    await stage();
    await page.waitForTimeout(1500);
    assert.deepEqual((await encounterOf(page)).started, [], "recarregar não apresenta nada de novo");
    assert.equal(await page.getByRole("button", { name: "Pular apresentação" }).count(), 0);
  });

  test("monstros vivos: com vários monstros novos, tocar na tela pula a apresentação e tudo fica marcado", async () => {
    for (const n of ["Alongar", "Meditar", "Arrumar a cama"]) await newHabit(page, n);
    const before = (await seenRecord(page))?.entered;
    await go("#/jogo");
    const skip = page.getByRole("button", { name: "Pular apresentação" });
    await skip.waitFor();
    await skip.click();
    await skip.waitFor({ state: "detached" });
    const enc = await encounterOf(page);
    assert.equal(enc.presenting, false);
    const added = newKeys(before, (await seenRecord(page))?.entered);
    assert.equal(added.length, 3, "os 3 contam como mostrados");
    const startedNow = enc.started.filter((id) => id.startsWith("entrada:")).length;
    await page.waitForTimeout(2000);
    assert.equal((await encounterOf(page)).started.filter((id) => id.startsWith("entrada:")).length, startedNow, "depois de pular nenhuma entrada começa");
  });

  test("monstros vivos: tarefa marcada na aba Rotina derruba o monstro uma vez (recarregar não repete)", async () => {
    const before = await seenRecord(page);
    const already = (await encounterOf(page)).started.filter((id) => id.startsWith("golpe:"));
    await markDone(page, "Ler 10 páginas");
    await go("#/jogo");
    await poll(async () => (await encounterOf(page)).started.some((id) => id.startsWith("golpe:") && !already.includes(id)), "o golpe");
    const golpes = (await encounterOf(page)).started.filter((id) => id.startsWith("golpe:") && !already.includes(id));
    assert.equal(golpes.length, 1, `um golpe só (${golpes.join(", ")})`);
    await waitStarted(page, golpes[0]!);
    const struck = golpes[0]!.slice("golpe:".length);
    assert.equal(before?.statuses[struck], "pendente", "era um monstro visto de pé");
    assert.equal((await seenRecord(page))?.statuses[struck], "feito");
    await page.reload();
    await stage();
    await page.waitForTimeout(1500);
    assert.deepEqual((await encounterOf(page)).started.filter((id) => id.startsWith("golpe:")), []);
  });

  test("monstros vivos: com o app fechado, a tarefa feita em outra página derruba o monstro na próxima abertura, uma vez", async () => {
    await go("#/jogo");
    await stage();
    await page.close();
    const other = await context.newPage();
    extraErrors.push(trackErrors(other));
    await markDone(other, "Meditar");
    await other.close();
    page = await context.newPage();
    extraErrors.push(trackErrors(page));
    await go("#/jogo");
    await poll(async () => (await encounterOf(page)).started.some((id) => id.startsWith("golpe:")), "o golpe ao abrir");
    const golpes = (await encounterOf(page)).started.filter((id) => id.startsWith("golpe:"));
    assert.equal(golpes.length, 1);
    await waitStarted(page, golpes[0]!);
    await page.reload();
    await stage();
    await page.waitForTimeout(1500);
    assert.deepEqual((await encounterOf(page)).started, []);
  });

  test("monstros vivos: recriar a cena no meio da entrada (dados relidos, tela redimensionada) não recomeça nada", async () => {
    await newHabit(page, "Regar as plantas");
    const before = (await seenRecord(page))?.entered;
    const already = (await encounterOf(page)).started;
    await go("#/jogo");
    await poll(async () => (await encounterOf(page)).started.some((id) => id.startsWith("entrada:") && !already.includes(id)), "a entrada começar", 10000);
    // no meio da entrada: os dados são relidos (a tela é recriada) e o tamanho muda
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await page.setViewportSize({ width: 380, height: 820 });
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await page.waitForFunction(() => !(globalThis as unknown as { __ascendEncounter: Encounter }).__ascendEncounter.presenting, undefined, { timeout: 15000 });
    await page.setViewportSize(MOBILE.viewport!);
    const added = newKeys(before, (await seenRecord(page))?.entered);
    assert.equal(added.length, 1);
    const enc = await encounterOf(page);
    assert.equal(enc.started.filter((id) => id === `entrada:${added[0]}`).length, 1, "a entrada começou uma vez só");
    assert.equal(new Set(enc.started).size, enc.started.length, "nenhum ato repetido");
  });

  test("monstros vivos: com \"reduzir movimento\", nada é apresentado e o monstro fica marcado como mostrado", async () => {
    const still = await browser.newContext({ ...MOBILE, reducedMotion: "reduce" });
    const p = await still.newPage();
    const errs = trackErrors(p);
    try {
      await newHabit(p, "Beber água");
      await goOn(p, "#/jogo");
      await p.locator(".game-stage canvas[role=img]").waitFor();
      await p.waitForTimeout(1500);
      assert.deepEqual((await encounterOf(p)).started, []);
      assert.equal(await p.getByRole("button", { name: "Pular apresentação" }).count(), 0);
      const rec = await seenRecord(p);
      assert.equal(rec?.entered.length, 1, "conta como mostrado");
      assert.deepEqual(errs, []);
    } finally {
      await still.close();
    }
  });

  test("monstros vivos: o dia vira às 04:00 com o Jogo aberto, sem quebrar, e o encontro passa a ser o do dia novo", async () => {
    const ctx = await browser.newContext({ ...MOBILE });
    const p = await ctx.newPage();
    const errs = trackErrors(p);
    try {
      await newHabit(p, "Ler antes de dormir");
      // 03:58:30 do dia seguinte em São Paulo: ainda é o mesmo dia lógico (vira às 04:00)
      const real = new Date();
      const next = new Date(Date.UTC(real.getUTCFullYear(), real.getUTCMonth(), real.getUTCDate() + (real.getUTCHours() >= 7 ? 1 : 0), 6, 58, 30));
      await p.clock.install({ time: next });
      await goOn(p, "#/jogo");
      await p.locator(".game-stage canvas[role=img]").waitFor();
      await p.clock.runFor(3000);
      const before = await p.evaluate(() => (globalThis as unknown as { __ascendEncounter: { dayKey: string } }).__ascendEncounter.dayKey);
      await p.clock.runFor(150_000); // passa das 04:00: o relógio da tela muda antes dos dados serem relidos
      await p.clock.runFor(3000);
      // o relógio é simulado, mas o banco relê em tempo real: quando o desenho é rápido, os minutos simulados acabam antes dele
      let after = before;
      for (let i = 0; i < 50 && after === before; i++) {
        await new Promise((r) => setTimeout(r, i === 0 ? 0 : 200));
        after = await p.evaluate(() => (globalThis as unknown as { __ascendEncounter: { dayKey: string } }).__ascendEncounter.dayKey);
      }
      assert.notEqual(after, before, `o encontro passou para o dia novo (${before} → ${after})`);
      assert.equal(await p.locator(".game-stage canvas[role=img]").count(), 1, "a tela do jogo continua lá");
      assert.deepEqual(errs, []);
    } finally {
      await ctx.close();
    }
  });

  test("nenhum erro no console", () => {
    assert.deepEqual(errors, []);
    assert.deepEqual(extraErrors.flat(), []);
  });
});
