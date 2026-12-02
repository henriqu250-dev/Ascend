import { test } from "node:test";
import assert from "node:assert/strict";
import { dismissToast, showToast, toastStore } from "../../src/ui/toast/toastStore.ts";

test("avisos: mensagem repetida substitui a anterior, máximo de 3 visíveis, persistente só sai ao dispensar", () => {
  toastStore.set([]);
  showToast({ tone: "success", message: "Ajustes salvos.", durationMs: 60_000 });
  showToast({ tone: "success", message: "Ajustes salvos.", durationMs: 60_000 });
  assert.equal(toastStore.get().length, 1);
  for (const m of ["a", "b", "c"]) showToast({ tone: "info", message: m, durationMs: 60_000 });
  assert.deepEqual(toastStore.get().map((t) => t.message), ["a", "b", "c"]);
  const id = showToast({ tone: "info", message: "Nova versão disponível.", persistent: true });
  assert.ok(toastStore.get().some((t) => t.id === id));
  dismissToast(id);
  assert.equal(toastStore.get().some((t) => t.id === id), false);
  toastStore.set([]);
});

test("avisos temporários somem sozinhos", async () => {
  toastStore.set([]);
  showToast({ tone: "info", message: "rápido", durationMs: 20 });
  assert.equal(toastStore.get().length, 1);
  await new Promise((r) => setTimeout(r, 60));
  assert.equal(toastStore.get().length, 0);
});
