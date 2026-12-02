import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button.tsx";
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

  // Voltar do sistema: uma entrada no histórico enquanto a folha está aberta.
  useEffect(() => {
    if (!open) return;
    const token = `sheet-${Math.random().toString(36).slice(2)}`;
    let poppedByBack = false;
    window.history.pushState({ ...(window.history.state as object | null), ascendSheet: token }, "");
    const onPop = () => {
      const state = window.history.state as { ascendSheet?: string } | null;
      if (state?.ascendSheet === token) return;
      if (!dismissibleRef.current) {
        window.history.pushState({ ...(state ?? {}), ascendSheet: token }, "");
        return;
      }
      poppedByBack = true;
      onCloseRef.current();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      const state = window.history.state as { ascendSheet?: string } | null;
      if (!poppedByBack && state?.ascendSheet === token) window.history.back();
    };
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
        {description ? (
          <div id={descriptionId} className="sheet__description">
            {description}
          </div>
        ) : null}
        {children}
      </div>
      {actions ? <div className="sheet__actions">{actions}</div> : null}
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
