import { cx } from "../cx.ts";
import { IconCheck, IconClose, IconError, IconInfo } from "../icons.ts";
import { useStore } from "../store.ts";
import { dismissToast, toastStore, type Toast } from "./toastStore.ts";
import "./Toast.css";

function ToastItem({ toast }: { toast: Toast }) {
  const Icon = toast.tone === "success" ? IconCheck : toast.tone === "error" ? IconError : IconInfo;
  return (
    <li className={cx("toast", `toast--${toast.tone}`)} role={toast.tone === "error" ? "alert" : "status"}>
      <Icon className="toast__icon" aria-hidden="true" />
      <p className="toast__message">{toast.message}</p>
      {toast.action ? (
        <button
          type="button"
          className="toast__action"
          onClick={() => {
            toast.action?.onAction();
            dismissToast(toast.id);
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      <button type="button" className="toast__close" aria-label="Fechar aviso" onClick={() => dismissToast(toast.id)}>
        <IconClose aria-hidden="true" />
      </button>
    </li>
  );
}

export function ToastViewport() {
  const toasts = useStore(toastStore);
  return (
    <ol className="toast-viewport" aria-live="polite">
      {toasts.map((t) => (
        <ToastItem key={t.id} toast={t} />
      ))}
    </ol>
  );
}
