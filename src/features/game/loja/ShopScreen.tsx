// Lojinha (#/jogo/loja): a cabana do mercador, com o saldo no balcão, e a mercadoria nas prateleiras embaixo.
import { useRef, useState } from "react";
import { gameHref } from "../../../app/router.ts";
import { settingsStore } from "../../../app/state.ts";
import { CATEGORY_NAMES, ITEMS, statusOf, type Item } from "../../../domain/game/itens.ts";
import type { DayKey } from "../../../domain/time/dates.ts";
import { IconBackpack, IconChevron, IconLock } from "../../../ui/icons.ts";
import type { LoadedGame } from "../load.ts";
import { Cabana } from "./Cabana.tsx";
import { ItemSheet, statusText } from "./ItemSheet.tsx";
import { CHAT, greeting, sayBought, sayMissing, saySoon } from "./mercador.ts";
import { BackLink, Balance, Coin, gameArt, GameShell, ItemArt } from "./Shell.tsx";

export function ShopScreen() {
  const [picked, setPicked] = useState<Item | null>(null);
  const [line, setLine] = useState<string | null>(null);
  const chat = useRef(0);
  const talk = () => setLine(CHAT[chat.current++ % CHAT.length]!);

  const pick = (item: Item, game: LoadedGame, today: DayKey) => {
    const status = statusOf(item, game.record, game.coins, today);
    if (status.kind === "sem-moedas") setLine(sayMissing(item.name, status.missing));
    else if (status.kind === "sem-preco" || status.kind === "sem-desenho") setLine(saySoon(item.drawn));
    setPicked(item);
  };

  return (
    <GameShell
      title="Lojinha"
      place="loja"
      back={{ href: gameHref("onda"), label: "Jogo" }}
      header={(game) => (
        <header className="cabana">
          <div className="cabana__scene">
            <Cabana merchant={gameArt("game/loja/mercador.png")} />
          </div>
          <BackLink href={gameHref("onda")} label="Jogo" />
          <a className="loja-link cabana__bag" href={gameHref("inventario")}>
            <IconBackpack aria-hidden="true" />
            Inventário
          </a>
          <h1 className="cabana__sign" tabIndex={-1} data-screen-title="">
            Lojinha
          </h1>
          <button type="button" className="cabana__touch" aria-label="Falar com o mercador" onClick={talk} />
          {game ? (
            <>
              <p className="cabana__speech" key={line} role="status">
                <span className="visually-hidden">Mercador: </span>
                {line ?? greeting(new Date().getHours(), settingsStore.get()?.displayName ?? "", game.coins)}
              </p>
              <a className="cabana__purse" href={gameHref("moedas")}>
                <Coin />
                <Balance value={game.coins} />
                <span className="cabana__purse-more">
                  Extrato
                  <IconChevron aria-hidden="true" />
                </span>
              </a>
            </>
          ) : null}
        </header>
      )}
    >
      {(game, today, reload) => {
        const status = (i: Item) => statusOf(i, game.record, game.coins, today);
        const soon = (i: Item) => ["sem-preco", "sem-desenho"].includes(status(i).kind);
        return (
          <>
            <section className="stall" aria-labelledby="stall-title">
              <h2 id="stall-title" className="stall__title">
                À venda
              </h2>
              <ul className="wares" aria-label="À venda">
                {ITEMS.filter((i) => !i.starting && !soon(i)).map((item) => {
                  const s = status(item);
                  const owned = s.kind === "em-uso" || s.kind === "guardado";
                  return (
                    <li key={item.id}>
                      <button type="button" className="ware" data-item={item.id} data-status={s.kind} onClick={() => pick(item, game, today)}>
                        <span className="ware__stand">
                          <ItemArt item={item} />
                        </span>
                        <span className="ware__name">{item.name}</span>
                        <span className="ware__kind">{CATEGORY_NAMES[item.category]}</span>
                        <span className="ware__price">
                          {owned ? null : <Coin />}
                          {statusText(item, s)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </section>
            <section className="stall stall--soon" aria-labelledby="soon-title">
              <h2 id="soon-title" className="stall__title">
                Encomendas
              </h2>
              <p className="stall__note">O mercador já pediu, mas ainda não dá para comprar.</p>
              <ul className="orders" aria-label="Encomendas">
                {ITEMS.filter(soon).map((item) => (
                  <li key={item.id}>
                    <button type="button" className="order" data-item={item.id} onClick={() => pick(item, game, today)}>
                      <ItemArt item={item} />
                      <span className="order__name">{item.name}</span>
                      <span className="order__why">
                        <IconLock aria-hidden="true" />
                        {statusText(item, status(item))}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
            <ItemSheet item={picked} game={game} today={today} onClose={() => setPicked(null)} onChanged={reload} onBought={(i) => setLine(sayBought(i.name))} />
          </>
        );
      }}
    </GameShell>
  );
}
