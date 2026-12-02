import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button.tsx";
import { sheetHistory } from "./sheetHistory.ts";
import "./BottomSheet.css";

interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  /** Botões principais: ficam fixos no rodapé da folha, ao alcance do polegar. */
  actions?: ReactNode;
  /** false impede fechar por Esc, toque fora ou voltar do sistema (ex.: durante uma gravação). */
  dismissible?: boolean;
}

/**
 * Folha inferior modal sobre <dialog> nativo: foco preso dentro, Esc fecha,
 * fundo inerte e foco devolvido ao elemento que abriu. No desktop vira um diálogo central.
 * No Android, o botão voltar do sistema fecha a folha em vez de sair da tela.
 */
export function BottomSheet({ open, onClose, title, description, children, actions, dismissible = true }: BottomSheetProps) {
  const ref = useRef<HTMLDialogElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const dismissibleRef = useRef(dismissible);
  dismissibleRef.current = dismissible;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  // Voltar do sistema (Android): fecha a folha do topo em vez de sair da tela.
  useEffect(() => {
    if (!open) return;
    return sheetHistory().open({ close: () => onCloseRef.current(), dismissible: () => dismissibleRef.current });
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-labelledby={titleId}
      aria-describedby={open && description ? descriptionId : undefined}
      onCancel={(event) => {
        // O React propaga cancel/close de folhas aninhadas para as de fora: só reage ao próprio diálogo.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        if (dismissible) onClose();
      }}
      onClick={(event) => {
        // O clique no fundo atinge o próprio <dialog>; o conteúdo fica dentro do painel.
        if (event.target === event.currentTarget && dismissible) onClose();
      }}
      onClose={(event) => {
        if (event.target === event.currentTarget && open) onClose();
      }}
      onFocus={(event) => {
        // Com o teclado aberto, mantém o campo focado visível.
        const target = event.target as HTMLElement;
        if (target.matches("input, textarea, select")) setTimeout(() => target.scrollIntoView({ block: "center", behavior: "smooth" }), 250);
      }}
    >
      <div className="sheet__panel">
        <div className="sheet__handle" aria-hidden="true" />
        <h2 id={titleId} className="sheet__title">
          {title}
        </h2>
        {open && description ? (
          <div id={descriptionId} className="sheet__description">
            {description}
          </div>
        ) : null}
        {/* Conteúdo só existe com a folha aberta: formulários começam limpos e folhas aninhadas não pesam no DOM. */}
        {open ? children : null}
      </div>
      {open && actions ? <div className="sheet__actions">{actions}</div> : null}
    </dialog>
  );
}

interface ConfirmSheetProps {
  open: boolean;
  title: string;
  description: ReactNode;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}

/** Confirmação de ação destrutiva: o botão diz exatamente o que vai acontecer. */
export function ConfirmSheet({ open, title, description, confirmLabel, onConfirm, onCancel, busy = false }: ConfirmSheetProps) {
  return (
    <BottomSheet
      open={open}
      onClose={onCancel}
      dismissible={!busy}
      title={title}
      description={description}
      actions={
        <>
          <Button variant="danger" loading={busy} onClick={onConfirm}>
            {confirmLabel}
          </Button>
          <Button onClick={onCancel} disabled={busy}>
            Cancelar
          </Button>
        </>
      }
    />
  );
}
