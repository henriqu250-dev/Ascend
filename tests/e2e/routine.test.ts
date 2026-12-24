// Rotina no app real (escopo aprovado em 13/12/2026, docs/rotina-escopo.md): criar hábitos, deveres
// e lembretes no Diário, Semanal e Mensal; o check que carrega e vira check (cancelar no meio,
// desfazer, várias vezes e segurar para tirar uma); editar, pausar, reordenar e excluir; o que fica
// gravado; o cartão do Início; "reduzir movimento"; layout.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import type { Browser, BrowserContext, Locator, Page } from "playwright";
import { startServer, type StaticServer } from "../../tools/serve.ts";
import { launchBrowser, MOBILE, trackErrors } from "./support/browser.ts";
import { buildApp, sheetSettled } from "./support/app.ts";
import { auditLayout } from "./support/layout.ts";

let browser: Browser;
let server: StaticServer;
let context: BrowserContext;
let page: Page;
let errors: string[];

before(async () => {
  server = await startServer(buildApp("rotina").dir);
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

const text = async (l: Locator) => (await l.innerText()).replace(/\s+/g, " ").trim();
const sheet = (p: Page = page) => p.getByRole("dialog");

async function go(hash: string, p: Page = page) {
  await sheetSettled(p);
  const url = `${server.url}/${hash}`;
  if (p.url() === url) await p.reload();
  else await p.goto(url);
  await p.waitForSelector(`[data-route="${hash.replace(/^#\//, "").split("/")[0] || "inicio"}"]`);
}

/** As linhas da lista: nome e segunda linha. */
async function rows(p: Page = page): Promise<string[]> {
  return p.locator(".routine__item .routine__text").evaluateAll((els) => els.map((e) => (e as HTMLElement).innerText.replace(/\s+/g, " ").trim()));
}
const summary = (p: Page = page) => text(p.locator(".routine-sum"));
const check = (name: string, p: Page = page) => p.locator(".routine__item").filter({ hasText: name }).locator(".ck");
const tab = (label: string, p: Page = page) => p.locator(".routine__tabs").getByText(label, { exact: true }).click();

/** Cria um item pela folha. `fill` escolhe o resto dos campos com a folha aberta. */
async function create(name: string, fill?: (s: Locator) => Promise<void>, p: Page = page) {
  await p.getByRole("button", { name: "Novo hábito, dever ou lembrete" }).click();
  const s = sheet(p);
  await s.waitFor();
  await s.getByLabel("Nome").fill(name);
  if (fill) await fill(s);
  await s.getByRole("button", { name: "Salvar" }).click();
  await s.waitFor({ state: "hidden" });
}
const pick = (s: Locator, label: string) => s.getByText(label, { exact: true }).click();

/** Fecha a folha aberta e espera o "voltar" do histórico que ela usa terminar. */
async function closeSheet(p: Page = page) {
  await p.keyboard.press("Escape");
  await sheet(p).waitFor({ state: "hidden" });
  await p.waitForFunction(() => !(history.state && (history.state as Record<string, unknown>).ascendSheet));
}

/** Espera o check terminar a animação. */
async function settled(btn: Locator) {
  await btn.page().waitForFunction((el) => (el as HTMLElement).dataset.state !== "animando", await btn.elementHandle(), { timeout: 5000 });
}

describe("Rotina", () => {
  test("começa vazia, com o Diário aberto e o convite para criar", async () => {
    await go("#/rotina");
    assert.match(await text(page.locator(".empty")), /Nada no Diário/);
    await page.getByRole("button", { name: "Novo hábito, dever ou lembrete" }).waitFor();
  });

  test("criar: só o nome é obrigatório; o lembrete pede horário", async () => {
    await page.getByRole("button", { name: "Novo hábito, dever ou lembrete" }).click();
    const s = sheet();
    await s.getByRole("heading", { name: "Novo hábito" }).waitFor();
    await s.getByRole("button", { name: "Salvar" }).click();
    assert.match(await text(s), /Dê um nome\./);
    await s.getByLabel("Nome").fill("Tomar creatina");
    await pick(s, "Lembrete");
    await s.getByRole("heading", { name: "Novo lembrete" }).waitFor();
    await s.getByRole("button", { name: "Salvar" }).click();
    assert.match(await text(s), /Escolha o horário do lembrete\./);
    await s.getByLabel("Horário").fill("08:00");
    await s.getByRole("button", { name: "Salvar" }).click();
    await s.waitFor({ state: "hidden" });

    await create("Beber 2 L de água");
    await create("Arrumar a cama", (s) => pick(s, "Dever"));
    const list = await rows();
    // O lembrete das 08:00 já passou da hora ou está perto dela? Ele só sobe para o topo a partir de
    // 1 h antes; os outros seguem a ordem de criação.
    assert.ok(list.includes("Tomar creatina Lembrete · 08:00 · Disciplina"), list.join(" | "));
    assert.deepEqual(
      list.filter((r) => !r.startsWith("Tomar creatina")),
      ["Beber 2 L de água Hábito · Disciplina", "Arrumar a cama Dever · Disciplina"],
    );
    assert.match(await summary(), /^0 de 3 feitos hoje$/);
  });

  test("o check carrega e vira check; o progresso sobe; a lista não pula", async () => {
    const before = await rows();
    const btn = check("Beber 2 L de água");
    assert.equal(await btn.getAttribute("aria-label"), "Marcar Beber 2 L de água");
    await btn.click();
    assert.equal(await btn.getAttribute("data-state"), "animando", "o carregamento começa no toque");
    await settled(btn);
    assert.equal(await btn.getAttribute("data-state"), "feito");
    assert.equal(await btn.getAttribute("aria-pressed"), "true");
    assert.equal(await btn.getAttribute("aria-label"), "Desmarcar Beber 2 L de água");
    assert.match(await summary(), /^1 de 3 feitos hoje$/);
    assert.deepEqual(await rows(), before, "a ordem não muda ao marcar");
  });

  test("tocar durante o carregamento cancela; tocar num item feito desfaz", async () => {
    const cama = check("Arrumar a cama");
    await cama.click();
    await page.waitForTimeout(150);
    await cama.click();
    await settled(cama);
    assert.equal(await cama.getAttribute("data-state"), "vazio", "cancelado no meio");
    assert.match(await summary(), /^1 de 3/);

    const agua = check("Beber 2 L de água");
    await agua.click();
    await settled(agua);
    assert.equal(await agua.getAttribute("data-state"), "vazio", "desfeito");
    assert.match(await summary(), /^0 de 3/);
    // Volta a marcar para os próximos testes.
    await agua.click();
    await settled(agua);
  });

  test("tudo feito: \"Tudo feito hoje\"", async () => {
    for (const name of ["Arrumar a cama", "Tomar creatina"]) {
      await check(name).click();
      await settled(check(name));
    }
    assert.match(await summary(), /^3 de 3 Tudo feito hoje$/);
  });

  test("Semanal: hábito de 3×, anel em partes; segurar tira uma vez", async () => {
    await tab("Semanal");
    assert.match(await text(page.locator(".empty")), /Nada no Semanal/);
    await create("Meditar", async (s) => {
      // A folha abre no período da aba aberta.
      assert.equal(await s.getByRole("radio", { name: "Semanal" }).isChecked(), true);
      await s.getByRole("button", { name: "Aumentar quantas vezes" }).click();
      await s.getByRole("button", { name: "Aumentar quantas vezes" }).click();
    });
    await create("Lavar a roupa", async (s) => {
      await pick(s, "Dever");
      await s.getByRole("button", { name: "Até sábado" }).click();
    });
    assert.deepEqual(await rows(), ["Meditar Hábito · 3× na semana · 0 de 3 · Disciplina", "Lavar a roupa Dever · até sábado · Disciplina"]);
    const m = check("Meditar");
    assert.equal(await m.locator(".ck__seg").count(), 3, "anel em três partes");
    await m.click();
    await settled(m);
    assert.equal(await m.getAttribute("data-state"), "parcial");
    assert.equal(await m.getAttribute("aria-label"), "Marcar Meditar (1 de 3)");
    await m.click();
    await settled(m);
    assert.match((await rows())[0]!, /2 de 3 · Disciplina$/);
    // Segurar o círculo tira uma vez.
    const box = (await m.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(800);
    await page.mouse.up();
    await settled(m);
    assert.match((await rows())[0]!, /1 de 3 · Disciplina$/);
    for (let i = 0; i < 2; i++) {
      await m.click();
      await settled(m);
    }
    assert.equal(await m.getAttribute("data-state"), "feito");
    assert.match(await summary(), /^1 de 2 feitos na semana$/);
  });

  test("Mensal: dever até um dia, lembrete com dia e horário, dever de uma vez só", async () => {
    await tab("Mensal");
    await create("Pagar o cartão", async (s) => {
      await pick(s, "Dever");
      await pick(s, "Até um dia");
    });
    await create("Fazer backup do ASCEND", async (s) => {
      await pick(s, "Lembrete");
      await s.getByRole("button", { name: "Diminuir dia do mês" }).waitFor();
      await s.getByLabel("Horário").fill("20:00");
    });
    const list = await rows();
    assert.ok(list.includes("Pagar o cartão Dever · até dia 10 · Disciplina"), list.join(" | "));
    assert.ok(list.some((r) => /^Fazer backup do ASCEND Lembrete · dia \d+, 20:00 · Disciplina$/.test(r)), list.join(" | "));

    await tab("Diário");
    await create("Renovar a CNH", async (s) => {
      await pick(s, "Dever");
      await pick(s, "Uma vez");
      // A data já vem com hoje.
      assert.match(await s.getByLabel("Data").inputValue(), /^\d{4}-\d{2}-\d{2}$/);
    });
    assert.ok((await rows()).some((r) => /^Renovar a CNH Dever · \d{2}\/\d{2} · Disciplina$/.test(r)));
  });

  test("editar, pausar e retomar, reordenar e excluir", async () => {
    await page.locator(".routine__text").filter({ hasText: "Beber 2 L de água" }).click();
    let s = sheet();
    await s.getByRole("heading", { name: "Editar hábito" }).waitFor();
    await s.getByLabel("Nome").fill("Beber 3 L de água");
    await s.getByRole("button", { name: "Salvar" }).click();
    await s.waitFor({ state: "hidden" });
    assert.ok((await rows()).some((r) => r.startsWith("Beber 3 L de água")));
    assert.equal(await check("Beber 3 L de água").getAttribute("data-state"), "feito", "editar o nome não perde a marcação");

    // Pausar tira da lista e do progresso; "Pausados" no ⋯ retoma.
    await page.locator(".routine__text").filter({ hasText: "Arrumar a cama" }).click();
    s = sheet();
    await s.getByRole("button", { name: "Pausar" }).click();
    await s.waitFor({ state: "hidden" });
    assert.ok(!(await rows()).some((r) => r.startsWith("Arrumar a cama")));
    await page.getByRole("button", { name: "Mais opções da Rotina" }).click();
    await sheet().getByRole("button", { name: "Pausados (1)" }).click();
    s = sheet();
    await s.getByRole("heading", { name: "Pausados" }).waitFor();
    assert.match(await text(s), /Arrumar a cama Diário · Dever/);
    await s.getByRole("button", { name: "Retomar" }).click();
    await s.getByText("Nenhum item pausado.").waitFor();
    await closeSheet();
    assert.ok((await rows()).at(-1)!.startsWith("Arrumar a cama"), "volta no fim da lista");

    // Reordenar: subir o último.
    const names = async () => (await rows()).map((r) => r.split(" ")[0]);
    const order = await names();
    await page.getByRole("button", { name: "Mais opções da Rotina" }).click();
    await sheet().getByRole("button", { name: "Reordenar o Diário" }).click();
    s = sheet();
    await s.getByRole("button", { name: "Subir Arrumar a cama" }).click();
    await s.getByRole("button", { name: "Pronto" }).click();
    await s.waitFor({ state: "hidden" });
    const now = await names();
    assert.notDeepEqual(now, order);
    assert.equal(now.indexOf("Arrumar"), order.indexOf("Arrumar") - 1, "subiu um lugar");

    // Excluir pede confirmação.
    await page.locator(".routine__text").filter({ hasText: "Renovar a CNH" }).click();
    await sheet().getByRole("button", { name: "Excluir" }).click();
    const confirm = page.getByRole("dialog", { name: 'Excluir "Renovar a CNH"?' });
    await confirm.getByRole("button", { name: "Excluir" }).click();
    await confirm.waitFor({ state: "hidden" });
    assert.ok(!(await rows()).some((r) => r.startsWith("Renovar a CNH")));
  });

  test("recarregar mantém itens e marcações; o Início mostra o Diário de hoje", async () => {
    const before = await rows();
    const states = await page.locator(".routine__item .ck").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.state));
    await go("#/rotina");
    assert.deepEqual(await rows(), before);
    assert.deepEqual(await page.locator(".routine__item .ck").evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.state)), states);
    await tab("Semanal");
    assert.equal(await check("Meditar").getAttribute("data-state"), "feito");

    await go("#/");
    const card = page.locator(".home__cards .card").filter({ hasText: "Rotina de hoje" });
    // Diário: água, creatina e cama; a cama foi pausada e retomada (continua feita, era de hoje).
    assert.match(await text(card), /^Rotina de hoje \d+% \d+ de 3/);
    await card.click();
    await page.waitForSelector('[data-route="rotina"]');
  });

  test("layout da Rotina e da folha sem transbordar e com alvos de toque (360, 390, 768 e 1280 px)", async () => {
    for (const width of [360, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      await go("#/rotina");
      let a = await auditLayout(page);
      assert.ok(a.overflowX <= 0, `@${width}: transborda ${a.overflowX}px`);
      assert.ok(a.minFont.size >= 13, `@${width}: texto de ${a.minFont.size}px ("${a.minFont.text}")`);
      assert.deepEqual(a.smallTargets, [], `@${width}`);
      await page.getByRole("button", { name: "Novo hábito, dever ou lembrete" }).click();
      await pick(sheet(), "Semanal");
      await pick(sheet(), "Dever");
      a = await auditLayout(page);
      assert.ok(a.overflowX <= 0, `folha @${width}: transborda ${a.overflowX}px`);
      await closeSheet();
    }
    await page.setViewportSize({ width: MOBILE.viewport!.width, height: MOBILE.viewport!.height });
  });

  test("com \"reduzir movimento\", o check aparece pronto, sem animação", async () => {
    const calm = await browser.newContext({ ...MOBILE, reducedMotion: "reduce" });
    const p = await calm.newPage();
    const calmErrors = trackErrors(p);
    await go("#/rotina", p);
    await create("Alongar", undefined, p);
    const btn = check("Alongar", p);
    await btn.click();
    assert.equal(await btn.getAttribute("data-state"), "feito", "sem passar por \"animando\"");
    assert.deepEqual(calmErrors, []);
    await calm.close();
  });

  test("nenhum erro de JavaScript", () => {
    assert.deepEqual(errors, []);
  });
});
