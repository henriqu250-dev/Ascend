// A loja do mercador (#/jogo/loja): abre por cima da luta quando se toca nele, e fecha de volta para ela. Em cima, ele e a
// barraca, da arte oficial, com o saldo; embaixo, a mercadoria por categoria.
import { useRef, useState, type ReactNode } from "react";
import { gameHref } from "../../../app/router.ts";
import { leaveOnClick } from "../../../app/trail.ts";
import { settingsStore } from "../../../app/state.ts";
import { ITEMS, statusOf, type Category, type Item, type ItemStatus } from "../../../domain/game/itens.ts";
import type { DayKey } from "../../../domain/time/dates.ts";
import { IconArmor, IconBackpack, IconBoots, IconChevron, IconClose, IconLock, IconPaw, IconSword } from "../../../ui/icons.ts";
import type { LoadedGame } from "../load.ts";
import { IconHat } from "./IconHat.tsx";
import { ItemSheet, RarityTag, statusText } from "./ItemSheet.tsx";
import { CHAT, greeting, sayBought, sayMissing, saySoon } from "./mercador.ts";
import { Balance, Coin, gameArt, GameShell, ItemArt } from "./Shell.tsx";

const TABS: readonly (readonly [Category, string, ReactNode])[] = [
  ["arma", "Espadas", <IconSword />],
  ["elmo", "Elmos", <IconHat />],
  ["armadura", "Armaduras", <IconArmor />],
  ["botas", "Botas", <IconBoots />],
  ["companheiro", "Companheiros", <IconPaw />],
];
/** Primeiro o que dá para comprar, depois o que já é dele, e por fim o que ainda não está à venda. */
const RANK: Record<ItemStatus["kind"], number> = { "a-venda": 0, "sem-moedas": 0, "em-uso": 1, guardado: 1, "sem-preco": 2, "sem-desenho": 3 };

/** A aba aberta continua a mesma ao fechar e abrir a loja. */
let lastTab: Category = "arma";

export function ShopScreen({ onChanged }: { onChanged: () => void }) {
  const [picked, setPicked] = useState<Item | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const [tab, setTab] = useState<Category>(lastTab);
  const chat = useRef(0);
  const talk = () => setLine(CHAT[chat.current++ % CHAT.length]!);

  const pick = (item: Item, game: LoadedGame, today: DayKey) => {
    const status = statusOf(item, game.record, game.coins, today);
    if (status.kind === "sem-moedas") setLine(sayMissing(item.name, status.missing));
    else if (status.kind === "sem-preco" || status.kind === "sem-desenho") setLine(saySoon(item.drawn));
    setPicked(item);
  };

  return (
    <div className="shop-over">
      <GameShell
        title="Loja do mercador"
        place="loja"
        back={{ href: gameHref("onda"), label: "Jogo" }}
        header={(game) => (
          <header className="front">
            <img className="front__field" src={gameArt("game/combate/campo.png")} alt="" />
            <img className="front__stall" src={gameArt("game/loja/barraca.png")} alt="" />
            <img className="front__merchant" src={gameArt("game/loja/mercador.png")} alt="" />
            <h1 className="front__title" tabIndex={-1} data-screen-title="">
              Loja do mercador
            </h1>
            <a className="loja-link front__close" href={gameHref("onda")} onClick={leaveOnClick(gameHref("onda"))} aria-label="Fechar a loja e voltar à batalha">
              <IconClose aria-hidden="true" />
            </a>
            <button type="button" className="front__touch" aria-label="Falar com o mercador" onClick={talk} />
            {game ? (
              <>
                <p className="front__speech" key={line} role="status">
                  <span className="visually-hidden">Mercador: </span>
                  {line ?? greeting(new Date().getHours(), settingsStore.get()?.displayName ?? "", game.coins)}
                </p>
                <div className="front__counter">
                  <a className="front__purse" href={gameHref("moedas")}>
                    <Coin />
                    <Balance value={game.coins} />
                    <IconChevron aria-label="Extrato" />
                  </a>
                  <a className="loja-link" href={gameHref("inventario")} aria-label="Inventário">
                    <IconBackpack aria-hidden="true" />
                    <span>Inventário</span>
                  </a>
                </div>
              </>
            ) : null}
          </header>
        )}
      >
        {(game, today, reload) => {
          const status = (i: Item) => statusOf(i, game.record, game.coins, today);
          const name = TABS.find(([t]) => t === tab)![1];
          const list = ITEMS.filter((i) => i.category === tab && i.id !== "armadura").sort((a, b) => RANK[status(a).kind] - RANK[status(b).kind]);
          return (
            <section className="stall" aria-labelledby="stall-title">
              <div className="stall__tabs" role="group" aria-label="Categorias">
                {TABS.map(([t, label, icon]) => (
                  <button
                    key={t}
                    type="button"
                    className="stall__tab"
                    aria-pressed={tab === t}
                    aria-label={label}
                    onClick={() => {
                      lastTab = t;
                      setTab(t);
                    }}
                  >
                    {icon}
                  </button>
                ))}
              </div>
              <h2 id="stall-title" className="stall__title">
                {name}
              </h2>
              <ul className="wares" aria-label={name}>
                {list.map((item) => {
                  const s = status(item);
                  const owned = s.kind === "em-uso" || s.kind === "guardado";
                  const locked = s.kind === "sem-preco" || s.kind === "sem-desenho";
                  return (
                    <li key={item.id}>
                      <button type="button" className="ware" data-item={item.id} data-status={s.kind} onClick={() => pick(item, game, today)}>
                        <span className="ware__stand">
                          <ItemArt item={item} owned={owned} />
                          <RarityTag item={item} />
                        </span>
                        <span className="ware__name">{item.name}</span>
                        <span className="ware__price">
                          {owned ? null : locked ? <IconLock aria-hidden="true" /> : <Coin />}
                          {statusText(item, s)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <ItemSheet
                item={picked}
                game={game}
                today={today}
                onClose={() => setPicked(null)}
                onChanged={() => {
                  reload();
                  onChanged();
                }}
                onBought={(i) => setLine(sayBought(i.name))}
              />
            </section>
          );
        }}
      </GameShell>
    </div>
  );
}
