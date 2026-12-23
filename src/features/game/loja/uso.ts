// O que as fichas de item fazem: comprar, equipar e guardar, com o aviso certo quando algo não dá certo.
import { useState } from "react";
import { useServices } from "../../../app/services.ts";
import type { Item } from "../../../domain/game/itens.ts";
import { plural } from "../../../domain/shared/format.ts";
import { showToast } from "../../../ui/index.ts";
import { purchase, setUse } from "./actions.ts";

export const coins = (n: number): string => plural(n, "moeda", "moedas");

export interface ItemUse {
  busy: boolean;
  /** true = comprou. */
  buy: (item: Item) => Promise<boolean>;
  /** true = trocou. */
  use: (item: Item, on: boolean) => Promise<boolean>;
}

export function useItemUse(onChanged: () => void): ItemUse {
  const services = useServices();
  const [busy, setBusy] = useState(false);
  const run = async (work: () => Promise<boolean>): Promise<boolean> => {
    if (busy) return false;
    setBusy(true);
    try {
      return await work();
    } catch {
      showToast({ tone: "error", message: "Não foi possível salvar. Nada foi gasto nem trocado. Tente de novo." });
      return false;
    } finally {
      setBusy(false);
      onChanged();
    }
  };
  return {
    busy,
    buy: (item) =>
      run(async () => {
        const refused = await purchase(services, item);
        if (refused) showToast({ tone: "info", message: refused.kind === "sem-moedas" ? `Faltam ${coins(refused.missing)}.` : "Este item já é seu." });
        return refused === null;
      }),
    use: (item, on) =>
      run(async () => {
        await setUse(services, item, on);
        return true;
      }),
  };
}
