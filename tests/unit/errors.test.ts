import { beforeEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { clearErrors, describeError, installGlobalErrorHandlers, isBenign, recentErrors, recordError } from "../../src/app/errors.ts";

describe("Registro de erros", () => {
  beforeEach(() => clearErrors());

  test("descreve erros de qualquer tipo, sem textos gigantes", () => {
    assert.equal(describeError(new Error("falhou")), "falhou");
    assert.equal(describeError(new TypeError("x is undefined")), "TypeError: x is undefined");
    assert.equal(describeError("texto"), "texto");
    assert.equal(describeError({ code: 7 }), '{"code":7}');
    assert.equal(describeError(undefined), "undefined");
    assert.equal(describeError(""), "Erro sem descrição");
    assert.equal(describeError("a".repeat(500)).length, 300);
  });

  test("guarda só os 20 mais recentes", () => {
    for (let i = 0; i < 25; i++) recordError(new Error(`e${i}`), "tela", new Date(Date.UTC(2026, 11, 2, 12, 0, i)));
    const list = recentErrors();
    assert.equal(list.length, 20);
    assert.equal(list[0]?.message, "e5");
    assert.equal(list[19]?.message, "e24");
    assert.equal(list[19]?.at, "2026-12-02T12:00:24.000Z");
  });

  test("ignora ruídos conhecidos do navegador", () => {
    assert.ok(isBenign("ResizeObserver loop completed with undelivered notifications."));
    assert.ok(isBenign("Script error."));
    assert.ok(!isBenign("TypeError: cannot read properties of undefined"));
  });

  test("erros globais e promessas sem tratamento: registra e avisa no máximo uma vez por intervalo", () => {
    const listeners: Record<string, (event: never) => void> = {};
    const target = { addEventListener: (type: string, fn: (event: never) => void) => void (listeners[type] = fn) };
    const notices: string[] = [];
    let now = 0;
    installGlobalErrorHandlers(target as never, (m) => notices.push(m), 10_000, () => now);
    const fire = (type: string, event: unknown) => listeners[type]!(event as never);

    fire("error", { error: new Error("quebrou") });
    fire("unhandledrejection", { reason: new Error("promessa") });
    fire("error", { message: "ResizeObserver loop limit exceeded" });
    now = 10_001;
    fire("error", { message: "de novo" });

    assert.deepEqual(
      recentErrors().map((e) => `${e.source}: ${e.message}`),
      ["global: quebrou", "promessa: promessa", "global: de novo"],
    );
    assert.equal(notices.length, 2);
    assert.match(notices[0]!, /Seus dados continuam salvos/);
  });
});
