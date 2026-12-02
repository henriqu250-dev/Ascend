// Responsividade e acessibilidade visual: 5 tamanhos de tela × 6 telas.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, trackErrors } from "./support/browser.ts";
import { buildApp, goToRoute, openRoute } from "./support/app.ts";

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

interface Audit {
  overflowX: number;
  nav: { x: number; y: number; width: number; height: number; bottom: number };
  minFont: { size: number; text: string };
  smallTargets: string[];
  bottomPadding: number;
}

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
        const a = (await page.evaluate(() => {
          const nav = document.querySelector(".tabbar")!.getBoundingClientRect();
          let minFont = { size: 99, text: "" };
          for (const el of Array.from(document.querySelectorAll<HTMLElement>("main *, nav *"))) {
            const own = Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== "");
            if (!own || el.closest("svg") || el.getClientRects().length === 0 || el.closest(".visually-hidden")) continue;
            const size = parseFloat(getComputedStyle(el).fontSize);
            if (size < minFont.size) minFont = { size, text: el.textContent!.trim().slice(0, 40) };
          }
          const smallTargets: string[] = [];
          for (const el of Array.from(document.querySelectorAll<HTMLElement>("main button, main a, main input, nav a, main label.segmented__option"))) {
            // Rádios do controle segmentado são ocultos de propósito: o alvo de toque é o rótulo (medido à parte).
            if (el.closest("p") || el.classList.contains("visually-hidden") || el.classList.contains("segmented__input") || el.getClientRects().length === 0) continue;
            const r = el.getBoundingClientRect();
            if (r.height < 40) smallTargets.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? el.getAttribute("aria-label") ?? "").trim().slice(0, 30)}" ${Math.round(r.height)}px`);
          }
          return {
            overflowX: document.documentElement.scrollWidth - window.innerWidth,
            nav: { x: nav.x, y: nav.y, width: nav.width, height: nav.height, bottom: nav.bottom },
            minFont,
            smallTargets,
            bottomPadding: parseFloat(getComputedStyle(document.querySelector(".app-main")!).paddingBottom),
          };
        })) as Audit;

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
