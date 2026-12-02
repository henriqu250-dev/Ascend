// Registro do service worker e fluxo de atualização.
// Uma versão nova é baixada em segundo plano e fica em espera; o app avisa e só troca quando o usuário confirma.
import { createStore } from "../ui/store.ts";
import { serviceWorkerContainer } from "./browserApis.ts";

export interface PwaState {
  supported: boolean;
  /** O app foi guardado para uso offline pela primeira vez nesta visita. */
  offlineReady: boolean;
  /** Há uma versão nova esperando confirmação. */
  updateAvailable: boolean;
}

export const pwaStore = createStore<PwaState>({ supported: false, offlineReady: false, updateAvailable: false });

let waitingWorker: ServiceWorker | null = null;
let reloadRequested = false;
const UPDATE_CHECK_MS = 60 * 60 * 1000;

function markWaiting(worker: ServiceWorker) {
  waitingWorker = worker;
  pwaStore.set((s) => ({ ...s, updateAvailable: true }));
}

export async function registerServiceWorker(): Promise<void> {
  const container = serviceWorkerContainer();
  if (!container) return;
  pwaStore.set((s) => ({ ...s, supported: true }));

  try {
    container.addEventListener("controllerchange", () => {
      // Na primeira instalação o SW também assume o controle; só recarrega quando o usuário pediu a atualização.
      if (reloadRequested) window.location.reload();
    });
    const registration = await container.register("./sw.js", { scope: "./", updateViaCache: "none" });
    if (registration.waiting && container.controller) markWaiting(registration.waiting);

    registration.addEventListener("updatefound", () => {
      const worker = registration.installing;
      if (!worker) return;
      worker.addEventListener("statechange", () => {
        if (worker.state !== "installed") return;
        if (container.controller) markWaiting(worker);
        else pwaStore.set((s) => ({ ...s, offlineReady: true }));
      });
    });

    const check = () => registration.update().catch(() => undefined);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void check();
    });
    setInterval(check, UPDATE_CHECK_MS);
  } catch {
    // Sem service worker (bloqueado ou indisponível) o app continua funcionando, só não abre offline.
  }
}

/** Ativa a versão em espera; a página recarrega quando ela assumir o controle. */
export function applyUpdate(): void {
  if (!waitingWorker) return;
  reloadRequested = true;
  waitingWorker.postMessage({ type: "SKIP_WAITING" });
}
