import { test } from "node:test";
import assert from "node:assert/strict";
import { serviceWorkerContainer } from "../../src/app/browserApis.ts";
import { toDbError } from "../../src/data/db/errors.ts";

test("service worker: ausente, bloqueado ou disponível, sem lançar exceção", () => {
  assert.equal(serviceWorkerContainer(undefined), null);
  assert.equal(serviceWorkerContainer({}), null);
  assert.equal(serviceWorkerContainer({ serviceWorker: undefined }), null); // Firefox em janela anônima
  const blocked = Object.defineProperty({}, "serviceWorker", {
    get() {
      throw new DOMException("bloqueado", "SecurityError");
    },
  });
  assert.equal(serviceWorkerContainer(blocked), null);
  const container = { controller: null } as unknown as ServiceWorkerContainer;
  assert.equal(serviceWorkerContainer({ serviceWorker: container }), container);
});

test("armazenamento bloqueado pelo navegador vira o erro 'indisponível', com orientação clara", () => {
  assert.equal(toDbError(new DOMException("x", "SecurityError"), "open-failed").code, "unavailable");
});
