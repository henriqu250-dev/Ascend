// ASCEND.html (arquivo único, tools/single-html.ts) aberto direto do disco (file://), sem servidor:
// abre sem erro e sem violar a política de segurança, usa a Fira Sans embutida, guarda os dados no navegador,
// lê a biblioteca de exercícios e as licenças de dentro da página.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Browser, BrowserContext, Frame, Page } from "playwright";
import { buildSingleHtml } from "../../tools/single-html.ts";
import { passOffer } from "./support/app.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";

const ROOT = path.resolve(import.meta.dirname, "../..");
let browser: Browser;
let context: BrowserContext;
let page: Page;
let errors: string[];
let html: string;
let url: string;

before(async () => {
  // Parte do build que a suíte acabou de gerar (npm test roda o build antes dos testes no Chrome).
  html = buildSingleHtml(path.join(ROOT, "dist"));
  const dir = path.join(ROOT, ".tmp/single-html");
  mkdirSync(dir, { recursive: true });
  const file = path.join(dir, "ASCEND.html");
  writeFileSync(file, html);
  url = pathToFileURL(file).href;
  browser = await launchBrowser();
  context = await browser.newContext({ ...MOBILE });
  page = await context.newPage();
  errors = trackErrors(page);
});

after(async () => {
  await context?.close();
  await browser?.close();
});

describe("ASCEND.html (arquivo único)", () => {
  test("política de segurança continua estrita: script e estilo pela impressão digital, nada de fora", () => {
    const csp = /http-equiv="Content-Security-Policy" content="([^"]+)"/.exec(html)?.[1] ?? "";
    assert.match(csp, /script-src 'sha256-[A-Za-z0-9+/]+=*' 'sha256-[A-Za-z0-9+/]+=*'(;|$)/);
    assert.match(csp, /style-src 'sha256-[A-Za-z0-9+/]+=*'(;|$)/);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|https?:/);
    assert.doesNotMatch(html, /<link rel="(stylesheet|manifest)"|<script[^>]+src=/, "nenhum arquivo de fora");
    assert.equal((html.match(/data-embedded="(library|licenses)\//g) ?? []).length, 4, "biblioteca e as três licenças");
    assert.ok((html.match(/data-embedded="game\//g) ?? []).length > 50, "as artes do jogo");
  });

  test("abre do disco, sem erro, com a Fira Sans", async () => {
    await page.goto(url);
    await page.waitForSelector('[data-route="inicio"]');
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.evaluate(() => document.fonts.check("600 16px 'Fira Sans'")), true);
    assert.deepEqual(errors, []);
  });

  test("os dados ficam no navegador: a dieta pronta continua depois de recarregar", async () => {
    await page.goto(`${url}#/alimentacao/dietas`);
    const card = page.getByRole("region", { name: "Dieta pronta: Hipertrofia e alimentação equilibrada" });
    await card.getByRole("button", { name: "Adicionar às minhas dietas" }).click();
    await page.locator(".diet-head__name", { hasText: "Hipertrofia e alimentação equilibrada" }).waitFor();
    await page.reload();
    await page.waitForSelector('[data-route="alimentacao"]');
    await page.locator(".diet-head__name", { hasText: "Hipertrofia e alimentação equilibrada" }).waitFor();
  });

  test("instruções dos exercícios vêm da biblioteca embutida", async () => {
    await page.goto(`${url}#/treino/exercicios`);
    await page.getByLabel("Buscar exercício").fill("supino reto");
    await page.getByRole("button", { name: /^Supino reto com barra/ }).first().click();
    const help = page.getByRole("dialog", { name: "Supino reto com barra", exact: true });
    await help.getByText("Deite-se de costas num banco reto.").waitFor();
    assert.equal(await help.getByText("Não foi possível abrir as instruções").count(), 0);
    await help.getByRole("button", { name: "Fechar" }).click();
  });

  test("licenças abrem de dentro da página (a da Fira Sans vai junto com a fonte)", async () => {
    await page.goto(`${url}#/ajustes`);
    const link = page.getByRole("link", { name: "SIL Open Font License" });
    const href = (await link.getAttribute("href")) ?? "";
    assert.match(href, /^blob:/);
    // Como uma pessoa: o link abre o texto numa aba nova.
    const [tab] = await Promise.all([context.waitForEvent("page"), link.click()]);
    await tab.waitForLoadState();
    assert.match(await tab.locator("body").innerText(), /SIL OPEN FONT LICENSE/i);
    await tab.close();
    assert.deepEqual(errors, []);
  });
});

// ---------- A Etapa 1 do RPG pelo arquivo, em cada forma de abrir (auditoria de 21/12/2026) ----------

describe("ASCEND.html: a Etapa 1 funciona em qualquer forma de abrir", () => {
  const frame = (sandbox: string, srcdoc: boolean) => async (p: Page): Promise<Frame> => {
    await p.route("http://moldura.teste/**", (r) => r.fulfill({ contentType: "text/html; charset=utf-8", body: r.request().url().endsWith("/app") ? html : "<!DOCTYPE html><meta name=viewport content='width=device-width'><body style='margin:0'>" }));
    await p.goto("http://moldura.teste/");
    await p.evaluate(([sb, text]) => {
      const f = document.createElement("iframe");
      f.setAttribute("sandbox", sb!);
      f.style.cssText = "border:0;width:100vw;height:100vh";
      if (text) f.srcdoc = text;
      else f.src = "/app";
      document.body.append(f);
    }, [sandbox, srcdoc ? html : ""]);
    await p.waitForFunction(() => window.frames.length === 1);
    return p.frames()[1]!;
  };
  const WAYS: [string, boolean, (p: Page) => Promise<Frame>][] = [
    ["direto do disco", true, async (p) => { await p.goto(url); return p.mainFrame(); }],
    ["moldura com armazenamento", true, frame("allow-scripts allow-same-origin", false)],
    ["moldura isolada, sem armazenamento", false, frame("allow-scripts", false)],
    ["conteúdo colado numa moldura isolada", false, frame("allow-scripts", true)],
  ];
  for (const [name, persists, open] of WAYS) {
    test(name, async () => {
      const ctx = await browser.newContext({ ...MOBILE });
      const p = await ctx.newPage();
      p.setDefaultTimeout(15_000);
      const errs = trackErrors(p);
      try {
        const f = await open(p);
        const nav = (label: string) => f.locator(".tabbar").getByRole("link", { name: label }).click();
        // Início: o cartão da Evolução convida, sem começar o jogo.
        const card = f.locator(".home__cards a").filter({ hasText: "Evolução" });
        await card.getByText("Veja seu nível e os seis atributos.").waitFor();
        const note = f.getByRole("button", { name: /os dados somem ao fechar/ });
        assert.equal(await note.count(), persists ? 0 : 1);
        if (!persists) await note.click();
        // Rotina: cria com atributo e marca.
        await nav("Rotina");
        await f.getByRole("button", { name: "Novo hábito, dever ou lembrete" }).click();
        await f.getByLabel("Nome").fill("Ler");
        await f.getByRole("button", { name: "Sabedoria", exact: true }).click();
        await f.getByRole("button", { name: "Salvar" }).click();
        await f.getByText("Hábito · Sabedoria").waitFor();
        await f.locator(".routine__item .ck").click();
        await f.locator('.routine__item .ck[data-state="feito"]').waitFor();
        // Jogo, Casa e Evolução, só tocando, com as artes de verdade.
        await nav("Jogo");
        // No nível 2, há um pedido na vila: tocar no morador abre a conversa, com a arte embutida.
        await f.getByRole("link", { name: "Ir à vila: há um pedido novo" }).click();
        await f.locator('.square__npc[data-notice="pedido"]').click();
        await f.locator(".talk").waitFor();
        assert.ok(await f.locator(".square img").evaluateAll(async (l) => { for (const i of l as HTMLImageElement[]) await i.decode(); return l.length >= 1; }));
        await passOffer(f);
        await f.getByRole("link", { name: "‹ Jogo" }).click();
        await f.getByRole("link", { name: "Casa: personagem, nível, vida e XP" }).click();
        await f.locator('.game-stage canvas[aria-label*="Sabedoria nível 1"][aria-label*="Vitalidade nível 1"]').waitFor();
        await f.getByRole("link", { name: "Evolução: atributos e histórico" }).click();
        await f.locator('[data-attribute="sabedoria"]').getByText("10 de 50 XP").waitFor();
        assert.match(await f.locator(".evolution").innerText(), /Hoje[\s\S]*Sabedoria \+10/);
        // Início: o cartão mostra o mesmo, leva à Evolução e volta.
        await nav("Início");
        await card.getByText("Nível 2").waitFor();
        await card.click();
        await f.locator(".evolution__level").waitFor();
        await f.getByRole("link", { name: "Início" }).first().click();
        await card.waitFor();
        if (persists && name === "direto do disco") {
          await p.reload();
          await card.getByText("Nível 2").waitFor();
        }
        assert.deepEqual(errs.filter((e) => !/sw\.js|manifest/.test(e)), []);
      } finally {
        await ctx.close();
      }
    });
  }
});
