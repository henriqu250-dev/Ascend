// O que cabe num espaço do herói: as peças do inventário, as que ainda estão na loja, e a ficha da escolhida.
import { useState } from "react";
import { inRack, ITEMS, SLOT_NAMES, slotOf, statusOf, type Item, type ItemStatus, type Slot } from "../../../domain/game/itens.ts";
import type { DayKey } from "../../../domain/time/dates.ts";
import { BottomSheet } from "../../../ui/index.ts";
import { IconCheck, IconLock } from "../../../ui/icons.ts";
import type { LoadedGame } from "../load.ts";
import { ItemAction, ItemDetails, ItemTag, shortEffect } from "./ItemSheet.tsx";
import { ItemArt } from "./Shell.tsx";
import { useItemUse } from "./uso.ts";

export type Place = Slot | "companheiro";
export const placeName = (p: Place): string => (p === "companheiro" ? "Companheiro" : SLOT_NAMES[p]);

const RANK: Record<ItemStatus["kind"], number> = { "em-uso": 0, guardado: 1, "a-venda": 2, "sem-moedas": 2, "sem-preco": 3, "sem-desenho": 3 };
function tag(item: Item, s: ItemStatus): string {
  if (s.kind === "em-uso") return item.category === "companheiro" ? "Com você" : "Equipado";
  if (s.kind === "guardado") return "Disponível";
  return s.kind === "a-venda" || s.kind === "sem-moedas" ? "Na loja" : "Bloqueado";
}

interface Props {
  place: Place | null;
  game: LoadedGame;
  today: DayKey;
  onClose: () => void;
  onChanged: () => void;
  onUsed: () => void;
}

export function SlotSheet({ place, game, today, onClose, onChanged, onUsed }: Props) {
  const use = useItemUse(onChanged);
  const [last, setLast] = useState<Place | null>(null);
  const [chosen, setChosen] = useState<Item | null>(null);
  if (place && place !== last) {
    setLast(place);
    setChosen(null);
  }
  const shown = place ?? last;
  if (!shown) return null;
  const status = (i: Item) => statusOf(i, game.record, game.coins, today);
  const fits = ITEMS.filter((i) => inRack(i, game.record) && (shown === "companheiro" ? i.category === "companheiro" : slotOf(i) === shown)).sort((a, b) => RANK[status(a).kind] - RANK[status(b).kind]);
  const close = () => {
    setLast(null);
    onClose();
  };
  if (fits.length === 0)
    return (
      <BottomSheet open={place !== null} onClose={close} title={placeName(shown)}>
        <p className="ficha__lock">
          <IconLock aria-hidden="true" />
          Ainda não existe nenhuma peça para este espaço.
        </p>
      </BottomSheet>
    );
  const item = chosen ?? fits[0]!;
  const s = status(item);
  return (
    <BottomSheet
      open={place !== null}
      onClose={close}
      dismissible={!use.busy}
      title={placeName(shown)}
      actions={
        <>
          <ItemAction
            item={item}
            status={s}
            use={use}
            onUsed={() => {
              close();
              onUsed();
            }}
          />
          <div className="chosen" data-status={s.kind}>
            <h3 className="ficha__name">{item.name}</h3>
            <ItemTag item={item} />
            <p>{shortEffect(item, game.state)}</p>
          </div>
        </>
      }
    >
      <ul className="rack" aria-label={`Peças para ${placeName(shown).toLowerCase()}`}>
        {fits.map((i) => {
          const st = status(i);
          return (
            <li key={i.id}>
              <button type="button" className="rack__item" data-item={i.id} data-status={st.kind} aria-pressed={i === item} onClick={() => setChosen(i)}>
                <ItemArt item={i} owned={st.kind === "em-uso" || st.kind === "guardado"} />
                <span className="rack__name">{i.name}</span>
                <span className="visually-hidden">, </span>
                <span className="rack__tag">
                  {st.kind === "em-uso" ? <IconCheck aria-hidden="true" /> : RANK[st.kind] === 3 ? <IconLock aria-hidden="true" /> : null}
                  {tag(i, st)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="ficha ficha--short" data-status={s.kind}>
        <ItemDetails item={item} status={s} game={game} today={today} />
      </div>
    </BottomSheet>
  );
}
