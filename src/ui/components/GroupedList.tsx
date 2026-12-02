import type { ReactNode } from "react";
import { cx } from "../cx.ts";
import { IconChevron } from "../icons.ts";
import "./GroupedList.css";

/** Itens relacionados em uma única superfície, separados por divisórias (em vez de um card por item). */
export function GroupedList({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className="glist" aria-label={label}>
      {children}
    </ul>
  );
}

interface ListRowProps {
  title: string;
  detail?: ReactNode;
  icon?: ReactNode;
  trailing?: ReactNode;
  href?: string;
  onClick?: () => void;
  progress?: number;
  progressLabel?: string;
  tone?: "default" | "boss" | "reward";
}

export function ListRow({ title, detail, icon, trailing, href, onClick, progress, progressLabel, tone = "default" }: ListRowProps) {
  const interactive = Boolean(href || onClick);
  const content = (
    <>
      {icon ? (
        <span className="glist__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="glist__body">
        <span className="glist__head">
          <span className="glist__title">{title}</span>
          {trailing ? <span className="glist__trailing">{trailing}</span> : null}
        </span>
        {detail ? <span className="glist__detail">{detail}</span> : null}
        {progress !== undefined ? <ProgressLine value={progress} label={progressLabel ?? title} /> : null}
      </span>
      {interactive ? <IconChevron className="glist__chevron" aria-hidden="true" /> : null}
    </>
  );
  return (
    <li className={cx("glist__row", tone !== "default" && `glist__row--${tone}`)}>
      {href ? (
        <a className="glist__inner glist__inner--action" href={href}>
          {content}
        </a>
      ) : onClick ? (
        <button type="button" className="glist__inner glist__inner--action" onClick={onClick}>
          {content}
        </button>
      ) : (
        <div className="glist__inner">{content}</div>
      )}
    </li>
  );
}

/** Linha de progresso fina (0 a 1), com semântica de barra de progresso. */
export function ProgressLine({ value, label, tone = "lume" }: { value: number; label: string; tone?: "lume" | "ouro" }) {
  const pct = Math.round(Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0)) * 100);
  return (
    <span className={cx("progress-line", tone === "ouro" && "progress-line--ouro")} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <span className="progress-line__fill" style={{ width: `${pct}%` }} />
    </span>
  );
}
