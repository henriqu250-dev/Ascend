// Loja, inventário, equipamento e moedas (RPG, Etapa 6; docs/rpg-etapa6.md) pela interface, no app real. As moedas vêm de um
// dia fechado de teste, com XP bastante para alguns níveis.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, BrowserContext, BrowserContextOptions, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { auditLayout } from "./support/layout.ts";
import { buildApp, waitForServiceWorkerControl } from "./support/app.ts";

let browser: Browser;
let server: StaticServer;
before(async () => {
  server = await startServer(buildApp("loja").dir);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

async function go(page: Page, hash: string) {
  await page.goto(`${server.url}/${hash}`);
  await page.locator('[data-route="jogo"]').waitFor();
}
/** Ontem rendeu `xp` (na curva antiga, 150 por nível): cada nível, uma moeda. */
async function seed(page: Page, xp: number) {
  await go(page, "#/jogo/loja");
  await page.locator(".loja__balance").waitFor();
  await page.evaluate(
    (xp) =>
      new Promise<void>((ok, no) => {
        const d = new Date(Date.now() - 4 * 3_600_000 - 86_400_000);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const q = indexedDB.open("ascend");
        q.onerror = () => no(q.error);
        q.onsuccess = () => {
          const tx = q.result.transaction(["game", "gameDays"], "readwrite");
          const g = tx.objectStore("game").get("game");
          g.onsuccess = () => tx.objectStore("game").put({ ...g.result, startDay: key });
          tx.objectStore("gameDays").put({ dayKey: key, ledger: { dayKey: key, closed: true, wave: [], forca: 0, foco: 0, sword: 0, bonusLoss: 0, bonusXp: xp }, awards: [], closedAt: new Date().toISOString() });
          tx.oncomplete = () => (q.result.close(), ok());
          tx.onerror = () => no(tx.error);
        };
      }),
    xp,
  );
  await page.reload();
}
const balance = async (page: Page, value: string) => page.locator(".loja__balance", { hasText: new RegExp(`^${value} moedas?$`) }).waitFor();
const card = (page: Page, list: string, name: RegExp) => page.getByRole("list", { name: list }).getByRole("button", { name });
const act = async (page: Page, name: string) => {
  await page.locator("dialog[open]").getByRole("button", { name, exact: true }).click();
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));
};
const slots = (page: Page) => page.locator(".slot__name").allInnerTexts();

async function withPage(run: (page: Page, context: BrowserContext) => Promise<void>, options: BrowserContextOptions = MOBILE) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = trackErrors(page);
  try {
    await run(page, context);
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

describe("loja e equipamento", { concurrency: false }, () => {
  test("comprar, conferir o extrato e o inventário, trocar o companheiro; tudo continua depois de recarregar e sem internet", () =>
    withPage(async (page, context) => {
      await seed(page, 900);
      await balance(page, "6");
      await card(page, "À venda", /^Raposa/).click();
      await page.getByText("6 moedas, ficam 3").waitFor();
      await act(page, "Comprar por 3 moedas");
      await balance(page, "3");
      await card(page, "À venda", /^Raposa Com você$/).waitFor();
      await card(page, "À venda", /^Patinho/).click();
      await act(page, "Comprar por 2 moedas");
      await balance(page, "1");
      await card(page, "À venda", /^Gato/).click();
      assert.equal(await page.locator("dialog[open]").getByRole("button", { name: "Faltam 2 moedas" }).isDisabled(), true);
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));

      await go(page, "#/jogo/moedas");
      await page.getByText("Ganhou 6 moedas e gastou 5 moedas.").waitFor();
      const rows = page.getByRole("list", { name: "Movimentações" }).locator("li");
      assert.deepEqual(await rows.evaluateAll((l) => l.map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ").trim())), ["Patinho −2 Hoje, Lojinha", "Raposa −3 Hoje, Lojinha", "Do nível 1 ao 7 +6 Ontem, Nível"]);
      await page.getByRole("button", { name: "Gastos" }).click();
      assert.equal(await rows.count(), 2);

      await go(page, "#/jogo/inventario");
      await card(page, "Companheiro", /^Raposa Descansando Quantidade: 1$/).click();
      await act(page, "Levar comigo");
      await card(page, "Companheiro", /^Raposa Com você/).waitFor();
      await waitForServiceWorkerControl(page);
      await context.setOffline(true);
      await page.reload();
      await card(page, "Companheiro", /^Raposa Com você/).waitFor();
      await card(page, "Companheiro", /^Patinho Descansando/).waitFor();
      await go(page, "#/jogo/loja");
      await balance(page, "1");
    }));

  test("desequipar e equipar a espada e a armadura muda os números e fica salvo", () =>
    withPage(async (page) => {
      await go(page, "#/jogo/equipamento");
      await page.getByRole("list", { name: "Em uso" }).waitFor();
      assert.deepEqual(await slots(page), ["Espada de madeira", "Armadura de madeira", "Nenhum acessório", "Ninguém com você"]);
      await page.getByRole("button", { name: /^Arma Espada/ }).click();
      await act(page, "Desequipar");
      await page.getByText("Nenhuma arma equipada").waitFor();
      await page.getByRole("button", { name: /^Armadura Armadura/ }).click();
      await act(page, "Desequipar");
      await page.reload();
      await page.getByRole("list", { name: "Em uso" }).waitFor();
      assert.deepEqual(await slots(page), ["Nenhuma arma equipada", "Nenhuma armadura equipada", "Nenhum acessório", "Ninguém com você"]);
      await page.getByRole("link", { name: /Nenhuma arma equipada/ }).click();
      await card(page, "Arma", /^Espada de madeira Guardado/).click();
      await act(page, "Equipar");
      await card(page, "Arma", /^Espada de madeira Equipado/).waitFor();
    }));

  test("duas abas com o mesmo saldo: só uma compra passa, e o saldo não fica negativo", () =>
    withPage(async (page, context) => {
      await seed(page, 300); // 2 moedas
      await balance(page, "2");
      const other = await context.newPage();
      await go(other, "#/jogo/loja");
      await balance(other, "2");
      for (const p of [page, other]) {
        await card(p, "À venda", /^Patinho/).click();
        await p.locator("dialog[open]").getByRole("button", { name: "Comprar por 2 moedas" }).waitFor();
      }
      await Promise.all([page, other].map((p) => p.locator("dialog[open]").getByRole("button", { name: "Comprar por 2 moedas" }).click()));
      await balance(page, "0");
      await balance(other, "0");
      await go(page, "#/jogo/moedas");
      await page.getByText("Ganhou 2 moedas e gastou 2 moedas.").waitFor();
    }));

  for (const [name, options] of [
    ["celular pequeno com letra grande", { viewport: { width: 320, height: 568 }, locale: "pt-BR", deviceScaleFactor: 2 }],
    ["celular", MOBILE],
    ["computador", { viewport: { width: 1366, height: 768 }, locale: "pt-BR" }],
  ] as [string, BrowserContextOptions][]) {
    test(`as quatro telas cabem na largura, com alvos de toque de 40px: ${name}`, () =>
      withPage(async (page) => {
        await seed(page, 900);
        await balance(page, "6");
        if (name.includes("letra grande")) await page.addInitScript(() => addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = "20px")));
        for (const s of ["loja", "inventario", "equipamento", "moedas"]) {
          await go(page, `#/jogo/${s}`);
          await page.locator(".loja > :nth-child(3)").first().waitFor();
          const a = await auditLayout(page);
          assert.ok(a.overflowX <= 0, `${s}: transborda ${a.overflowX}px`);
          assert.deepEqual(a.smallTargets, [], s);
          const broken = await page.locator(".item-art img").evaluateAll((l) => Promise.all(l.map(async (i) => (await (i as HTMLImageElement).decode().then(() => true, () => false)) ? 0 : 1)));
          assert.ok(!broken.includes(1), `${s}: imagem que não carregou`);
        }
      }, options));
  }
});
