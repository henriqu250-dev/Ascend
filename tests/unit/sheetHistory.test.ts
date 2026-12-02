import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createSheetHistory } from "../../src/ui/components/sheetHistory.ts";

/** Histórico falso com a mesma semântica de pushState/back/popstate do navegador. */
function fakeEnv() {
  const entries: unknown[] = [null];
  let index = 0;
  const listeners: Array<() => void> = [];
  const deferred: Array<() => void> = [];
  const env = {
    history: {
      get state() {
        return entries[index];
      },
      pushState(state: unknown) {
        entries.splice(index + 1);
        entries.push(state);
        index++;
      },
      back() {
        if (index === 0) return;
        index--;
        for (const l of listeners) l();
      },
    } as unknown as Pick<History, "state" | "pushState" | "back">,
    addEventListener: (_: "popstate", l: () => void) => void listeners.push(l),
    defer: (fn: () => void) => void deferred.push(fn),
  };
  return {
    env,
    flush: () => deferred.splice(0).forEach((fn) => fn()),
    depth: () => index,
    userBack: () => env.history.back(),
  };
}

function sheet(log: string[], name: string, dismissible = true) {
  return { close: () => log.push(`fechou ${name}`), dismissible: () => dismissible };
}

describe("Folhas e o voltar do sistema", () => {
  test("voltar fecha a folha aberta e não sai da tela", () => {
    const h = fakeEnv();
    const s = createSheetHistory(h.env);
    const log: string[] = [];
    s.open(sheet(log, "A"));
    assert.equal(h.depth(), 1);
    h.userBack();
    assert.deepEqual(log, ["fechou A"]);
    assert.equal(h.depth(), 0);
    assert.equal(s.size(), 0);
  });

  test("fechar por botão remove o marcador depois do commit", () => {
    const h = fakeEnv();
    const s = createSheetHistory(h.env);
    const release = s.open(sheet([], "A"));
    release();
    assert.equal(h.depth(), 1, "ainda não voltou");
    h.flush();
    assert.equal(h.depth(), 0);
  });

  test("trocar uma folha por outra no mesmo commit não fecha a nova", () => {
    const h = fakeEnv();
    const s = createSheetHistory(h.env);
    const log: string[] = [];
    const releaseEdit = s.open(sheet(log, "editar"));
    releaseEdit();
    s.open(sheet(log, "confirmar"));
    h.flush();
    assert.deepEqual(log, []);
    assert.equal(h.depth(), 1, "um único marcador");
    h.userBack();
    assert.deepEqual(log, ["fechou confirmar"]);
  });

  test("folhas aninhadas fecham uma por vez", () => {
    const h = fakeEnv();
    const s = createSheetHistory(h.env);
    const log: string[] = [];
    s.open(sheet(log, "refeição"));
    s.open(sheet(log, "alimento"));
    h.userBack();
    assert.deepEqual(log, ["fechou alimento"]);
    assert.equal(h.depth(), 1, "marcador recolocado para a folha de baixo");
    h.userBack();
    assert.deepEqual(log, ["fechou alimento", "fechou refeição"]);
    assert.equal(h.depth(), 0);
  });

  test("folha fechada pela de dentro não desfaz o marcador da de fora", () => {
    const h = fakeEnv();
    const s = createSheetHistory(h.env);
    const log: string[] = [];
    s.open(sheet(log, "refeição"));
    const releaseInner = s.open(sheet(log, "alimento"));
    releaseInner();
    h.flush();
    assert.equal(h.depth(), 1);
    h.userBack();
    assert.deepEqual(log, ["fechou refeição"]);
  });

  test("folha que não pode ser dispensada segura o voltar", () => {
    const h = fakeEnv();
    const s = createSheetHistory(h.env);
    const log: string[] = [];
    s.open(sheet(log, "salvando", false));
    h.userBack();
    assert.deepEqual(log, []);
    assert.equal(h.depth(), 1);
  });
});
