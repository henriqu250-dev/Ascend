// O jogo carregado para as telas dele: recalcula ao abrir, ao virar o dia (04:00), ao voltar para o app e a pedido.
import { useCallback, useEffect, useState } from "react";
import { useNow } from "../../app/hooks.ts";
import { useServices } from "../../app/services.ts";
import { settingsStore } from "../../app/state.ts";
import { attributeStates, type AttributeState } from "../../domain/game/attributes.ts";
import { deviceTimeZone, logicalDayKey, type DayKey } from "../../domain/time/dates.ts";
import { useStore } from "../../ui/index.ts";
import { offerMission } from "./missoes/actions.ts";
import { ensureGameDays, loadGame, type LoadedGame } from "./load.ts";

export type Loaded = { status: "loading" } | { status: "not-started" } | { status: "ready"; game: LoadedGame; attributes: AttributeState[] } | { status: "error" };

/** Com `start: false`, só lê: se o jogo ainda não começou, não cria o registro. Com `offer`, um morador pode oferecer a missão do dia. */
export function useGame({ start = true, offer = false }: { start?: boolean; offer?: boolean } = {}): { loaded: Loaded; today: DayKey; reload: () => void } {
  const services = useServices();
  const settings = useStore(settingsStore);
  const tz = deviceTimeZone();
  const today = logicalDayKey(useNow(), tz);
  const weekStartsOn = settings?.weekStartsOn ?? 1;
  const [loaded, setLoaded] = useState<Loaded>({ status: "loading" });
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    const read = async (): Promise<Loaded> => {
      if (!start && (await services.game.load()) === null) return { status: "not-started" };
      const game = await loadGame(services, new Date(), tz, weekStartsOn);
      if (offer) game.missions = await offerMission(services, game, new Date());
      return { status: "ready", game, attributes: attributeStates(game.days) };
    };
    const run = () =>
      read().then(
        (next) => alive && setLoaded(next),
        () => alive && setLoaded({ status: "error" }),
      );
    void run();
    const onVisible = () => {
      if (document.visibilityState === "visible") void run();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [services, tz, weekStartsOn, today, version, start, offer]);

  return { loaded, today, reload };
}

/** Na virada com o app aberto, em qualquer aba: grava o dia que terminou. */
export function useGameDaysRollover(): void {
  const services = useServices();
  const today = logicalDayKey(useNow(), deviceTimeZone());
  useEffect(() => {
    void ensureGameDays(services);
  }, [services, today]);
}
