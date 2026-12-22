// Evolução (RPG, Etapa 1): nível geral, os seis atributos com barra e nível, o radar e o histórico por dia. Usa o visual
// do app (sem pixel art). Só mostra; quem calcula é o domínio.
import { useEffect, useMemo, useState } from "react";
import { useAppLocation } from "../../../app/hooks.ts";
import { gameHref, hrefFor } from "../../../app/router.ts";
import { ATTRIBUTE_HINTS, ATTRIBUTE_NAMES, evolutionHistory, type AttributeState, type EvolutionEntry } from "../../../domain/game/attributes.ts";
import { relativeDayLabel, type DayKey } from "../../../domain/time/dates.ts";
import { Button, EmptyState, GroupedList, ListRow, LoadingRegion, ProgressBar, ScreenHeader, Section, Skeleton, Surface } from "../../../ui/index.ts";
import { IconHistory } from "../../../ui/icons.ts";
import type { LoadedGame } from "../load.ts";
import { useGame } from "../useGame.ts";
import { Radar } from "./Radar.tsx";
import "./Evolution.css";

const PAGE = 14;
const FROM_HOUSE = { href: gameHref("casa"), label: "Casa" };
const FROM_HOME = { href: hrefFor("inicio"), label: "Início" };

export function EvolutionScreen() {
  const { loaded, today, reload } = useGame();
  const back = useAppLocation().params.de === "inicio" ? FROM_HOME : FROM_HOUSE;
  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.querySelector<HTMLElement>("[data-screen-title]")?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="screen-stack evolution">
      <ScreenHeader title="Evolução" back={back} />
      {loaded.status === "loading" || loaded.status === "not-started" ? (
        <LoadingRegion label="Carregando a evolução">
          <Skeleton shape="block" />
          <Skeleton shape="block" height="16rem" />
          <Skeleton shape="block" height="16rem" />
        </LoadingRegion>
      ) : loaded.status === "error" ? (
        <Surface>
          <p role="alert">Não foi possível carregar a evolução agora. Seus dados continuam guardados.</p>
          <Button variant="secondary" onClick={reload}>
            Tentar de novo
          </Button>
        </Surface>
      ) : (
        <Content game={loaded.game} attributes={loaded.attributes} today={today} />
      )}
    </div>
  );
}

function Content({ game, attributes, today }: { game: LoadedGame; attributes: readonly AttributeState[]; today: DayKey }) {
  const { state, days } = game;
  const history = useMemo(() => evolutionHistory(days, state.days), [days, state.days]);
  return (
    <>
      <Surface className="evolution__level">
        <h2 className="evolution__level-title">Nível {state.level}</h2>
        <ProgressBar value={state.xp / state.xpMax} label={`Nível geral: ${state.xp} de ${state.xpMax} XP`} />
        <p className="evolution__xp">
          <span>
            {state.xp} de {state.xpMax} XP
          </span>
          <span>faltam {state.xpToNext}</span>
        </p>
      </Surface>
      <Section title="Atributos" id="atributos">
        <div className="evolution__grid">
          <Surface className="evolution__radar">
            <Radar states={attributes} />
          </Surface>
          <ul className="evolution__list">
            {attributes.map((a) => (
              <li key={a.id} className="evolution__attribute" data-attribute={a.id}>
                <p className="evolution__head">
                  <span className="evolution__name">{ATTRIBUTE_NAMES[a.id]}</span>
                  <span className="evolution__number">Nível {a.level}</span>
                </p>
                <ProgressBar value={a.xp / a.xpMax} label={`${ATTRIBUTE_NAMES[a.id]}: ${a.xp} de ${a.xpMax} XP`} />
                <p className="evolution__xp">
                  <span>
                    {a.xp} de {a.xpMax} XP
                  </span>
                  <span>faltam {a.xpMax - a.xp}</span>
                </p>
                <p className="evolution__hint">{ATTRIBUTE_HINTS[a.id]}</p>
              </li>
            ))}
          </ul>
        </div>
      </Section>
      <GroupedList label="Missões">
        <ListRow title="Missões" detail="O que os moradores da vila pediram" href={gameHref("missoes")} />
      </GroupedList>
      <Section title="Histórico" id="historico">
        <History entries={history} today={today} />
      </Section>
    </>
  );
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : "0");

/** As contas do dia: o que ganhou, o que o dia incompleto tirou e o que a queda tirou. */
function sums(e: EvolutionEntry): string {
  const parts = [`Conquistado ${signed(e.xpGained)} XP`];
  if (e.xpLost > 0) parts.push(`Incompletude ${signed(-e.xpLost)} XP`);
  if (e.xpFall !== null) parts.push(`Queda ${signed(-e.xpFall)} XP`);
  return parts.join(" · ");
}

function detail(e: EvolutionEntry): string {
  const parts: string[] = [];
  if (e.to !== e.from) parts.push(`Nível ${e.from} → ${e.to}`);
  for (const a of e.attributes) parts.push(`${ATTRIBUTE_NAMES[a.id]} +${a.xp}${a.to !== a.from ? ` (nível ${a.to})` : ""}`);
  if (e.withdrawn.length > 0) parts.push(`Fora do dia perfeito: ${e.withdrawn.join(", ")}`);
  return parts.join(" · ");
}

function History({ entries, today }: { entries: readonly EvolutionEntry[]; today: DayKey }) {
  const [shown, setShown] = useState(PAGE);
  if (entries.length === 0) {
    return (
      <EmptyState icon={<IconHistory />} title="Nada por aqui ainda">
        Conclua um hábito, uma refeição ou um treino. O que cada dia rendeu aparece aqui.
      </EmptyState>
    );
  }
  return (
    <>
      <GroupedList label="Evolução por dia">
        {entries.slice(0, shown).map((e) => (
          <ListRow
            key={e.dayKey}
            title={relativeDayLabel(e.dayKey, today)}
            trailing={`Saldo ${signed(e.balance)} XP`}
            detail={
              <>
                <span className="evolution__sum">{sums(e)}</span>
                {detail(e)}
              </>
            }
          />
        ))}
      </GroupedList>
      {entries.length > shown ? (
        <Button variant="quiet" size="sm" onClick={() => setShown(shown + PAGE)}>
          Mostrar mais
        </Button>
      ) : null}
    </>
  );
}
