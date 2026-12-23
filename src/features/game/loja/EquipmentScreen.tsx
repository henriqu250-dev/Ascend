// Equipamento (#/jogo/equipamento): o herói no centro, os espaços em volta, os atributos que o equipamento dá e o companheiro.
import { useState, type ReactNode } from "react";
import { gameHref } from "../../../app/router.ts";
import { settingsStore } from "../../../app/state.ts";
import { gearOf, gearTotals, itemById, ITEMS, owns, slotOf, wornOn, type Slot } from "../../../domain/game/itens.ts";
import { GAME } from "../../../domain/game/rules.ts";
import { IconAdd, IconArmor, IconBackpack, IconBoots, IconGem, IconPaw, IconShieldPlain, IconStore, IconSword } from "../../../ui/icons.ts";
import { Alcova } from "./Alcova.tsx";
import { fullName } from "./ItemSheet.tsx";
import { gameArt, GameShell, ItemArt } from "./Shell.tsx";
import { placeName, SlotSheet, type Place } from "./SlotSheet.tsx";

const LEFT: readonly Slot[] = ["chapeu", "armadura", "botas"];
const RIGHT: readonly Slot[] = ["arma", "escudo", "acessorio"];

function IconHat() {
  return (
    <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2.5 17.5c2.6-1.6 5.8-2.4 9.5-2.4s6.9.8 9.5 2.4c-2.6 1.5-5.8 2.2-9.5 2.2s-6.9-.7-9.5-2.2Z" />
      <path d="M6.5 15.6V11c0-3.6 2.4-6 5.5-6s5.5 2.4 5.5 6v4.6" />
    </svg>
  );
}
const GLYPH: Record<Slot, ReactNode> = { chapeu: <IconHat />, armadura: <IconArmor />, botas: <IconBoots />, arma: <IconSword />, escudo: <IconShieldPlain />, acessorio: <IconGem /> };

export function EquipmentScreen() {
  const [open, setOpen] = useState<Place | null>(null);
  /** O último lugar trocado, para ele brilhar uma vez. */
  const [changed, setChanged] = useState<{ place: Place; n: number } | null>(null);
  return (
    <GameShell
      title="Equipamento"
      place="equipamento"
      back={{ href: gameHref("onda"), label: "Jogo" }}
      aside={
        <a className="loja-link" href={gameHref("inventario")} aria-label="Inventário">
          <IconBackpack aria-hidden="true" />
        </a>
      }
    >
      {(game, today, reload) => {
        const { state, record } = game;
        const worn = wornOn(gearOf(record).changes, today);
        const total = gearTotals(state, worn);
        const training = gearTotals(state, worn, { ...worn, arma: null }).forca;
        const companion = record.companion ? itemById(record.companion) : null;
        const slot = (s: Slot) => {
          const item = worn[s] ? itemById(worn[s]) : null;
          const spare = !item && ITEMS.some((i) => slotOf(i) === s && owns(record, i));
          return (
            <li key={s}>
              <button type="button" className="slot" data-slot={s} data-filled={item !== null} data-spare={spare} aria-label={`${placeName(s)}: ${item ? fullName(item, state) : "vazio"}`} onClick={() => setOpen(s)}>
                <span className="slot__tile" key={changed?.place === s ? changed.n : 0} data-changed={changed?.place === s ? "" : undefined}>
                  {item ? <ItemArt item={item} /> : <span className="slot__glyph">{GLYPH[s]}</span>}
                  {spare ? (
                    <span className="slot__plus">
                      <IconAdd aria-hidden="true" />
                    </span>
                  ) : null}
                </span>
                <span className="slot__name">{placeName(s)}</span>
              </button>
            </li>
          );
        };
        return (
          <>
            <section className="alcova" aria-label="Em uso">
              <Alcova />
              <p className="alcova__who">
                <strong>{settingsStore.get()?.displayName || "Herói"}</strong>
                <span>Nível {state.level}</span>
              </p>
              <ul className="alcova__slots" aria-label="Espaços da esquerda">
                {LEFT.map(slot)}
              </ul>
              <div className="alcova__hero">
                <img src={gameArt("game/combate/heroi-frente.png")} alt="" />
              </div>
              <ul className="alcova__slots" aria-label="Espaços da direita">
                {RIGHT.map(slot)}
              </ul>
            </section>

            <section className="totals" aria-label="Atributos do equipamento">
              <div className="total" data-kind="forca">
                <IconSword aria-hidden="true" />
                <p className="total__value" key={total.forca}>
                  {total.forca}
                </p>
                <p className="total__name">Força de combate</p>
                <p className="total__from">{worn.arma === "espada" ? `${training} dos treinos, ${state.sword.points} da espada` : `${training} dos treinos, sem espada`}</p>
              </div>
              <div className="total" data-kind="perda">
                <IconShieldPlain aria-hidden="true" />
                <p className="total__value" key={total.lossCap}>
                  {total.lossCap}
                </p>
                <p className="total__name">Perda máxima no dia</p>
                <p className="total__from">{total.lossCap < GAME.dayLossCap ? `XP e vida, a armadura segura ${GAME.dayLossCap - total.lossCap}` : worn.armadura === "armadura" ? "XP e vida, a armadura ainda não segura nada" : "XP e vida, sem armadura"}</p>
              </div>
            </section>

            <section className="nook" aria-labelledby="nook-title">
              <div className="nook__rug" data-changed={changed?.place === "companheiro" ? "" : undefined} key={changed?.place === "companheiro" ? changed.n : 0}>
                {companion ? <ItemArt item={companion} /> : <IconPaw aria-hidden="true" />}
              </div>
              <div className="nook__text">
                <h2 id="nook-title">Companheiro</h2>
                <p>{companion ? companion.name : record.pets.length > 0 ? "Todos descansando" : "Ninguém com você ainda"}</p>
                {record.pets.length > 0 ? (
                  <button type="button" className="nook__go" onClick={() => setOpen("companheiro")}>
                    {companion ? "Trocar" : "Escolher"}
                  </button>
                ) : (
                  <a className="nook__go" href={gameHref("loja")}>
                    <IconStore aria-hidden="true" />
                    Ir à Lojinha
                  </a>
                )}
              </div>
            </section>
            <SlotSheet place={open} game={game} today={today} onClose={() => setOpen(null)} onChanged={reload} onUsed={() => open && setChanged({ place: open, n: (changed?.n ?? 0) + 1 })} />
          </>
        );
      }}
    </GameShell>
  );
}
