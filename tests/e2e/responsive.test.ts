// Responsividade e acessibilidade visual: 5 tamanhos de tela × 6 telas.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, trackErrors } from "./support/browser.ts";
import { buildApp, goToRoute, openRoute } from "./support/app.ts";
import { auditLayout } from "./support/layout.ts";

let browser: Browser;
let server: StaticServer;
const errors: string[] = [];

const VIEWPORTS = [
  { name: "Android compacto", width: 360, height: 740 },
  { name: "celular padrão", width: 390, height: 844 },
  { name: "Android grande", width: 412, height: 915 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
];
const ROUTES = ["inicio", "alimentacao", "treino", "rotina", "jornada", "ajustes"];

before(async () => {
  server = await startServer(buildApp("responsive").dir);
  browser = await launchBrowser();
});

after(async () => {
  await browser?.close();
  await server?.close();
});


for (const vp of VIEWPORTS) {
  describe(`${vp.name} (${vp.width}×${vp.height})`, () => {
    test("nenhuma tela transborda na horizontal; navegação, textos e alvos de toque adequados", async () => {
      const mobile = vp.width < 900;
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
        isMobile: mobile,
        hasTouch: mobile,
        deviceScaleFactor: 2,
        locale: "pt-BR",
        timezoneId: "America/Sao_Paulo",
      });
      const page = await context.newPage();
      errors.push(...trackErrors(page));
      await openRoute(page, server.url);
      for (const route of ROUTES) {
        await goToRoute(page, route);
        const a = await auditLayout(page);

        assert.ok(a.overflowX <= 0, `${route}: transborda ${a.overflowX}px na horizontal`);
        if (vp.width >= 960) {
          assert.equal(a.nav.x, 0, `${route}: trilho lateral à esquerda`);
          assert.equal(Math.round(a.nav.height), vp.height, `${route}: trilho ocupa a altura toda`);
        } else {
          assert.equal(Math.round(a.nav.bottom), vp.height, `${route}: barra presa ao rodapé`);
          assert.equal(Math.round(a.nav.width), vp.width, `${route}: barra na largura toda`);
          assert.ok(a.bottomPadding >= a.nav.height, `${route}: o conteúdo não fica escondido atrás da barra`);
        }
        assert.ok(a.minFont.size >= 13, `${route}: texto de ${a.minFont.size}px ("${a.minFont.text}")`);
        assert.deepEqual(a.smallTargets, [], `${route}: alvos de toque menores que 40px`);
      }
      await context.close();
    });
  });
}

describe("Movimento", () => {
  test("com 'reduzir movimento' ativado, as transições de tela são desligadas", async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const page = await context.newPage();
    await openRoute(page, server.url);
    const durations = await page.evaluate(() => [getComputedStyle(document.querySelector(".screen")!).animationDuration, getComputedStyle(document.documentElement).getPropertyValue("--dur").trim()]);
    // O minificador de CSS pode escrever 0ms como 0s: compara o valor, não o texto.
    assert.deepEqual(durations.map((d) => parseFloat(d)), [0, 0]);
    await context.close();

    const normal = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "no-preference" });
    const p2 = await normal.newPage();
    await openRoute(p2, server.url);
    assert.equal(await p2.evaluate(() => getComputedStyle(document.querySelector(".screen")!).animationDuration), "0.2s");
    await normal.close();
  });
});

describe("Erros", () => {
  test("nenhum erro de JavaScript em nenhum tamanho de tela", () => {
    assert.deepEqual(errors, []);
  });
});
