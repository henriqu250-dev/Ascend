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
const balance = async (page: Page, value: string) => page.locator(".cabana__purse .loja__balance", { hasText: new RegExp(`^${value} moedas?$`) }).waitFor();
const card = (page: Page, list: string, name: RegExp) => page.getByRole("list", { name: list }).getByRole("button", { name });
const act = async (page: Page, name: string) => {
  await page.locator("dialog[open]").getByRole("button", { name, exact: true }).click();
  await page.waitForFunction(() => !document.querySelector("dialog[open]"));
};
const slots = (page: Page) => page.locator(".slot").evaluateAll((l) => l.map((b) => b.getAttribute("aria-label")));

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
      assert.match((await page.locator("dialog[open]").innerText()).replace(/\s+/g, " "), /Seu saldo 6 → 3 moedas/);
      await page.locator("dialog[open]").getByRole("button", { name: "Comprar por 3 moedas" }).click();
      const done = page.getByRole("dialog", { name: "Compra feita!" });
      await done.getByText("3 moedas").waitFor();
      await act(page, "Continuar");
      await page.getByText("Negócio fechado! Raposa já vai com você.").waitFor();
      await balance(page, "3");
      await card(page, "À venda", /^Raposa Companheiro Com você$/).waitFor();
      await card(page, "À venda", /^Patinho/).click();
      await page.locator("dialog[open]").getByRole("button", { name: "Comprar por 2 moedas" }).click();
      await act(page, "Continuar");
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
      await card(page, "Tudo", /^Raposa Companheiro Descansando Quantidade: 1$/).click();
      await act(page, "Levar comigo");
      await card(page, "Tudo", /^Raposa Companheiro Com você/).waitFor();
      await waitForServiceWorkerControl(page);
      await context.setOffline(true);
      await page.reload();
      await card(page, "Tudo", /^Raposa Companheiro Com você/).waitFor();
      await card(page, "Tudo", /^Patinho Companheiro Descansando/).waitFor();
      await go(page, "#/jogo/loja");
      await balance(page, "1");
    }));

  test("os seis espaços: escolher um abre o que cabe nele; desequipar e equipar muda os números e fica salvo", () =>
    withPage(async (page) => {
      await go(page, "#/jogo/equipamento");
      await page.locator(".slot").first().waitFor();
      const full = ["Chapéu: vazio", "Armadura: Armadura de madeira", "Botas: vazio", "Arma: Espada de madeira", "Escudo: vazio", "Acessório: vazio"];
      assert.deepEqual(await slots(page), full);
      const rack = page.locator("dialog[open] .rack__item");
      const tags = () => rack.evaluateAll((l) => l.map((b) => b.textContent!.trim()));

      await page.getByRole("button", { name: /^Arma: / }).click();
      assert.deepEqual(await tags(), ["Espada de madeira, Equipado", "Arco, Bloqueado", "Cajado, Bloqueado"]);
      await rack.nth(1).click();
      await page.locator("dialog[open]").getByText("Bloqueado: ainda sem preço e sem efeito definidos.").waitFor();
      assert.equal(await page.locator("dialog[open]").getByRole("button", { name: /Equipar|Comprar/ }).count(), 0, "peça bloqueada não tem ação");
      await rack.nth(0).click();
      await act(page, "Desequipar");
      await page.getByText("0 dos treinos, sem espada").waitFor();

      await page.getByRole("button", { name: /^Armadura: / }).click();
      await act(page, "Desequipar");
      await page.getByText("XP e vida, sem armadura").waitFor();
      await page.reload();
      await page.locator(".slot").first().waitFor();
      assert.deepEqual(await slots(page), ["Chapéu: vazio", "Armadura: vazio", "Botas: vazio", "Arma: vazio", "Escudo: vazio", "Acessório: vazio"]);
      await page.getByRole("button", { name: /^Arma: / }).click();
      assert.equal((await tags())[0], "Espada de madeira, Disponível");
      await act(page, "Equipar");
      await page.getByRole("button", { name: "Arma: Espada de madeira" }).waitFor();

      await go(page, "#/jogo/inventario");
      await card(page, "Tudo", /^Espada de madeira Arma Equipado/).waitFor();
      await page.getByRole("button", { name: "Armaduras, 1" }).click();
      await card(page, "Armaduras", /^Armadura de madeira Armadura Guardado/).click();
      await act(page, "Equipar");
      await card(page, "Armaduras", /^Armadura de madeira Armadura Equipado/).waitFor();
      await page.getByRole("button", { name: "Poções, 0" }).click();
      await page.getByText("Nada aqui ainda.").waitFor();
      await go(page, "#/jogo/equipamento");
      await page.locator(".slot").first().waitFor();
      assert.deepEqual(await slots(page), full);
    }));

  test("o mercador: cumprimenta, conversa ao toque e responde ao que falta e às encomendas; o companheiro se troca no Equipamento", () =>
    withPage(async (page) => {
      await seed(page, 750); // 5 moedas
      await balance(page, "5");
      const speech = page.locator(".cabana__speech");
      assert.match(await speech.innerText(), /^Mercador:\s+(Bom dia|Boa tarde|Boa noite)! Entre, a vela está acesa/);
      const said = new Set<string>();
      for (let i = 0; i < 3; i++) {
        await page.getByRole("button", { name: "Falar com o mercador" }).click();
        said.add(await speech.innerText());
      }
      assert.equal(said.size, 3, "uma fala diferente a cada toque");
      const close = async () => {
        await page.keyboard.press("Escape");
        await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      };
      await card(page, "À venda", /^Lobo/).click();
      await close();
      assert.match(await speech.innerText(), /Só faltam 10 moedas/);
      await card(page, "Encomendas", /^Panda A caminho/).click();
      await close();
      assert.match(await speech.innerText(), /ainda está na estrada/);

      for (const [name, price] of [["Patinho", 2], ["Gato", 3]] as const) {
        await card(page, "À venda", new RegExp(`^${name}`)).click();
        await page.locator("dialog[open]").getByRole("button", { name: `Comprar por ${price} moedas` }).click();
        await act(page, "Continuar");
      }
      await go(page, "#/jogo/equipamento");
      await page.getByRole("button", { name: "Trocar" }).click();
      const rack = page.locator("dialog[open] .rack__item");
      assert.deepEqual(await rack.evaluateAll((l) => l.slice(0, 3).map((b) => b.textContent!.trim())), ["Gato, Com você", "Patinho, Disponível", "Raposa, Na Lojinha"]);
      await rack.nth(1).click();
      await act(page, "Levar comigo");
      await page.locator(".nook__text p", { hasText: "Patinho" }).waitFor();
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
          await page.locator(".ware, .goods, .slot, .purse").first().waitFor();
          const a = await auditLayout(page);
          assert.ok(a.overflowX <= 0, `${s}: transborda ${a.overflowX}px`);
          assert.deepEqual(a.smallTargets, [], s);
          const broken = await page.locator(".item-art img").evaluateAll((l) => Promise.all(l.map(async (i) => (await (i as HTMLImageElement).decode().then(() => true, () => false)) ? 0 : 1)));
          assert.ok(!broken.includes(1), `${s}: imagem que não carregou`);
        }
      }, options));
  }
});
