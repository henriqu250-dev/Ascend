import type { ReactNode } from "react";
import { cx } from "../cx.ts";
import "./TabBar.css";

export interface TabItem {
  id: string;
  label: string;
  href: string;
  icon: ReactNode;
}

/** Navegação principal: barra inferior no celular, trilho lateral em telas largas. */
export function TabBar({ items, activeId }: { items: readonly TabItem[]; activeId: string | null }) {
  return (
    <nav className="tabbar" aria-label="Navegação principal">
      <p className="tabbar__brand" aria-hidden="true">
        ASCEND
      </p>
      <ul className="tabbar__list">
        {items.map((item) => {
          const active = item.id === activeId;
          return (
            <li key={item.id}>
              <a className={cx("tabbar__item", active && "is-active")} href={item.href} aria-current={active ? "page" : undefined}>
                <span className="tabbar__icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="tabbar__label">{item.label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
