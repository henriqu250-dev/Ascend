// Etapa 1.1 (22/12/2026, docs/rpg-etapa1-1.md): as falhas L1, L2, L3 e L5 da auditoria, reproduzidas pela interface no
// app real, e o que não pode mudar em volta delas. Relógio simulado: 14/12/2026 é uma segunda.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp } from "./support/app.ts";

let browser: Browser;
let server: StaticServer;
before(async () => {
  server = await startServer(buildApp("integridade").dir);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

type Period = "Diário" | "Semanal" | "Mensal";

class App {
  page: Page;
  constructor(page: Page) {
    this.page = page;
  }
  /** Fecha e abre o app num dia. */
  async open(day: string, time = "10:00:00") {
    await this.page.clock.setFixedTime(new Date(`${day}T${time}-03:00`));
    await this.page.goto("about:blank");
    await this.go("#/jogo/evolucao");
    await this.page.locator(".evolution__level").waitFor();
  }
  async go(hash: string) {
    await this.page.goto(`${server.url}/${hash}`);
    await this.page.waitForSelector(`[data-route="${hash.replace(/^#\//, "").split("/")[0]}"]`);
  }
  async tab(p: Period) {
    await this.go("#/rotina");
    await this.page.locator(".routine__tabs").getByText(p, { exact: true }).click();
  }
  item(name: string) {
    return this.page.locator(".routine__item").filter({ hasText: name });
  }
  sheet() {
    return this.page.getByRole("dialog");
  }
  async times(n: number) {
    const s = this.sheet();
    // a ficha abre e só então preenche o valor do item: espera ele parar de mudar antes de ler
    const value = s.locator(".stepper__value, [aria-live]").first();
    for (let seen = ""; seen !== (seen = await value.innerText()); ) await this.page.waitForTimeout(150);
    for (let i = 0; i < 20; i++) {
      const now = Number(/^(\d+)×/.exec((await s.locator(".stepper__value, [aria-live]").first().innerText()).trim())?.[1] ?? 1);
      if (now === n) return;
      await s.getByRole("button", { name: now > n ? /^Diminuir/ : /^Aumentar/ }).first().click();
    }
  }
  /** Responde à pergunta "É a mesma atividade?". */
  async answer(which: RegExp) {
    await this.page.getByRole("dialog", { name: "É a mesma atividade?" }).getByRole("button", { name: which }).click();
  }
  /** A folha fechada devolve a entrada dela no histórico logo depois; navegar antes disso seria desfeito. */
  async settled() {
    await this.page.waitForFunction(() => !(history.state as Record<string, unknown> | null)?.ascendSheet);
  }
  async create(p: Period, name: string, o: { times?: number; attribute?: string; answer?: RegExp } = {}) {
    await this.tab(p);
    await this.page.getByRole("button", { name: "Novo hábito, dever ou lembrete" }).click();
    await this.sheet().getByLabel("Nome").fill(name);
    if (o.times) await this.times(o.times);
    if (o.attribute) await this.sheet().getByRole("button", { name: o.attribute, exact: true }).click();
    await this.sheet().getByRole("button", { name: "Salvar" }).click();
    if (o.answer) await this.answer(o.answer);
    await this.sheet().waitFor({ state: "hidden" });
    await this.settled();
  }
  async edit(p: Period, name: string, o: { times?: number; attribute?: string; period?: Period; name?: string }) {
    await this.tab(p);
    await this.item(name).locator(".routine__text").click();
    if (o.name) await this.sheet().getByLabel("Nome").fill(o.name);
    if (o.period) await this.sheet().getByText(o.period, { exact: true }).click();
    if (o.times) await this.times(o.times);
    if (o.attribute) await this.sheet().getByRole("button", { name: o.attribute, exact: true }).click();
    await this.sheet().getByRole("button", { name: "Salvar" }).click();
    await this.sheet().waitFor({ state: "hidden" });
    await this.settled();
  }
  async pause(p: Period, name: string) {
    await this.tab(p);
    await this.item(name).locator(".routine__text").click();
    await this.sheet().getByRole("button", { name: "Pausar" }).click();
    await this.item(name).waitFor({ state: "detached" });
    await this.settled();
  }
  async remove(p: Period, name: string) {
    await this.tab(p);
    await this.item(name).locator(".routine__text").click();
    await this.sheet().getByRole("button", { name: "Excluir" }).click();
    await this.page.getByRole("dialog", { name: /^Excluir/ }).getByRole("button", { name: "Excluir" }).click();
    await this.item(name).waitFor({ state: "detached" });
    await this.settled();
  }
  /** Toca no check e espera ele ficar como pedido. */
  async tap(p: Period, name: string, want: "feito" | "vazio" | "parcial" = "feito") {
    await this.tab(p);
    const btn = this.item(name).locator(".ck");
    await btn.click();
    await this.page.waitForFunction(([el, w]) => (el as HTMLElement).dataset.state === w, [await btn.elementHandle(), want] as const, { timeout: 5000 });
  }
  /** Nível, XP da barra e o XP somado de cada atributo que já ganhou algo, lidos da tela Evolução. */
  async state() {
    await this.page.goto("about:blank");
    await this.go("#/jogo/evolucao");
    await this.page.locator(".evolution__level").waitFor();
    const text = (await this.page.locator(".evolution__level").innerText()).replace(/\s+/g, " ");
    const [, level, xp] = /Nível (\d+) (\d+) de/.exec(text)!;
    const attributes: Record<string, number> = {};
    for (const li of await this.page.locator(".evolution__attribute").all()) {
      const [, l, x] = /Nível (\d+)[\s\S]*?(\d+) de \d+ XP/.exec(await li.innerText())!;
      let total = Number(x);
      for (let i = 1; i < Number(l); i++) total += 50 + 10 * (i - 1);
      if (total > 0) attributes[(await li.getAttribute("data-attribute"))!] = total;
    }
    return { level: Number(level), xp: Number(xp), attributes };
  }
  async history(): Promise<string[]> {
    const list = this.page.getByRole("list", { name: "Evolução por dia" });
    return (await list.count()) ? (await list.locator(".glist__row").allInnerTexts()).map((t) => t.replace(/\s+/g, " ").trim()) : [];
  }
}

async function withApp(run: (app: App) => Promise<void>): Promise<void> {
  const context = await browser.newContext({ ...MOBILE });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  const errors = trackErrors(page);
  try {
    await run(new App(page));
    assert.deepEqual(errors, []);
  } finally {
    await context.close();
  }
}

describe("falhas da auditoria, reproduzidas pela interface", () => {
  test("L1: semanal de 2× marcado uma vez e reduzido para 1× no dia seguinte dá o XP dele", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Semanal", "Meditar", { times: 2 });
      await app.tap("Semanal", "Meditar", "parcial");
      await app.open("2026-12-15");
      assert.deepEqual((await app.state()).attributes, {});
      await app.edit("Semanal", "Meditar", { times: 1 });
      await app.item("Meditar").locator('.ck[data-state="feito"]').waitFor();
      assert.deepEqual(await app.state(), { level: 1, xp: 25, attributes: { disciplina: 25 } });
      await app.open("2026-12-21");
      assert.deepEqual(await app.state(), { level: 1, xp: 25, attributes: { disciplina: 25 } }, "a semana virou: nem perde, nem ganha de novo");
    }));

  test("L2: o mesmo item, de diário para semanal e depois mensal, não ganha XP de novo", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Diário", "Ler");
      await app.tap("Diário", "Ler");
      await app.open("2026-12-15");
      const once = await app.state();
      assert.deepEqual(once.attributes, { disciplina: 10 });
      await app.edit("Diário", "Ler", { period: "Semanal" });
      await app.tap("Semanal", "Ler");
      assert.deepEqual(await app.state(), once, "semanal na mesma semana");
      await app.open("2026-12-16");
      await app.edit("Semanal", "Ler", { period: "Mensal" });
      await app.tap("Mensal", "Ler");
      assert.deepEqual(await app.state(), once, "mensal no mesmo mês");
    }));

  test("L2: semanal feito, excluído e criado de novo não ganha XP de novo", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Semanal", "Faxina geral");
      await app.tap("Semanal", "Faxina geral");
      await app.open("2026-12-15");
      const once = await app.state();
      assert.deepEqual(once.attributes, { disciplina: 25 });
      await app.remove("Semanal", "Faxina geral");
      await app.create("Semanal", "faxina  GERAL", { answer: /^É a mesma/ });
      assert.deepEqual(await app.state(), once, "volta já feita, sem render de novo");
      await app.tap("Semanal", "faxina GERAL", "vazio");
      await app.tap("Semanal", "faxina GERAL");
      assert.deepEqual(await app.state(), once);
    }));

  test("L3: a queda aparece no histórico, com conquistado, incompletude, queda e saldo", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      for (const n of ["Um", "Dois", "Três", "Quatro", "Cinco", "Seis"]) await app.create("Diário", `Hábito ${n}`);
      for (const n of ["Conta A", "Conta B"]) await app.create("Mensal", n);
      await app.open("2026-12-16");
      await app.tap("Diário", "Hábito Um");
      for (const n of ["Conta A", "Conta B"]) await app.tap("Mensal", n);
      await app.open("2026-12-17");
      assert.deepEqual((await app.state()).xp, 0, "a queda zerou a barra");
      const day = (await app.history())[0]!;
      assert.match(day, /Conquistado \+110 XP/);
      assert.match(day, /Incompletude −50 XP/);
      assert.match(day, /Queda −60 XP/);
      assert.match(day, /Saldo 0 XP/);
    }));

  test("L5: excluir, pausar, trocar de aba ou facilitar a tarefa pendente de hoje não faz o dia virar perfeito", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      for (const n of ["Feita", "Excluída", "Pausada", "Mudada"]) await app.create("Diário", n);
      await app.create("Diário", "Facilitada", { times: 3 });
      await app.open("2026-12-15");
      const start = await app.state();
      await app.tap("Diário", "Feita");
      await app.tap("Diário", "Facilitada", "parcial");
      await app.remove("Diário", "Excluída");
      await app.pause("Diário", "Pausada");
      await app.edit("Diário", "Mudada", { period: "Semanal" });
      await app.edit("Diário", "Facilitada", { times: 1 });
      const end = await app.state();
      assert.deepEqual([end.level, end.attributes], [start.level, { disciplina: 20 }], "o XP das concluídas entra; o nível do dia perfeito, não");
      await app.open("2026-12-16");
      assert.equal((await app.state()).level, start.level, "nem depois que o dia fecha");
    }));

  test("L5: a tarefa já concluída hoje guarda o XP e o atributo de quando foi concluída, mesmo editada ou excluída", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Diário", "Ler", { attribute: "Sabedoria" });
      await app.create("Diário", "Alongar", { attribute: "Força" });
      await app.create("Diário", "Outra");
      await app.open("2026-12-15");
      await app.tap("Diário", "Ler");
      await app.tap("Diário", "Alongar");
      const done = await app.state();
      assert.deepEqual(done.attributes, { sabedoria: 10, forca: 10 });
      await app.edit("Diário", "Ler", { attribute: "Social" });
      assert.deepEqual(await app.state(), done, "trocar o atributo");
      await app.edit("Diário", "Ler", { times: 3 });
      assert.deepEqual(await app.state(), done, "pedir mais vezes");
      await app.remove("Diário", "Alongar");
      assert.deepEqual(await app.state(), done, "excluir a concluída");
      await app.open("2026-12-16");
      assert.deepEqual((await app.state()).attributes, done.attributes, "e continua depois que o dia fecha");
    }));
});

describe("falhas da auditoria da 1.1 (docs/rpg-etapa1-1-correcoes.md), pela interface", () => {
  const label = (app: App) => app.page.locator('.game-stage [role="img"]').first().getAttribute("aria-label");

  test("P1: abrir o app em janeiro não dá XP pela semanal que já tinha rendido como mensal", () =>
    withApp(async (app) => {
      await app.open("2026-12-16");
      await app.create("Mensal", "Ler");
      await app.tap("Mensal", "Ler");
      await app.open("2026-12-30");
      await app.edit("Mensal", "Ler", { period: "Semanal" });
      await app.tap("Semanal", "Ler");
      const before = await app.state();
      assert.deepEqual(before.attributes, { disciplina: 50 });
      for (const day of ["2026-12-31", "2027-01-01", "2027-01-04"]) {
        await app.open(day);
        assert.deepEqual(await app.state(), before, day);
      }
    }));

  test("P2: Correr renomeada para o nome da excluída continua por fazer", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Diário", "Ler");
      await app.create("Diário", "Correr");
      await app.open("2026-12-15");
      await app.tap("Diário", "Ler");
      const before = await app.state();
      await app.remove("Diário", "Ler");
      await app.edit("Diário", "Correr", { name: "Ler" });
      assert.deepEqual(await app.state(), before);
    }));

  test("P3 e P4: avó e avô: o app pergunta; Voltar não salva; a nova rende, e a mesma avisa quando volta a render", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Semanal", "Visitar avó");
      await app.tap("Semanal", "Visitar avó");
      await app.remove("Semanal", "Visitar avó");
      await app.page.getByRole("button", { name: "Novo hábito, dever ou lembrete" }).click();
      await app.sheet().getByLabel("Nome").fill("Visitar avô");
      await app.sheet().getByRole("button", { name: "Salvar" }).click();
      const question = app.page.getByRole("dialog", { name: "É a mesma atividade?" });
      await question.getByText(/Já rendeu XP neste período: volta a render em 21 dez/).waitFor();
      assert.ok(await question.getByRole("button", { name: "É a mesma: Visitar avó" }).isVisible());
      await question.getByRole("button", { name: "Voltar" }).click();
      assert.equal(await app.sheet().getByLabel("Nome").inputValue(), "Visitar avô", "volta ao que estava escrito");
      assert.equal(await app.item("Visitar avô").count(), 0);
      await app.sheet().getByRole("button", { name: "Salvar" }).click();
      await app.answer(/^É uma nova/);
      await app.tap("Semanal", "Visitar avô");
      assert.deepEqual((await app.state()).attributes, { disciplina: 50 });
    }));

  test("P4: a tarefa que já rendeu com outro período diz quando volta a render", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Mensal", "Conta");
      await app.tap("Mensal", "Conta");
      await app.edit("Mensal", "Conta", { period: "Diário" });
      await app.open("2026-12-15");
      await app.tab("Diário");
      await app.item("Conta").locator(".routine__text").click();
      await app.sheet().getByText("Já rendeu XP com outro período: volta a render em 1 jan.").waitFor();
    }));

  test("P7: tocar na semanal com a tela ainda na semana anterior marca a semana nova, com aviso", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Semanal", "Faxina");
      await app.tap("Semanal", "Faxina");
      await app.open("2026-12-21", "03:59:55");
      await app.tab("Semanal");
      await app.create("Semanal", "Roupa");
      await app.page.clock.setFixedTime(new Date("2026-12-21T04:00:05-03:00"));
      await app.item("Roupa").locator(".ck").click();
      await app.page.getByText("A semana virou às 04:00: a marcação vale para a semana nova.").waitFor();
      await app.page.waitForFunction(() => [...document.querySelectorAll(".routine__item")].map((li) => (li.querySelector(".ck") as HTMLElement).dataset.state).join() === "vazio,feito");
      await app.open("2026-12-22");
      assert.deepEqual((await app.state()).attributes, { disciplina: 50 });
    }));

  test("P8: importar um backup troca a Rotina que está aberta, sem recarregar", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Diário", "Do backup");
      await app.go("#/ajustes");
      const [download] = await Promise.all([app.page.waitForEvent("download"), app.page.getByRole("button", { name: "Exportar backup" }).click()]);
      const text = readFileSync(await download.path(), "utf8");
      await app.remove("Diário", "Do backup");
      await app.create("Diário", "Depois");
      await app.go("#/ajustes");
      await app.page.locator('input[type="file"]').first().setInputFiles({ name: "b.json", mimeType: "application/json", buffer: Buffer.from(text) });
      await app.page.getByRole("button", { name: "Substituir dados" }).click();
      await app.page.getByText("Backup importado. Seus dados foram restaurados.").waitFor();
      await app.tap("Diário", "Do backup");
      assert.equal(await app.item("Depois").count(), 0);
      assert.deepEqual((await app.state()).attributes, { disciplina: 10 });
    }));

  test("P9: Jogo e Casa dizem por que o dia não é perfeito", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Diário", "Ler");
      await app.create("Diário", "Correr");
      await app.open("2026-12-15");
      await app.tap("Diário", "Ler");
      await app.remove("Diário", "Correr");
      await app.go("#/jogo");
      await app.page.locator('.game-stage [role="img"]').first().waitFor();
      assert.match((await label(app))!, /Hoje não conta como dia perfeito: Correr saiu do dia sem ser feita\./);
      await app.open("2026-12-16");
      await app.go("#/jogo/casa");
      await app.page.locator('.game-stage[data-section="casa"] [role="img"]').first().waitFor();
      assert.match((await label(app))!, /15 dez não perfeita \(Correr saiu do dia sem ser feita\)/);
      assert.match((await label(app))!, /14 dez faltou,/, "o dia em que faltou de verdade continua igual");
    }));

  test("P10: a mesma tarefa volta feita, e desmarcar devolve o XP", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Diário", "Ler");
      await app.open("2026-12-15");
      const start = await app.state();
      await app.tap("Diário", "Ler");
      const done = await app.state();
      await app.remove("Diário", "Ler");
      await app.create("Diário", "Ler", { answer: /^É a mesma/ });
      assert.equal(await app.item("Ler").locator(".ck").getAttribute("data-state"), "feito");
      assert.deepEqual(await app.state(), done);
      await app.tap("Diário", "Ler", "vazio");
      assert.deepEqual(await app.state(), start);
    }));
});

describe("falhas da validação da 1.1 (V1 e V3), pela interface", () => {
  const states = (page: Page) => page.locator(".routine__item").evaluateAll((l) => l.map((li) => `${li.querySelector(".routine__name")!.textContent} ${(li.querySelector(".ck") as HTMLElement).dataset.state}`));

  test("V1: editar na aba atrasada uma tarefa excluída na outra não a traz de volta", () =>
    withApp(async (a) => {
      await a.open("2026-12-14");
      for (const n of ["Editar", "Pausar", "Marcar", "Ficar"]) await a.create("Diário", n);
      const b = new App(await a.page.context().newPage());
      b.page.setDefaultTimeout(12_000);
      // sem o aviso entre abas (como numa aba congelada pelo sistema): o banco tem de bastar
      await b.page.addInitScript(() => Object.defineProperty(window, "BroadcastChannel", { value: undefined }));
      await b.open("2026-12-14");
      await b.tab("Diário");
      for (const n of ["Editar", "Pausar", "Marcar"]) await a.remove("Diário", n);
      const gone = b.page.getByText("Esta tarefa foi excluída em outra aba. A Rotina foi atualizada.");
      await b.item("Editar").locator(".routine__text").click();
      // com a folha aberta, a Rotina desta aba ainda é a antiga
      assert.equal(await b.page.locator(".routine__item").count(), 4);
      await b.sheet().getByRole("button", { name: "Social", exact: true }).click();
      await b.sheet().getByRole("button", { name: "Salvar" }).click();
      await gone.waitFor();
      await b.sheet().waitFor({ state: "hidden" });
      await b.page.waitForFunction(() => document.querySelectorAll(".routine__item").length === 1);
      assert.deepEqual(await states(b.page), ["Ficar vazio"]);
      await a.page.reload();
      await a.tab("Diário");
      assert.deepEqual(await states(a.page), ["Ficar vazio"]);
    }));

  test("V1: o que uma aba muda aparece na outra sem recarregar", () =>
    withApp(async (a) => {
      await a.open("2026-12-14");
      await a.create("Diário", "Ler");
      const b = new App(await a.page.context().newPage());
      await b.open("2026-12-14");
      await b.tab("Diário");
      await a.tap("Diário", "Ler");
      await b.page.waitForFunction(() => (document.querySelector(".routine__item .ck") as HTMLElement).dataset.state === "feito");
      await a.edit("Diário", "Ler", { name: "Leitura" });
      await b.item("Leitura").waitFor();
      await a.remove("Diário", "Leitura");
      await b.item("Leitura").waitFor({ state: "detached" });
      assert.deepEqual((await b.state()).attributes, { disciplina: 10 });
    }));

  test("V3: às 04:00 a data e a lista viram na hora, sem toque; o XP de ontem não muda", async () => {
    const context = await browser.newContext({ ...MOBILE });
    try {
      const page = await context.newPage();
      const app = new App(page);
      await app.open("2026-12-20");
      await app.create("Diário", "Ler");
      await app.tap("Diário", "Ler");
      const before = await app.state();
      const late = new App(await context.newPage());
      await late.page.clock.install({ time: new Date("2026-12-21T03:59:00-03:00") });
      await late.tab("Diário");
      const seen = () => late.page.evaluate(() => `${document.querySelector("header")?.textContent ?? ""} | ${(document.querySelector(".routine__item .ck") as HTMLElement).dataset.state}`);
      await late.page.clock.pauseAt(new Date("2026-12-21T03:59:59-03:00"));
      assert.match(await seen(), /domingo, 20 de dezembro.* \| feito/);
      await late.page.clock.runFor(1_100);
      await late.page.waitForFunction(() => /segunda-feira, 21 de dezembro/.test(document.body.innerText) && (document.querySelector(".routine__item .ck") as HTMLElement).dataset.state === "vazio", null, { timeout: 3000, polling: 50 });
      await page.clock.setFixedTime(new Date("2026-12-21T09:00:00-03:00"));
      const after = await app.state();
      assert.deepEqual([after.level, after.attributes], [before.level, before.attributes]);
    } finally {
      await context.close();
    }
  });

  test("V3: tocando logo depois das 04:00, a data do cabeçalho já é a nova", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Semanal", "Faxina");
      await app.page.clock.setFixedTime(new Date("2026-12-21T03:59:55-03:00"));
      await app.page.reload();
      await app.tab("Semanal");
      await app.page.getByText("domingo, 20 de dezembro").waitFor();
      await app.page.clock.setFixedTime(new Date("2026-12-21T04:00:05-03:00"));
      await app.item("Faxina").locator(".ck").click();
      await app.page.getByText("segunda-feira, 21 de dezembro").waitFor({ timeout: 2000 });
    }));
});

describe("o que não pode mudar em volta delas", () => {
  test("Treino, Alimentação e Rotina no mesmo dia, com edições; fechar, reabrir, exportar e importar noutro aparelho", () =>
    withApp(async (app) => {
      const { page } = app;
      await app.open("2026-12-14");
      await app.go("#/alimentacao/dietas");
      await page.getByRole("region", { name: /^Dieta pronta/ }).first().getByRole("button", { name: "Adicionar às minhas dietas" }).click();
      await page.locator(".diet-head__name").first().waitFor();
      await app.go("#/alimentacao");
      await page.getByRole("button", { name: /^Marcar .* como consumida$/ }).first().click();
      await app.go("#/treino/fichas");
      await page.getByRole("button", { name: "Adicionar às minhas fichas" }).first().click();
      await page.getByRole("heading", { name: "Push Pull Legs e Upper Lower", exact: true }).waitFor();
      await page.getByText("Ficha ativa", { exact: true }).waitFor(); // só então o app terminou de abrir a ficha
      await page.waitForFunction(() => location.hash.includes("ficha="));
      await app.go("#/treino");
      await page.getByRole("button", { name: /^Iniciar / }).first().click();
      const set = page.locator(".sx").first();
      await set.getByRole("textbox", { name: /^Carga.* da série 1, em kg$/ }).fill("60");
      await set.getByRole("textbox", { name: "Repetições da série 1" }).fill("10");
      await set.getByRole("button", { name: "Concluir série 1" }).click();
      await page.getByRole("button", { name: "Finalizar", exact: true }).click();
      await page.getByRole("dialog", { name: "Finalizar treino?" }).getByRole("button", { name: "Finalizar agora" }).click();
      await page.getByText("Treino concluído").waitFor();
      await app.create("Diário", "Estudar", { attribute: "Inteligência" });
      await app.create("Semanal", "Faxina");
      await app.tap("Diário", "Estudar");
      await app.tap("Semanal", "Faxina");
      const want = { forca: 20, vitalidade: 5, inteligencia: 10, disciplina: 25 };
      assert.deepEqual((await app.state()).attributes, want);
      // Edições no mesmo dia: nada do que foi concluído muda.
      await app.edit("Diário", "Estudar", { attribute: "Social" });
      await app.remove("Semanal", "Faxina");
      assert.deepEqual((await app.state()).attributes, want);
      const today = await app.state();
      await app.go("#/ajustes");
      const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar backup" }).click()]);
      const file = { name: "b.json", mimeType: "application/json", buffer: readFileSync((await download.path())!) };
      await app.open("2026-12-15");
      const closed = await app.state();
      assert.deepEqual(closed.attributes, want, "o dia fechou com o que foi concluído");
      await app.create("Semanal", "Faxina", { answer: /^É a mesma/ });
      await app.tap("Semanal", "Faxina", "vazio");
      await app.tap("Semanal", "Faxina");
      assert.deepEqual(await app.state(), closed, "criada de novo na mesma semana: sem XP repetido");

      await withApp(async (other) => {
        await other.open("2026-12-14");
        await other.go("#/ajustes");
        const [chooser] = await Promise.all([other.page.waitForEvent("filechooser"), other.page.getByRole("button", { name: "Importar backup" }).click()]);
        await chooser.setFiles(file);
        await other.page.getByRole("button", { name: "Substituir dados" }).click();
        await other.page.getByText("Backup importado.").waitFor();
        assert.deepEqual(await other.state(), today, "o dia ainda aberto, igual");
        await other.open("2026-12-15");
        assert.deepEqual(await other.state(), closed, "e fecha igual");
      });
    }));

  test("dia perfeito de verdade continua dando o nível, com e sem edição que não facilita", () =>
    withApp(async (app) => {
      await app.open("2026-12-14");
      await app.create("Diário", "Ler");
      await app.create("Diário", "Correr");
      await app.open("2026-12-15");
      const { level } = await app.state();
      await app.edit("Diário", "Ler", { name: "Ler 10 páginas", attribute: "Sabedoria" });
      await app.tap("Diário", "Ler 10 páginas");
      await app.tap("Diário", "Correr");
      assert.equal((await app.state()).level, level + 1);
      await app.tap("Diário", "Correr", "vazio");
      assert.equal((await app.state()).level, level, "desmarcar tira");
      await app.tap("Diário", "Correr");
      assert.equal((await app.state()).level, level + 1);
    }));
});
