// A folha de um item: desenho, categoria, descrição, o que ele faz e a única ação possível agora.
import { useState } from "react";
import { useServices } from "../../../app/services.ts";
import type { GameState } from "../../../domain/game/engine.ts";
import { CATEGORY_NAMES, slotOf, statusOf, type Item, type ItemStatus } from "../../../domain/game/itens.ts";
import { GAME, MATERIAL_NAMES } from "../../../domain/game/rules.ts";
import { plural } from "../../../domain/shared/format.ts";
import type { DayKey } from "../../../domain/time/dates.ts";
import { BottomSheet, Button, showToast } from "../../../ui/index.ts";
import type { LoadedGame } from "../load.ts";
import { purchase, setUse } from "./actions.ts";
import { ItemArt } from "./Shell.tsx";

export const coins = (n: number): string => plural(n, "moeda", "moedas");

/** O nome com o material, para a espada e a armadura. */
export function fullName(item: Item, state: GameState): string {
  if (!item.starting) return item.name;
  return `${item.name} de ${MATERIAL_NAMES[(item.id === "espada" ? state.sword : state.armor).material].toLowerCase()}`;
}

/** O efeito definido do item; null = nenhum efeito definido (e então ele não muda nada). */
export function effectOf(item: Item, state: GameState): string | null {
  if (item.id === "espada") return `+${state.sword.points} de Força de combate`;
  if (item.id === "armadura") return state.armor.points > 0 ? `Um dia ruim tira até ${Math.max(GAME.minLossCap, GAME.dayLossCap - GAME.armorCapStep * state.armor.points)} em vez de ${GAME.dayLossCap}` : `Ainda não protege: um dia ruim tira até ${GAME.dayLossCap}`;
  return null;
}

export function statusText(item: Item, s: ItemStatus): string {
  switch (s.kind) {
    case "em-uso":
      return item.category === "companheiro" ? "Com você" : "Equipado";
    case "guardado":
      return item.category === "companheiro" ? "Descansando" : "Guardado";
    case "a-venda":
    case "sem-moedas":
      return coins(item.price!);
    default:
      return "Em breve";
  }
}

interface Props {
  item: Item | null;
  game: LoadedGame;
  today: DayKey;
  onClose: () => void;
  onChanged: () => void;
}

export function ItemSheet({ item, game, today, onClose, onChanged }: Props) {
  const services = useServices();
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<Item | null>(null);
  if (item && item !== last) setLast(item);
  const shown = item ?? last; // continua desenhado enquanto a folha fecha
  if (!shown) return null;
  const status = statusOf(shown, game.record, game.coins, today);
  const pet = shown.category === "companheiro";
  const effect = effectOf(shown, game.state);

  const run = async (work: () => Promise<string>) => {
    if (busy) return;
    setBusy(true);
    try {
      const message = await work();
      showToast({ tone: "success", message });
      onClose();
    } catch (e) {
      showToast({ tone: e instanceof Refused ? "info" : "error", message: e instanceof Refused ? e.message : "Não foi possível salvar. Nada foi gasto nem trocado. Tente de novo." });
    } finally {
      setBusy(false);
      onChanged();
    }
  };
  const buy = () =>
    run(async () => {
      const refused = await purchase(services, shown);
      if (refused) throw new Refused(refused.kind === "sem-moedas" ? `Faltam ${coins(refused.missing)}.` : "Este item já é seu.");
      return pet ? `${shown.name} agora anda com você.` : `${shown.name} é seu.`;
    });
  const use = (on: boolean) =>
    run(async () => {
      await setUse(services, shown, on);
      return pet ? (on ? `${shown.name} foi com você.` : `${shown.name} ficou descansando.`) : on ? `${shown.name} em uso.` : `${shown.name} no inventário.`;
    });

  return (
    <BottomSheet
      open={item !== null}
      onClose={onClose}
      dismissible={!busy}
      title={fullName(shown, game.state)}
      actions={
        status.kind === "a-venda" ? (
          <Button variant="primary" loading={busy} onClick={() => void buy()}>
            Comprar por {coins(shown.price!)}
          </Button>
        ) : status.kind === "sem-moedas" ? (
          <Button variant="primary" disabled>
            Faltam {coins(status.missing)}
          </Button>
        ) : status.kind === "em-uso" ? (
          <Button variant="secondary" loading={busy} onClick={() => void use(false)}>
            {pet ? "Deixar descansando" : "Desequipar"}
          </Button>
        ) : status.kind === "guardado" && (pet || slotOf(shown)) ? (
          <Button variant="primary" loading={busy} onClick={() => void use(true)}>
            {pet ? "Levar comigo" : "Equipar"}
          </Button>
        ) : null
      }
    >
      <div className="item-sheet">
        <ItemArt item={shown} />
        <p>{shown.about}</p>
        <dl className="item-sheet__facts">
          <div>
            <dt>Categoria</dt>
            <dd>{CATEGORY_NAMES[shown.category]}</dd>
          </div>
          {pet || effect ? (
            <div>
              <dt>Efeito</dt>
              <dd>{effect ?? "Só companhia, não muda o combate"}</dd>
            </div>
          ) : null}
          {status.kind === "a-venda" || status.kind === "sem-moedas" ? (
            <div>
              <dt>Seu saldo</dt>
              <dd>
                {coins(game.coins)}
                {status.kind === "a-venda" ? `, ficam ${game.coins - shown.price!}` : ""}
              </dd>
            </div>
          ) : status.kind === "em-uso" || status.kind === "guardado" ? (
            <div>
              <dt>Situação</dt>
              <dd>{statusText(shown, status)}</dd>
            </div>
          ) : null}
        </dl>
        {status.kind === "sem-desenho" ? <p className="loja__hint">O desenho ainda não chegou. Vai para a venda quando chegar.</p> : null}
        {status.kind === "sem-preco" ? <p className="loja__hint">Ainda sem preço e sem efeito definidos. Não está à venda.</p> : null}
      </div>
    </BottomSheet>
  );
}

class Refused extends Error {}
