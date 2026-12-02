import type { ReactNode } from "react";
import "./EmptyState.css";

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  /** Situação do recurso, ex.: "Em construção". */
  status?: string;
  action?: ReactNode;
}

/** Tela ou seção sem conteúdo: diz o que vai aparecer ali e, se houver, o próximo passo. */
export function EmptyState({ icon, title, children, status, action }: EmptyStateProps) {
  return (
    <div className="empty">
      <div className="empty__seal" aria-hidden="true">
        {icon}
      </div>
      <h2 className="empty__title">{title}</h2>
      <p className="empty__text">{children}</p>
      {status ? <p className="empty__status">{status}</p> : null}
      {action ? <div className="empty__action">{action}</div> : null}
    </div>
  );
}
