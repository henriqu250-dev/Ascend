// Desenho das demonstrações na placa de vídeo (12/12/2026, pedido das 18:56), no Chrome real: o
// boneco desenhado pela placa (WebGL 2) tem que ser o mesmo do desenho no processador, que é o
// conferido pelos testes unitários: mesma silhueta e o rosa nos mesmos lugares. Muda o acabamento
// (borda lisa, contorno por fora, linha em volta dos músculos), não o que aparece.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { buildHarness, launchBrowser, trackErrors } from "./support/browser.ts";
import type { Harness } from "./harness/harness.ts";

type W = { __harness: Harness };

let browser: Browser;
let server: StaticServer;
let page: Page;
let errors: string[];

before(async () => {
  server = await startServer(buildHarness());
  browser = await launchBrowser();
  page = await browser.newPage();
  errors = trackErrors(page);
  await page.goto(`${server.url}/index.html`);
  await page.waitForSelector("body[data-ready=true]", { state: "attached" });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

/** Interseção sobre união de duas máscaras. */
function iou(a: number[], b: number[]): number {
  let both = 0;
  let any = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] && b[i]) both++;
    if (a[i] || b[i]) any++;
  }
  return any ? both / any : 1;
}
const count = (m: number[]) => m.reduce((s, v) => s + v, 0);

/** Quantos pixels de `a` ficam a até `r` pixels de algum pixel de `b` (o contorno muda de lado entre os desenhos). */
function near(a: number[], b: number[], width: number, r: number): number {
  const height = a.length / width;
  let hit = 0;
  let total = 0;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!a[y * width + x]) continue;
      total++;
      let found = false;
      for (let dy = -r; dy <= r && !found; dy++)
        for (let dx = -r; dx <= r && !found; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < width && yy < height && b[yy * width + xx]) found = true;
        }
      if (found) hit++;
    }
  return total ? hit / total : 1;
}

/** Se o pixel `i` fica a até `r` pixels de algum pixel da máscara. */
function closeTo(mask: number[], i: number, width: number, r: number): boolean {
  const height = mask.length / width;
  const x = i % width;
  const y = (i - x) / width;
  for (let dy = -r; dy <= r; dy++)
    for (let dx = -r; dx <= r; dx++) {
      const xx = x + dx;
      const yy = y + dy;
      if (xx >= 0 && yy >= 0 && xx < width && yy < height && mask[yy * width + xx]) return true;
    }
  return false;
}

const CASES: Array<[string, number, number, number]> = [
  ["supino-reto-barra", 0.3, 180, 24],
  ["rosca-direta-polia", 0.5, 0, 10],
  ["remada-articulada", 0.5, 0, 20],
  ["stiff-barra", 0.4, 90, 10],
  ["leg-press", 0.4, 40, 20],
  ["elevacao-lateral-maquina", 0.5, 200, 15],
];

describe("Desenho na placa de vídeo", () => {
  test("o Chrome dos testes tem WebGL 2 e desenha pela placa, em 2× a resolução", async () => {
    const r = await page.evaluate(() => (window as unknown as W).__harness.demoPixels("supino-reto-barra", 0.3, 180, 24, 540, "gl"));
    assert.equal(r.renderer, "gl");
    assert.equal(r.pixels, 1080);
  });

  for (const [key, t, yaw, pitch] of CASES) {
    test(`${key} a ${yaw}°: a placa de vídeo desenha a mesma silhueta e o rosa nos mesmos lugares que o processador`, async () => {
      const [gl, cpu] = await page.evaluate(
        ([k, tt, y, p]) => {
          const h = (window as unknown as W).__harness;
          return [h.demoPixels(k, tt, y, p, 540, "gl"), h.demoPixels(k, tt, y, p, 540, "cpu")];
        },
        [key, t, yaw, pitch] as const,
      );
      assert.equal(gl.renderer, "gl");
      assert.equal(cpu.renderer, "cpu");
      // Silhueta (tudo o que está desenhado, com o contorno): a mesma, a menos da espessura do
      // contorno, que no processador fica por dentro das peças e na placa, por fora.
      const silhouette = iou(gl.opaque, cpu.opaque);
      const sGC = near(gl.opaque, cpu.opaque, 540, 3);
      const sCG = near(cpu.opaque, gl.opaque, 540, 3);
      assert.ok(silhouette > 0.8 && sGC > 0.97 && sCG > 0.97, `silhueta: ${silhouette.toFixed(3)}, ${sGC.toFixed(3)}, ${sCG.toFixed(3)}`);
      // Rosa forte: quase todo o da placa cai perto do rosa forte do processador, e vice-versa.
      const sG = count(gl.strong);
      const sC = count(cpu.strong);
      assert.ok(sC > 200, `o processador mostra o rosa forte (${sC} px)`);
      assert.ok(sG > sC * 0.7 && sG < sC * 1.6, `quantidade de rosa forte: placa ${sG}, processador ${sC}`);
      const glNearCpu = near(gl.strong, cpu.strong, 540, 3);
      const cpuNearGl = near(cpu.strong, gl.strong, 540, 3);
      assert.ok(glNearCpu > 0.9 && cpuNearGl > 0.9, `rosa forte no mesmo lugar: ${glNearCpu.toFixed(3)} e ${cpuNearGl.toFixed(3)}`);
      // Rosa claro (quando há secundários): no mesmo lugar também. Fora da beira do rosa forte: no
      // processador, a passagem do rosa forte para o cinza tem tons de rosa claro; na placa, a borda é lisa.
      const softAway = (r: typeof gl) => r.soft.map((v, i) => (v && !closeTo(r.strong, i, 540, 4) ? 1 : 0));
      const fG = softAway(gl);
      const fC = softAway(cpu);
      if (count(fC) > 200) {
        const a = near(fG, cpu.soft, 540, 3);
        const b = near(fC, gl.soft, 540, 3);
        assert.ok(a > 0.85 && b > 0.85, `rosa claro no mesmo lugar: ${a.toFixed(3)} e ${b.toFixed(3)}`);
      }
    });
  }

  test("nenhum erro de JavaScript", () => {
    assert.deepEqual(errors, []);
  });
});
