// Fila de avisos (toasts). Sem React: qualquer camada da interface pode chamar showToast.
import { createStore } from "../store.ts";

export type ToastTone = "info" | "success" | "error";

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  action?: { label: string; onAction: () => void };
  /** Avisos persistentes só somem por ação do usuário (ex.: nova versão disponível). */
  persistent?: boolean;
}

const MAX_VISIBLE = 3;
export const toastStore = createStore<Toast[]>([]);
let sequence = 0;

export function showToast(input: Omit<Toast, "id"> & { durationMs?: number }): number {
  const id = ++sequence;
  const { durationMs, ...toast } = input;
  // Uma mensagem repetida substitui a anterior em vez de empilhar avisos iguais.
  toastStore.set((list) => [...list.filter((t) => t.message !== toast.message), { ...toast, id }].slice(-MAX_VISIBLE));
  if (!toast.persistent) {
    const ms = durationMs ?? (toast.tone === "error" ? 6000 : 4000);
    setTimeout(() => dismissToast(id), ms);
  }
  return id;
}

export function dismissToast(id: number): void {
  toastStore.set((list) => (list.some((t) => t.id === id) ? list.filter((t) => t.id !== id) : list));
}
