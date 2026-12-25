// Loja, inventário, equipamento e moedas (docs/rpg-equipamentos.md) pela interface, no app real. As moedas vêm de um
// dia fechado de teste, com XP bastante para alguns níveis.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, BrowserContext, BrowserContextOptions, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { auditLayout } from "./support/layout.ts";
import { itemById, ITEMS, type ItemId } from "../../src/domain/game/itens.ts";
import { RARITY_NAMES } from "../../src/domain/game/precos.ts";
import { buildApp, waitForServiceWorkerControl, sheetSettled } from "./support/app.ts";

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
  await sheetSettled(page);
  await page.goto(`${server.url}/${hash}`);
  await page.locator('[data-route="jogo"]').waitFor();
}
/** Ontem rendeu `xp` (na curva antiga, 150 por nível): cada nível, uma moeda. */
async function seed(page: Page, xp: number, over: { bought?: string[]; pets?: string[]; companion?: string } = {}) {
  await go(page, "#/jogo/loja");
  await page.locator(".loja__balance").waitFor();
  await page.evaluate(
    ({ xp, over }) =>
      new Promise<void>((ok, no) => {
        const d = new Date(Date.now() - 4 * 3_600_000 - 86_400_000);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        const q = indexedDB.open("ascend");
        q.onerror = () => no(q.error);
        q.onsuccess = () => {
          const tx = q.result.transaction(["game", "gameDays"], "readwrite");
          const g = tx.objectStore("game").get("game");
          g.onsuccess = () => tx.objectStore("game").put({ ...g.result, startDay: key, companion: over.companion ?? null, pets: (over.pets ?? []).map((id) => ({ id, price: 0, day: key })), ...(over.bought ? { gear: { bought: over.bought.map((id) => ({ id, price: 0, day: key })), changes: [] } } : {}) });
          tx.objectStore("gameDays").put({ dayKey: key, ledger: { dayKey: key, closed: true, wave: [], forca: 0, foco: 0, sword: 0, bonusLoss: 0, bonusXp: xp }, awards: [], closedAt: new Date().toISOString() });
          tx.oncomplete = () => (q.result.close(), ok());
          tx.onerror = () => no(tx.error);
        };
      }),
    { xp, over },
  );
  await page.reload();
}
const balance = async (page: Page, value: string) => page.locator(".front__purse .loja__balance", { hasText: new RegExp(`^${value} moedas?$`) }).waitFor();
/** Abre a aba da loja. */
const shelf = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click();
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
      await seed(page, 1050); // 7 moedas
      await balance(page, "7");
      await shelf(page, "Companheiros");
      await card(page, "Companheiros", /^Comum Raposa/).click();
      assert.match((await page.locator("dialog[open]").innerText()).replace(/\s+/g, " "), /Seu saldo 7 → 4 moedas/);
      await page.locator("dialog[open]").getByRole("button", { name: "Comprar por 3 moedas" }).click();
      const done = page.getByRole("dialog", { name: "Compra feita!" });
      await done.getByText("4 moedas").waitFor();
      await act(page, "Continuar");
      await page.getByText("Negócio fechado! Raposa Mágica vai com você.").waitFor();
      await balance(page, "4");
      await card(page, "Companheiros", /^Comum Raposa Mágica Com você$/).click();
      assert.equal(await page.locator("dialog[open]").getByRole("button", { name: /Comprar/ }).count(), 0, "não se compra de novo");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await card(page, "Companheiros", /^Comum Gato/).click();
      await page.locator("dialog[open]").getByRole("button", { name: "Comprar por 3 moedas" }).click();
      await act(page, "Continuar");
      await balance(page, "1");
      await card(page, "Companheiros", /^Épica Pequeno Dragão 56 moedas$/).click();
      assert.equal(await page.locator("dialog[open]").getByRole("button", { name: "Faltam 55 moedas" }).isDisabled(), true);
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));

      await go(page, "#/jogo/moedas");
      await page.getByText("Ganhou 7 moedas e gastou 6 moedas.").waitFor();
      const rows = page.getByRole("list", { name: "Movimentações" }).locator("li");
      assert.deepEqual(await rows.evaluateAll((l) => l.map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ").trim())), ["Gato Místico −3 Hoje, Loja do mercador", "Raposa Mágica −3 Hoje, Loja do mercador", "Do nível 1 ao 8 +7 Ontem, Nível"]);
      await page.getByRole("button", { name: "Gastos" }).click();
      assert.equal(await rows.count(), 2);

      await go(page, "#/jogo/inventario");
      await card(page, "Tudo", /^Comum Raposa Mágica Companheiro Descansando Quantidade: 1$/).click();
      await act(page, "Levar comigo");
      await card(page, "Tudo", /^Comum Raposa Mágica Companheiro Com você/).waitFor();
      await waitForServiceWorkerControl(page);
      await context.setOffline(true);
      await page.reload();
      await card(page, "Tudo", /^Comum Raposa Mágica Companheiro Com você/).waitFor();
      await card(page, "Tudo", /^Comum Gato Místico Companheiro Descansando/).waitFor();
      await go(page, "#/jogo/loja");
      await balance(page, "1");
      await page.getByRole("link", { name: "Fechar a loja e voltar à batalha" }).click();
      await page.locator('.fight[data-companheiro="raposa"]').waitFor();
    }));

  test("os seis espaços: escolher um abre o que cabe nele; desequipar e equipar muda os números e fica salvo", () =>
    withPage(async (page) => {
      await go(page, "#/jogo/equipamento");
      await page.locator(".slot").first().waitFor();
      const full = ["Elmo: vazio", "Armadura: Túnica do Herói", "Botas: vazio", "Arma: Espada de Treino", "Escudo: vazio", "Acessório: vazio"];
      assert.deepEqual(await slots(page), full);
      const rack = page.locator("dialog[open] .rack__item");
      const tags = () => rack.evaluateAll((l) => l.map((b) => b.textContent!.trim()));

      await page.getByRole("button", { name: /^Arma: / }).click();
      assert.deepEqual((await tags()).slice(0, 2), ["Espada de Treino, Equipado", "Espada Curta de Ferro, Na loja"]);
      assert.equal((await tags()).length, 11);
      // os nomes estão à vista debaixo de cada peça, sem corte, e a escolhida vem descrita junto do botão
      assert.deepEqual(await page.locator("dialog[open] .rack__name").evaluateAll((l) => l.filter((e) => e.getBoundingClientRect().height < 10 || e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent)), []);
      await page.locator("dialog[open] .sheet__actions h3", { hasText: "Espada de Treino" }).waitFor();
      await rack.nth(1).click();
      await page.locator("dialog[open] .sheet__actions h3", { hasText: "Espada Curta de Ferro" }).waitFor();
      assert.equal(await page.locator("dialog[open]").getByRole("button", { name: /Equipar|Comprar/ }).count(), 0, "peça que não é dele não tem ação aqui");
      await rack.nth(0).click();
      await act(page, "Desequipar");
      await page.getByText("0 dos treinos, sem espada").waitFor();

      await page.getByRole("button", { name: /^Armadura: / }).click();
      await act(page, "Desequipar");
      await page.getByText("XP e vida, sem armadura").waitFor();
      await page.reload();
      await page.locator(".slot").first().waitFor();
      assert.deepEqual(await slots(page), ["Elmo: vazio", "Armadura: vazio", "Botas: vazio", "Arma: vazio", "Escudo: vazio", "Acessório: vazio"]);
      await page.getByRole("button", { name: /^Arma: / }).click();
      assert.equal((await tags())[0], "Espada de Treino, Disponível");
      await act(page, "Equipar");
      await page.getByRole("button", { name: "Arma: Espada de Treino" }).waitFor();

      await go(page, "#/jogo/inventario");
      await card(page, "Tudo", /^Inicial Espada de Treino Arma Equipado/).waitFor();
      await page.getByRole("button", { name: "Armaduras, 2" }).click();
      await card(page, "Armaduras", /^Inicial Túnica do Herói Armadura Guardado/).click();
      await act(page, "Equipar");
      await card(page, "Armaduras", /^Inicial Túnica do Herói Armadura Equipado/).waitFor();
      await page.getByRole("button", { name: "Companheiros, 0" }).click();
      await page.getByText("Nada aqui ainda.").waitFor();
      await go(page, "#/jogo/equipamento");
      await page.locator(".slot").first().waitFor();
      assert.deepEqual(await slots(page), full);
      await page.getByRole("button", { name: "Escudo: vazio" }).click();
      await page.locator("dialog[open]").getByText("Ainda não existe nenhuma peça para este espaço.").waitFor();
    }));

  test("cada peça que ele tem se equipa por conta própria, aparece nele na luta e continua depois de recarregar; combinar conjuntos funciona", () =>
    withPage(async (page) => {
      await seed(page, 150, { bought: ["espada-gelida", "elmo-ferro", "armadura-cacador", "botas-celestial", "elmo-celestial"], pets: ["coruja"], companion: "coruja" });
      await go(page, "#/jogo");
      await page.locator('.fight[data-traje="madeira|||"][data-companheiro="coruja"]').waitFor();
      await go(page, "#/jogo/equipamento");
      const portrait = (look: string) => page.locator(`.hero-portrait[data-outfit="${look}"]`).waitFor();
      await portrait("madeira|||");
      const equip = async (slot: string, item: string) => {
        await page.getByRole("button", { name: new RegExp(`^${slot}: `) }).click();
        await page.locator("dialog[open] .rack__item", { hasText: item }).click();
        await act(page, "Equipar");
        await page.getByRole("button", { name: `${slot}: ${item}` }).waitFor();
      };
      await equip("Arma", "Espada Cristalina Gélida");
      await portrait("gelida|||");
      await equip("Elmo", "Elmo do Veterano");
      await portrait("gelida|ferro||");
      await equip("Armadura", "Armadura do Caçador");
      await equip("Botas", "Botas Celestiais");
      await portrait("gelida|ferro|cacador|celestial");
      await equip("Elmo", "Elmo Celestial");
      await portrait("gelida|celestial|cacador|celestial");
      await page.reload();
      await portrait("gelida|celestial|cacador|celestial");
      await page.getByRole("button", { name: /^Armadura: / }).click();
      await act(page, "Desequipar");
      await portrait("gelida|celestial||celestial");
      await go(page, "#/jogo");
      await page.locator('.fight[data-traje="gelida|celestial||celestial"][data-companheiro="coruja"]').waitFor();
      await go(page, "#/jogo/vila");
      await page.locator(".square__npc").first().waitFor();
    }));

  for (const [name, options] of [["celular", MOBILE], ["computador", { viewport: { width: 1366, height: 768 }, locale: "pt-BR" }]] as [string, BrowserContextOptions][]) {
    test(`o mercador na batalha: o toque nele (e não na barraca) abre a loja por cima; fechar volta à mesma luta, e ele continua lá: ${name}`, () =>
      withPage(async (page) => {
        await seed(page, 900, {});
        await go(page, "#/jogo");
        const merchant = page.getByRole("link", { name: "Mercador: ver a loja" });
        await merchant.waitFor();
        const box = (await merchant.boundingBox())!;
        const view = page.viewportSize()!;
        assert.ok(box.x >= 0 && box.x + box.width <= view.width && box.width >= 44 && box.height >= 44, JSON.stringify(box));
        // marca a luta: se ela fosse montada de novo, a marca sumiria
        await page.evaluate(() => ((document.querySelector(".fight") as HTMLElement).dataset.mesma = "sim"));
        const tap = (x: number, y: number) => (name === "celular" ? page.touchscreen.tap(x, y) : page.mouse.click(x, y));
        await tap(box.x + box.width + box.height * 0.8, box.y + box.height * 0.6); // a barraca
        await page.waitForTimeout(300);
        assert.equal(await page.evaluate(() => location.hash), "#/jogo", "a barraca não abre nada");
        await tap(box.x + box.width / 2, box.y + box.height * 0.4);
        await balance(page, "6");
        assert.equal(await page.locator('.fight[data-mesma="sim"]').count(), 1, "a luta continua montada por baixo");
        assert.equal(await page.locator(".game-stage").evaluate((e) => (e as HTMLElement).inert), true);
        // compra com a luta por baixo: ela já volta com o saldo e o companheiro novos
        await shelf(page, "Companheiros");
        await card(page, "Companheiros", /^Comum Gato/).click();
        await page.locator("dialog[open]").getByRole("button", { name: "Comprar por 3 moedas" }).click();
        await act(page, "Continuar");
        await balance(page, "3");
        await page.getByRole("link", { name: "Fechar a loja e voltar à batalha" }).click();
        await page.locator('.fight[data-mesma="sim"][data-companheiro="gato"]').waitFor();
        await page.locator(".fight__coins", { hasText: "3 moedas" }).waitFor();
        await merchant.waitFor();
        // e o botão de voltar do aparelho também fecha
        await merchant.click();
        await balance(page, "3");
        await page.goBack();
        await merchant.waitFor();
        assert.equal(await page.locator('.fight[data-mesma="sim"]').count(), 1);
        // fechada no X, a loja não volta no voltar do aparelho: ele sai do Jogo, para onde se estava antes
        await page.evaluate(() => (location.hash = "#/rotina"));
        await page.locator('[data-route="rotina"]').waitFor();
        await go(page, "#/jogo");
        await merchant.waitFor();
        await merchant.click();
        await balance(page, "3");
        await page.getByRole("link", { name: "Fechar a loja e voltar à batalha" }).click();
        await merchant.waitFor();
        await page.goBack();
        await page.waitForFunction(() => location.hash !== "#/jogo");
        assert.equal(await page.evaluate(() => location.hash), "#/rotina");
        assert.equal(await page.locator(".shop-over").count(), 0);
      }, options));
  }

  test("o mercador: cumprimenta, conversa ao toque e responde ao que falta; o companheiro se troca no Equipamento", () =>
    withPage(async (page) => {
      await seed(page, 900); // 6 moedas
      await balance(page, "6");
      const speech = page.locator(".front__speech");
      assert.match(await speech.innerText(), /^Mercador:\s+(Bom dia|Boa tarde|Boa noite)! Chegue mais, a lâmina está afiada hoje/);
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
      await shelf(page, "Companheiros");
      await card(page, "Companheiros", /^Incomum Lobo/).click();
      await close();
      assert.match(await speech.innerText(), /Só faltam 9 moedas/);
      await card(page, "Companheiros", /^Incomum Pinguim de Gelo 18 moedas$/).click();
      assert.equal(await page.locator("dialog[open]").getByRole("button", { name: /Comprar/ }).count(), 0);
      await close();
      assert.match(await speech.innerText(), /Pinguim de Gelo.*12 moedas/);

      await shelf(page, "Companheiros");
      for (const [name, price] of [["Raposa", 3], ["Gato", 3]] as const) {
        await card(page, "Companheiros", new RegExp(`^Comum ${name}`)).click();
        await page.locator("dialog[open]").getByRole("button", { name: `Comprar por ${price} moedas` }).click();
        await act(page, "Continuar");
      }
      await go(page, "#/jogo/equipamento");
      await page.getByRole("button", { name: "Trocar" }).click();
      const rack = page.locator("dialog[open] .rack__item");
      assert.deepEqual(await rack.evaluateAll((l) => l.slice(0, 3).map((b) => b.textContent!.trim())), ["Gato Místico, Com você", "Raposa Mágica, Disponível", "Pequeno Dragão, Na loja"]);
      await rack.nth(1).click();
      await act(page, "Levar comigo");
      await page.locator(".nook__text p", { hasText: "Raposa Mágica" }).waitFor();
    }));

  test("da loja ao Inventário, voltar leva à loja; do Equipamento, ao Equipamento; e as abas têm a mesma ordem nas duas telas", () =>
    withPage(async (page) => {
      await seed(page, 900, {});
      await go(page, "#/jogo");
      await page.getByRole("link", { name: "Mercador: ver a loja" }).click();
      await balance(page, "6");
      const order = (l: Element[]) => l.map((e) => (e.getAttribute("aria-label") ?? e.textContent ?? "").replace(/,.*/, "").trim());
      const shop = await page.locator(".stall__tab").evaluateAll(order);
      await page.getByRole("link", { name: "Inventário" }).click();
      await page.getByRole("link", { name: "Loja", exact: true }).waitFor();
      await page.locator(".bag__tab").first().waitFor();
      const bag = await page.locator(".bag__tab").evaluateAll(order);
      assert.equal(bag.length, 6);
      assert.deepEqual(bag.slice(2), shop.slice(1));
      await page.getByRole("link", { name: "Loja", exact: true }).click();
      await balance(page, "6");
      await page.getByRole("link", { name: "Fechar a loja e voltar à batalha" }).click();
      await page.getByRole("link", { name: "Mercador: ver a loja" }).waitFor();
      await page.getByRole("link", { name: /Equipamento/ }).click();
      await page.locator(".slot").first().waitFor();
      await page.getByRole("link", { name: /Inventário/ }).click();
      await page.getByRole("link", { name: "Equipamento", exact: true }).click();
      await page.locator(".slot").first().waitFor();
      assert.equal(await page.evaluate(() => location.hash), "#/jogo/equipamento");
    }));

  test("cada aba mostra os preços e as raridades do catálogo, com a cor de cada uma; inicial não é raridade; os sem desenho não aparecem", () =>
    withPage(async (page) => {
      await seed(page, 150 * 60, { pets: ["patinho"] });
      await balance(page, "60");
      const colors = new Map<string, Set<string>>();
      for (const [tab, category] of [["Espadas", "arma"], ["Elmos", "elmo"], ["Armaduras", "armadura"], ["Botas", "botas"], ["Companheiros", "companheiro"]] as const) {
        await shelf(page, tab);
        await page.getByRole("list", { name: tab }).waitFor();
        const shown = await page.locator(".ware").evaluateAll((l) =>
          l.map((b) => {
            const tag = b.querySelector<HTMLElement>(".rarity, .inicial");
            return { id: b.getAttribute("data-item")!, tag: tag?.textContent ?? null, kind: tag?.className ?? null, color: tag ? getComputedStyle(tag).color : "", price: b.querySelector(".ware__price")!.textContent!.trim(), coin: b.querySelector(".ware__price .coin") !== null };
          }),
        );
        const want = ITEMS.filter((i) => i.category === category && i.drawn && i.id !== "armadura");
        assert.deepEqual(shown.map((s) => s.id).sort(), want.map((i) => i.id).sort(), tab);
        for (const s of shown) {
          const item = itemById(s.id as ItemId);
          assert.equal(s.tag, item.starting ? "Inicial" : item.rarity ? RARITY_NAMES[item.rarity] : null, s.id);
          assert.equal(s.kind, item.starting ? "inicial" : item.rarity ? "rarity" : null, s.id);
          assert.deepEqual([s.price, s.coin], item.starting ? [s.id === "espada" ? "Equipado" : "Guardado", false] : item.price === null ? ["Preço a definir", false] : [`${item.price} moedas`, true], s.id);
          if (item.rarity) colors.set(item.rarity, (colors.get(item.rarity) ?? new Set()).add(s.color));
        }
      }
      // cinza, verde, azul, roxo e dourado: uma cor só por raridade, no matiz certo
      const hue = (rarity: string) => {
        assert.equal(colors.get(rarity)?.size, 1, rarity);
        const [r, g, b] = [...colors.get(rarity)!][0]!.match(/\d+/g)!.map(Number) as [number, number, number];
        const [max, min] = [Math.max(r, g, b), Math.min(r, g, b)];
        if (max - min <= 10) return "cinza";
        const h = (60 * (max === r ? (g - b) / (max - min) : max === g ? 2 + (b - r) / (max - min) : 4 + (r - g) / (max - min)) + 360) % 360;
        return h < 60 ? "dourado" : h < 170 ? "verde" : h < 240 ? "azul" : "roxo";
      };
      assert.deepEqual(["comum", "incomum", "rara", "epica", "lendaria"].map(hue), ["cinza", "verde", "azul", "roxo", "dourado"]);
      // a ficha traz a mesma etiqueta
      await card(page, "Companheiros", /^Épica Fênix Bebê 56 moedas$/).click();
      assert.equal(await page.locator("dialog[open] .rarity").innerText(), "Épica");
      assert.match((await page.locator("dialog[open]").innerText()).replace(/\s+/g, " "), /Seu saldo 60 → 4 moedas/);
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      // quem já tinha um dos que saíram da loja continua com ele
      await go(page, "#/jogo/inventario");
      await card(page, "Tudo", /^Patinho Companheiro Descansando/).waitFor();
    }));

  test("os seis companheiros: preço e raridade na loja; comprar um a um baixa o saldo e entra no extrato, no inventário e no Equipamento", () =>
    withPage(async (page, context) => {
      await seed(page, 150 * 125); // a soma dos seis
      await balance(page, "125");
      await shelf(page, "Companheiros");
      let left = 125;
      const six = [["Incomum", "Pinguim de Gelo", 18], ["Rara", "Tartaruga de Cristal", 30], ["Comum", "Gato Místico", 3], ["Comum", "Raposa Mágica", 3], ["Incomum", "Lobo Companheiro", 15], ["Épica", "Pequeno Dragão", 56]] as const;
      for (const [rarity, name, price] of six) {
        await card(page, "Companheiros", new RegExp(`^${rarity} ${name} ${price} moedas$`)).click();
        const sheet = page.locator("dialog[open]");
        assert.equal(await sheet.locator(".rarity").innerText(), rarity);
        await sheet.getByRole("button", { name: `Comprar por ${price} moedas` }).click();
        await act(page, "Continuar");
        left -= price;
        await balance(page, String(left));
        await card(page, "Companheiros", new RegExp(`^${rarity} ${name} Com você$`)).waitFor();
      }
      assert.equal(left, 0);
      await go(page, "#/jogo/moedas");
      await page.getByText("Ganhou 125 moedas e gastou 125 moedas.").waitFor();
      await page.getByRole("button", { name: "Gastos" }).click();
      const rows = await page.getByRole("list", { name: "Movimentações" }).locator("li").evaluateAll((l) => l.map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ").trim()));
      assert.deepEqual(rows.map((r) => r.replace(/ Hoje.*/, "")).sort(), six.map(([, name, price]) => `${name} −${price}`).sort());

      await waitForServiceWorkerControl(page);
      await context.setOffline(true);
      await go(page, "#/jogo/inventario");
      await page.reload();
      for (const [rarity, name] of six) await card(page, "Tudo", new RegExp(`^${rarity} ${name} Companheiro (Com você|Descansando)`)).waitFor();
      await go(page, "#/jogo/equipamento");
      for (const [, name] of [six[0], six[1]]) {
        await page.getByRole("button", { name: "Trocar" }).click();
        await page.locator("dialog[open] .rack__item", { hasText: name }).click();
        await act(page, "Levar comigo");
        await page.locator(".nook__text p", { hasText: name }).waitFor();
      }
      await go(page, "#/jogo");
      await page.locator('.fight[data-companheiro="tartaruga"]').waitFor();
    }));

  const OUT = ["patinho", "capivara", "caramelo", "biscoito", "panda"];
  const rackIds = (page: Page) => page.locator("dialog[open] .rack__item").evaluateAll((l) => l.map((b) => b.getAttribute("data-item")!));

  test("os cinco descontinuados não aparecem para quem não tem nenhum: nem na loja, nem no Equipamento", () =>
    withPage(async (page) => {
      await seed(page, 450);
      await balance(page, "3");
      await shelf(page, "Companheiros");
      const shop = await page.locator(".ware").evaluateAll((l) => l.map((b) => b.getAttribute("data-item")!));
      assert.deepEqual([shop.length, shop.filter((id) => OUT.includes(id))], [14, []]);
      await card(page, "Companheiros", /^Comum Gato/).click();
      await page.locator("dialog[open]").getByRole("button", { name: "Comprar por 3 moedas" }).click();
      await act(page, "Continuar");
      await go(page, "#/jogo/equipamento");
      await page.getByRole("button", { name: "Trocar" }).click();
      await page.locator("dialog[open] .rack__item").first().waitFor();
      const ids = await rackIds(page);
      assert.deepEqual([ids.length, ids.filter((id) => OUT.includes(id))], [14, []]);
      assert.equal(await page.locator("dialog[open]").getByText("Bloqueado").count(), 0);
    }));

  test("quem já tem um descontinuado continua com ele: aparece no Equipamento, dá para trocar, deixar descansando e levar de novo, também sem internet", () =>
    withPage(async (page, context) => {
      await seed(page, 900, { pets: ["patinho", "caramelo", "coruja"], companion: "patinho" });
      await balance(page, "6");
      await shelf(page, "Companheiros");
      assert.equal(await page.locator('.ware[data-item="patinho"], .ware[data-item="caramelo"]').count(), 0, "na loja, não");
      await go(page, "#/jogo/equipamento");
      const now = (name: string) => page.locator(".nook__text p", { hasText: name }).waitFor();
      const swap = async (id: string, action: string, opener = "Trocar") => {
        await page.getByRole("button", { name: opener }).click();
        await page.locator(`dialog[open] .rack__item[data-item="${id}"]`).click();
        await act(page, action);
      };
      await now("Patinho");
      await page.getByRole("button", { name: "Trocar" }).click();
      const rack = page.locator("dialog[open] .rack__item");
      await rack.first().waitFor();
      assert.deepEqual(await rack.evaluateAll((l) => l.slice(0, 3).map((b) => b.textContent!.trim())), ["Patinho, Com você", "Cachorro caramelo, Disponível", "Coruja Sábia, Disponível"]);
      assert.deepEqual((await rackIds(page)).filter((id) => OUT.includes(id)), ["patinho", "caramelo"]);
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await swap("caramelo", "Levar comigo");
      await now("Cachorro caramelo");
      await swap("coruja", "Levar comigo");
      await now("Coruja Sábia");
      await waitForServiceWorkerControl(page);
      await context.setOffline(true);
      await page.reload();
      await now("Coruja Sábia");
      await swap("patinho", "Levar comigo");
      await now("Patinho");
      await swap("patinho", "Deixar descansando");
      await now("Todos descansando");
      await swap("patinho", "Levar comigo", "Escolher");
      await now("Patinho");
      await go(page, "#/jogo/inventario");
      await card(page, "Tudo", /^Patinho Companheiro Com você/).waitFor();
      await card(page, "Tudo", /^Cachorro caramelo Companheiro Descansando/).waitFor();
      await go(page, "#/jogo/moedas");
      await page.getByText("Ganhou 6 moedas e gastou 0 moedas.").waitFor();
    }));

  test("comprar uma espada: dois toques seguidos gastam uma vez só, ela já vem equipada, sai uma linha no extrato e tudo continua sem internet", () =>
    withPage(async (page, context) => {
      await seed(page, 150 * 20);
      await balance(page, "20");
      await card(page, "Espadas", /^Comum Espada Curta de Ferro 8 moedas$/).click();
      await page.locator("dialog[open]").getByRole("button", { name: "Comprar por 8 moedas" }).dblclick();
      await page.getByRole("dialog", { name: "Compra feita!" }).getByText("12 moedas").waitFor();
      await act(page, "Continuar");
      await balance(page, "12");
      await card(page, "Espadas", /^Comum Espada Curta de Ferro Equipado$/).waitFor();
      await card(page, "Espadas", /^Incomum Espada de Aço Medieval 15 moedas$/).click();
      assert.equal(await page.locator("dialog[open]").getByRole("button", { name: "Faltam 3 moedas" }).isDisabled(), true);
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => !document.querySelector("dialog[open]"));
      await waitForServiceWorkerControl(page);
      await context.setOffline(true);
      await page.reload();
      await balance(page, "12");
      await card(page, "Espadas", /^Comum Espada Curta de Ferro Equipado$/).waitFor();
      // e, ainda sem internet, comprar também funciona
      await shelf(page, "Botas");
      await card(page, "Botas", /^Comum Botas de Couro 7 moedas$/).click();
      await page.locator("dialog[open]").getByRole("button", { name: "Comprar por 7 moedas" }).click();
      await act(page, "Continuar");
      await balance(page, "5");
      await go(page, "#/jogo/moedas");
      await page.getByText("Ganhou 20 moedas e gastou 15 moedas.").waitFor();
      await page.getByRole("button", { name: "Gastos" }).click();
      assert.equal(await page.getByRole("list", { name: "Movimentações" }).locator("li").count(), 2);
    }));

  test("o conjunto de Aprendiz já está no inventário, a Túnica é a roupa de sempre; vestir e tirar funciona e continua sem internet", () =>
    withPage(async (page, context) => {
      await go(page, "#/jogo/inventario");
      for (const [name, kind] of [["Capuz de Aprendiz", "Elmo"], ["Traje de Aprendiz", "Armadura"], ["Botas de Aprendiz", "Botas"]]) await card(page, "Tudo", new RegExp(`^Inicial ${name} ${kind} Guardado`)).waitFor();
      await card(page, "Tudo", /^Inicial Túnica do Herói Armadura Equipado/).waitFor();
      // só as peças que crescem têm a barra de material
      await card(page, "Tudo", /^Inicial Capuz de Aprendiz/).click();
      assert.equal(await page.locator("dialog[open] .grow").count(), 0);
      assert.equal(await page.locator("dialog[open]").getByRole("button", { name: /Comprar/ }).count(), 0);
      await act(page, "Equipar");
      await card(page, "Tudo", /^Inicial Traje de Aprendiz/).click();
      await act(page, "Equipar");
      await card(page, "Tudo", /^Inicial Túnica do Herói Armadura Guardado/).waitFor();
      await waitForServiceWorkerControl(page);
      await context.setOffline(true);
      await page.reload();
      await card(page, "Tudo", /^Inicial Traje de Aprendiz Armadura Equipado/).waitFor();
      await go(page, "#/jogo/equipamento");
      await page.locator('.hero-portrait[data-outfit="madeira|tecido|tecido|"]').waitFor();
      await page.getByRole("button", { name: "Elmo: Capuz de Aprendiz" }).click();
      await act(page, "Desequipar");
      await page.getByRole("button", { name: /^Armadura: / }).click();
      await page.locator("dialog[open] .rack__item", { hasText: "Túnica do Herói" }).click();
      await act(page, "Equipar");
      await page.locator('.hero-portrait[data-outfit="madeira|||"]').waitFor();
    }));

  for (const [name, options, font] of [
    ["320 com letra enorme", { viewport: { width: 320, height: 568 }, locale: "pt-BR" }, "24px"],
    ["640 com o dobro da letra", { viewport: { width: 640, height: 900 }, locale: "pt-BR" }, "32px"],
    ["320 com letra grande", { viewport: { width: 320, height: 568 }, locale: "pt-BR" }, "20px"],
    ["320", { viewport: { width: 320, height: 568 }, locale: "pt-BR" }, ""],
    ["390", MOBILE, ""],
    ["deitado", { viewport: { width: 844, height: 390 }, locale: "pt-BR" }, ""],
    ["computador", { viewport: { width: 1366, height: 768 }, locale: "pt-BR" }, ""],
  ] as [string, BrowserContextOptions, string][]) {
    test(`os cards têm todos a mesma altura em cada aba e no inventário, sem texto cortado nem etiqueta por cima de outra: ${name}`, () =>
      withPage(async (page) => {
        await seed(page, 900, { bought: ["espada-celestial", "elmo-magico", "armadura-cacador", "botas-couro"], pets: ["coruja", "lobo", "slime"], companion: "coruja" });
        if (font) await page.addInitScript((f) => addEventListener("DOMContentLoaded", () => (document.documentElement.style.fontSize = f)), font);
        await page.reload();
        await balance(page, "6");
        const check = async (where: string) =>
          assert.deepEqual(
            await page.evaluate(() => {
              const cards = [...document.querySelectorAll<HTMLElement>(".ware, .goods, .bag__free")];
              const out: string[] = [];
              const heights = new Set(cards.map((c) => Math.round(c.getBoundingClientRect().height)));
              if (heights.size !== 1) out.push(`alturas ${[...heights]}`);
              // a faixa do preço numa linha só, igual em todos, e o nome com um respiro antes dela
              const bars = new Set([...document.querySelectorAll(".ware__price")].map((b) => Math.round(b.getBoundingClientRect().height)));
              if (bars.size > 1) out.push(`faixas do preço ${[...bars]}`);
              for (const name of document.querySelectorAll(".ware__name, .goods__name")) {
                const text = document.createRange();
                text.selectNodeContents(name);
                const gap = name.nextElementSibling!.getBoundingClientRect().top - text.getBoundingClientRect().bottom;
                if (gap < (name.matches(".ware__name") ? 6 : 2)) out.push(`nome encostado (${gap.toFixed(1)}): ${name.textContent}`);
              }
              for (const c of cards) {
                const box = c.getBoundingClientRect();
                const texts = [...c.querySelectorAll<HTMLElement>(".rarity, .inicial, .goods__count, .ware__name, .goods__name, .goods__kind, .ware__price, .goods__state")];
                for (const t of texts) {
                  const r = t.getBoundingClientRect();
                  // o texto em si, e não só a caixa: o card esconde o que passa da borda
                  const range = document.createRange();
                  range.selectNodeContents(t);
                  const ink = range.getBoundingClientRect();
                  if (ink.left < box.left || ink.right > box.right || t.scrollWidth > t.clientWidth + 1 || r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1) out.push(`cortado: ${t.textContent}`);
                }
                texts.forEach((a, i) =>
                  texts.slice(i + 1).forEach((b) => {
                    const [p, q] = [a.getBoundingClientRect(), b.getBoundingClientRect()];
                    if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 1) out.push(`por cima: ${a.textContent} e ${b.textContent}`);
                  }),
                );
              }
              return out;
            }),
            [],
            where,
          );
        for (const tab of ["Espadas", "Elmos", "Armaduras", "Botas", "Companheiros"]) {
          await shelf(page, tab);
          await page.getByRole("list", { name: tab }).waitFor();
          await check(tab);
        }
        await go(page, "#/jogo/inventario");
        await page.locator(".goods").first().waitFor();
        await check("inventário");
      }, options));
  }

  test("duas abas com o mesmo saldo: só uma compra passa, e o saldo não fica negativo", () =>
    withPage(async (page, context) => {
      await seed(page, 450); // 3 moedas
      await balance(page, "3");
      const other = await context.newPage();
      await go(other, "#/jogo/loja");
      await balance(other, "3");
      for (const p of [page, other]) {
        await shelf(p, "Companheiros");
        await card(p, "Companheiros", /^Comum Gato/).click();
        await p.locator("dialog[open]").getByRole("button", { name: "Comprar por 3 moedas" }).waitFor();
      }
      await Promise.all([page, other].map((p) => p.locator("dialog[open]").getByRole("button", { name: "Comprar por 3 moedas" }).click()));
      await balance(page, "0");
      await balance(other, "0");
      await go(page, "#/jogo/moedas");
      await page.getByText("Ganhou 3 moedas e gastou 3 moedas.").waitFor();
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
