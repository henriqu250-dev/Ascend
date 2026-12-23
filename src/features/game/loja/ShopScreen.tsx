// Lojinha (#/jogo/loja): o saldo, o que está à venda e o que ainda não está.
import { useState } from "react";
import { gameHref } from "../../../app/router.ts";
import { ITEMS, statusOf, type Item } from "../../../domain/game/itens.ts";
import type { DayKey } from "../../../domain/time/dates.ts";
import { GroupedList, ListRow, Section } from "../../../ui/index.ts";
import type { LoadedGame } from "../load.ts";
import { fullName, ItemSheet, statusText } from "./ItemSheet.tsx";
import { GameShell, ItemArt } from "./Shell.tsx";

export function Balance({ value }: { value: number }) {
  return (
    <p className="loja__balance">
      <strong>{value}</strong> {Math.abs(value) === 1 ? "moeda" : "moedas"}
    </p>
  );
}

export function ItemGrid({ label, items, game, today, onPick, quantity = false }: { label: string; items: readonly Item[]; game: LoadedGame; today: DayKey; onPick: (i: Item) => void; quantity?: boolean }) {
  return (
    <ul className="item-grid" aria-label={label}>
      {items.map((item) => {
        const status = statusOf(item, game.record, game.coins, today);
        return (
          <li key={item.id}>
            <button type="button" className="item-card" data-item={item.id} data-status={status.kind} onClick={() => onPick(item)}>
              <ItemArt item={item} />
              <span className="item-card__name">{fullName(item, game.state)}</span>
              <span className="item-card__status">{statusText(item, status)}</span>
              {quantity ? <span className="item-card__count">Quantidade: 1</span> : null}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function ShopScreen() {
  const [picked, setPicked] = useState<Item | null>(null);
  return (
    <GameShell title="Lojinha" back={{ href: gameHref("onda"), label: "Jogo" }}>
      {(game, today, reload) => {
        const soon = (i: Item) => ["sem-preco", "sem-desenho"].includes(statusOf(i, game.record, game.coins, today).kind);
        const listed = ITEMS.filter((i) => !i.starting && !soon(i));
        return (
          <>
            <Balance value={game.coins} />
            <Section title="À venda" id="a-venda">
              <ItemGrid label="À venda" items={listed} game={game} today={today} onPick={setPicked} />
            </Section>
            <GroupedList label="Atalhos">
              <ListRow title="Inventário" detail="Tudo o que é seu" href={gameHref("inventario")} />
              <ListRow title="Moedas" detail="De onde vieram e onde foram gastas" href={gameHref("moedas")} />
            </GroupedList>
            <Section title="Em breve" id="em-breve" description="Ainda não dá para comprar: falta o preço ou o desenho.">
              <ItemGrid label="Em breve" items={ITEMS.filter(soon)} game={game} today={today} onPick={setPicked} />
            </Section>
            <ItemSheet item={picked} game={game} today={today} onClose={() => setPicked(null)} onChanged={reload} />
          </>
        );
      }}
    </GameShell>
  );
}
