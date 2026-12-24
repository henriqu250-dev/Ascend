// Inventário (#/jogo/inventario): a mochila do herói, com uma aba por categoria e a ficha de cada item.
import { useState, type ReactNode } from "react";
import { gameHref } from "../../../app/router.ts";
import { cameFrom, leaveOnClick } from "../../../app/trail.ts";
import { CATEGORY_NAMES, ITEMS, owns, statusOf, type Category, type Item } from "../../../domain/game/itens.ts";
import { IconAll, IconArmor, IconCheck, IconBoots, IconPaw, IconStore, IconSword } from "../../../ui/icons.ts";
import { ItemSheet, RarityTag, statusText } from "./ItemSheet.tsx";
import { IconHat } from "./IconHat.tsx";
import { GameShell, ItemArt } from "./Shell.tsx";

type Tab = "tudo" | Category;
const TABS: readonly (readonly [Tab, string, ReactNode])[] = [
  ["tudo", "Tudo", <IconAll />],
  ["arma", "Armas", <IconSword />],
  ["elmo", "Elmos", <IconHat />],
  ["armadura", "Armaduras", <IconArmor />],
  ["botas", "Botas", <IconBoots />],
  ["companheiro", "Companheiros", <IconPaw />],
];
const ORDER: Record<Category, number> = { arma: 0, elmo: 1, armadura: 2, botas: 3, companheiro: 4 };
/** A mochila mostra pelo menos estes lugares, ocupados ou não. */
const PLACES = 6;

export function InventoryScreen() {
  const [picked, setPicked] = useState<Item | null>(null);
  const [tab, setTab] = useState<Tab>("tudo");
  // quem veio da loja volta para ela
  const [fromShop] = useState(() => cameFrom() === gameHref("loja"));
  return (
    <GameShell
      title="Inventário"
      place="inventario"
      back={fromShop ? { href: gameHref("loja"), label: "Loja" } : { href: gameHref("equipamento"), label: "Equipamento" }}
      aside={
        <a className="loja-link" href={gameHref("loja")} onClick={fromShop ? leaveOnClick(gameHref("loja")) : undefined} aria-label="Loja do mercador">
          <IconStore aria-hidden="true" />
        </a>
      }
    >
      {(game, today, reload) => {
        const mine = ITEMS.filter((i) => owns(game.record, i)).sort((a, b) => ORDER[a.category] - ORDER[b.category]);
        const count = (t: Tab) => (t === "tudo" ? mine.length : mine.filter((i) => i.category === t).length);
        const list = tab === "tudo" ? mine : mine.filter((i) => i.category === tab);
        const name = TABS.find(([t]) => t === tab)![1];
        const free = Math.max(PLACES, list.length + (list.length % 2)) - list.length;
        return (
          <>
            <div className="bag">
              <div className="bag__tabs" role="group" aria-label="Categorias">
                {TABS.map(([t, label, icon]) => (
                  <button key={t} type="button" className="bag__tab" aria-pressed={tab === t} aria-label={`${label}, ${count(t)}`} data-empty={count(t) === 0} onClick={() => setTab(t)}>
                    {icon}
                  </button>
                ))}
              </div>
              <section className="bag__body" aria-labelledby="bag-title">
                <h2 id="bag-title" className="bag__title">
                  {name}
                  <span>{list.length === 1 ? "1 item" : `${list.length} itens`}</span>
                </h2>
                <ul className="bag__items" aria-label={name}>
                  {list.map((item) => {
                    const status = statusOf(item, game.record, game.coins, today);
                    return (
                      <li key={item.id}>
                        <button type="button" className="goods" data-item={item.id} data-status={status.kind} onClick={() => setPicked(item)}>
                          <span className="goods__stand">
                            <ItemArt item={item} owned />
                            <RarityTag item={item} />
                          </span>
                          <span className="goods__name">{item.name}</span>
                          <span className="goods__kind">{CATEGORY_NAMES[item.category]}</span>
                          <span className="goods__state">
                            {status.kind === "em-uso" ? <IconCheck aria-hidden="true" /> : null}
                            {statusText(item, status)}
                          </span>
                          <span className="goods__count" aria-label="Quantidade: 1">
                            ×1
                          </span>
                        </button>
                      </li>
                    );
                  })}
                  {Array.from({ length: free }, (_, i) => (
                    <li key={`vazio-${i}`} className="bag__free" aria-hidden="true" />
                  ))}
                </ul>
                {list.length === 0 ? <p className="bag__none">Nada aqui ainda. O que você conseguir de {name.toLowerCase()} fica guardado neste bolso.</p> : null}
              </section>
            </div>
            <ItemSheet item={picked} game={game} today={today} onClose={() => setPicked(null)} onChanged={reload} />
          </>
        );
      }}
    </GameShell>
  );
}
