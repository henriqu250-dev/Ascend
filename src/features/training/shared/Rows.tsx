// Linhas de lista do Treino com ações extras (reordenar, ajuda, selecionar), no estilo das listas do app.
import type { ReactNode } from "react";
import { cx } from "../../../ui/index.ts";
import { IconArrowDown, IconArrowUp, IconChevron } from "../../../ui/icons.ts";

interface RowProps {
  title: string;
  detail?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
  href?: string;
  /** Controles à direita, fora da área principal da linha. */
  controls?: ReactNode;
  selected?: boolean;
}

export function TrainingRow({ title, detail, trailing, onClick, href, controls, selected }: RowProps) {
  const body = (
    <>
      <span className="glist__body">
        <span className="glist__head">
          <span className="glist__title">{title}</span>
          {trailing ? <span className="glist__trailing">{trailing}</span> : null}
        </span>
        {detail ? <span className="glist__detail">{detail}</span> : null}
      </span>
      {(onClick || href) && !controls ? <IconChevron className="glist__chevron" aria-hidden="true" /> : null}
    </>
  );
  return (
    <li className={cx("glist__row", "trow", selected && "trow--selected")}>
      {href ? (
        <a className="glist__inner glist__inner--action" href={href}>
          {body}
        </a>
      ) : onClick ? (
        <button type="button" className="glist__inner glist__inner--action" onClick={onClick} aria-pressed={selected}>
          {body}
        </button>
      ) : (
        <div className="glist__inner">{body}</div>
      )}
      {controls ? <span className="trow__controls">{controls}</span> : null}
    </li>
  );
}

/** Botões ↑ ↓ de 48 px (arrastar fica para depois). */
export function MoveButtons({ name, index, count, onMove }: { name: string; index: number; count: number; onMove: (direction: -1 | 1) => void }) {
  return (
    <>
      <button type="button" className="icon-btn trow__move" aria-label={`Subir ${name}`} title="Subir" disabled={index === 0} onClick={() => onMove(-1)}>
        <IconArrowUp aria-hidden="true" />
      </button>
      <button type="button" className="icon-btn trow__move" aria-label={`Descer ${name}`} title="Descer" disabled={index === count - 1} onClick={() => onMove(1)}>
        <IconArrowDown aria-hidden="true" />
      </button>
    </>
  );
}
