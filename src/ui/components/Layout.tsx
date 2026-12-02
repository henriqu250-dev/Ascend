import type { ReactNode } from "react";
import { cx } from "../cx.ts";
import { IconBack } from "../icons.ts";
import "./Layout.css";

interface ScreenHeaderProps {
  title: string;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}

/** Cabeçalho de tela. O título recebe o foco ao trocar de tela (leitores de tela anunciam a mudança). */
export function ScreenHeader({ title, subtitle, back, actions }: ScreenHeaderProps) {
  return (
    <header className="screen-header">
      {back ? (
        <a className="screen-header__back" href={back.href}>
          <IconBack aria-hidden="true" />
          <span>{back.label}</span>
        </a>
      ) : null}
      <div className="screen-header__row">
        <div className="screen-header__text">
          <h1 className="screen-header__title" tabIndex={-1} data-screen-title="">
            {title}
          </h1>
          {subtitle ? <p className="screen-header__subtitle">{subtitle}</p> : null}
        </div>
        {actions ? <div className="screen-header__actions">{actions}</div> : null}
      </div>
    </header>
  );
}

interface SectionProps {
  title: string;
  children: ReactNode;
  description?: ReactNode;
  id?: string;
}

/** Bloco de conteúdo com título; não é um card, só agrupa. */
export function Section({ title, children, description, id }: SectionProps) {
  const headingId = id ? `${id}-title` : undefined;
  return (
    <section className="section" aria-labelledby={headingId} id={id}>
      <h2 className="section__title" id={headingId}>
        {title}
      </h2>
      {description ? <p className="section__description">{description}</p> : null}
      {children}
    </section>
  );
}

interface SurfaceProps {
  children: ReactNode;
  tone?: "default" | "reward" | "boss";
  className?: string;
}

/** Superfície elevada (grafite com borda fina). Usar com parcimônia. */
export function Surface({ children, tone = "default", className }: SurfaceProps) {
  return <div className={cx("surface", tone !== "default" && `surface--${tone}`, className)}>{children}</div>;
}

interface SkeletonProps {
  width?: string;
  height?: string;
  shape?: "line" | "block" | "circle";
}

export function Skeleton({ width = "100%", height, shape = "line" }: SkeletonProps) {
  return <span className={cx("skeleton", `skeleton--${shape}`)} style={{ width, height }} aria-hidden="true" />;
}

/** Envolve skeletons e anuncia o carregamento para tecnologias assistivas. */
export function LoadingRegion({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="loading-region" aria-busy="true">
      <span className="visually-hidden" role="status">
        {label}
      </span>
      {children}
    </div>
  );
}

interface SectionTabsProps {
  label: string;
  tabs: ReadonlyArray<{ id: string; label: string; href: string }>;
  activeId: string;
}

/** Abas de seção dentro de uma tela (links; a seção atual tem aria-current). */
export function SectionTabs({ label, tabs, activeId }: SectionTabsProps) {
  return (
    <nav className="section-tabs" aria-label={label}>
      {tabs.map((t) => (
        <a key={t.id} href={t.href} className={cx("section-tabs__tab", t.id === activeId && "is-active")} aria-current={t.id === activeId ? "page" : undefined}>
          {t.label}
        </a>
      ))}
    </nav>
  );
}
