// O que Lojinha, Inventário, Equipamento e Moedas têm em comum: barra do topo, carregamento, erro, a figura do item e o saldo.
import { useEffect, useRef, useState, type ReactNode } from "react";
import { leaveOnClick } from "../../../app/trail.ts";
import { embeddedText } from "../../../app/embedded.ts";
import type { Item } from "../../../domain/game/itens.ts";
import type { DayKey } from "../../../domain/time/dates.ts";
import { Button, LoadingRegion, Skeleton, Surface } from "../../../ui/index.ts";
import { IconBack } from "../../../ui/icons.ts";
import type { LoadedGame } from "../load.ts";
import { useGame } from "../useGame.ts";
import { artOf } from "./arte.ts";
import "./Loja.css";

export const gameArt = (file: string): string => embeddedText(file) ?? new URL(file, document.baseURI).href;
export const stillness = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface ShellProps {
  title: string;
  back: { href: string; label: string };
  place: "loja" | "equipamento" | "inventario" | "moedas";
  /** Atalho à direita da barra. */
  aside?: ReactNode;
  /** No lugar da barra (a frente da loja). Recebe null enquanto o jogo carrega. */
  header?: (game: LoadedGame | null) => ReactNode;
  children: (game: LoadedGame, today: DayKey, reload: () => void) => ReactNode;
}

export function GameShell({ title, back, place, aside, header, children }: ShellProps) {
  const { loaded, today, reload } = useGame();
  useEffect(() => {
    window.scrollTo({ top: 0 });
    document.querySelector<HTMLElement>("[data-screen-title]")?.focus({ preventScroll: true });
  }, []);
  return (
    <div className="loja" data-place={place}>
      {header ? (
        header(loaded.status === "ready" ? loaded.game : null)
      ) : (
        <header className="loja-bar">
          <BackLink {...back} />
          <h1 className="loja-bar__title" tabIndex={-1} data-screen-title="">
            {title}
          </h1>
          {aside ?? <span />}
        </header>
      )}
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
          <Skeleton shape="block" height="16rem" />
        </LoadingRegion>
      )}
    </div>
  );
}

export function BackLink({ href, label }: { href: string; label: string }) {
  return (
    <a className="loja-link" href={href} onClick={leaveOnClick(href)}>
      <IconBack aria-hidden="true" />
      <span>{label}</span>
    </a>
  );
}

/** O desenho oficial, sem alteração. Quem ainda não tem desenho é uma caixa fechada. */
export function ItemArt({ item, owned = false }: { item: Item; owned?: boolean }) {
  if (!item.drawn && !owned) {
    return (
      <span className="item-art" data-kind="caixa" aria-hidden="true">
        <Crate />
      </span>
    );
  }
  return (
    <span className="item-art" data-kind={item.category} aria-hidden="true">
      <img src={gameArt(artOf(item))} alt="" />
    </span>
  );
}

function Crate() {
  return (
    <svg viewBox="0 0 64 58" width="72" height="65" stroke="#24120e" strokeWidth="2" strokeLinejoin="round" focusable="false">
      <rect x="4" y="12" width="56" height="42" rx="2" fill="#8a5a33" />
      <path d="M4 26H60M4 40H60" strokeWidth="1.5" />
      <path d="M10 53L54 13" stroke="#24120e" strokeWidth="9" />
      <path d="M10 53L54 13" stroke="#a9713f" strokeWidth="5.6" />
      <path d="M4 12H14V54H4ZM50 12H60V54H50Z" fill="#a9713f" />
      <rect x="4" y="46" width="56" height="8" fill="#a9713f" />
      <rect x="1" y="5" width="62" height="9" rx="2" fill="#b98049" />
      <path d="M4 7.6H60" stroke="#e0ab6c" strokeWidth="1.6" />
    </svg>
  );
}

export function Coin() {
  return (
    <svg className="coin" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <circle cx="10" cy="10" r="8.8" fill="#f2b233" stroke="#6b3d0c" strokeWidth="1.6" />
      <circle cx="10" cy="10" r="5.6" fill="#ffd968" stroke="#c07f1c" strokeWidth="1.2" />
      <path d="M10 7v6" stroke="#a9650f" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

/** O número anda até o valor novo quando o saldo muda. */
export function Balance({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);
  useEffect(() => {
    const start = from.current;
    from.current = value;
    if (start === value || stillness()) return setShown(value);
    let frame = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / 700));
      setShown(Math.round(start + (value - start) * k));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <span className="loja__balance" data-changing={shown !== value ? "" : undefined}>
      <strong>{shown}</strong> {Math.abs(shown) === 1 ? "moeda" : "moedas"}
    </span>
  );
}
