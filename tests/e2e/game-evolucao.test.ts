// RPG, Etapa 1 (21/12/2026, docs/rpg-etapa1-plano.md), no app real com relógio simulado: um hábito com atributo sobe a
// barra dele; a virada das 04:00 fecha o dia; excluir, pausar ou editar não muda o que passou; nada dá XP duas vezes;
// a tela Evolução com vazio, erro, offline e em todas as larguras.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, screenTitle, waitForServiceWorkerControl, sheetSettled } from "./support/app.ts";
import { auditLayout } from "./support/layout.ts";

let browser: Browser;
let server: StaticServer;
let context: BrowserContext;
let page: Page;
let errors: string[];

const at = (iso: string) => page.clock.setFixedTime(new Date(`${iso}-03:00`));

before(async () => {
  server = await startServer(buildApp("evolucao").dir);
  browser = await launchBrowser();
  context = await browser.newContext({ ...MOBILE });
  page = await context.newPage();
  errors = trackErrors(page);
  await at("2026-12-21T10:00:00");
});

after(async () => {
  await context?.close();
  await browser?.close();
  await server?.close();
});

const text = async (l: Locator) => (await l.innerText()).replace(/\s+/g, " ").trim();
async function go(hash: string) {
  await sheetSettled(page);
  const url = `${server.url}/${hash}`;
  if (page.url() === url) await page.reload();
  else await page.goto(url);
  await page.waitForSelector(`[data-route="${hash.replace(/^#\//, "").split("/")[0]}"]`);
}
/** Abre a Evolução e lê o que está na tela. */
async function evolution() {
  await go("#/jogo/evolucao");
  await page.locator(".evolution__level").waitFor();
  const level = await text(page.locator(".evolution__level"));
  const attrs: Record<string, string> = {};
  for (const li of await page.locator(".evolution__attribute").all()) attrs[(await li.getAttribute("data-attribute"))!] = `${await text(li.locator(".evolution__number"))} ${await text(li.locator(".evolution__xp span").first())}`;
  const history = await page.locator("#historico, section").filter({ has: page.getByRole("heading", { name: "Histórico" }) }).last().innerText();
  return { level, attrs, history: history.replace(/\s+/g, " ") };
}
async function create(name: string, attribute: string | null, period?: string) {
  await go("#/rotina");
  if (period) await page.locator(".routine__tabs").getByText(period, { exact: true }).click();
  await page.getByRole("button", { name: "Novo hábito, dever ou lembrete" }).click();
  const s = page.getByRole("dialog");
  await s.getByLabel("Nome").fill(name);
  if (attribute) await s.getByRole("button", { name: attribute, exact: true }).click();
  await s.getByRole("button", { name: "Salvar" }).click();
  await s.waitFor({ state: "hidden" });
}
async function toggle(name: string, want: "feito" | "vazio", period?: string) {
  await go("#/rotina");
  if (period) await page.locator(".routine__tabs").getByText(period, { exact: true }).click();
  const btn = page.locator(".routine__item").filter({ hasText: name }).locator(".ck");
  await btn.click();
  await page.waitForFunction(([el, w]) => (el as HTMLElement).dataset.state === w, [await btn.elementHandle(), want] as const, { timeout: 5000 });
}
async function openItem(name: string): Promise<Locator> {
  await go("#/rotina");
  await page.locator(".routine__item").filter({ hasText: name }).locator(".routine__text").click();
  const s = page.getByRole("dialog");
  await s.waitFor();
  return s;
}
const frozen = () =>
  page.evaluate(() => new Promise<{ dayKey: string; awards: { key: string; attribute: string; xp: number }[]; closedAt: string }[]>((resolve, reject) => {
    const req = indexedDB.open("ascend");
    req.onsuccess = () => {
      const get = req.result.transaction("gameDays").objectStore("gameDays").getAll();
      get.onsuccess = () => { req.result.close(); resolve(get.result); };
      get.onerror = () => reject(get.error);
    };
    req.onerror = () => reject(req.error);
  }));
const waitFrozen = async (n: number) => {
  for (let i = 0; i < 50 && (await frozen()).length < n; i++) await page.waitForTimeout(100);
  assert.equal((await frozen()).length, n);
};

describe("Evolução", () => {
  test("Início: o cartão da Evolução convida e não começa o jogo sozinho", async () => {
    await go("#/inicio");
    const card = page.locator(".home__cards a").filter({ hasText: "Evolução" });
    await card.getByText("Veja seu nível e os seis atributos.").waitFor();
    const records = await page.evaluate(() => new Promise<number>((resolve, reject) => {
      const req = indexedDB.open("ascend");
      req.onsuccess = () => { const q = req.result.transaction("game").objectStore("game").count(); q.onsuccess = () => { req.result.close(); resolve(q.result); }; };
      req.onerror = () => reject(req.error);
    }));
    assert.equal(records, 0);
  });

  test("a Casa leva à Evolução; sem nada feito: nível 1, seis atributos no nível 1 e o histórico convida", async () => {
    await go("#/jogo/casa");
    await page.locator(".game-stage canvas[role=img]").waitFor();
    await page.getByRole("link", { name: "Evolução: atributos e histórico" }).click();
    await page.waitForFunction(() => location.hash === "#/jogo/evolucao");
    await page.locator(".evolution__level").waitFor();
    assert.equal(await screenTitle(page), "Evolução");
    const e = await evolution();
    assert.equal(e.level, "Nível 1 0 de 150 XP faltam 150");
    assert.deepEqual(e.attrs, Object.fromEntries(["forca", "inteligencia", "sabedoria", "disciplina", "social", "vitalidade"].map((a) => [a, "Nível 1 0 de 50 XP"])));
    assert.match(e.history, /Nada por aqui ainda/);
    assert.match((await page.locator(".evolution__radar [role=img]").getAttribute("aria-label")) ?? "", /Força.*1.*Vitalidade.*1/);
  });

  test("o campo Evolui: Disciplina já vem escolhida; o atributo escolhido fica guardado", async () => {
    await create("Arrumar a mesa", null);
    await create("Estudar inglês", "Inteligência");
    const s = await openItem("Arrumar a mesa");
    assert.equal(await s.getByRole("button", { name: "Disciplina", exact: true }).getAttribute("aria-pressed"), "true");
    const s2 = await openItem("Estudar inglês");
    assert.equal(await s2.getByRole("button", { name: "Inteligência", exact: true }).getAttribute("aria-pressed"), "true");
  });

  test("concluir sobe só o atributo escolhido; desmarcar tira; marcar de novo não soma duas vezes", async () => {
    await toggle("Estudar inglês", "feito");
    const done = await evolution();
    assert.equal(done.level, "Nível 1 10 de 150 XP faltam 140");
    assert.equal(done.attrs.inteligencia, "Nível 1 10 de 50 XP");
    assert.equal(done.attrs.disciplina, "Nível 1 0 de 50 XP");
    assert.match(done.history, /Hoje Saldo \+10 XP Conquistado \+10 XP Inteligência \+10/);
    await toggle("Estudar inglês", "vazio");
    assert.equal((await evolution()).attrs.inteligencia, "Nível 1 0 de 50 XP");
    await toggle("Estudar inglês", "feito");
    assert.deepEqual(await evolution(), done);
    assert.deepEqual(await frozen(), [], "o dia de hoje ainda está aberto");
    await go("#/rotina");
    assert.match(await text(page.locator(".routine__item").filter({ hasText: "Estudar inglês" })), /Hábito · Inteligência$/);
    await go("#/inicio");
    const card = page.locator(".home__cards a").filter({ hasText: "Evolução" });
    await card.getByText("10 de 150 XP").waitFor();
    assert.match(await text(card), /^Evolução Nível 1 10 de 150 XP Força 1 Inteligência 1 Sabedoria 1 Disciplina 1 Social 1 Vitalidade 1$/);
    await card.click();
    await page.locator(".evolution__level").waitFor();
    await page.getByRole("link", { name: "Início" }).first().click();
    await card.waitFor();
  });

  test("03:59 ainda é o mesmo dia; às 04:00 o dia fecha, em qualquer aba do app, e reabrir não muda nada", async () => {
    await at("2026-12-22T03:59:00");
    await go("#/inicio");
    await page.waitForTimeout(500);
    assert.deepEqual(await frozen(), []);
    await at("2026-12-22T04:00:30");
    await go("#/inicio");
    await waitFrozen(1);
    const [day] = await frozen();
    assert.equal(day!.dayKey, "2026-12-21");
    assert.deepEqual(day!.awards.map((a) => [a.attribute, a.xp]), [["inteligencia", 10]]);
    const first = await evolution();
    assert.equal(first.attrs.inteligencia, "Nível 1 10 de 50 XP");
    assert.deepEqual(await evolution(), first);
    assert.deepEqual(await frozen(), [day], "nada é regravado");
  });

  test("trocar o atributo, pausar e excluir não mudam o que já passou; o atributo novo vale de hoje em diante", async () => {
    const before = await evolution();
    const same = async (what: string) => assert.deepEqual(await evolution(), before, what);
    const s = await openItem("Estudar inglês");
    await s.getByRole("button", { name: "Social", exact: true }).click();
    await s.getByRole("button", { name: "Salvar" }).click();
    await s.waitFor({ state: "hidden" });
    await same("trocar o atributo");
    await toggle("Estudar inglês", "feito");
    const today = await evolution();
    assert.deepEqual([today.attrs.inteligencia, today.attrs.social], ["Nível 1 10 de 50 XP", "Nível 1 10 de 50 XP"]);
    await toggle("Estudar inglês", "vazio");
    for (const name of ["Arrumar a mesa", "Estudar inglês"]) {
      const it = await openItem(name);
      await it.getByRole("button", { name: "Pausar" }).click();
      await page.waitForTimeout(300);
      await same(`pausar ${name}`);
    }
    await go("#/rotina");
  });

  test("excluir logo depois da virada, antes de qualquer outra tela: o dia que passou é gravado primeiro", async () => {
    await create("Visitar a avó", "Social");
    await toggle("Visitar a avó", "feito");
    const before = await evolution();
    assert.equal(before.attrs.social, "Nível 1 10 de 50 XP");
    await go("#/rotina");
    await at("2026-12-23T09:00:00");
    await page.locator(".routine__item").filter({ hasText: "Visitar a avó" }).locator(".routine__text").click();
    const s = page.getByRole("dialog");
    await s.getByRole("button", { name: "Excluir" }).click();
    await page.getByRole("button", { name: /^Excluir/ }).last().click();
    await page.locator(".routine__item").filter({ hasText: "Visitar a avó" }).waitFor({ state: "detached" });
    // A folha ainda volta uma entrada do histórico ao fechar; navegar antes disso aborta a navegação.
    await page.waitForFunction(() => !(history.state && (history.state as Record<string, unknown>).ascendSheet));
    const after = await evolution();
    assert.equal(after.attrs.social, before.attrs.social);
    assert.equal(after.level, before.level);
    assert.deepEqual((await frozen()).map((d) => d.dayKey), ["2026-12-21", "2026-12-22"]);
  });

  test("semanal: feito num dia, desmarcado e refeito no outro, dá XP uma vez só", async () => {
    await create("Faxina", null, "Semanal");
    await toggle("Faxina", "feito", "Semanal");
    assert.equal((await evolution()).attrs.disciplina, "Nível 1 25 de 50 XP");
    await at("2026-12-24T09:00:00");
    await toggle("Faxina", "vazio", "Semanal");
    assert.equal((await evolution()).attrs.disciplina, "Nível 1 25 de 50 XP");
    await toggle("Faxina", "feito", "Semanal");
    assert.equal((await evolution()).attrs.disciplina, "Nível 1 25 de 50 XP");
  });

  test("duas abas abrindo juntas na virada gravam os mesmos dias uma vez", async () => {
    const before = await evolution();
    await at("2026-12-26T09:00:00");
    const other = await context.newPage();
    const errs = trackErrors(other);
    await other.clock.setFixedTime(new Date("2026-12-26T09:00:00-03:00"));
    await Promise.all([page.reload(), other.goto(`${server.url}/#/jogo/evolucao`)]);
    await waitFrozen(5);
    const now = await evolution();
    assert.deepEqual(now.attrs, before.attrs);
    assert.equal(now.level, before.level);
    await other.close();
    assert.deepEqual(errs, []);
  });

  test("backup: os dias vão no arquivo e voltam iguais", async () => {
    const days = await frozen();
    const before = await evolution();
    await go("#/ajustes");
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar backup" }).click()]);
    const file = JSON.parse(readFileSync((await download.path())!, "utf8")) as { schemaVersion: number; content: { data: { gameDays: unknown[] } } };
    assert.equal(file.schemaVersion, 14);
    assert.deepEqual(file.content.data.gameDays, days);
    assert.deepEqual(await evolution(), before);
  });

  test("offline: a Evolução abre e mostra o mesmo", async () => {
    const before = await evolution();
    await waitForServiceWorkerControl(page);
    await context.setOffline(true);
    try {
      assert.deepEqual(await evolution(), before);
    } finally {
      await context.setOffline(false);
    }
  });

  test("todas as larguras: nada transborda, texto de 13 px ou mais, toque de 40 px", async () => {
    for (const [width, height] of [[320, 568], [360, 800], [393, 852], [412, 915], [800, 1280], [1280, 800], [852, 393]] as const) {
      await page.setViewportSize({ width, height });
      await evolution();
      const a = await auditLayout(page);
      assert.ok(a.overflowX <= 0, `${width}: transborda ${a.overflowX}px`);
      assert.deepEqual(a.smallTargets, [], `${width}: alvos pequenos`);
      // Só a tela nova: o rótulo da barra de abas em 320 px (11 px) já era assim e não é desta etapa.
      const small = await page.locator(".evolution").evaluate((el) => [...el.querySelectorAll<HTMLElement>("*")].filter((n) => !n.closest("svg") && !n.closest(".visually-hidden") && [...n.childNodes].some((c) => c.nodeType === 3 && c.textContent!.trim()) && parseFloat(getComputedStyle(n).fontSize) < 13).map((n) => n.textContent));
      assert.deepEqual(small, [], `${width}: texto menor que 13 px`);
      const clipped = await page.locator(".evolution__radar svg").evaluate((svg) => {
        const box = svg.getBoundingClientRect();
        return [...svg.querySelectorAll("text")].filter((t) => { const r = t.getBoundingClientRect(); return r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1 || parseFloat(getComputedStyle(t).fontSize) * (box.width / (svg as SVGSVGElement).viewBox.baseVal.width) < 12; }).map((t) => t.textContent);
      });
      assert.deepEqual(clipped, [], `${width}: rótulos do radar cortados ou pequenos`);
    }
    await page.setViewportSize(MOBILE.viewport!);
  });

  test("nenhum erro no console", () => assert.deepEqual(errors, []));

  test("se não der para ler os dados, a tela avisa e deixa tentar de novo", async () => {
    await page.addInitScript(() => {
      const w = globalThis as unknown as { __falhar: boolean };
      const get = IDBObjectStore.prototype.getAll;
      w.__falhar = true;
      IDBObjectStore.prototype.getAll = function (...a: Parameters<typeof get>) {
        if (w.__falhar && this.name === "gameDays") throw new DOMException("leitura simulada com falha", "UnknownError");
        return get.apply(this, a);
      };
    });
    await go("#/jogo/evolucao");
    assert.match(await text(page.getByRole("alert")), /Não foi possível carregar a evolução agora/);
    await page.evaluate(() => { (globalThis as unknown as { __falhar: boolean }).__falhar = false; });
    await page.getByRole("button", { name: "Tentar de novo" }).click();
    await page.locator(".evolution__level").waitFor();
  });
});
