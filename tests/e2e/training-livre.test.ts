// Treino livre (docs/treino-livre.md) no app real: escolher exercícios, registrar, finalizar e ver o dia concluído, com a
// ficha igual byte a byte, um XP de treino por dia e a virada às 04:00. Relógio simulado: sexta, 25/12/2026 (dia de Upper).
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync } from "node:fs";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, passOffer, sheetSettled } from "./support/app.ts";
import { auditLayout } from "./support/layout.ts";
import { defaultTrainingPrefs, type TrainingProgram, type TrainingSession } from "../../src/domain/training/types.ts";
import { customs, program } from "../unit/fixtures/training.ts";

const FRI = "2026-12-25";
const at = (day: string, time: string) => new Date(`${day}T${time}-03:00`);
/** Segunda Push, terça Pull, quarta Legs, sexta Upper, sábado Lower. */
const ficha: TrainingProgram = (() => {
  const p = program();
  return { ...p, name: "Minha ficha", days: ["Push", "Pull", "Legs", "Upper", "Lower"].map((name, i) => ({ ...p.days[0]!, id: `dia-${i}`, exercises: p.days[0]!.exercises.map((e) => ({ ...e, id: `${e.id}-${i}` })), name, weekdays: [[1, 2, 3, 5, 6][i]!] })) };
})();
const SHOTS = process.env.LIVRE_SHOTS;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

let browser: Browser;
let server: StaticServer;
before(async () => {
  server = await startServer(buildApp("livre").dir);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

class App {
  ctx!: BrowserContext;
  p!: Page;
  errs: string[] = [];
  static async open(when: Date, withProgram = true) {
    const a = new App();
    a.ctx = await browser.newContext({ ...MOBILE });
    a.p = await a.ctx.newPage();
    a.errs = trackErrors(a.p);
    await a.p.clock.setFixedTime(when);
    await a.go("#/inicio");
    const born = at("2026-12-21", "08:00:00");
    await a.write({
      ...(withProgram ? { trainingPrograms: [ficha] } : {}),
      customExercises: customs,
      trainingPrefs: [{ ...defaultTrainingPrefs(born), activeProgramId: withProgram ? ficha.id : null }],
      game: [{ id: "game", startDay: "2026-12-21", seen: { level: 1, swordTier: 1, armorTier: 1 }, pets: [], companion: null, curveFrom: null, createdAt: born.toISOString(), updatedAt: born.toISOString() }],
    });
    return a;
  }
  /** Sempre recarrega, como abrir o app. */
  async go(hash: string) {
    await sheetSettled(this.p);
    await this.p.goto("about:blank");
    await this.p.goto(`${server.url}/${hash}`);
    await this.p.waitForSelector(`[data-route="${hash.replace(/^#\//, "").split("/")[0]}"]`);
  }
  write(rows: Record<string, unknown[]>) {
    return this.p.evaluate((all) => new Promise<void>((ok, no) => {
      const q = indexedDB.open("ascend");
      q.onsuccess = () => {
        const t = q.result.transaction(Object.keys(all), "readwrite");
        for (const [s, list] of Object.entries(all)) for (const r of list) t.objectStore(s).put(r);
        t.oncomplete = () => { q.result.close(); ok(); };
        t.onerror = () => no(t.error);
      };
    }), rows);
  }
  read<T>(store: string) {
    return this.p.evaluate((s) => new Promise<unknown[]>((ok) => {
      const q = indexedDB.open("ascend");
      q.onsuccess = () => { const g = q.result.transaction(s).objectStore(s).getAll(); g.onsuccess = () => { q.result.close(); ok(g.result); }; };
    }), store) as Promise<T[]>;
  }
  dialog = (name: string) => this.p.getByRole("dialog", { name, exact: true });
  shot = async (name: string) => { if (SHOTS) await this.p.screenshot({ path: `${SHOTS}/${name}.png` }); };
  async pick(sheet: Locator, names: string[]) {
    for (const n of names) {
      await sheet.getByLabel("Buscar exercício").fill(n);
      await sheet.locator(".glist__row").filter({ has: this.p.locator(".glist__title").getByText(n, { exact: true }) }).locator("button, label, input").first().click();
    }
  }
  async begin(names: string[]) {
    await this.p.getByRole("button", { name: "Escolher exercícios" }).click();
    const s = this.dialog("Treino livre");
    await this.pick(s, names);
    await this.shot("2-escolher");
    await s.getByRole("button", { name: `Começar (${names.length})` }).click();
    await this.p.locator(".session").waitFor();
  }
  card = (name: string) => this.p.locator(".sx").filter({ hasText: name });
  async set(name: string, n: number, load: string | null, reps: string) {
    const c = this.card(name);
    if (load !== null) await c.getByRole("textbox", { name: new RegExp(`^Carga( extra)? da série ${n}, em kg$`) }).fill(load);
    await c.getByRole("textbox", { name: `Repetições da série ${n}`, exact: true }).fill(reps);
    await c.getByRole("button", { name: `Concluir série ${n}`, exact: true }).click();
  }
  async finish() {
    await this.p.getByRole("button", { name: "Finalizar", exact: true }).click();
    await this.dialog("Finalizar treino?").getByRole("button", { name: "Finalizar agora" }).click();
    await this.p.getByText("Treino concluído", { exact: true }).waitFor();
  }
  /** O cartão Treino do Início. */
  home = async () => {
    await this.go("#/inicio");
    const c = this.p.locator('.home a[href="#/treino"]');
    await this.p.waitForTimeout(400);
    return (await c.innerText()).replace(/\s+/g, " ");
  };
  /** O XP do jogo, no cartão da Evolução. */
  xp = async () => {
    await this.go("#/inicio");
    const t = this.p.locator(".home").getByText(/^\d+ de \d+ XP$/);
    await t.waitFor();
    return Number.parseInt(await t.innerText(), 10);
  };
  sessions = () => this.read<TrainingSession>("trainingSessions");
  async close() {
    assert.deepEqual(this.errs, []);
    await this.ctx.close();
  }
}

describe("Treino livre", () => {
  test("num dia com treino na ficha: do começo ao resumo, o dia conta como feito e a ficha não muda", async () => {
    const a = await App.open(at(FRI, "15:00:00"));
    const { p } = a;
    const before = { programs: await a.read("trainingPrograms"), prefs: await a.read("trainingPrefs") };
    assert.match(await a.home(), /Planejado para hoje: Upper/);

    await a.go("#/treino");
    await p.getByRole("region", { name: "Treino livre" }).or(p.getByRole("heading", { name: "Treino livre" })).first().waitFor();
    assert.ok(await p.locator(".today-card").getByRole("button", { name: /Começar|Iniciar/ }).first().isVisible(), "o treino da ficha continua sendo o principal");
    assert.equal(await p.locator(".free-workout .btn--primary").count(), 0, "sem competir com ele");
    await a.shot("1-semana");

    await a.begin(["Elevação lateral com halteres", "Barra fixa"]);
    assert.match(p.url(), /#\/treino\/sessao$/);
    assert.equal(await p.locator(".session-head__day").innerText(), "Treino livre");
    assert.equal(await p.locator(".session-head__program").innerText(), "Fora da ficha");
    await a.shot("3-treino");

    // sem nenhuma série feita, não finaliza
    await p.getByRole("button", { name: "Finalizar", exact: true }).click();
    const f = a.dialog("Finalizar treino?");
    assert.ok(await f.getByText("Conclua ao menos uma série para finalizar o treino livre.").isVisible());
    assert.ok(await f.getByRole("button", { name: "Finalizar agora" }).isDisabled());
    await a.shot("4-finalizar-vazio");
    await f.getByRole("button", { name: "Continuar treinando" }).click();
    await f.waitFor({ state: "hidden" });

    await a.set("Elevação lateral com halteres", 1, "16", "10");
    await a.set("Elevação lateral com halteres", 2, "16", "10");
    await a.set("Barra fixa", 1, null, "8");

    // mais um exercício no meio, e tirar um
    await p.getByRole("button", { name: "Adicionar exercícios" }).click();
    const add = a.dialog("Adicionar ao treino livre");
    await a.pick(add, ["Tríceps corda", "Crossover na polia alta"]);
    await add.getByRole("button", { name: "Adicionar (2)" }).click();
    await add.waitFor({ state: "hidden" });
    assert.equal(await p.locator(".sx").count(), 4);
    await a.set("Tríceps corda", 1, "35", "10");
    await a.card("Crossover na polia alta").getByRole("button", { name: "Tirar exercício" }).click(); // sem série feita: direto
    await p.waitForFunction(() => document.querySelectorAll(".sx").length === 3);
    await a.card("Barra fixa").getByRole("button", { name: "Tirar exercício" }).click(); // com série feita: pergunta
    const drop = a.dialog("Tirar Barra fixa?");
    await a.shot("5-tirar");
    await drop.getByRole("button", { name: "Tirar exercício" }).click();
    await p.waitForFunction(() => document.querySelectorAll(".sx").length === 2);
    await sheetSettled(p);

    // recarregar no meio não perde nada
    await a.go("#/treino/sessao");
    await p.locator(".sx").first().waitFor();
    assert.equal(await p.locator(".sx").count(), 2);
    assert.match((await p.locator(".session-head__count").innerText()), /^3 de /);

    for (const width of [360, 390, 430, 768, 1280]) {
      await p.setViewportSize({ width, height: 844 });
      const l = await auditLayout(p);
      assert.ok(l.overflowX <= 0, `sessão @${width}: transborda ${l.overflowX}px`);
      assert.deepEqual(l.smallTargets, [], `sessão @${width}`);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await p.clock.setFixedTime(at(FRI, "15:50:00"));
    await a.finish();
    assert.equal(await p.locator(".result-head__day").innerText(), "Treino livre");
    assert.ok(await p.getByText(/\. Fora da ficha\./).isVisible());
    assert.equal(await p.getByText(/Ficha: /).count(), 0);
    await a.shot("6-resumo");

    const [s, ...rest] = await a.sessions();
    assert.equal(rest.length, 0);
    assert.deepEqual([s!.status, s!.programId, s!.dayId, s!.dayKey, s!.exercises.map((e) => e.name), s!.exercises[0]!.sets[0]!.entries[0]!.load], ["concluida", null, null, FRI, ["Elevação lateral com halteres", "Tríceps corda"], 16]);

    // a ficha e as preferências, iguais byte a byte
    assert.equal(JSON.stringify(await a.read("trainingPrograms")), JSON.stringify(before.programs));
    assert.equal(JSON.stringify(await a.read("trainingPrefs")), JSON.stringify(before.prefs));

    assert.match(await a.home(), /Treino concluído hoje\./);
    await a.shot("7-inicio");
    await a.go("#/treino");
    await p.getByText("Treino livre", { exact: true }).first().waitFor();
    await a.shot("8-semana-depois");
    for (const width of [360, 390, 430, 768, 1280]) {
      await p.setViewportSize({ width, height: 844 });
      const l = await auditLayout(p);
      assert.ok(l.overflowX <= 0, `semana @${width}: transborda ${l.overflowX}px`);
      assert.deepEqual(l.smallTargets, [], `semana @${width}`);
    }
    await p.setViewportSize({ width: 390, height: 844 });
    await a.go("#/treino/fichas");
    assert.equal(await p.getByText("Treino livre", { exact: true }).count(), 0, "não aparece entre as fichas");
    await a.go("#/treino/historico");
    await p.getByText("Treino livre").first().waitFor();
    await a.shot("9-historico");

    // o jogo: 20 XP, uma vez
    assert.equal(await a.xp(), 20);
    await a.go("#/jogo");
    await passOffer(p);
    await p.waitForTimeout(500);
    await a.shot("10-jogo");
    assert.equal((await a.read<{ id: string }>("gameEvents")).filter((e) => e.id.startsWith("treino:")).length, 1);

    // um segundo treino livre no mesmo dia: fica no histórico e não rende de novo
    await p.clock.setFixedTime(at(FRI, "19:00:00"));
    await a.go("#/treino");
    await a.begin(["Barra fixa"]);
    await a.set("Barra fixa", 1, null, "8");
    await p.clock.setFixedTime(at(FRI, "19:20:00"));
    await a.finish();
    assert.equal((await a.sessions()).length, 2);
    assert.equal(await a.xp(), 20);
    await a.close();
  });

  test("no descanso e sem ficha ativa também: o dia fica concluído", async () => {
    const thu = "2026-12-24";
    const rest = await App.open(at(thu, "15:00:00"));
    assert.match(await rest.home(), /Próximo treino: /);
    await rest.go("#/treino");
    await rest.begin(["Barra fixa"]);
    await rest.set("Barra fixa", 1, null, "8");
    await rest.finish();
    assert.match(await rest.home(), /Treino concluído hoje\./);
    assert.equal(await rest.xp(), 20, "dentro da meta da semana, repõe um dia");
    await rest.close();

    const none = await App.open(at(thu, "15:00:00"), false);
    await none.go("#/treino");
    await none.shot("11-sem-ficha");
    await none.begin(["Barra fixa"]);
    await none.set("Barra fixa", 1, null, "8");
    await none.finish();
    assert.match(await none.home(), /Treino concluído hoje\./);
    assert.equal(await none.xp(), 0);
    assert.deepEqual(await none.read("trainingPrograms"), [], "nenhuma ficha criada");
    await none.close();
  });

  test("importar um backup de antes do treino: o Início volta a mostrar o dia como ele estava no backup", async () => {
    const a = await App.open(at(FRI, "15:00:00"));
    const { p } = a;
    await a.go("#/ajustes");
    const [file] = await Promise.all([p.waitForEvent("download"), p.getByRole("button", { name: "Exportar backup" }).click()]);
    const backup = { name: file.suggestedFilename(), mimeType: "application/json", buffer: readFileSync(await file.path()) };
    await a.go("#/treino");
    await a.begin(["Barra fixa"]);
    await a.set("Barra fixa", 1, null, "8");
    await a.finish();
    assert.match(await a.home(), /Treino concluído hoje\./);
    await p.evaluate(() => (window.location.hash = "#/ajustes"));
    const [chooser] = await Promise.all([p.waitForEvent("filechooser"), p.getByRole("button", { name: "Importar backup" }).click()]);
    await chooser.setFiles(backup);
    await p.getByRole("button", { name: "Substituir dados" }).last().click();
    await p.waitForFunction(() => document.querySelector("dialog[open]") === null);
    await sheetSettled(p);
    await p.evaluate(() => (window.location.hash = "#/inicio")); // sem recarregar
    await p.locator('.home a[href="#/treino"]').getByText("Planejado para hoje: Upper").waitFor({ timeout: 5000 });
    await a.close();
  });

  test("virada às 04:00: começado às 03:50 e finalizado às 04:10, vale para o dia anterior", async () => {
    const sat = "2026-12-26";
    const a = await App.open(at(sat, "03:50:00"));
    await a.go("#/treino");
    await a.begin(["Barra fixa"]);
    await a.set("Barra fixa", 1, null, "8");
    await a.p.clock.setFixedTime(at(sat, "04:10:00"));
    await a.finish();
    assert.equal((await a.sessions())[0]!.dayKey, FRI);
    assert.match(await a.home(), /Planejado para hoje: Lower/, "o sábado continua esperando o treino dele");
    await a.close();
  });
});
