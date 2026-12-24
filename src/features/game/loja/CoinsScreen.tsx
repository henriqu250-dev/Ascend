// Moedas (#/jogo/moedas): o saldo e o extrato, de onde vieram e onde foram gastas.
import { useMemo, useState } from "react";
import { gameHref } from "../../../app/router.ts";
import { coinEntries, type CoinEntry } from "../../../domain/game/moedas.ts";
import { GAME } from "../../../domain/game/rules.ts";
import { relativeDayLabel, type DayKey } from "../../../domain/time/dates.ts";
import { Button, Chip, EmptyState, GroupedList, ListRow, Section } from "../../../ui/index.ts";
import { IconHistory } from "../../../ui/icons.ts";
import type { LoadedGame } from "../load.ts";
import { Balance, Coin, GameShell } from "./Shell.tsx";
import { coins } from "./uso.ts";

const PAGE = 20;
const FROM: Record<CoinEntry["from"], string> = { nivel: "Nível", chefe: "Chefe", missao: "Missão da vila", compra: "Loja do mercador" };
type Filter = "tudo" | "ganhos" | "gastos";
const FILTERS: readonly (readonly [Filter, string])[] = [["tudo", "Tudo"], ["ganhos", "Ganhos"], ["gastos", "Gastos"]];

export function CoinsScreen() {
  return (
    <GameShell title="Moedas" place="moedas" back={{ href: gameHref("loja"), label: "Loja" }}>
      {(game, today) => <Statement game={game} today={today} />}
    </GameShell>
  );
}

function Statement({ game, today }: { game: LoadedGame; today: DayKey }) {
  const [filter, setFilter] = useState<Filter>("tudo");
  const [shown, setShown] = useState(PAGE);
  const all = useMemo(() => coinEntries(game.state.days, game.missions, game.record), [game]);
  const sum = (sign: 1 | -1) => all.reduce((n, e) => (Math.sign(e.amount) === sign ? n + Math.abs(e.amount) : n), 0);
  const list = all.filter((e) => filter === "tudo" || e.amount > 0 === (filter === "ganhos"));
  return (
    <>
      <p className="purse">
        <Coin />
        <Balance value={game.coins} />
      </p>
      <p className="loja__hint">
        Ganhou {coins(sum(1))} e gastou {coins(sum(-1))}.{game.coins < 0 ? " Uma atividade desfeita tirou moedas que já tinham sido gastas. As próximas cobrem a diferença." : ""}
      </p>
      <Section title="Extrato" id="extrato">
        <div className="loja__filters" role="group" aria-label="Mostrar">
          {FILTERS.map(([value, label]) => (
            <Chip
              key={value}
              pressed={filter === value}
              onClick={() => {
                setFilter(value);
                setShown(PAGE);
              }}
            >
              {label}
            </Chip>
          ))}
        </div>
        {list.length === 0 ? (
          <EmptyState icon={<IconHistory />} title={filter === "gastos" ? "Nada gasto ainda" : "Nenhuma moeda ainda"}>
            Cada nível vale {coins(GAME.coinsPerLevel)}, cada chefe vale {GAME.bossCoins}, e algumas missões da vila também pagam.
          </EmptyState>
        ) : (
          <GroupedList label="Movimentações">
            {list.slice(0, shown).map((e) => (
              <ListRow key={e.key} title={e.title} detail={`${relativeDayLabel(e.day, today)}, ${FROM[e.from]}`} trailing={`${e.amount > 0 ? "+" : "−"}${Math.abs(e.amount)}`} />
            ))}
          </GroupedList>
        )}
        {list.length > shown ? (
          <Button variant="secondary" fullWidth onClick={() => setShown(shown + PAGE)}>
            Mostrar mais
          </Button>
        ) : null}
      </Section>
    </>
  );
}
