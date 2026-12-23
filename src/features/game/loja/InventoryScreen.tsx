// Inventário (#/jogo/inventario): tudo o que é do herói, por categoria.
import { useState } from "react";
import { gameHref } from "../../../app/router.ts";
import { CATEGORY_NAMES, ITEMS, owns, type Category, type Item } from "../../../domain/game/itens.ts";
import { GroupedList, ListRow, Section } from "../../../ui/index.ts";
import { ItemSheet } from "./ItemSheet.tsx";
import { GameShell } from "./Shell.tsx";
import { ItemGrid } from "./ShopScreen.tsx";

const ORDER: readonly Category[] = ["arma", "armadura", "acessorio", "pocao", "companheiro"];
const PLURAL: Record<Category, string> = { arma: "Armas", armadura: "Armaduras", acessorio: "Acessórios", pocao: "Poções", companheiro: "Companheiros" };

export function InventoryScreen() {
  const [picked, setPicked] = useState<Item | null>(null);
  return (
    <GameShell title="Inventário" back={{ href: gameHref("equipamento"), label: "Equipamento" }}>
      {(game, today, reload) => {
        const mine = ITEMS.filter((i) => owns(game.record, i));
        const empty = ORDER.filter((c) => !mine.some((i) => i.category === c));
        return (
          <>
            {ORDER.filter((c) => !empty.includes(c)).map((c) => (
              <Section key={c} title={PLURAL[c]} id={`inventario-${c}`}>
                <ItemGrid label={CATEGORY_NAMES[c]} items={mine.filter((i) => i.category === c)} game={game} today={today} onPick={setPicked} quantity />
              </Section>
            ))}
            {empty.length > 0 ? <p className="loja__hint">Você ainda não tem {empty.map((c) => PLURAL[c].toLowerCase()).join(", ").replace(/, ([^,]*)$/, " nem $1")}.</p> : null}
            <GroupedList label="Atalhos">
              <ListRow title="Lojinha" detail="Companheiros à venda" href={gameHref("loja")} />
            </GroupedList>
            <ItemSheet item={picked} game={game} today={today} onClose={() => setPicked(null)} onChanged={reload} />
          </>
        );
      }}
    </GameShell>
  );
}
