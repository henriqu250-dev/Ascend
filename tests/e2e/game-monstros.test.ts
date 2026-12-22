// Monstros vivos, fase 2, no app real: o backup sintético de tests/e2e/support/cobranca.ts (restaurado pela tela de
// backup) deixa ontem por fazer um hábito, uma refeição e o treino — que viram esqueleto, slime e lobo. Na primeira
// visita do dia: a cobrança (os três atacam o herói um por vez, o dano sai no golpe, cada um vai embora do seu jeito)
// e depois as entradas de hoje, com os eventos de cada quadro na ordem; a espera repete em ciclos. Depois: o treino
// feito derruba o lobo (ganido, as patas cedem, tomba, blocos), e o hábito e a refeição derrubam o esqueleto e o
// slime. Nenhum erro no console. O relógio da página fica num dia escolhido (o treino daquele dia vira lobo).
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { addDays } from "../../src/domain/time/dates.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, passOffer } from "./support/app.ts";
import { cobrancaBackup, wolfDay, type CobrancaFixture } from "./support/cobranca.ts";

type Stats = { dayKey: string; started: string[]; presenting: boolean; cues: string[]; peek: () => { key: string; sprite: string; mode: string; frame: number }[] };

let browser: Browser;
let server: StaticServer;
const version = (JSON.parse(readFileSync(new URL("../../package.json", import.meta.url), "utf8")) as { version: string }).version;
const DAY = wolfDay("2026-12-17");
const YESTERDAY = addDays(DAY, -1);

before(async () => {
  server = await startServer(buildApp("monstros").dir);
  browser = await launchBrowser();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function goOn(p: Page, hash: string) {
  const url = `${server.url}/${hash}`;
  if (p.url() === url) await p.reload();
  else await p.goto(url);
  await p.waitForSelector(`[data-route="${hash.replace(/^#\//, "").split("/")[0] || "inicio"}"]`);
  if (hash === "#/jogo") await passOffer(p);
}

/** Restaura o backup pela tela de Ajustes, como quem usa o app. */
async function restore(p: Page, f: CobrancaFixture) {
  await goOn(p, "#/ajustes");
  const [chooser] = await Promise.all([p.waitForEvent("filechooser"), p.getByRole("button", { name: "Importar backup" }).click()]);
  await chooser.setFiles({ name: f.name, mimeType: "application/json", buffer: Buffer.from(f.text) });
  await p.getByRole("dialog", { name: "Substituir dados por este backup?" }).getByRole("button", { name: "Substituir dados" }).click();
  await p.getByText("Backup importado. Seus dados foram restaurados.").waitFor();
  // Reabre o app: a importação não recarrega a lista da Rotina (achado anterior a esta fase, fora do escopo;
  // registrado em docs/monstros-animacao.md). O Jogo lê os dados direto do banco e não depende disso.
  await p.reload();
  await p.waitForSelector('[data-route="ajustes"]');
}

const stats = (p: Page) => p.evaluate(() => {
  const s = (globalThis as unknown as { __ascendEncounter: Stats }).__ascendEncounter;
  return { dayKey: s.dayKey, started: [...s.started], presenting: s.presenting, cues: [...s.cues], actors: s.peek() };
});

async function until(p: Page, check: (s: Awaited<ReturnType<typeof stats>>) => boolean, what: string, ms = 45000) {
  const end = Date.now() + ms;
  let last: Awaited<ReturnType<typeof stats>> | null = null;
  while (Date.now() < end) {
    last = await stats(p);
    if (check(last)) return last;
    await p.waitForTimeout(100);
  }
  assert.fail(`esperou demais: ${what}\n${JSON.stringify(last?.started)} ${JSON.stringify(last?.cues.slice(-12))}`);
}

/** Uma entrada do registro de efeitos: "tipo:chave:nome" (a chave pode ter ":"). */
const parse = (c: string) => {
  const kind = c.slice(0, c.indexOf(":"));
  const rest = c.slice(kind.length + 1);
  const name = rest.slice(rest.lastIndexOf(":") + 1);
  return { kind, key: rest.slice(0, rest.lastIndexOf(":")), name };
};
const framesOf = (cues: string[], key: string) => cues.map(parse).filter((c) => c.kind === "frame" && c.key === key).map((c) => c.name);

async function openDay(reduce = false) {
  const ctx = await browser.newContext({ ...MOBILE, reducedMotion: reduce ? "reduce" : "no-preference" });
  const p = await ctx.newPage();
  const errs = trackErrors(p);
  await p.clock.install({ time: new Date(`${DAY}T09:00:00-03:00`) });
  return { ctx, p, errs };
}

describe("monstros vivos no app real", () => {
  let fixture: CobrancaFixture;
  let done: CobrancaFixture;
  before(async () => {
    fixture = await cobrancaBackup(DAY, version);
    done = await cobrancaBackup(DAY, version, { trainingDone: true });
  });

  test("cobrança: os três de ontem atacam um por vez, o dano sai no golpe e cada um vai embora; depois as entradas de hoje, na ordem dos quadros, e a espera em ciclos", async () => {
    const { ctx, p, errs } = await openDay();
    try {
      await goOn(p, "#/inicio");
      await restore(p, fixture);
      await goOn(p, "#/jogo");
      await p.locator(".game-stage canvas[role=img]").waitFor();
      const ontem = { habit: `ontem:${fixture.keys.habit}`, meal: `ontem:${fixture.keys.meal}`, wolf: `ontem:treino:${YESTERDAY}` };
      const hoje = { habit: fixture.keys.habit, meal: fixture.keys.meal, wolf: `treino:${DAY}` };

      // durante a cobrança: os três de ontem de pé, cada um com o seu desenho
      const during = await until(p, (s) => s.actors.filter((a) => a.key.startsWith("ontem:")).length === 3, "os monstros de ontem aparecerem");
      assert.equal(during.dayKey, DAY);
      assert.deepEqual(during.actors.filter((a) => a.key.startsWith("ontem:")).map((a) => a.sprite).sort(), ["monstros/esqueleto", "monstros/lobo", "monstros/slime"]);
      assert.equal(during.started[0], "cobranca", "a cobrança é o primeiro ato");

      const s = await until(p, (x) => [hoje.habit, hoje.meal, hoje.wolf].every((k) => x.started.includes(`entrada:${k}`)) && !x.presenting, "a cobrança e as três entradas");
      const cues = s.cues.map(parse);
      // o golpe de cada um acerta o herói no quadro do golpe ("-N XP" só no primeiro), um de cada vez
      const hits = cues.map((c, i) => ({ ...c, i })).filter((c) => c.kind === "chargeHit");
      assert.deepEqual(hits.map((h) => h.key).sort(), [ontem.habit, ontem.meal, ontem.wolf].sort());
      assert.ok(Number(hits[0]!.name) > 0, `o primeiro golpe mostra o -N XP (${hits[0]!.name})`);
      assert.deepEqual(hits.slice(1).map((h) => h.name), ["null", "null"]);
      for (const h of hits) {
        const before = cues[h.i - 1]!;
        assert.deepEqual([before.kind, before.key, before.name], ["frame", h.key, "golpe"], `o dano de ${h.key} sai junto com o quadro do golpe`);
      }
      // cada um vai embora: o lobo foge (evento no 1º quadro da saída)
      assert.ok(cues.findIndex((c) => c.kind === "frame" && c.key === ontem.wolf && c.name === "foge") > hits.find((h) => h.key === ontem.wolf)!.i);
      // as entradas de hoje só depois da cobrança, e cada uma com os eventos dos quadros na ordem
      const firstEntrance = cues.findIndex((c) => c.kind === "entrance");
      assert.ok(firstEntrance > Math.max(...hits.map((h) => h.i)), "entradas depois de todos os golpes da cobrança");
      assert.deepEqual(framesOf(s.cues, hoje.wolf).slice(0, 10), ["corre", "passo", "passo", "passo", "passo", "passo", "trota", "pisa", "derrapa", "rosna"]);
      assert.deepEqual(framesOf(s.cues, hoje.habit).slice(0, 10), ["flutua", "encaixe_pernas", "encaixe_bacia", "encaixe_tronco", "encaixe_bracos", "encaixe_cranio", "espada", "pega", "estalo", "estalo"]);
      assert.deepEqual(framesOf(s.cues, hoje.meal).slice(0, 5), ["gota", "gota", "gota", "pouso", "pouso"]);
      // terminou: os de ontem foram embora; os de hoje esperam
      assert.equal(s.actors.filter((a) => a.key.startsWith("ontem:")).length, 0);
      assert.deepEqual(s.actors.map((a) => a.mode).sort(), ["idle", "idle", "idle"]);

      // a espera do lobo repete em ciclos: rosna e arranha a cada volta
      const rosna0 = framesOf(s.cues, hoje.wolf).filter((n) => n === "rosna").length;
      await p.waitForTimeout(4600);
      const later = await stats(p);
      const wolfLater = framesOf(later.cues, hoje.wolf);
      assert.ok(wolfLater.filter((n) => n === "rosna").length - rosna0 >= 2, `rosnou ${wolfLater.filter((n) => n === "rosna").length - rosna0} vezes em 4,6 s`);
      assert.ok(wolfLater.filter((n) => n === "arranha").length >= 2);
      assert.deepEqual(errs, []);
    } finally {
      await ctx.close();
    }
  });

  test("dano e derrota no app: o treino feito derruba o lobo; o hábito e a refeição, o esqueleto e o slime; a cobrança não volta", async () => {
    const { ctx, p, errs } = await openDay();
    try {
      await goOn(p, "#/inicio");
      await restore(p, fixture);
      await goOn(p, "#/jogo");
      await until(p, (x) => x.started.filter((a) => a.startsWith("entrada:")).length === 3 && !x.presenting, "a primeira visita");
      // o treino de hoje concluído (o mesmo backup, com a sessão de hoje)
      await restore(p, done);
      await goOn(p, "#/jogo");
      const wolf = `treino:${DAY}`;
      const s1 = await until(p, (x) => x.cues.some((c) => c === `defeatEnd:${wolf}:`), "a derrota do lobo terminar");
      const w = framesOf(s1.cues, wolf);
      // ganido (1º quadro do dano), as patas cedem (1º quadro da derrota), tomba, e só então os blocos
      for (const n of ["ganido", "cede", "tomba"]) assert.ok(w.includes(n), `o lobo não teve "${n}" (${w.join(",")})`);
      const order = s1.cues.map(parse).map((c) => `${c.kind}:${c.name}`);
      assert.ok(order.lastIndexOf("frame:tomba") < order.lastIndexOf("defeatEnd:"), "os blocos só depois de tombar");
      // o app foi reaberto (o registro de efeitos recomeça): a cobrança, já mostrada, não volta
      assert.equal(s1.cues.filter((c) => c.startsWith("chargeHit:")).length, 0, "a cobrança não volta");
      assert.ok(!s1.started.includes("cobranca"));

      // hábito e refeição feitos
      await goOn(p, "#/rotina");
      const ck = p.locator(".routine__item").filter({ hasText: "Ler 10 páginas" }).locator(".ck");
      await ck.click();
      await p.waitForFunction((el) => (el as HTMLElement).dataset.state === "feito", await ck.elementHandle(), { timeout: 5000 });
      await goOn(p, "#/alimentacao");
      await p.getByRole("button", { name: "Marcar Café da manhã como consumida" }).click();
      await goOn(p, "#/jogo");
      const s2 = await until(p, (x) => [fixture.keys.habit, fixture.keys.meal].every((k) => x.cues.includes(`defeatEnd:${k}:`)), "as derrotas do esqueleto e do slime");
      const sk = framesOf(s2.cues, fixture.keys.habit);
      assert.ok(sk.includes("cai") && sk.includes("desmonta"), `esqueleto: ${sk.slice(-6).join(",")}`);
      assert.ok(framesOf(s2.cues, fixture.keys.meal).includes("espirro"));
      await p.waitForTimeout(400);
      assert.equal((await stats(p)).actors.length, 0, "os derrotados saíram da cena");
      assert.deepEqual(errs, []);
    } finally {
      await ctx.close();
    }
  });

  test("reduzir movimento: sem cobrança nem entradas na tela, tudo conta como mostrado", async () => {
    const { ctx, p, errs } = await openDay(true);
    try {
      await goOn(p, "#/inicio");
      await restore(p, fixture);
      await goOn(p, "#/jogo");
      await p.locator(".game-stage canvas[role=img]").waitFor();
      await p.waitForTimeout(1500);
      const s = await stats(p);
      assert.deepEqual(s.cues, []);
      assert.equal(s.actors.filter((a) => a.key.startsWith("ontem:")).length, 0);
      assert.deepEqual(s.actors.map((a) => a.mode).sort(), ["idle", "idle", "idle"]);
      assert.deepEqual(errs, []);
    } finally {
      await ctx.close();
    }
  });
});
