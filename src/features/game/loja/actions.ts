// Comprar, equipar e guardar: tudo relê o jogo e muda o registro numa transação só (dois toques ou duas abas não gastam a
// mesma moeda duas vezes).
import type { AppServices } from "../../../app/services.ts";
import { settingsStore } from "../../../app/state.ts";
import { buyItem, setInUse, spentOf, statusOf, type Item, type ItemStatus } from "../../../domain/game/itens.ts";
import { deviceTimeZone, logicalDayKey } from "../../../domain/time/dates.ts";
import { closePastDays, loadGame } from "../load.ts";

/** Compra. null = comprado; senão, o motivo de não ter dado. */
export async function purchase(services: AppServices, item: Item, now = new Date()): Promise<ItemStatus | null> {
  const tz = deviceTimeZone();
  const today = logicalDayKey(now, tz);
  const game = await loadGame(services, now, tz, settingsStore.get()?.weekStartsOn ?? 1);
  const earned = game.coins + spentOf(game.record);
  let refused: ItemStatus | null = null;
  await services.game.update((r) => {
    const balance = earned - spentOf(r);
    const next = buyItem(item, r, balance, today, now);
    if (!next) refused = statusOf(item, r, balance, today);
    return next;
  });
  return refused;
}

/** Equipa ou guarda. Os dias que viraram são fechados antes: a troca vale de hoje em diante. */
export async function setUse(services: AppServices, item: Item, on: boolean, now = new Date()): Promise<void> {
  await closePastDays(services, now);
  await services.game.update((r) => setInUse(item, r, on, logicalDayKey(now, deviceTimeZone()), now));
}
