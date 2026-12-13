import type { CSSProperties, ReactNode } from "react";
import { cx } from "../cx.ts";
import "./TabBar.css";

export interface TabItem {
  id: string;
  label: string;
  href: string;
  icon: ReactNode;
  /** Área da aba (cor do ícone ativo e do indicador). */
  area: string;
}

/**
 * Navegação principal: barra inferior no celular, trilho lateral em telas largas.
 * Um indicador único desliza até a aba ativa, na cor da área dela.
 */
export function TabBar({ items, activeId }: { items: readonly TabItem[]; activeId: string | null }) {
  const index = items.findIndex((item) => item.id === activeId);
  const active = index >= 0 ? items[index] : undefined;
  return (
    <nav className="tabbar" aria-label="Navegação principal">
      <p className="tabbar__brand" aria-hidden="true">
        ASCEND
      </p>
      <div className="tabbar__track" style={{ "--tab-count": items.length } as CSSProperties}>
      {active ? <span className="tabbar__indicator" data-area={active.area} style={{ "--tab-index": index } as CSSProperties} aria-hidden="true" /> : null}
      <ul className="tabbar__list">
        {items.map((item) => {
          const isActive = item.id === activeId;
          return (
            <li key={item.id} data-area={item.area}>
              <a className={cx("tabbar__item", isActive && "is-active")} href={item.href} aria-current={isActive ? "page" : undefined}>
                <span className="tabbar__icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="tabbar__label">{item.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
      </div>
    </nav>
  );
}
