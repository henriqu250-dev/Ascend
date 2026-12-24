// Demonstrações no app real (12/12/2026): o boneco aparece na ajuda dos 28 exercícios da rotina do
// Lyfta (desenhado pela placa de vídeo), anima, pausa, gira arrastando e com o teclado, troca de
// ângulo pelos botões, abre durante o treino e respeita
// "reduzir movimento". Exercícios fora da rotina seguem sem demonstração. Os exercícios próprios
// mostram a descrição escrita pelo Claude, identificada como sem revisão.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp } from "./support/app.ts";
import { auditLayout } from "./support/layout.ts";

let browser: Browser;
let server: StaticServer;
let context: BrowserContext;
let page: Page;
let errors: string[];

before(async () => {
  server = await startServer(buildApp("demos").dir);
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

const PROGRAM = "Push Pull Legs e Upper Lower";
const text = async (l: Locator) => (await l.innerText()).replace(/\s+/g, " ").trim();
const dialog = (name: string, p: Page = page) => p.getByRole("dialog", { name, exact: true });

async function go(hash: string, p: Page = page) {
  const url = `${server.url}/${hash}`;
  if (p.url() === url) await p.reload();
  else await p.goto(url);
  await p.waitForSelector('[data-route="treino"] .training__section');
}

/** Abre a ajuda de um exercício pela lista de Exercícios. */
async function openHelp(name: string, p: Page = page): Promise<Locator> {
  await go("#/treino/exercicios", p);
  await p.getByRole("searchbox").fill(name);
  await p.locator(".glist__row").filter({ hasText: name }).first().click();
  const sheet = dialog(name, p);
  await sheet.waitFor();
  return sheet;
}

/** Impressão digital do que está desenhado no canvas e quantos pixels têm desenho. */
async function snapshot(canvas: Locator): Promise<{ hash: number; painted: number }> {
  return canvas.evaluate((el) => {
    const c = el as HTMLCanvasElement;
    const data = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let hash = 0;
    let painted = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! > 0) painted++;
      hash = (hash * 31 + data[i]! + data[i + 1]! * 3 + data[i + 2]! * 7 + data[i + 3]! * 11) >>> 0;
    }
    return { hash, painted };
  });
}

/** Guarda o desenho atual do canvas com um nome, para comparar depois. */
async function keep(canvas: Locator, name: string) {
  await canvas.evaluate((el, n) => {
    const c = el as HTMLCanvasElement;
    const w = window as unknown as { __kept?: Record<string, Uint8ClampedArray> };
    (w.__kept ??= {})[n] = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
  }, name);
}

/**
 * Fração dos pixels que mudaram desde o desenho guardado. A resolução do cálculo se ajusta ao ritmo
 * do aparelho, então o mesmo ângulo pode voltar com a borda um pouco diferente: por isso a comparação
 * é por fração, não por igualdade exata.
 */
async function changed(canvas: Locator, name: string): Promise<number> {
  return canvas.evaluate((el, n) => {
    const c = el as HTMLCanvasElement;
    const a = (window as unknown as { __kept: Record<string, Uint8ClampedArray> }).__kept[n]!;
    const b = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    if (a.length !== b.length) return 1;
    let diff = 0;
    for (let i = 0; i < a.length; i += 4) {
      if (Math.abs(a[i]! - b[i]!) > 40 || Math.abs(a[i + 1]! - b[i + 1]!) > 40 || Math.abs(a[i + 2]! - b[i + 2]!) > 40 || Math.abs(a[i + 3]! - b[i + 3]!) > 40) diff++;
    }
    return diff / (a.length / 4);
  }, name);
}

/** Espera o desenho parar de mudar (fim de uma passagem ou de um embalo). */
async function settle(canvas: Locator, p: Page = page): Promise<{ hash: number; painted: number }> {
  let last = await snapshot(canvas);
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    await p.waitForTimeout(300);
    const now = await snapshot(canvas);
    if (now.hash === last.hash) return now;
    last = now;
  }
  throw new Error("o desenho não parou de mudar");
}

/** Fecha a folha e espera o "voltar" do histórico que ela usa terminar (senão a próxima navegação é cancelada). */
async function closeSheet(sheet: Locator, p: Page = page) {
  await sheet.getByRole("button", { name: "Fechar" }).click();
  await sheet.waitFor({ state: "hidden" });
  await p.waitForFunction(() => !(history.state && (history.state as Record<string, unknown>).ascendSheet));
}

describe("Demonstrações", () => {
  test("adicionar a rotina", async () => {
    await go("#/treino/fichas");
    await page.getByRole("region", { name: `Rotina pronta: ${PROGRAM}` }).getByRole("button", { name: "Adicionar às minhas fichas" }).click();
    await page.getByRole("heading", { name: PROGRAM, exact: true }).waitFor();
    await page.waitForFunction(() => location.hash.includes("ficha=")); // só então o app terminou de abrir a ficha
  });

  test("supino reto com barra: boneco desenhado e animado, com as fases do movimento", async () => {
    const sheet = await openHelp("Supino reto com barra");
    const demo = sheet.getByRole("region", { name: "Demonstração" });
    const canvas = demo.getByRole("img", { name: "Boneco fazendo Supino reto com barra. Arraste ou use as setas do teclado para girar." });
    await canvas.waitFor();
    await page.waitForTimeout(300);
    const a = await snapshot(canvas);
    assert.ok(a.painted > 2000, `pixels desenhados: ${a.painted}`);
    // Desenhado pela placa de vídeo, calculado em mais pixels que a tela (e reduzido).
    assert.equal(await canvas.getAttribute("data-renderer"), "gl");
    const width = await canvas.evaluate((c) => (c as HTMLCanvasElement).width);
    assert.ok(Number(await canvas.getAttribute("data-pixels")) >= width * 0.5, "resolução do cálculo");

    const phases = new Set<string>();
    const deadline = Date.now() + 6000;
    while (Date.now() < deadline && phases.size < 4) {
      phases.add(await text(demo.locator(".demo__phase")));
      await page.waitForTimeout(100);
    }
    assert.deepEqual([...phases].sort(), ["Braços estendidos: segure 1 segundo", "Descendo devagar até o meio do peito", "Empurrando a barra de volta", "Pausa breve com a barra no peito"]);
    assert.notEqual((await snapshot(canvas)).hash, a.hash, "o boneco se mexe");
    assert.match(await text(demo), /Demonstração em desenvolvimento, sem revisão de profissional de Educação Física\./);

    // A execução continua com o texto da fonte, sem a nota de texto escrito pelo Claude.
    assert.match(await text(sheet.getByRole("region", { name: "Execução" })), /até a barra tocar o meio do peito/);
    assert.equal(await sheet.getByText("Descrição escrita pelo Claude").count(), 0);
  });

  test("pausar congela o boneco; arrastar e as setas giram; os botões levam aos ângulos", async () => {
    const sheet = dialog("Supino reto com barra");
    const demo = sheet.getByRole("region", { name: "Demonstração" });
    const canvas = demo.getByRole("img");
    await demo.getByRole("button", { name: "Pausar" }).click();
    await demo.getByRole("button", { name: "Continuar" }).waitFor();
    const frozen = await snapshot(canvas);
    await page.waitForTimeout(600);
    assert.equal((await snapshot(canvas)).hash, frozen.hash, "pausado não muda");

    const views = demo.getByRole("group", { name: "Ângulo" });
    const pressed = () => views.locator('[aria-pressed="true"]').allInnerTexts();
    assert.deepEqual(await views.getByRole("button").allInnerTexts(), ["Trás", "Lado", "Frente"]);
    assert.deepEqual(await pressed(), ["Trás"], "abre no ângulo que mais mostra o peitoral");
    await views.getByRole("button", { name: "Lado" }).click();
    assert.deepEqual(await pressed(), ["Lado"]);
    // A câmera passa devagar até o ângulo (meio segundo) e para lá; pausado, o desenho fica parado.
    const side = await settle(canvas);
    assert.notEqual(side.hash, frozen.hash, "outro ângulo, outro desenho");
    await keep(canvas, "lado");

    // As setas giram (30 graus por vez); nenhum botão fica marcado.
    await canvas.focus();
    await page.keyboard.press("ArrowRight");
    await settle(canvas);
    assert.ok((await changed(canvas, "lado")) > 0.01, "a seta gira o boneco");
    assert.deepEqual(await pressed(), []);
    await page.keyboard.press("ArrowLeft");
    await settle(canvas);
    assert.ok((await changed(canvas, "lado")) < 0.01, "a seta para o outro lado volta ao mesmo ângulo");

    // Arrastar gira junto com o dedo; um toque curto não gira.
    await views.getByRole("button", { name: "Trás" }).click();
    const back = await settle(canvas);
    await keep(canvas, "tras");
    const box = (await canvas.boundingBox())!;
    const drag = async (dx: number, steps: number) => {
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2, { steps });
      await page.mouse.up();
    };
    await drag(3, 1);
    await page.waitForTimeout(300);
    assert.equal((await snapshot(canvas)).hash, back.hash, "toque curto não gira");
    assert.deepEqual(await pressed(), ["Trás"]);
    await drag(90, 6);
    assert.deepEqual(await pressed(), [], "girado à mão, nenhum ângulo marcado");
    // Depois do embalo, o boneco para num ângulo novo.
    const dragged = await settle(canvas);
    assert.ok((await changed(canvas, "tras")) > 0.01, "arrastar gira o boneco");
    assert.ok(dragged.painted > 2000, "continua desenhando");

    await demo.getByRole("button", { name: "Continuar" }).click();
    await demo.getByRole("button", { name: "Pausar" }).waitFor();
    await closeSheet(sheet);
  });

  test("rosca, voador e flexora ajoelhada também têm; um exercício fora da rotina não", async () => {
    let sheet = await openHelp("Rosca direta na polia");
    const demo = sheet.getByRole("region", { name: "Demonstração" });
    await demo.getByRole("img").waitFor();
    assert.deepEqual(await demo.getByRole("group", { name: "Ângulo" }).getByRole("button").allInnerTexts(), ["Frente", "Lado", "Trás"]);
    await page.waitForTimeout(300);
    assert.ok((await snapshot(demo.getByRole("img"))).painted > 2000);
    await closeSheet(sheet);

    sheet = await openHelp("Voador");
    await sheet.getByRole("region", { name: "Demonstração" }).getByRole("img", { name: /^Boneco fazendo Voador\./ }).waitFor();
    assert.equal(await sheet.getByText("Descrição escrita pelo Claude").count(), 0, "voador usa o texto da fonte");
    await closeSheet(sheet);

    sheet = await openHelp("Flexora ajoelhada");
    await sheet.getByRole("region", { name: "Demonstração" }).getByRole("img").waitFor();
    const how = await text(sheet.getByRole("region", { name: "Execução" }));
    assert.match(how, /^Execução Posição inicial Ajoelhe-se na máquina/);
    assert.match(how, /Descrição escrita pelo Claude, sem revisão de profissional de Educação Física\.$/);
    await closeSheet(sheet);

    sheet = await openHelp("Supino reto com halteres");
    await sheet.getByRole("region", { name: "Execução" }).waitFor();
    assert.equal(await sheet.getByRole("region", { name: "Demonstração" }).count(), 0);
    await closeSheet(sheet);
  });

  test("agachamento búlgaro sem carga: boneco e descrição escrita, identificada como sem revisão", async () => {
    const sheet = await openHelp("Agachamento búlgaro sem carga");
    await sheet.getByRole("region", { name: "Demonstração" }).getByRole("img").waitFor();
    const how = sheet.getByRole("region", { name: "Execução" });
    const t = await text(how);
    assert.match(t, /^Execução Posição inicial Fique de costas para um banco/);
    assert.match(t, /Movimento .*O joelho de trás vai em direção ao chão, sem encostar\./);
    assert.match(t, /Final Faça todas as repetições com uma perna na frente e depois troque de lado\./);
    assert.match(t, /Descrição escrita pelo Claude, sem revisão de profissional de Educação Física\.$/);
    assert.equal(await how.getByText("Não informado").count(), 0);

    await page.setViewportSize({ width: 360, height: 800 });
    await page.waitForTimeout(200);
    const a = await auditLayout(page);
    assert.ok(a.overflowX <= 0, `transborda ${a.overflowX}px`);
    assert.ok(a.minFont.size >= 13, `texto de ${a.minFont.size}px ("${a.minFont.text}")`);
    assert.deepEqual(a.smallTargets, []);
    await page.setViewportSize(MOBILE.viewport!);
    await closeSheet(sheet);
  });

  test("durante o treino, a ajuda do exercício abre com o boneco", async () => {
    await go("#/treino/fichas");
    await page.getByRole("link", { name: new RegExp(`^${PROGRAM}`) }).click();
    await page.getByRole("link", { name: /^Lower/ }).click();
    await page.getByRole("button", { name: "Iniciar treino" }).click();
    await page.locator(".session").waitFor();
    await page.getByRole("button", { name: "Ajuda de Agachamento búlgaro sem carga" }).click();
    const sheet = dialog("Agachamento búlgaro sem carga");
    await sheet.getByRole("region", { name: "Demonstração" }).getByRole("img").waitFor();
    await closeSheet(sheet);
    await page.getByRole("button", { name: "Finalizar", exact: true }).click();
    await dialog("Finalizar treino?").getByRole("button", { name: "Descartar treino" }).click();
    await dialog("Descartar este treino?").getByRole("button", { name: "Descartar treino" }).click();
    await page.getByText("Treino descartado. Nada foi para o histórico.").waitFor();
  });

  test("com \"reduzir movimento\", o boneco começa parado", async () => {
    const calm = await browser.newContext({ ...MOBILE, reducedMotion: "reduce" });
    const p = await calm.newPage();
    const calmErrors = trackErrors(p);
    const sheet = await openHelp("Supino reto com barra", p);
    const demo = sheet.getByRole("region", { name: "Demonstração" });
    await demo.getByRole("button", { name: "Continuar" }).waitFor();
    const still = await snapshot(demo.getByRole("img"));
    assert.ok(still.painted > 2000, "desenha a posição inicial");
    await p.waitForTimeout(600);
    assert.equal((await snapshot(demo.getByRole("img"))).hash, still.hash);
    assert.deepEqual(calmErrors, []);
    await calm.close();
  });

  test("nenhum erro de JavaScript", () => {
    assert.deepEqual(errors, []);
  });
});
