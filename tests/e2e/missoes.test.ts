// Missões secundárias (RPG, Etapa 2; docs/rpg-etapa2.md) pela interface, no app real. Relógio simulado: 14/12/2026 é uma
// segunda. Correr e fechar o dia perfeito leva ao nível 2, quando os moradores começam a aparecer.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, BrowserContextOptions, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, waitForServiceWorkerControl, sheetSettled } from "./support/app.ts";

let browser: Browser;
let server: StaticServer;
before(async () => {
  server = await startServer(buildApp("missoes").dir);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

const DESKTOP: BrowserContextOptions = { viewport: { width: 1366, height: 768 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" };

async function go(page: Page, hash: string) {
  await sheetSettled(page);
  await page.goto(`${server.url}/${hash}`);
  await page.waitForSelector(`[data-route="${hash.replace(/^#\//, "").split("/")[0]}"]`);
}
async function reopen(page: Page, day: string, hash = "#/jogo") {
  await page.clock.setFixedTime(new Date(`${day}T10:00:00-03:00`));
  await page.goto("about:blank");
  await go(page, hash);
}
const talk = (page: Page) => page.locator(".talk");
const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const npc = (page: Page, id: string) => page.locator(`.square__npc[data-npc="${id}"]`);
const people = (page: Page) => page.locator(".square__npc").evaluateAll((l) => l.map((b) => (b as HTMLElement).dataset.npc!).sort());
interface Square {
  here: { npc: string; spot: number; since: number }[];
  left: Record<string, number>;
  nextAt: number;
}
/** Lê a praça gravada; com `value`, grava antes. */
const square = (page: Page, value: Square | null = null) =>
  page.evaluate(
    (value) =>
      new Promise<Square>((ok, no) => {
        const q = indexedDB.open("ascend");
        q.onerror = () => no(q.error);
        q.onsuccess = () => {
          const tx = q.result.transaction("meta", "readwrite");
          if (value) tx.objectStore("meta").put({ key: "game-square", ...value });
          const g = tx.objectStore("meta").get("game-square");
          tx.oncomplete = () => {
            q.result.close();
            ok(g.result as Square);
          };
        };
      }),
    value,
  );
/** Põe estes moradores nestes pontos, com a próxima chegada daqui a três horas. */
async function setSquare(page: Page, here: (readonly [string, number])[]) {
  const now = await page.evaluate(() => Date.now());
  return square(page, { here: here.map(([npc, spot], i) => ({ npc, spot, since: now - 1000 + i })), left: {}, nextAt: now + 3 * 3_600_000 });
}
/** O relógio anda e o app volta ao primeiro plano (é quando as telas conferem a hora). */
async function wake(page: Page, at: string) {
  await page.clock.setFixedTime(new Date(at));
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
}
/** Vai à vila e toca em quem tem o pedido. Nada abre sozinho. */
async function meet(page: Page) {
  await go(page, "#/jogo/vila");
  const caller = page.locator('.square__npc[data-notice="pedido"]');
  await caller.waitFor();
  assert.equal(await talk(page).count(), 0, "ninguém fala antes do toque");
  await caller.click();
  await talk(page).waitFor();
}
/** Passa as falas até o pedido. Tocar completa a fala; tocar de novo segue. */
async function toOffer(page: Page) {
  if ((await talk(page).count()) === 0) await meet(page);
  for (let i = 0; i < 12 && !(await button(page, "Aceitar").isVisible()); i++) await button(page, "Continuar").click();
  await button(page, "Aceitar").waitFor();
}
const missions = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ mission: string; status: string; day: string; xp: number; coins: number }[]>((ok, no) => {
        const q = indexedDB.open("ascend");
        q.onerror = () => no(q.error);
        q.onsuccess = () => {
          const g = q.result.transaction("missions").objectStore("missions").getAll();
          g.onsuccess = () => {
            q.result.close();
            ok(g.result as never);
          };
        };
      }),
  );
/** Nível, XP e moedas lidos do combate; o atributo, da Evolução. */
async function hud(page: Page) {
  await page.goto("about:blank");
  await go(page, "#/jogo");
  const label = await page.locator(".game-stage canvas[role=img]").getAttribute("aria-label");
  const m = /nível (\d+)\..*XP (\d+) de \d+\. (\d+) moeda/s.exec(label!)!;
  return { level: Number(m[1]), xp: Number(m[2]), coins: Number(m[3]) };
}

/** App no nível 2, em 15/12, com o sorteio fixado nas flexões do Cavaleiro (15 XP de Força e 1 moeda). */
async function levelTwo(run: (page: Page) => Promise<void>, options: BrowserContextOptions = MOBILE) {
  const context = await browser.newContext(options);
  await context.addInitScript(() => {
    Math.random = () => 0.08;
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  const errors = trackErrors(page);
  try {
    await reopen(page, "2026-12-14", "#/jogo");
    await page.locator(".game-stage canvas[role=img]").waitFor();
    assert.equal(await talk(page).count(), 0, "no nível 1 ninguém aparece");
    await go(page, "#/rotina");
    await button(page, "Novo hábito, dever ou lembrete").click();
    await page.getByRole("dialog").getByLabel("Nome").fill("Correr");
    await page.getByRole("dialog").getByRole("button", { name: "Salvar" }).click();
    await page.locator(".routine__item .ck").click();
    await page.locator('.routine__item .ck[data-state="feito"]').waitFor();
    await reopen(page, "2026-12-15");
    await run(page);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

describe("missões da vila", () => {
  test("receber, aceitar, concluir e ser recompensado uma vez; tudo continua depois de recarregar", () =>
    levelTwo(async (page) => {
      await page.locator(".game-stage canvas[role=img]").waitFor();
      assert.equal(await talk(page).count(), 0, "o combate abre sem conversa");
      await page.getByRole("link", { name: "Ir à vila: há um pedido novo" }).click();
      await toOffer(page);
      const text = (await talk(page).innerText()).replace(/\s+/g, " ");
      for (const part of ["Cavaleiro", "Desafio das flexões", "Fazer 10 flexões.", "Pare se sentir dor", "+15 XP", "Força", "+1 moeda", "Até o fim do dia"]) assert.ok(text.includes(part), part);
      // sair no meio e voltar: a mesma missão espera
      await page.reload();
      await toOffer(page);
      await button(page, "Aceitar").click();
      await page.getByRole("status").getByText("Assim que se fala!").waitFor();
      await button(page, "Continuar").click();
      assert.equal(await npc(page, "cavaleiro").getAttribute("data-notice"), "andamento");
      await page.getByRole("link", { name: "‹ Jogo" }).click();
      const badge = page.locator(".mission-badge");
      await badge.waitFor();
      const before = await hud(page);
      await button(page, "Desafio das flexões: Missão, 15 XP, de pé").waitFor();
      await page.waitForFunction(() => !(globalThis as unknown as { __ascendEncounter: { presenting: boolean } }).__ascendEncounter.presenting);
      assert.deepEqual([before.level, (await missions(page)).map((m) => m.status)], [2, ["aceita"]]);

      await badge.click();
      await button(page, "Concluir missão").click();
      await page.getByRole("dialog").getByRole("button", { name: "Cancelar" }).click();
      assert.equal((await missions(page))[0]!.status, "aceita", "cancelar não conclui");
      await button(page, "Concluir missão").click();
      await button(page, "Já fiz").dblclick();
      await page.getByRole("heading", { name: "Missão concluída" }).waitFor();
      assert.match(await talk(page).innerText(), /\+15 XP[\s\S]*Força[\s\S]*\+1 moeda/);
      await button(page, "Voltar ao jogo").click();
      await page.waitForFunction(() => location.hash === "#/jogo");
      // a missão também estava em campo: agora o inimigo dela cai, sem entrar no placar da onda
      await page.waitForFunction(() => (globalThis as unknown as { __ascendEncounter: { started: string[] } }).__ascendEncounter.started.includes("golpe:missao:2026-12-15"));
      assert.match((await page.locator(".game-stage canvas[role=img]").getAttribute("aria-label"))!, /0 de 1 inimigo derrubado\. Placar 0 a 0/);
      await page.locator(".game-stage canvas[role=img]").waitFor();
      assert.equal(await badge.count(), 0);
      const paid = { level: 2, xp: before.xp + 15, coins: before.coins + 1 };
      assert.deepEqual(await hud(page), paid);
      assert.deepEqual(await hud(page), paid, "recarregar não paga de novo");

      await go(page, "#/jogo/evolucao");
      assert.match(await page.locator('.evolution__attribute[data-attribute="forca"]').innerText(), /15 de 50 XP/);
      await page.getByRole("link", { name: /^Missões/ }).click();
      const row = page.getByRole("list", { name: "Missões anteriores" }).locator(".glist__row");
      assert.match((await row.innerText()).replace(/\s+/g, " "), /Desafio das flexões.*Concluída.*Cavaleiro.*\+15 XP em Força.*\+1 moeda/);
      assert.equal(await button(page, "Concluir missão").count(), 0);
    }));

  test("recusar: o jogo segue, hoje não insiste, amanhã vem outra; a que vence fica no histórico sem custo", () =>
    levelTwo(async (page) => {
      await toOffer(page);
      await button(page, "Recusar").click();
      await page.getByRole("status").getByText("Entendo.").waitFor();
      await button(page, "Continuar").click();
      await talk(page).waitFor({ state: "detached" });
      assert.equal(await page.locator('.square__npc[data-notice="pedido"]').count(), 0, "hoje não insiste");
      const before = await hud(page);
      await reopen(page, "2026-12-16");
      await toOffer(page);
      await button(page, "Aceitar").click();
      await button(page, "Continuar").click();
      const list = await missions(page);
      assert.deepEqual(list.map((m) => m.status), ["recusada", "aceita"]);
      assert.notEqual(list[0]!.mission, list[1]!.mission);
      await reopen(page, "2026-12-20", "#/jogo/missoes");
      const row = page.getByRole("list", { name: "Missões anteriores" }).locator(".glist__row");
      await row.first().waitFor();
      const rows = (await row.allInnerTexts()).map((t) => /Prazo encerrado|Recusada|Concluída/.exec(t)?.[0]);
      assert.deepEqual(rows, ["Prazo encerrado", "Recusada"]);
      assert.equal(before.coins, 1);
    }));

  test("duas abas: concluir nas duas paga uma vez", () =>
    levelTwo(async (page) => {
      await toOffer(page);
      await button(page, "Aceitar").click();
      await button(page, "Continuar").click();
      const before = await hud(page);
      const other = await page.context().newPage();
      await other.clock.setFixedTime(new Date("2026-12-15T10:00:00-03:00"));
      for (const p of [page, other]) {
        await go(p, "#/jogo/missoes");
        await button(p, "Concluir missão").click();
      }
      await button(page, "Já fiz").click();
      await page.getByRole("heading", { name: "Missão concluída" }).waitFor();
      await button(other, "Já fiz").click();
      await other.getByText("Esta missão já tinha sido concluída.").first().waitFor();
      assert.deepEqual(await hud(page), { level: 2, xp: before.xp + 15, coins: before.coins + 1 });
    }));

  test("sem internet: a conversa aparece com a arte e a missão conclui", () =>
    levelTwo(async (page) => {
      await waitForServiceWorkerControl(page);
      await page.reload();
      await meet(page);
      await page.context().setOffline(true);
      await page.reload();
      await toOffer(page);
      const sizes = await page.locator(".square img").evaluateAll((l) => Promise.all(l.map(async (i) => (await (i as HTMLImageElement).decode(), (i as HTMLImageElement).naturalWidth))));
      assert.ok(sizes.length >= 1 && sizes.every((w) => w > 0), JSON.stringify(sizes));
      await button(page, "Aceitar").click();
      await button(page, "Continuar").click();
      await page.getByRole("link", { name: "Missões" }).click();
      await button(page, "Concluir missão").click();
      await button(page, "Já fiz").click();
      await page.getByRole("heading", { name: "Missão concluída" }).waitFor();
      await page.context().setOffline(false);
    }));

  test("o morador explica o pedido, não cobra no meio do caminho e entrega a recompensa na própria conversa", () =>
    levelTwo(async (page) => {
      const says = async () => (await page.locator(".talk__text [role=status]").innerText()).trim();
      await meet(page);
      assert.match(await says(), /^Saudações! Sou o Cavaleiro desta vila/);
      while (!(await button(page, "Por que isso?").isVisible())) await button(page, "Continuar").click();
      while (await button(page, "Por que isso?").isVisible()) await button(page, "Por que isso?").click();
      assert.match(await says(), /^Meu mestre dizia/);
      await toOffer(page);
      await button(page, "Aceitar").click();
      await button(page, "Continuar").click();
      const before = await hud(page);
      await page.locator(".mission-badge").click();
      const visit = button(page, "Falar com Cavaleiro");
      await visit.click();
      const first = await says();
      await button(page, "Ainda não").click();
      await button(page, "Até mais").click();
      assert.equal((await missions(page))[0]!.status, "aceita");
      await npc(page, "cavaleiro").click();
      assert.notEqual(await says(), first, "na segunda visita ele diz outra coisa");
      await button(page, "Já fiz!").click();
      assert.equal(await says(), "Palavra de honra?");
      assert.equal((await missions(page))[0]!.status, "aceita", "só vale depois de confirmar");
      await button(page, "Fiz, sim").dblclick();
      await page.getByRole("heading", { name: "Missão concluída" }).waitFor();
      await button(page, "Voltar ao jogo").click();
      assert.deepEqual(await hud(page), { level: 2, xp: before.xp + 15, coins: before.coins + 1 });

      // sem missão: a vila continua aberta, e conversar não dá nada
      await page.getByRole("link", { name: "Ir à vila" }).click();
      await page.getByRole("link", { name: "Missões" }).click();
      await page.getByText("Você conheceu 1 de 10.").waitFor();
      await page.locator(".villager").click();
      assert.match(await says(), /^Saudações! /);
      while (await button(page, "Novidades?").isVisible()) await button(page, "Novidades?").click();
      while (await button(page, "Conte mais").isVisible()) await button(page, "Conte mais").click();
      await button(page, "Até mais").click();
      await talk(page).waitFor({ state: "detached" });
      assert.deepEqual(await hud(page), { level: 2, xp: before.xp + 15, coins: before.coins + 1 });
    }));

  test("a praça continua de onde parou: sair, voltar, recarregar e fechar não trazem ninguém antes da hora", () =>
    levelTwo(async (page) => {
      await go(page, "#/jogo/vila");
      await npc(page, "cavaleiro").waitFor();
      const saved = await square(page);
      const who = await people(page);
      assert.ok(who.length >= 1 && who.length <= 3);
      const gap = saved.nextAt - new Date("2026-12-15T10:00:00-03:00").getTime();
      assert.ok(gap >= 2 * 3_600_000 && gap <= 4 * 3_600_000);
      for (let i = 0; i < 4; i++) {
        await page.getByRole("link", { name: "‹ Jogo" }).click();
        await page.getByRole("link", { name: /^Ir à vila/ }).click();
        await npc(page, "cavaleiro").waitFor();
      }
      await page.reload();
      await npc(page, "cavaleiro").waitFor();
      assert.deepEqual(await people(page), who);
      assert.deepEqual(await square(page), saved, "nem o horário nem os moradores mudaram");
      // fechado por 20 horas, passando pelas 04:00: as chegadas aconteceram na hora delas, e a missão de ontem não sumiu
      const before = await missions(page);
      await page.goto("about:blank");
      await page.clock.setFixedTime(new Date("2026-12-16T06:00:00-03:00"));
      await go(page, "#/jogo/vila");
      await page.locator(".square__npc").first().waitFor();
      const later = await square(page);
      const now = new Date("2026-12-16T06:00:00-03:00").getTime();
      assert.ok(later.nextAt > now && later.nextAt <= now + 4 * 3_600_000);
      assert.ok(later.here.length <= 3 && new Set(later.here.map((r) => r.npc)).size === later.here.length && new Set(later.here.map((r) => r.spot)).size === later.here.length);
      assert.notDeepEqual(later.here, saved.here);
      const after = await missions(page);
      assert.deepEqual(after.find((m) => m.day === before[0]!.day), before[0], "o registro de ontem está igual");
      assert.ok(after.some((m) => m.day === "2026-12-16"), "e hoje há outro pedido");
      assert.equal(await page.locator('.square__npc[data-notice="pedido"]').count(), 1);
    }));

  test("ninguém entra nem sai durante uma conversa, nem na chegada marcada, nem às 04:00", () =>
    levelTwo(async (page) => {
      await go(page, "#/jogo/vila");
      await npc(page, "cavaleiro").waitFor();
      await setSquare(page, [["guerreira", 4], ["arqueiro", 5], ["cavaleiro", 9]]);
      await page.reload();
      await npc(page, "guerreira").click();
      await talk(page).waitFor();
      const saved = await square(page);
      for (const at of ["2026-12-15T16:00:00-03:00", "2026-12-16T04:01:00-03:00"]) {
        await wake(page, at);
        await page.waitForTimeout(700);
        assert.deepEqual(await people(page), ["arqueiro", "cavaleiro", "guerreira"], at);
        assert.ok(await talk(page).isVisible());
        assert.deepEqual(await square(page), saved);
      }
      await button(page, "Fechar conversa").click();
      await page.waitForFunction(() => !document.querySelector('.square__npc[data-npc="guerreira"]'));
      const now = await square(page);
      assert.ok(now.nextAt > new Date("2026-12-16T04:01:00-03:00").getTime());
      assert.ok((await people(page)).length <= 3);
    }));

  test("o herói vai até o morador antes de a conversa abrir; com reduzir movimento, abre na hora", () =>
    levelTwo(async (page) => {
      await go(page, "#/jogo/vila");
      await npc(page, "cavaleiro").waitFor();
      const wait = async (id: string) => {
        await npc(page, id).click();
        const t0 = Date.now();
        const early = await talk(page).count();
        await talk(page).waitFor();
        return { early, ms: Date.now() - t0 };
      };
      for (const motion of ["no-preference", "reduce"] as const) {
        await page.emulateMedia({ reducedMotion: motion });
        await setSquare(page, [["cavaleiro", 0], ["mago", 9]]);
        await page.reload();
        await npc(page, "cavaleiro").waitFor();
        await page.waitForTimeout(500);
        // de uma ponta da praça à outra
        const trip = await wait("mago");
        assert.equal(await page.locator(".talk__name").innerText(), "Mago");
        if (motion === "reduce") assert.ok(trip.ms < 700, `${trip.ms} ms`);
        else assert.ok(trip.early === 0 && trip.ms > 500 && trip.ms < 5000, JSON.stringify(trip));
      }
    }));

  test("a missão aceita segura o morador na praça por mais chegadas que passem, e dá para concluir", () =>
    levelTwo(async (page) => {
      await toOffer(page);
      await button(page, "Aceitar").click();
      await button(page, "Continuar").click();
      await talk(page).waitFor({ state: "detached" });
      const first = await square(page);
      await wake(page, "2026-12-15T23:30:00-03:00");
      await page.waitForFunction((n) => document.querySelectorAll(".square__npc").length === n, 3);
      assert.notDeepEqual((await square(page)).here, first.here);
      assert.equal(await npc(page, "cavaleiro").getAttribute("data-notice"), "andamento");
      await npc(page, "cavaleiro").click();
      await button(page, "Já fiz!").click();
      await button(page, "Fiz, sim").click();
      await page.getByRole("heading", { name: "Missão concluída" }).waitFor();
      // na tela Missões, só se fala com quem está na praça
      await setSquare(page, [["mago", 1]]);
      await go(page, "#/jogo/missoes");
      await page.getByText("Fora da praça").waitFor();
      assert.ok(await page.locator(".villager").isDisabled());
      await setSquare(page, [["cavaleiro", 1]]);
      await page.reload();
      await page.getByText("Na praça agora").waitFor();
      await page.locator(".villager").click();
      await page.locator(".talk__name").getByText("Cavaleiro").waitFor();
    }));

  for (const [name, options] of [
    ["celular", MOBILE],
    ["celular pequeno", { ...MOBILE, viewport: { width: 320, height: 568 } }],
    ["celular deitado", { ...MOBILE, viewport: { width: 740, height: 360 } }],
    ["computador", DESKTOP],
  ] as const)
    test(`cabe na tela: ${name}`, () =>
      levelTwo(async (page) => {
        await go(page, "#/jogo/vila");
        await npc(page, "cavaleiro").waitFor();
        await page.waitForTimeout(300);
        assert.equal(await talk(page).count(), 0, "ninguém fala sozinho");
        const stage = (await page.locator(".game-stage").boundingBox())!;
        const box = async (sel: string) => (await page.locator(sel).boundingBox())!;
        const inside = (b: { x: number; y: number; width: number; height: number }) => b.x >= stage.x - 1 && b.y >= stage.y - 1 && b.x + b.width <= stage.x + stage.width + 1 && b.y + b.height <= stage.y + stage.height + 1;
        /** O morador com quem se fala está inteiro na tela e fora da caixa. */
        const seen = async (id: string, when: string) => {
          await page.waitForTimeout(900);
          const [n, d] = [(await npc(page, id).boundingBox())!, await box(".talk")];
          assert.ok(inside(n), `${id} fora da tela (${when}): ${JSON.stringify(n)}`);
          assert.ok(inside(d), `caixa fora da tela (${when}): ${JSON.stringify(d)}`);
          assert.ok(n.y + n.height <= d.y + 1 || n.x + n.width <= d.x + 1 || d.x + d.width <= n.x + 1, `${id} atrás da caixa (${when}): ${JSON.stringify([n, d])}`);
          assert.ok(d.height < stage.height * 0.65 || d.width < stage.width * 0.55, "a vila continua à vista");
        };
        // cada um dos dez é um personagem à parte, e o toque nele abre a conversa dele
        // (a praça guardada é trocada para passar por todos, em pontos diferentes; o Cavaleiro tem o pedido e fica)
        const others = ["mago", "ferreiro", "guerreira", "estudioso", "camponesa", "arqueiro", "ancia", "viajante", "criada", "mago"];
        for (let round = 0; round < 5; round++) {
         const pair = others.slice(round * 2, round * 2 + 2);
         await setSquare(page, [["cavaleiro", (round * 3 + 5) % 10], [pair[0]!, round * 2], [pair[1]!, round * 2 + 1]]);
         await page.reload();
         await npc(page, pair[0]!).waitFor();
         assert.deepEqual(await people(page), ["cavaleiro", ...pair].sort());
         for (const id of round === 0 ? ["cavaleiro", ...pair] : pair) {
          await npc(page, id).click();
          const name = (await npc(page, id).getAttribute("aria-label"))!;
          await page.locator(".talk__name").getByText(name, { exact: true }).waitFor();
          assert.equal(await page.locator('.square__npc[aria-pressed="true"]').count(), 1);
          await seen(id, "ao abrir");
          await button(page, "Fechar conversa").click();
          await talk(page).waitFor({ state: "detached" });
         }
        }
        assert.deepEqual((await missions(page)).map((m) => m.status), ["apresentada"], "fechar no X não responde o pedido");
        await toOffer(page);
        await seen("cavaleiro", "no pedido");
        assert.ok(await page.locator(".talk__body").evaluate((b) => b.scrollHeight <= b.clientHeight + 1), "o pedido cabe sem rolar");
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        await button(page, "Aceitar").click();
        await button(page, "Continuar").click();
        // teclado: Enter no morador abre, Esc fecha e devolve o foco a ele
        await npc(page, "cavaleiro").press("Enter");
        await talk(page).waitFor();
        await page.keyboard.press("Escape");
        await page.waitForFunction(() => (document.activeElement as HTMLElement)?.dataset.npc === "cavaleiro");
        await npc(page, "cavaleiro").click();
        await button(page, "Já fiz!").click();
        await button(page, "Fiz, sim").click();
        await button(page, "Voltar ao jogo").waitFor();
        await seen("cavaleiro", "na recompensa");
        await button(page, "Voltar ao jogo").click();
        await page.locator(".game-stage canvas[role=img]").waitFor();
      }, options));
});
