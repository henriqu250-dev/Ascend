// A ficha de um item: a figura iluminada, a descrição, o que ele faz (com o antes e o depois) e a única ação possível agora.
import { useState, type ReactNode } from "react";
import type { GameState } from "../../../domain/game/engine.ts";
import { CATEGORY_NAMES, gearOf, gearTotals, slotOf, statusOf, wornOn, type Item, type ItemStatus } from "../../../domain/game/itens.ts";
import { RARITY_NAMES } from "../../../domain/game/precos.ts";
import { GAME, lossCap, MATERIAL_NAMES } from "../../../domain/game/rules.ts";
import { plural } from "../../../domain/shared/format.ts";
import type { DayKey } from "../../../domain/time/dates.ts";
import { BottomSheet, Button, ProgressLine } from "../../../ui/index.ts";
import { IconLock } from "../../../ui/icons.ts";
import type { LoadedGame } from "../load.ts";
import { Balance, Coin, ItemArt } from "./Shell.tsx";
import { coins, useItemUse, type ItemUse } from "./uso.ts";

/** A raridade, só quando está definida. O que é do herói desde o começo diz "Inicial", que não é raridade e não tem cor de uma. */
export function ItemTag({ item }: { item: Item }) {
  if (item.starting) return <span className="inicial">Inicial</span>;
  return item.rarity ? (
    <span className="rarity" data-rarity={item.rarity}>
      {RARITY_NAMES[item.rarity]}
    </span>
  ) : null;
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
    case "sem-preco":
      return "Preço a definir";
    default:
      return "A caminho";
  }
}

/** Quanto os recordes e as ondas limpas já renderam e o que falta para o próximo material. */
function growth(item: Item, state: GameState): { text: string; value: number } | null {
  // a barra é da Espada de Treino e da Túnica, que dão nome aos materiais; nas outras valem os mesmos pontos, já ditos na lista
  if (!item.starting || item.set) return null;
  const e = item.category === "arma" ? state.sword : state.armor;
  if (e.nextAt === null || e.nextMaterial === null) return { text: "Material mais alto alcançado", value: 1 };
  const next = MATERIAL_NAMES[e.nextMaterial];
  if (item.category === "arma") return { text: `${e.points} de ${e.nextAt} pontos de recorde para ${next}`, value: e.points / e.nextAt };
  const need = e.nextAt * GAME.cleanWavesPerArmor;
  return { text: `Faltam ${plural(need - state.cleanWaves, "onda limpa", "ondas limpas")} para ${next}`, value: state.cleanWaves / need };
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div>
      <dt>{name}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** "3 → 15", com o sentido da mudança dito também para quem não vê a cor. */
function Change({ from, to, lowerIsBetter = false }: { from: number; to: number; lowerIsBetter?: boolean }) {
  if (from === to) return <>{to}, sem mudança</>;
  const good = to > from !== lowerIsBetter;
  return (
    <span className="change" data-good={good}>
      {from} <span aria-label="passa para">→</span> <b>{to}</b>
    </span>
  );
}

/** O efeito numa linha só, para a peça escolhida ao lado do botão. */
export function shortEffect(item: Item, state: GameState): string {
  if (item.category === "companheiro") return "Só companhia, não muda o combate";
  if (item.category === "arma") return `Força de combate +${state.sword.points}, dos seus recordes`;
  if (item.category === "armadura") return state.armor.points > 0 ? `Segura ${GAME.dayLossCap - lossCap(state.armor.points)} da perda num dia ruim` : "Ainda não protege: cresce com as ondas limpas";
  return "Ainda sem atributo definido";
}

/** Descrição, atributos e efeito. */
export function ItemDetails({ item, status, game, today }: { item: Item; status: ItemStatus; game: LoadedGame; today: DayKey }) {
  const { state } = game;
  const pet = item.category === "companheiro";
  const grow = growth(item, state);
  const now = wornOn(gearOf(game.record).changes, today);
  const slot = slotOf(item);
  const owned = status.kind === "em-uso" || status.kind === "guardado";
  const next = slot && owned && (slot === "arma" || slot === "armadura") ? { ...now, [slot]: status.kind === "em-uso" ? null : item.id } : null;
  const [a, b] = next ? [gearTotals(state, now), gearTotals(state, now, next)] : [null, null];
  const locked = status.kind === "sem-preco" || status.kind === "sem-desenho";
  return (
    <div className="ficha__text">
      <p>{item.about}</p>
      <dl className="facts">
        {item.category === "arma" ? <Fact name="Força de combate">+{state.sword.points}, dos seus recordes</Fact> : null}
        {item.category === "elmo" || item.category === "botas" ? <Fact name="Efeito">Ainda sem atributo definido</Fact> : null}
        {item.category === "armadura" ? <Fact name="Perda num dia ruim">{state.armor.points > 0 ? `até ${gearTotals(state, now, { ...now, armadura: "armadura" }).lossCap}, em vez de ${GAME.dayLossCap}` : `até ${GAME.dayLossCap}, ainda não protege`}</Fact> : null}
        {pet ? <Fact name="Efeito">Só companhia, não muda o combate</Fact> : null}
        {a && b ? (
          item.category === "arma" ? (
            <Fact name={status.kind === "em-uso" ? "Se desequipar" : "Se equipar"}>
              <Change from={a.forca} to={b.forca} />
            </Fact>
          ) : (
            <Fact name={status.kind === "em-uso" ? "Se desequipar" : "Se equipar"}>
              <Change from={a.lossCap} to={b.lossCap} lowerIsBetter />
            </Fact>
          )
        ) : null}
        {status.kind === "a-venda" ? (
          <Fact name="Seu saldo">
            <span className="change">
              {game.coins} <span aria-label="passa para">→</span> <b>{coins(game.coins - item.price!)}</b>
            </span>
          </Fact>
        ) : null}
        {status.kind === "sem-moedas" ? <Fact name="Seu saldo">{coins(game.coins)}</Fact> : null}
      </dl>
      {grow ? (
        <div className="grow">
          <ProgressLine value={grow.value} label={`${item.name}: ${grow.text}`} />
          <p>{grow.text}</p>
        </div>
      ) : null}
      {locked ? (
        <p className="ficha__lock">
          <IconLock aria-hidden="true" />
          {status.kind === "sem-desenho" ? "O desenho ainda não chegou. Vai para a venda quando chegar." : "Bloqueado: o preço ainda não foi definido."}
        </p>
      ) : null}
    </div>
  );
}

/** O botão que cabe agora; null quando não há nada a fazer. */
export function ItemAction({ item, status, use, onBought, onUsed }: { item: Item; status: ItemStatus; use: ItemUse; onBought?: () => void; onUsed: () => void }) {
  const pet = item.category === "companheiro";
  const swap = async (on: boolean) => {
    if (await use.use(item, on)) onUsed();
  };
  if (status.kind === "a-venda" && onBought)
    return (
      <Button variant="primary" loading={use.busy} onClick={() => void use.buy(item).then((ok) => ok && onBought())}>
        Comprar por {coins(item.price!)}
      </Button>
    );
  if (status.kind === "sem-moedas" && onBought)
    return (
      <Button variant="primary" disabled>
        Faltam {coins(status.missing)}
      </Button>
    );
  if (status.kind === "em-uso")
    return (
      <Button variant="secondary" loading={use.busy} onClick={() => void swap(false)}>
        {pet ? "Deixar descansando" : "Desequipar"}
      </Button>
    );
  if (status.kind === "guardado" && (pet || slotOf(item)))
    return (
      <Button variant="primary" loading={use.busy} onClick={() => void swap(true)}>
        {pet ? "Levar comigo" : "Equipar"}
      </Button>
    );
  return null;
}

interface Props {
  item: Item | null;
  game: LoadedGame;
  today: DayKey;
  onClose: () => void;
  onChanged: () => void;
  onBought?: (item: Item) => void;
}

export function ItemSheet({ item, game, today, onClose, onChanged, onBought }: Props) {
  const use = useItemUse(onChanged);
  const [last, setLast] = useState<Item | null>(null);
  const [won, setWon] = useState(false);
  if (item && item !== last) {
    setLast(item);
    setWon(false);
  }
  const shown = item ?? last; // continua desenhado enquanto a ficha fecha
  if (!shown) return null;
  const status = statusOf(shown, game.record, game.coins, today);
  const close = () => {
    setLast(null);
    onClose();
  };
  return (
    <BottomSheet
      open={item !== null}
      onClose={close}
      dismissible={!use.busy}
      title={won ? "Compra feita!" : shown.name}
      actions={
        won ? (
          <Button variant="primary" onClick={close}>
            Continuar
          </Button>
        ) : (
          <ItemAction
            item={shown}
            status={status}
            use={use}
            onUsed={close}
            onBought={() => {
              setWon(true);
              onBought?.(shown);
            }}
          />
        )
      }
    >
      <div className="ficha" data-won={won ? "" : undefined} data-status={status.kind}>
        <p className="ficha__kind">{won ? (shown.category === "companheiro" ? `${shown.name} agora anda com você` : `${shown.name}, já em uso`) : `${CATEGORY_NAMES[shown.category]}${status.kind === "em-uso" || status.kind === "guardado" ? `, ${statusText(shown, status).toLowerCase()}` : ""}`}</p>
        <div className="ficha__stand">
          <ItemArt item={shown} owned={status.kind === "em-uso" || status.kind === "guardado"} />
          {won ? null : <ItemTag item={shown} />}
        </div>
        {won ? (
          <p className="ficha__purse" role="status">
            <Coin />
            <Balance value={game.coins} />
          </p>
        ) : (
          <ItemDetails item={shown} status={status} game={game} today={today} />
        )}
      </div>
    </BottomSheet>
  );
}
