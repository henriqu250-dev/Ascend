import { useEffect } from "react";
import { showToast, ToastViewport, useStore } from "../ui/index.ts";
import { AppShell } from "./AppShell.tsx";
import { BootScreen } from "./BootScreen.tsx";
import { applyUpdate, pwaStore } from "./pwa.ts";
import { ServicesContext } from "./services.ts";
import { bootStore } from "./state.ts";

/** Avisa quando o app fica disponível offline e quando há versão nova esperando. */
function PwaNotices() {
  const pwa = useStore(pwaStore);
  useEffect(() => {
    if (pwa.offlineReady) showToast({ tone: "info", message: "Pronto para usar sem internet." });
  }, [pwa.offlineReady]);
  useEffect(() => {
    if (!pwa.updateAvailable) return;
    showToast({ tone: "info", message: "Nova versão disponível.", persistent: true, action: { label: "Atualizar", onAction: applyUpdate } });
  }, [pwa.updateAvailable]);
  return null;
}

export function App() {
  const state = useStore(bootStore);
  return (
    <>
      {state.status === "ready" ? (
        <ServicesContext.Provider value={state.services}>
          <AppShell />
        </ServicesContext.Provider>
      ) : (
        <BootScreen state={state} />
      )}
      <ToastViewport />
      <PwaNotices />
    </>
  );
}
