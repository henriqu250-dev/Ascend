// Etapa 7 no app real (docs/rpg-etapa7.md): toda atividade que rende vira uma luta, uma vez, mesmo feita antes de abrir o
// Jogo; as que não são da onda (semanal, mensal, dever pontual, treino de outro dia) lutam sem mexer no placar; fechar no
// meio, pular, reduzir movimento e a virada do dia não repetem nem perdem nada. O XP é sempre o do histórico.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, BrowserContext, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, passOffer } from "./support/app.ts";
import type { GameEvent } from "../../src/domain/game/eventos.ts";
import type { RoutineItem } from "../../src/domain/routine/types.ts";
import { finishSession } from "../../src/domain/training/session.ts";
import { defaultTrainingPrefs } from "../../src/domain/training/types.ts";
import { customs, plusMin, program, start, unwrap } from "../unit/fixtures/training.ts";

type Stats = { started: string[]; presenting: boolean; cues: string[]; peek: () => { key: string; mode: string }[] };
const DAY = "2026-12-23"; // quarta: a ficha do teste pede segunda, terça, quinta e sexta
const at = (time: string, day = DAY) => new Date(`${day}T${time}-03:00`);
const BORN = "2026-12-20T12:00:00.000Z";

let browser: Browser;
let server: StaticServer;
before(async () => {
  server = await startServer(buildApp("eventos").dir);
  browser = await launchBrowser();
});
after(async () => {
  await browser?.close();
  await server?.close();
});

const item = (id: string, o: Partial<RoutineItem> = {}): RoutineItem => ({ id, activity: id, name: id, kind: "habito", period: "dia", times: 1, weekdays: null, dueWeekday: null, dueMonthDay: null, time: null, onceDate: null, attribute: null, order: 0, paused: false, createdAt: BORN, updatedAt: BORN, ...o });

class App {
  ctx: BrowserContext;
  p: Page;
  errs: string[] = [];
  constructor(ctx: BrowserContext, p: Page) { this.ctx = ctx; this.p = p; }
  static async open(items: RoutineItem[], { reduce = false, time = "09:00:00" } = {}) {
    const ctx = await browser.newContext({ ...MOBILE, reducedMotion: reduce ? "reduce" : "no-preference" });
    const app = new App(ctx, null as unknown as Page);
    await app.page(time);
    await app.go("#/inicio");
    // o jogo já começou há dias; a Rotina é a pedida
    await app.write({ routineItems: items, game: [{ id: "game", startDay: DAY, seen: { level: 1, swordTier: 1, armorTier: 1 }, pets: [], companion: null, curveFrom: null, createdAt: at("08:00:00").toISOString(), updatedAt: at("08:00:00").toISOString() }] });
    await app.p.reload();
    await app.p.waitForSelector('[data-route="inicio"]');
    return app;
  }
  /** Uma janela nova do app no mesmo aparelho. */
  async page(time = "09:00:00", day = DAY) {
    this.p = await this.ctx.newPage();
    this.errs = trackErrors(this.p);
    await this.p.clock.install({ time: at(time, day) });
    return this.p;
  }
  async go(hash: string, p = this.p) {
    const url = `${server.url}/${hash}`;
    if (p.url() === url) await p.reload();
    else await p.goto(url);
    await p.waitForSelector(`[data-route="${hash.replace(/^#\//, "").split("/")[0]}"]`);
    if (hash === "#/jogo") await passOffer(p);
  }
  write(rows: Record<string, unknown[]>, p = this.p) {
    return p.evaluate((all) => new Promise<void>((ok, no) => {
      const q = indexedDB.open("ascend");
      q.onsuccess = () => {
        const t = q.result.transaction(Object.keys(all), "readwrite");
        for (const [s, list] of Object.entries(all)) for (const r of list) t.objectStore(s).put(r);
        t.oncomplete = () => { q.result.close(); ok(); };
        t.onerror = () => no(t.error);
      };
    }), rows);
  }
  events(p = this.p) {
    return p.evaluate(() => new Promise<GameEvent[]>((ok) => {
      const q = indexedDB.open("ascend");
      q.onsuccess = () => { const g = q.result.transaction("gameEvents").objectStore("gameEvents").getAll(); g.onsuccess = () => { q.result.close(); ok(g.result as GameEvent[]); }; };
    }));
  }
  /** Marca na Rotina, com o dedo, na aba do período. */
  async mark(names: string[], tab?: string, p = this.p) {
    await this.go("#/rotina", p);
    if (tab) await p.locator(".segmented label, .segmented__option").filter({ hasText: tab }).first().click();
    for (const n of names) {
      const ck = p.locator(".routine__item").filter({ hasText: n }).locator(".ck").first();
      const was = await ck.getAttribute("data-state");
      await ck.click();
      await p.waitForFunction(([el, w]) => (el as HTMLElement).dataset.state !== w, [await ck.elementHandle(), was] as const, { timeout: 5000 });
    }
  }
  stats(p = this.p) {
    return p.evaluate(() => {
      const s = (globalThis as unknown as { __ascendEncounter: Stats }).__ascendEncounter;
      return { started: [...s.started], presenting: s.presenting, cues: [...s.cues], actors: s.peek().map((a) => a.key) };
    });
  }
  /** Abre o Jogo e espera a apresentação inteira; devolve o que começou e o máximo de inimigos juntos em campo. */
  async watch(p = this.p) {
    let most = 0;
    for (let quiet = 0, i = 0; quiet < 12; i++) {
      assert.ok(i < 700, `a apresentação não acaba: ${JSON.stringify((await this.stats(p)).started)}`);
      const s = await this.stats(p);
      most = Math.max(most, s.actors.length);
      quiet = s.presenting ? 0 : quiet + 1;
      await p.waitForTimeout(100);
    }
    return { ...(await this.stats(p)), most };
  }
  async fight() {
    await this.go("#/jogo");
    await this.p.locator(".fight canvas[role=img]").waitFor();
    return this.watch();
  }
  label = (p = this.p) => p.locator(".fight canvas[role=img]").getAttribute("aria-label");
  /** Nível, XP, vida e moedas: o que o jogo deu, como a tela conta. */
  gains = async () => /nível \d+|Vida \d+ de \d+\. XP \d+ de \d+\. [^.]+/g[Symbol.match]((await this.label())!)!.join(" ");
  async close() {
    assert.deepEqual(this.errs, []);
    await this.ctx.close();
  }
}
const strikes = (s: { started: string[] }) => s.started.filter((x) => x.startsWith("golpe:")).map((x) => x.slice(6)).sort();
const states = (l: GameEvent[]) => Object.fromEntries(l.map((e) => [e.name, e.state]));

describe("toda atividade vira uma luta, uma vez", () => {
  test("hábito marcado antes de abrir o Jogo: entra, luta e cai; reabrir não repete; o XP é o mesmo", async () => {
    const app = await App.open([item("Ler"), item("Correr")]);
    await app.mark(["Ler"]);
    const s = await app.fight();
    assert.deepEqual(s.started, ["entrada:rotina:Ler", "golpe:rotina:Ler", "entrada:rotina:Correr"]);
    assert.ok(s.cues.includes("impact:rotina:Ler:"));
    assert.deepEqual(states(await app.events()), { Ler: "apresentado" });
    assert.match((await app.label())!, /1 de 2 inimigos derrubados\. Placar 1 a 0\. Vida \d+ de \d+\. XP 10 /);
    const gains = await app.gains();
    for (let i = 0; i < 2; i++) {
      assert.deepEqual((await app.fight()).started, []);
      assert.equal(await app.gains(), gains);
    }
    await app.close();
  });

  test("semanal, mensal, dever pontual, dever atrasado e treino de outro dia: lutam, e o placar e o dia não mudam", async () => {
    const items = [item("Ler"), item("Faxina", { period: "semana" }), item("Contas", { period: "mes" }), item("Banco", { kind: "dever", onceDate: DAY }), item("Cartório", { kind: "dever", onceDate: "2026-12-22" })];
    const app = await App.open(items);
    const p = program();
    const from = at("07:00:00");
    const session = unwrap(finishSession(start(p, 1, from), plusMin(from, 50), plusMin(from, 50)));
    await app.write({ trainingPrograms: [p], customExercises: customs, trainingPrefs: [{ ...defaultTrainingPrefs(from), activeProgramId: p.id }], trainingSessions: [session] });
    await app.p.reload();
    await app.mark(["Banco", "Cartório"]);
    await app.mark(["Faxina"], "Semanal");
    await app.mark(["Contas"], "Mensal");
    const s = await app.fight();
    assert.equal(strikes(s).length, 5, JSON.stringify(s.started));
    assert.ok(strikes(s).includes(`treino:${session.id}`));
    assert.ok(s.cues.some((c) => c.startsWith("windup:treino:")) || s.cues.some((c) => c.startsWith("rest:")), "o treino luta como treino");
    assert.deepEqual(new Set((await app.events()).map((e) => e.state)), new Set(["apresentado"]));
    const label = (await app.label())!;
    assert.match(label, /0 de 1 inimigo derrubado\. Placar 0 a 0/, "o placar é só da onda do dia");
    assert.doesNotMatch(label, /Onda limpa/);
    assert.equal(await app.p.locator(".fight").getAttribute("data-ambiente"), "floresta");
    await app.p.getByRole("button", { name: /^Faxina: Rotina, 25 XP, derrubado$/ }).waitFor({ state: "attached" });
    assert.deepEqual((await app.fight()).started, []);
    // a última tarefa do dia fecha a onda como sempre
    await app.mark(["Ler"]);
    const end = await app.fight();
    assert.deepEqual(strikes(end), ["rotina:Ler"]);
    assert.match((await app.label())!, /1 de 1 inimigo derrubado\. Placar 1 a 0.*Onda limpa!/);
    await app.close();
  });

  test("dez feitas antes de abrir: todas aparecem, nunca mais que seis em campo, e nenhuma se repete", async () => {
    const names = Array.from({ length: 10 }, (_, i) => `H${i}`);
    const app = await App.open([...names.map((n, order) => item(n, { order })), item("Fica")]);
    await app.mark(names);
    const s = await app.fight();
    assert.deepEqual(strikes(s), names.map((n) => `rotina:${n}`).sort());
    assert.equal(s.started.filter((x) => x.startsWith("entrada:")).length, 11);
    assert.equal(new Set(s.started).size, s.started.length, "nenhum ato repetido");
    assert.equal(s.cues.filter((c) => c.startsWith("impact:")).length, 3, "três um a um");
    assert.ok(s.most <= 6, `${s.most} em campo`);
    assert.match((await app.label())!, /Placar 10 a 0/);
    assert.deepEqual((await app.fight()).started, []);
    await app.close();
  });

  test("com o Jogo aberto noutra janela: o que é feito enquanto isso luta quando ele volta", async () => {
    const app = await App.open([item("Ler"), item("Faxina", { period: "semana" })]);
    await app.fight();
    const game = app.p;
    const other = await app.page("09:05:00");
    await app.mark(["Ler"], undefined, other);
    await app.mark(["Faxina"], "Semanal", other);
    await game.bringToFront();
    await game.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
    await game.waitForFunction(() => (globalThis as unknown as { __ascendEncounter: Stats }).__ascendEncounter.started.filter((x) => x.startsWith("golpe:")).length === 2, undefined, { timeout: 20000 });
    const s = await app.watch(game);
    assert.deepEqual(strikes(s), ["rotina:Faxina|S2026-12-21", "rotina:Ler"]);
    assert.deepEqual(states(await app.events(other)), { Ler: "apresentado", Faxina: "apresentado" });
    await app.close();
  });
});

describe("interromper, pular e virar o dia", () => {
  test("fechar no meio da luta e reabrir: continua de onde parou, cada uma cai uma vez, e o XP não muda", async () => {
    const app = await App.open(["A1", "A2", "A3"].map((n, order) => item(n, { order })));
    await app.mark(["A1", "A2", "A3"]);
    const all: string[] = [];
    let gains = "";
    for (let i = 0; i < 8; i++) {
      await app.go("#/jogo");
      await app.p.locator(".fight canvas[role=img]").waitFor();
      gains ||= await app.gains();
      assert.equal(await app.gains(), gains);
      await app.p.waitForTimeout(500 + i * 450);
      all.push(...(await app.stats()).started);
      await app.p.close();
      await app.page("09:10:00");
      await app.go("#/inicio");
    }
    all.push(...(await app.fight()).started);
    assert.deepEqual(strikes({ started: all }), ["rotina:A1", "rotina:A2", "rotina:A3"]);
    assert.equal(await app.gains(), gains);
    assert.deepEqual(new Set((await app.events()).map((e) => e.state)), new Set(["apresentado"]));
    await app.close();
  });

  test("sair para a Casa no meio da luta e voltar: ela segue de onde parou, à vista, sem pular nenhuma", async () => {
    const names = Array.from({ length: 7 }, (_, i) => `H${i}`);
    const app = await App.open(names.map((n, order) => item(n, { order })));
    await app.mark(names);
    await app.go("#/jogo");
    await app.p.waitForFunction(() => (globalThis as unknown as { __ascendEncounter: Stats }).__ascendEncounter.started.length >= 2);
    await app.go("#/jogo/casa");
    await app.p.waitForTimeout(400);
    const left = (await app.stats()).started.length;
    await app.p.waitForTimeout(6000);
    assert.equal((await app.stats()).started.length, left, "fora da tela, nada acontece");
    await app.p.evaluate(() => {
      const { started } = (globalThis as unknown as { __ascendEncounter: Stats }).__ascendEncounter;
      const times: number[] = ((globalThis as unknown as { __times: number[] }).__times = []);
      started.push = function (...x: string[]) { times.push(performance.now()); return Array.prototype.push.apply(this, x); };
    });
    await app.go("#/jogo");
    const s = await app.watch();
    const times = await app.p.evaluate(() => (globalThis as unknown as { __times: number[] }).__times);
    assert.deepEqual(strikes(s), names.map((n) => `rotina:${n}`).sort());
    assert.ok(times.at(-1)! - times[0]! > 3000, `na volta tudo aconteceu em ${times.at(-1)! - times[0]!} ms`);
    assert.equal(s.cues.filter((c) => c.startsWith("impact:")).length, 3);
    await app.close();
  });

  test("desmarcar e marcar de novo um hábito do dia, sem fechar o app: luta outra vez e o XP é um só", async () => {
    const app = await App.open([item("Ler"), item("Fica")]);
    await app.mark(["Ler"]);
    await app.fight();
    const gains = await app.gains();
    await app.mark(["Ler"]);
    await app.fight();
    await app.mark(["Ler"]);
    assert.deepEqual(strikes(await app.fight()), ["rotina:Ler", "rotina:Ler"]);
    assert.equal(await app.gains(), gains);
    await app.close();
  });

  test("marcar no meio da apresentação e desmarcar depois: o inimigo aparece, a apresentação acaba e a Vila volta", async () => {
    const app = await App.open(["H1", "H2", "H3", "H4", "Fica"].map((n, order) => item(n, { order })));
    await app.mark(["H1", "H2", "H3", "H4"]);
    await app.go("#/jogo");
    await app.p.waitForFunction(() => (globalThis as unknown as { __ascendEncounter: Stats }).__ascendEncounter.started.length >= 1);
    await app.mark(["Fica"]);
    assert.equal(strikes(await app.fight()).length, 5);
    await app.mark(["Fica"]);
    const s = await app.fight();
    assert.deepEqual(s.actors, ["rotina:Fica"]);
    assert.equal(s.presenting, false);
    assert.equal(await app.p.locator(".fight__places").count(), 1);
    await app.close();
  });

  test("fechado entre guardar a luta e guardar o evento: a próxima abertura conclui sem repetir", async () => {
    const app = await App.open([item("Ler")]);
    await app.mark(["Ler"]);
    await app.fight();
    const [e] = await app.events();
    await app.write({ gameEvents: [{ ...e, state: "pendente", shownAt: null }] });
    assert.deepEqual((await app.fight()).started, []);
    assert.deepEqual(states(await app.events()), { Ler: "apresentado" });
    await app.close();
  });

  test("pular: todas contam como mostradas, até as que ainda não tinham lugar, e as pendentes ficam em campo", async () => {
    const names = Array.from({ length: 8 }, (_, i) => `H${i}`);
    const app = await App.open([...names.map((n, order) => item(n, { order })), item("Fica")]);
    await app.mark(names);
    await app.go("#/jogo");
    await app.p.getByRole("button", { name: "Pular apresentação" }).click();
    const s = await app.watch();
    assert.deepEqual(new Set((await app.events()).map((e) => e.state)), new Set(["apresentado"]));
    assert.deepEqual(s.actors, ["rotina:Fica"]);
    assert.deepEqual((await app.fight()).started, []);
    await app.close();
  });

  test("reduzir movimento: nenhuma luta se mexe, tudo fica registrado", async () => {
    const app = await App.open([item("Ler"), item("Fica")], { reduce: true });
    await app.mark(["Ler"]);
    const s = await app.fight();
    assert.deepEqual(s.started, []);
    assert.deepEqual(s.actors, ["rotina:Fica"]);
    assert.deepEqual(states(await app.events()), { Ler: "apresentado" });
    await app.close();
  });

  test("o dia virou sem abrir o Jogo: a luta de ontem é encerrada sem aparecer, e o XP dela fica", async () => {
    const app = await App.open([item("Ler")], { time: "22:00:00" });
    await app.mark(["Ler"]);
    await app.p.close();
    await app.page("04:00:30", "2026-12-24");
    const s = await app.fight();
    assert.deepEqual(s.started, ["entrada:rotina:Ler"], "só a de hoje, de pé");
    assert.deepEqual((await app.events()).map((e) => [e.name, e.dayKey, e.state]), [["Ler", DAY, "encerrado"]]);
    assert.doesNotMatch((await app.label())!, /nível 1\. .*XP 0 /);
    await app.close();
  });

  test("desmarcar e marcar de novo: a semanal já mostrada não luta outra vez e o XP não dobra", async () => {
    const app = await App.open([item("Faxina", { period: "semana" }), item("Fica")]);
    await app.mark(["Faxina"], "Semanal");
    await app.fight();
    const gains = await app.gains();
    await app.mark(["Faxina"], "Semanal");
    await app.fight();
    assert.notEqual(await app.gains(), gains, "desmarcada, o XP sai");
    await app.mark(["Faxina"], "Semanal");
    assert.deepEqual(strikes(await app.fight()), ["rotina:Faxina|S2026-12-21"], "na sessão inteira, um golpe só");
    assert.equal(await app.gains(), gains);
    assert.equal((await app.events()).length, 1);
    await app.close();
  });

  test("backup: leva os eventos; noutro aparelho a luta mostrada não volta e a que faltava acontece", async () => {
    const app = await App.open([item("Ler"), item("Correr")]);
    await app.mark(["Ler"]);
    await app.fight();
    const gains = await app.gains();
    await app.mark(["Correr"]);
    await app.go("#/ajustes");
    const [download] = await Promise.all([app.p.waitForEvent("download"), app.p.getByRole("button", { name: "Exportar backup" }).click()]);
    const text = readFileSync((await download.path())!, "utf8");
    assert.equal((JSON.parse(text) as { counts: Record<string, number> }).counts.gameEvents, 2, "o que foi feito agora também está no arquivo");
    const other = await App.open([item("Outra")]);
    await other.go("#/ajustes");
    const [chooser] = await Promise.all([other.p.waitForEvent("filechooser"), other.p.getByRole("button", { name: "Importar backup" }).click()]);
    await chooser.setFiles({ name: "ascend.json", mimeType: "application/json", buffer: Buffer.from(text) });
    await other.p.getByRole("button", { name: "Substituir dados" }).last().click();
    await other.p.getByText("Backup importado.").first().waitFor();
    assert.deepEqual(strikes(await other.fight()), ["rotina:Correr"]);
    assert.notEqual(await other.gains(), gains);
    await other.close();
    await app.close();
  });
});
