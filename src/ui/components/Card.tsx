import type { ReactNode } from "react";
import { IconChevron } from "../icons.ts";
import { cx } from "../cx.ts";
import "./Card.css";

interface CardProps {
  title: string;
  /** Ícone ao lado do título, na cor da área do cartão. */
  icon?: ReactNode;
  /** Área do cartão (cor dos ícones, barras e destaques dentro dele). */
  area?: "treino" | "alimentacao" | "rotina";
  /** Cartão inteiro como link (ex.: leva à aba da área). */
  href?: string;
  /** Texto à direita do título (ex.: "60%"). */
  aside?: ReactNode;
  children?: ReactNode;
  className?: string;
}

/** Cartão grafite com título; com `href`, o cartão inteiro é tocável. */
export function Card({ title, icon, area, href, aside, children, className }: CardProps) {
  const head = (
    <span className="card__head">
      {icon ? (
        <span className="card__icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span className="card__title">{title}</span>
      {aside ? <span className="card__aside">{aside}</span> : null}
      {href ? <IconChevron className="card__chevron" aria-hidden="true" /> : null}
    </span>
  );
  const body = children ? <span className="card__body">{children}</span> : null;
  if (href) {
    return (
      <a className={cx("card", "card--link", className)} href={href} data-area={area}>
        {head}
        {body}
      </a>
    );
  }
  return (
    <section className={cx("card", className)} data-area={area} aria-label={title}>
      {head}
      {body}
    </section>
  );
}

/** Rótulo curto (ex.: "4×8–12", "42,5 kg", "✓ Café"). */
export function Pill({ children, done = false }: { children: ReactNode; done?: boolean }) {
  return <span className={cx("pill", done && "pill--done")}>{children}</span>;
}
