// O combate por categoria no app real (RPG, Etapa 3): o backup sintético de tests/e2e/support/cobranca.ts (restaurado pela
// tela de backup) deixa ontem por fazer um hábito, uma refeição e o treino. Na primeira visita do dia: a cobrança (os três
// de ontem atacam um por vez, o dano sai no golpe, cada um vai embora) e as entradas de hoje. Depois: o treino feito cai
// com o golpe especial, a refeição com dois golpes, o hábito com um, e a missão aceita também vira luta. Cada luta
// acontece uma vez só. Nenhum erro no console.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { addDays } from "../../src/domain/time/dates.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, passOffer } from "./support/app.ts";
import { AREA_STRENGTH, enemyFor } from "../../src/domain/game/bestiario.ts";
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

  test("cobrança: os três de ontem atacam um por vez, o dano sai no golpe e cada um vai embora; depois as entradas de hoje", async () => {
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
      const foe = (area: keyof typeof AREA_STRENGTH, key: string) => enemyFor(AREA_STRENGTH[area], key, YESTERDAY).id;
      assert.deepEqual(Object.fromEntries(during.actors.filter((a) => a.key.startsWith("ontem:")).map((a) => [a.key, a.sprite])), {
        [ontem.habit]: foe("rotina", fixture.keys.habit),
        [ontem.meal]: foe("alimentacao", fixture.keys.meal),
        [ontem.wolf]: foe("treino", `treino:${YESTERDAY}`),
      });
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
      // as entradas de hoje só depois da cobrança, e cada uma com os eventos dos quadros na ordem
      const firstEntrance = cues.findIndex((c) => c.name === "surge");
      assert.ok(firstEntrance > Math.max(...hits.map((h) => h.i)), "entradas depois de todos os golpes da cobrança");
      for (const key of Object.values(hoje)) assert.deepEqual(framesOf(s.cues, key), ["surge", "pouso"], "chega e é apresentado");
      // terminou: os de ontem foram embora; os de hoje esperam
      assert.equal(s.actors.filter((a) => a.key.startsWith("ontem:")).length, 0);
      assert.deepEqual(s.actors.map((a) => a.mode).sort(), ["idle", "idle", "idle"]);

      assert.deepEqual(errs, []);
    } finally {
      await ctx.close();
    }
  });

  test("cada categoria cai do seu jeito, uma vez só: treino com o golpe especial, refeição com dois golpes, hábito com um", async () => {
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
      const s1 = await until(p, (x) => x.cues.some((c) => c === `defeatEnd:${wolf}:`), "a derrota do treino terminar");
      const fightOf = (cues: string[], key: string) => cues.map(parse).filter((c) => c.key === key && c.kind !== "frame").map((c) => c.kind);
      assert.deepEqual(fightOf(s1.cues, wolf), ["windup", "slash", "impact", "defeatEnd"]);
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
      const s2 = await until(p, (x) => [fixture.keys.habit, fixture.keys.meal].every((k) => x.cues.includes(`defeatEnd:${k}:`)), "as derrotas do hábito e da refeição");
      assert.deepEqual(fightOf(s2.cues, fixture.keys.habit), ["slash", "impact", "defeatEnd"]);
      assert.deepEqual(fightOf(s2.cues, fixture.keys.meal), ["slash", "hurt", "slash", "impact", "defeatEnd"]);
      // o registro é o da sessão inteira: a luta do treino está lá uma vez só
      assert.deepEqual(fightOf(s2.cues, wolf), ["windup", "slash", "impact", "defeatEnd"], "o treino já caiu: não luta de novo");
      await p.waitForTimeout(400);
      assert.equal((await stats(p)).actors.length, 0, "os derrotados saíram da cena");
      // reabrir não repete nenhuma luta nem muda o que foi ganho
      const label = await p.locator(".game-stage canvas[role=img]").getAttribute("aria-label");
      await p.reload();
      await p.locator(".game-stage canvas[role=img]").waitFor();
      await p.waitForTimeout(1200);
      assert.deepEqual((await stats(p)).started, []);
      assert.equal(await p.locator(".game-stage canvas[role=img]").getAttribute("aria-label"), label);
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
