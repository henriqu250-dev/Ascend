import { useEffect, useId, useRef, type ReactNode } from "react";
import "./BottomSheet.css";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
  /** false impede fechar por Esc ou toque fora (ex.: durante uma gravação). */
  dismissible?: boolean;
}

/**
 * Folha inferior modal sobre <dialog> nativo: foco preso dentro, Esc fecha,
 * fundo inerte e foco devolvido ao elemento que abriu. No desktop vira um diálogo central.
 */
export function BottomSheet({ open, onClose, title, description, children, actions, dismissible = true }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={(event) => {
        // O clique no fundo atinge o próprio <dialog>; o conteúdo fica dentro do painel.
        if (event.target === event.currentTarget && dismissible) onClose();
      }}
      onClose={() => {
        if (open) onClose();
      }}
    >
      <div className="sheet__panel">
        <div className="sheet__handle" aria-hidden="true" />
        <h2 id={titleId} className="sheet__title">
          {title}
        </h2>
        {description ? (
          <div id={descriptionId} className="sheet__description">
            {description}
          </div>
        ) : null}
        {children}
        {actions ? <div className="sheet__actions">{actions}</div> : null}
      </div>
    </dialog>
  );
}
