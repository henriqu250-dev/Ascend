import { DAY_ROLLOVER_HOUR } from "../domain/time/dates.ts";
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

/** Quanto falta (ms) para a próxima virada do dia, às 04:00 do aparelho. */
export function msToRollover(now: Date): number {
  const next = new Date(now);
  next.setHours(DAY_ROLLOVER_HOUR, 0, 0, 0);
  if (next <= now) next.setDate(next.getDate() + 1);
  return next.getTime() - now.getTime();
}

/** Data atual que se atualiza sozinha: no intervalo pedido, na hora da virada (04:00) e ao voltar para o app. */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const tick = () => setNow(new Date());
    const id = setInterval(tick, intervalMs);
    let turn = 0;
    const waitTurn = () => {
      turn = window.setTimeout(() => {
        tick();
        waitTurn();
      }, msToRollover(new Date()));
    };
    waitTurn();
    const onVisible = () => {
      if (document.visibilityState === "visible") tick();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      clearTimeout(turn);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs]);
  return now;
}
