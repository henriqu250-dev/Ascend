// O que Lojinha, Inventário, Equipamento e Moedas têm em comum: cabeçalho, carregamento, erro e a figura do item.
import { useEffect, type ReactNode } from "react";
import { embeddedText } from "../../../app/embedded.ts";
import type { Item } from "../../../domain/game/itens.ts";
import { isPetId } from "../../../domain/game/pets.ts";
import type { DayKey } from "../../../domain/time/dates.ts";
import { Button, LoadingRegion, ScreenHeader, Skeleton, Surface } from "../../../ui/index.ts";
import type { LoadedGame } from "../load.ts";
import { useGame } from "../useGame.ts";
import "./Loja.css";

interface ShellProps {
  title: string;
  back: { href: string; label: string };
  children: (game: LoadedGame, today: DayKey, reload: () => void) => ReactNode;
}

export function GameShell({ title, back, children }: ShellProps) {
  const { loaded, today, reload } = useGame();
  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.querySelector<HTMLElement>("[data-screen-title]")?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="screen-stack loja">
      <ScreenHeader title={title} back={back} />
      {loaded.status === "ready" ? (
        children(loaded.game, today, reload)
      ) : loaded.status === "error" ? (
        <Surface>
          <p role="alert">Não foi possível carregar agora. Seus dados continuam guardados.</p>
          <Button variant="secondary" onClick={reload}>
            Tentar de novo
          </Button>
        </Surface>
      ) : (
        <LoadingRegion label="Carregando">
          <Skeleton shape="block" />
          <Skeleton shape="block" height="16rem" />
        </LoadingRegion>
      )}
    </div>
  );
}

/** O desenho oficial, sem alteração; quem não tem desenho mostra só a moldura vazia. */
export function ItemArt({ item }: { item: Item }) {
  if (!item.drawn) return <span className="item-art item-art--none" aria-hidden="true" />;
  const pet = isPetId(item.id);
  const file = pet ? `game/pets/${item.id}.png` : `game/equipamentos/${item.id}.png`;
  return (
    <span className="item-art" data-kind={pet ? "pet" : "peca"} aria-hidden="true">
      <img src={embeddedText(file) ?? new URL(file, document.baseURI).href} alt="" />
    </span>
  );
}
