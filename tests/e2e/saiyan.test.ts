// Rotina "Push Pull Legs e Upper Lower" (seu programa no Lyfta, conferido em 12/12/2026) no app real:
// rotina pronta adicionada com um toque, os cinco treinos e os dias da semana conferidos, treino em
// andamento (séries, cargas, descanso, pausa, recarregar), rotação da ficha, histórico, evolução,
// troca de exercício, backup num aparelho limpo, funcionamento offline e layout.
// Relógio simulado a partir de terça, 08/12/2026, 08:00 (horários avançam entre os treinos).
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, waitForServiceWorkerControl, sheetSettled } from "./support/app.ts";
import { auditLayout } from "./support/layout.ts";

let browser: Browser;
let server: StaticServer;
let context: BrowserContext;
let page: Page;
let errors: string[];
let backup: { name: string; text: string };

const at = (iso: string) => page.clock.setFixedTime(new Date(iso));

before(async () => {
  server = await startServer(buildApp("saiyan").dir);
  browser = await launchBrowser();
  context = await browser.newContext({ ...MOBILE });
  page = await context.newPage();
  errors = trackErrors(page);
  await at("2026-12-08T08:00:00-03:00");
});

after(async () => {
  await context?.close();
  await browser?.close();
  await server?.close();
});

async function go(hash: string, p: Page = page) {
  await sheetSettled(p);
  const url = `${server.url}/${hash}`;
  // Mesmo endereço: goto só trocaria o hash; recarrega para a tela ler o relógio simulado de novo.
  if (p.url() === url) await p.reload();
  else await p.goto(url);
  await p.waitForSelector('[data-route="treino"] .training__section');
}

const text = async (l: Locator) => (await l.innerText()).replace(/\s+/g, " ").trim();
const dialog = (name: string, p: Page = page) => p.getByRole("dialog", { name, exact: true });
const titles = (p: Page = page) => p.locator(".glist__row .glist__title");
async function expectTitles(expected: string[], p: Page = page) {
  const deadline = Date.now() + 5000;
  let last: string[] = [];
  while (Date.now() < deadline) {
    last = await titles(p).allInnerTexts();
    if (JSON.stringify(last) === JSON.stringify(expected)) return;
    await p.waitForTimeout(50);
  }
  assert.deepEqual(last, expected);
}
const card = (name: string) => page.getByRole("region", { name, exact: true });
const session = () => page.locator(".session");

/** Seu programa no Lyfta em 12/12/2026, como na ficha: séries × repetições e descanso (no mínimo 2 min, docs/treino-descanso.md). */
const APPROVED: Record<string, [string, string][]> = {
  Push: [
    ["Supino reto com barra", "4 × 8–20, 2 min"],
    ["Supino inclinado com halteres", "3 × 6, 2 min"],
    ["Voador", "2 × 7–8, 2 min"],
    ["Crucifixo inverso na máquina", "3 × 6, 2 min"],
    ["Elevação lateral na máquina", "3 × 6–8, 2 min"],
    ["Tríceps na polia com barra", "5 × 3–7, 2 min"],
  ],
  Pull: [
    ["Remada cavalinho com apoio no peito", "4 × 8–20, 2 min"],
    ["Puxada aberta articulada", "2 × 8, 2 min"],
    ["Remada articulada", "2 × 8, 2 min"],
    ["Pulldown com braços estendidos", "2 × 8, 2 min"],
    ["Rosca direta na polia", "5 × 3–7, 2 min"],
  ],
  Legs: [
    ["Agachamento hack com base fechada", "3 × 10–15, 2 min"],
    ["Leg press", "3 × 10, 2 min"],
    ["Cadeira extensora", "2 × 15, 2 min"],
    ["Cadeira flexora", "3 × 12–15, 2 min"],
    ["Stiff com barra", "2 × 12, 2 min"],
    ["Cadeira abdutora", "2 × 15, 2 min"],
    ["Panturrilha em pé com halteres", "2 × 15, 2 min"],
    ["Abdominal na máquina", "2 × 10–12, 2 min"],
    ["Bicicleta ergométrica", "1 série, 2 min"],
  ],
  Upper: [
    ["Supino deitado articulado", "4 × 6–20, 2 min"],
    ["Crucifixo inclinado na máquina", "2 × 7–8, 2 min"],
    ["Remada cavalinho com apoio no peito", "4 × 8–20, 2 min"],
    ["Puxada aberta articulada", "2 × 8, 2 min"],
    ["Elevação lateral na máquina", "3 × 10, 2 min"],
    ["Rosca direta na polia", "5 × 3–7, 2 min"],
    ["Tríceps na polia com barra", "5 × 3–7, 2 min"],
    ["Caminhada na esteira", "1 série, 2 min"],
  ],
  Lower: [
    ["Agachamento hack na máquina", "3 × 12–15, 2 min"],
    ["Agachamento búlgaro sem carga", "2 × 10, 2 min"],
    ["Mesa flexora", "2 × 10, 2 min"],
    ["Flexora ajoelhada", "2 × 10, 2 min"],
    ["Abdominal deitado na máquina", "3 × 10, 2 min"],
  ],
};
const DAYS = ["Push", "Pull", "Legs", "Upper", "Lower"];
const OWN = [
  "Abdominal deitado na máquina",
  "Agachamento búlgaro sem carga",
  "Bicicleta ergométrica",
  "Caminhada na esteira",
  "Crucifixo inclinado na máquina",
  "Flexora ajoelhada",
  "Puxada aberta articulada",
  "Supino deitado articulado",
];
const NAME = "Push Pull Legs e Upper Lower";

async function openDay(name: string) {
  await go("#/treino/fichas");
  await page.getByRole("link", { name: new RegExp(`^${NAME}`) }).click();
  await page.getByRole("link", { name: new RegExp(`^${name}`) }).click();
  await page.getByRole("heading", { name, exact: true }).waitFor();
}

/**
 * Conclui a primeira série do primeiro exercício (carga e repetições digitadas) e finaliza o treino.
 * Desde a Etapa 1 (11/12/2026) as repetições não vêm mais da meta: o teste digita as duas.
 */
async function quickWorkout(day: string, load: string, reps: string) {
  await session().waitFor();
  assert.equal(await text(page.locator(".session-head__day")), day);
  const first = page.locator(".sx").first();
  await first.getByRole("textbox", { name: /^Carga.* da série 1, em kg$/ }).fill(load);
  await first.getByRole("textbox", { name: "Repetições da série 1" }).fill(reps);
  await first.getByRole("button", { name: "Concluir série 1" }).click();
  await page.getByRole("button", { name: "Finalizar", exact: true }).click();
  await dialog("Finalizar treino?").getByRole("button", { name: "Finalizar agora" }).click();
  await page.getByText("Treino concluído").waitFor();
  assert.equal(await text(page.locator(".result-head__day")), day);
}

describe("Rotina pronta", () => {
  test("aparece nas Fichas e um toque cria a ficha ativa com os cinco treinos", async () => {
    await go("#/treino/fichas");
    const template = card(`Rotina pronta: ${NAME}`);
    assert.equal(await text(template), `Rotina pronta ${NAME} Push · Pull · Legs · Upper · Lower 5 treinos, 33 exercícios, séries e repetições do seu programa no Lyfta. Adicionar às minhas fichas`);
    await template.getByRole("button", { name: "Adicionar às minhas fichas" }).click();
    await page.getByRole("heading", { name: NAME, exact: true }).waitFor();
    await page.getByText("Ficha ativa", { exact: true }).waitFor();
    await page.waitForFunction(() => location.hash.includes("ficha=")); // só então o app terminou de abrir a ficha
    await expectTitles(DAYS);
    assert.deepEqual(await page.locator(".glist__detail").allInnerTexts(), ["Seg, 6 exercícios", "Ter, 5 exercícios", "Qua, 9 exercícios", "Sex, 8 exercícios", "Sáb, 5 exercícios"], "qui e dom de descanso");

    await page.getByRole("link", { name: "Todas as fichas" }).click();
    await expectTitles([NAME]);
    assert.equal(await page.getByText("Rotina pronta").count(), 0, "o cartão some depois de adicionar: não há como duplicar");
    await page.reload();
    await page.waitForSelector('[data-route="treino"] .training__section');
    await expectTitles([NAME]);
    assert.equal(await page.getByText("Rotina pronta").count(), 0);
  });

  test("a semana segue os dias da ficha: terça mostra o Pull planejado", async () => {
    await go("#/treino");
    assert.equal(await text(card("Treino de hoje")), `Planejado para hoje Pull 5 exercícios Iniciar Pull Ficha ativa: ${NAME}`);
  });

  test("os cinco treinos têm os exercícios, as séries e as repetições do Lyfta", async () => {
    for (const day of DAYS) {
      await openDay(day);
      const expected = APPROVED[day]!;
      await expectTitles(expected.map(([name]) => name));
      assert.deepEqual(await page.locator(".glist__detail").allInnerTexts(), expected.map(([, config]) => config), day);
    }
  });

  test("oito exercícios próprios criados uma vez; nada duplicado na biblioteca", async () => {
    await go("#/treino/exercicios");
    const own = page.locator(".glist__row").filter({ hasText: "Seu exercício" }).locator(".glist__title");
    await own.first().waitFor();
    assert.deepEqual((await own.allInnerTexts()).sort((a, b) => a.localeCompare(b, "pt-BR")), OWN);
    await page.getByRole("searchbox").fill("elevação lateral na máquina");
    await page.waitForFunction(() => document.querySelector(".glist__row .glist__title")?.textContent === "Elevação lateral na máquina");
    const results = await titles().allInnerTexts();
    assert.equal(results.filter((t) => t === "Elevação lateral na máquina").length, 1, "uma entrada só");
    assert.equal(results[0], "Elevação lateral na máquina", "nome exato primeiro");
  });
});

describe("Treino em andamento", () => {
  test("Push: registrar séries e cargas, descanso, séries extras, pausa, recarregar e finalizar", async () => {
    await openDay("Push");
    await page.getByRole("button", { name: "Iniciar treino" }).click();
    await session().waitFor();
    assert.equal(await text(page.locator(".session-head__count")), "0 de 20 séries");
    assert.equal(await page.locator(".sx").count(), 6);

    const supino = card("Supino reto com barra");
    assert.equal(await text(supino.locator(".sx__plan")), "4 × 8–20 descanso 2 min Peito");
    await supino.getByRole("textbox", { name: "Carga da série 1, em kg" }).fill("60");
    await supino.getByRole("textbox", { name: "Repetições da série 1" }).fill("10");
    await supino.getByRole("button", { name: "Concluir série 1" }).click();
    assert.equal(await supino.getByRole("button", { name: "Desfazer série 1" }).getAttribute("aria-pressed"), "true");

    // Descanso do exercício: 2 min, +15 s, pular.
    const rest = page.locator(".rest-bar");
    await rest.waitFor();
    assert.equal(await text(rest.locator(".rest-bar__time")), "Descanso 2:00");
    await rest.getByRole("button", { name: "+15 s" }).click();
    assert.equal(await text(rest.locator(".rest-bar__time")), "Descanso 2:15");
    await rest.getByRole("button", { name: "−15 s" }).click();
    await rest.getByRole("button", { name: "Pular" }).click();
    await rest.waitFor({ state: "hidden" });

    await supino.getByRole("textbox", { name: "Carga da série 2, em kg" }).fill("60");
    await supino.getByRole("textbox", { name: "Repetições da série 2" }).fill("8");
    await supino.getByRole("button", { name: "Concluir série 2" }).click();
    await page.locator(".rest-bar").getByRole("button", { name: "Pular" }).click();

    // Texto inválido não é gravado e volta ao valor anterior.
    const third = supino.getByRole("textbox", { name: "Carga da série 3, em kg" });
    await third.fill("abc");
    assert.equal(await third.getAttribute("aria-invalid"), "true");
    await third.blur();
    await page.getByText("Digite um número, como 42,5.").waitFor();
    assert.equal(await third.inputValue(), "");

    // + Série e Tirar série (só a última não concluída).
    await supino.getByRole("button", { name: "+ Série" }).click();
    assert.equal(await supino.getByRole("button", { name: /^Concluir série \d$/ }).count(), 3);
    await supino.getByRole("button", { name: "Tirar série" }).click();
    assert.equal(await supino.getByRole("button", { name: /^Concluir série \d$/ }).count(), 2);

    // Pausar e retomar.
    await page.getByRole("button", { name: "Pausar" }).click();
    await page.locator(".session-head__paused").waitFor();
    await page.getByRole("button", { name: "Retomar" }).click();
    await page.locator(".session-head__paused").waitFor({ state: "hidden" });

    // Recarregar no meio do treino não perde nada.
    await page.waitForTimeout(300);
    await page.reload();
    await session().waitFor();
    assert.equal(await supino.getByRole("textbox", { name: "Carga da série 1, em kg" }).inputValue(), "60");
    assert.equal(await supino.getByRole("textbox", { name: "Repetições da série 2" }).inputValue(), "8");
    assert.equal(await supino.getByRole("button", { name: "Desfazer série 2" }).getAttribute("aria-pressed"), "true");
    assert.equal(await text(page.locator(".session-head__count")), "2 de 20 séries");

    // A semana leva de volta ao treino aberto.
    await go("#/treino");
    const active = card("Treino em andamento");
    assert.equal(await text(active), "Treino em andamento Push 2 de 20 séries Continuar treino");
    await active.getByRole("link", { name: "Continuar treino" }).click();
    await session().waitFor();

    const lateral = card("Elevação lateral na máquina");
    await lateral.getByRole("textbox", { name: "Carga da série 1, em kg" }).fill("20");
    await lateral.getByRole("textbox", { name: "Repetições da série 1" }).fill("8");
    await lateral.getByRole("button", { name: "Concluir série 1" }).click();

    await page.getByRole("button", { name: "Finalizar", exact: true }).click();
    const finish = dialog("Finalizar treino?");
    assert.match(await text(finish), /3 de 20 séries concluídas/);
    await finish.getByRole("button", { name: "Finalizar agora" }).click();
    await page.getByText("Treino concluído").waitFor();
    const stats = await page.locator(".result-stats dd").allInnerTexts();
    assert.deepEqual(stats, ["0 s", "3", "2", "1.240 kg"], "60×10 + 60×8 + 20×8 = 1.240 kg");
    assert.match(await text(page.locator(".result-item").first()), /^Supino reto com barra 2 séries, melhor 60 kg × 10 60 kg × 10 60 kg × 8$/);
  });

  test("os outros quatro treinos começam pela semana, na ordem da ficha, e a ficha recomeça no Push", async () => {
    const times = ["10:00", "12:00", "14:00", "16:00"];
    for (const [i, day] of ["Pull", "Legs", "Upper", "Lower"].entries()) {
      await at(`2026-12-08T${times[i]}:00-03:00`);
      await go("#/treino");
      const today = card("Treino de hoje");
      assert.match(await text(today), new RegExp(`Próximo treino: ${day} Iniciar ${day}`));
      await today.getByRole("button", { name: `Iniciar ${day}` }).click();
      await quickWorkout(day, "50", "10");
    }
    await go("#/treino");
    assert.match(await text(card("Treino de hoje")), new RegExp(`^Feito hoje Push .* Pull .* Legs .* Upper .* Lower .* Próximo treino: Push Iniciar Push Ficha ativa: ${NAME}$`));
  });

  test("sem carga no búlgaro (peso do corpo): a coluna é de carga extra opcional", async () => {
    await openDay("Lower");
    await page.getByRole("button", { name: "Iniciar treino" }).click();
    const bulgaro = card("Agachamento búlgaro sem carga");
    assert.match(await text(bulgaro.locator(".sx__row--head")), /^Série Anterior \+kg reps/);
    await bulgaro.getByRole("textbox", { name: "Repetições da série 1" }).fill("10");
    await bulgaro.getByRole("button", { name: "Concluir série 1" }).click();
    assert.equal(await bulgaro.getByRole("button", { name: "Desfazer série 1" }).getAttribute("aria-pressed"), "true", "peso do corpo: só as repetições; carga extra vazia");
    await page.getByRole("button", { name: "Finalizar", exact: true }).click();
    await dialog("Finalizar treino?").getByRole("button", { name: "Descartar treino" }).click();
    await dialog("Descartar este treino?").getByRole("button", { name: "Descartar treino" }).click();
    await page.getByText("Treino descartado. Nada foi para o histórico.").waitFor();
  });

  test("no Push seguinte: coluna Anterior e cargas da última vez; layout em 360 e 1280 px; descartar", async () => {
    // Quinta, 10/12: dia de descanso na ficha, então o cartão mostra o próximo da sequência (Push).
    await at("2026-12-10T08:00:00-03:00");
    await go("#/treino");
    const today = card("Treino de hoje");
    assert.match(await text(today), new RegExp(`^Próximo treino Push 6 exercícios Iniciar Push Ficha ativa: ${NAME}$`));
    await today.getByRole("button", { name: "Iniciar Push" }).click();
    const supino = card("Supino reto com barra");
    await supino.getByRole("button", { name: "Usar o anterior na série 1: 60 × 10" }).waitFor();
    assert.ok(await supino.getByRole("button", { name: "Usar o anterior na série 2: 60 × 8" }).isVisible());
    // Etapa 1 (D1): a carga da mesma série do último Push vem como sugestão; repetições, nunca.
    const load1 = supino.getByRole("textbox", { name: "Carga da série 1, em kg" });
    assert.equal(await load1.inputValue(), "60", "carga da mesma série no último Push");
    assert.match((await load1.getAttribute("class")) ?? "", /sx__input--suggested/);
    assert.equal(await supino.getByRole("textbox", { name: "Repetições da série 2" }).inputValue(), "", "repetições não são preenchidas");
    assert.equal(await supino.getByRole("textbox", { name: "Repetições da série 2" }).getAttribute("placeholder"), "8–20", "a meta aparece só como dica");
    assert.equal(await supino.getByRole("textbox", { name: "Carga da série 3, em kg" }).inputValue(), "", "série 3 não foi registrada: não copia a série 2");

    for (const width of [360, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      for (const hash of ["#/treino/sessao", "#/treino/historico"]) {
        await go(hash);
        const a = await auditLayout(page);
        assert.ok(a.overflowX <= 0, `${hash} @${width}: transborda ${a.overflowX}px`);
        assert.ok(a.minFont.size >= 13, `${hash} @${width}: texto de ${a.minFont.size}px ("${a.minFont.text}")`);
        assert.deepEqual(a.smallTargets, [], `${hash} @${width}`);
      }
    }
    await page.setViewportSize(MOBILE.viewport!);

    await go("#/treino/sessao");
    await page.getByRole("button", { name: "Finalizar", exact: true }).click();
    await dialog("Finalizar treino?").getByRole("button", { name: "Descartar treino" }).click();
    await dialog("Descartar este treino?").getByRole("button", { name: "Descartar treino" }).click();
    await page.getByText("Treino descartado. Nada foi para o histórico.").waitFor();
    await go("#/treino");
    assert.equal(await card("Treino em andamento").count(), 0);
  });
});

describe("Histórico e evolução", () => {
  test("treinos concluídos, detalhe e evolução do exercício", async () => {
    await go("#/treino/historico");
    const sessions = page.getByRole("list", { name: "Treinos concluídos" }).locator(".glist__title");
    await sessions.first().waitFor();
    assert.deepEqual(await sessions.allInnerTexts(), ["Lower", "Upper", "Legs", "Pull", "Push"], "do mais recente para o mais antigo; descartados não aparecem");
    const trained = await page.getByRole("list", { name: "Exercícios treinados" }).locator(".glist__title").allInnerTexts();
    assert.equal(trained.length, 6, "o primeiro exercício de cada treino e a elevação lateral do Push");
    assert.ok(trained.includes("Supino reto com barra") && trained.includes("Elevação lateral na máquina"));
    await page.getByRole("link", { name: /^Push/ }).click();
    await page.getByRole("heading", { name: "Push", exact: true }).waitFor();
    assert.match(await text(page.locator(".result-list")), /Supino reto com barra 2 séries, melhor 60 kg × 10/);
    await page.getByRole("link", { name: "Supino reto com barra" }).click();
    await page.getByRole("heading", { name: "Supino reto com barra", exact: true }).waitFor();
    assert.equal(await text(page.locator(".result-stats")), "Maior carga 60 kg × 10 ter, 08/12 Mais repetições numa série 10 ter, 08/12");
    await expectTitles(["60 kg × 10"]);
  });
});

describe("Trocar exercício", () => {
  test("troca na ficha mantém séries, repetições e descanso; o histórico não muda", async () => {
    await openDay("Upper");
    await page.getByRole("button", { name: /^Supino deitado articulado/ }).click();
    await dialog("Supino deitado articulado").getByRole("button", { name: "Trocar exercício" }).click();
    const picker = dialog("Trocar Supino deitado articulado");
    await picker.getByRole("searchbox").fill("supino reto articulado");
    await picker.getByRole("button", { name: /^Supino reto articulado/ }).first().click();
    await picker.getByRole("button", { name: "Trocar", exact: true }).click();
    await page.getByText("Trocado por Supino reto articulado. Séries, repetições e descanso continuam os mesmos.").waitFor();
    await expectTitles(APPROVED.Upper!.map(([name], i) => (i === 0 ? "Supino reto articulado" : name)));
    assert.equal((await page.locator(".glist__detail").allInnerTexts())[0], "4 × 6–20, 2 min");

    await go("#/treino/historico");
    await page.getByRole("link", { name: /^Upper/ }).click();
    assert.match(await text(page.locator(".result-list")), /^Supino deitado articulado 1 série, melhor 50 kg × 10/, "o treino feito continua com o exercício da época");
  });
});

describe("Backup e offline", () => {
  test("o backup exportado leva a ficha, os exercícios próprios e o histórico", async () => {
    await page.goto(`${server.url}/#/ajustes`);
    await page.waitForSelector('[data-route="ajustes"]');
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar backup" }).click()]);
    backup = { name: download.suggestedFilename(), text: readFileSync((await download.path())!, "utf8") };
    const parsed = JSON.parse(backup.text) as { counts: Record<string, number> };
    assert.equal(parsed.counts.trainingPrograms, 1);
    assert.equal(parsed.counts.customExercises, 8);
    assert.equal(parsed.counts.trainingSessions, 5, "os treinos descartados não entram");
  });

  test("restaurar num aparelho limpo traz tudo de volta, e o treino funciona sem internet", async () => {
    const fresh = await browser.newContext({ ...MOBILE });
    const p = await fresh.newPage();
    const freshErrors = trackErrors(p);
    await p.clock.setFixedTime(new Date("2026-12-10T08:00:00-03:00"));
    await p.goto(`${server.url}/#/ajustes`);
    await p.waitForSelector('[data-route="ajustes"]');
    const [chooser] = await Promise.all([p.waitForEvent("filechooser"), p.getByRole("button", { name: "Importar backup" }).click()]);
    await chooser.setFiles({ name: backup.name, mimeType: "application/json", buffer: Buffer.from(backup.text) });
    await dialog("Substituir dados por este backup?", p).getByRole("button", { name: "Substituir dados" }).click();
    await p.getByText("Backup importado. Seus dados foram restaurados.").waitFor();
    await p.waitForFunction(() => !(history.state && (history.state as Record<string, unknown>).ascendSheet));

    await go("#/treino/fichas", p);
    await expectTitles([NAME], p);
    assert.equal(await p.getByText("Rotina pronta").count(), 0, "a rotina restaurada é reconhecida");
    await go("#/treino/historico", p);
    const restored = p.getByRole("list", { name: "Treinos concluídos" }).locator(".glist__title");
    await restored.first().waitFor();
    assert.deepEqual(await restored.allInnerTexts(), ["Lower", "Upper", "Legs", "Pull", "Push"]);

    // Sem internet: o app abre pelo service worker e o treino começa e grava normalmente.
    await waitForServiceWorkerControl(p);
    await fresh.setOffline(true);
    await p.reload();
    await p.waitForSelector('[data-route="treino"] .training__section');
    await go("#/treino", p);
    const today = p.getByRole("region", { name: "Treino de hoje" });
    await today.getByRole("button", { name: "Iniciar Push" }).click();
    await p.locator(".session").waitFor();
    const supino = p.getByRole("region", { name: "Supino reto com barra" });
    assert.equal(await supino.getByRole("textbox", { name: "Carga da série 1, em kg" }).inputValue(), "60", "sugestão vinda do histórico restaurado");
    await supino.getByRole("textbox", { name: "Repetições da série 1" }).fill("10");
    await supino.getByRole("button", { name: "Concluir série 1" }).click();
    await p.waitForTimeout(300);
    await p.reload();
    await p.locator(".session").waitFor();
    assert.equal(await supino.getByRole("button", { name: "Desfazer série 1" }).getAttribute("aria-pressed"), "true");
    await fresh.setOffline(false);
    assert.deepEqual(freshErrors, []);
    await fresh.close();
  });

  test("nenhum erro de JavaScript", () => {
    assert.deepEqual(errors, []);
  });
});
