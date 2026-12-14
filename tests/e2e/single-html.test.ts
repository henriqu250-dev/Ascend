// ASCEND.html (arquivo único, tools/single-html.ts) aberto direto do disco (file://), sem servidor:
// abre sem erro e sem violar a política de segurança, usa a Fira Sans embutida, guarda os dados no navegador,
// lê a biblioteca de exercícios e as licenças de dentro da página.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import type { Browser, BrowserContext, Page } from "playwright";
import { buildSingleHtml } from "../../tools/single-html.ts";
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
    assert.match(csp, /script-src 'sha256-[A-Za-z0-9+/]+=*'(;|$)/);
    assert.match(csp, /style-src 'sha256-[A-Za-z0-9+/]+=*'(;|$)/);
    assert.doesNotMatch(csp, /unsafe-inline|unsafe-eval|https?:/);
    assert.doesNotMatch(html, /<link rel="(stylesheet|manifest)"|<script[^>]+src=/, "nenhum arquivo de fora");
    assert.equal((html.match(/data-embedded="/g) ?? []).length, 4, "biblioteca e as três licenças");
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
