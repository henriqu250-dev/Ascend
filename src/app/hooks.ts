import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { parseHash, parseLocation, type AppLocation, type RouteId } from "./router.ts";

function subscribeHash(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

export function useRoute(): RouteId {
  return useSyncExternalStore(subscribeHash, () => parseHash(window.location.hash));
}

/** Rota, seção e parâmetros atuais. */
export function useAppLocation(): AppLocation {
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash);
  return useMemo(() => parseLocation(hash), [hash]);
}

/** Troca o endereço sem criar entrada no histórico (ex.: navegar entre dias). */
export function replaceHash(hash: string): void {
  window.location.replace(hash.startsWith("#") ? hash : `#${hash}`);
}

/** Data atual que se atualiza sozinha (saudação e datas não ficam velhas com o app aberto). */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, intervalMs);
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs]);
  return now;
}
