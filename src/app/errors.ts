// Registro de erros inesperados (em memória, só nesta sessão) e aviso discreto ao usuário.
// Nada sai do aparelho: os detalhes aparecem na própria tela de erro para quem for investigar.

export type ErrorSource = "tela" | "app" | "global" | "promessa";

export interface ErrorEntry {
  at: string;
  source: ErrorSource;
  message: string;
}

const MAX_ENTRIES = 20;
const entries: ErrorEntry[] = [];

/** Ruídos conhecidos do navegador que não indicam falha do app. */
const BENIGN = [/ResizeObserver loop/i, /^Script error\.?$/i];

export function describeError(error: unknown): string {
  let text: string;
  if (error instanceof Error) text = error.name && error.name !== "Error" ? `${error.name}: ${error.message}` : error.message;
  else if (typeof error === "string") text = error;
  else {
    try {
      text = JSON.stringify(error) ?? String(error);
    } catch {
      text = String(error);
    }
  }
  text = text.trim() || "Erro sem descrição";
  return text.length > 300 ? `${text.slice(0, 299)}…` : text;
}

export function isBenign(message: string): boolean {
  return BENIGN.some((re) => re.test(message));
}

export function recordError(error: unknown, source: ErrorSource, now = new Date()): ErrorEntry {
  const entry: ErrorEntry = { at: now.toISOString(), source, message: describeError(error) };
  entries.push(entry);
  if (entries.length > MAX_ENTRIES) entries.splice(0, entries.length - MAX_ENTRIES);
  return entry;
}

export function recentErrors(): readonly ErrorEntry[] {
  return entries;
}

export function clearErrors(): void {
  entries.length = 0;
}

interface ErrorTarget {
  addEventListener(type: "error", listener: (event: { error?: unknown; message?: string }) => void): void;
  addEventListener(type: "unhandledrejection", listener: (event: { reason?: unknown }) => void): void;
}

/**
 * Erros fora do React (callbacks, promessas sem tratamento): registra e avisa uma vez a cada intervalo,
 * sem interromper o uso. Os dados continuam no aparelho.
 */
export function installGlobalErrorHandlers(target: ErrorTarget, notify: (message: string) => void, intervalMs = 10_000, clock = () => Date.now()): void {
  let lastNotice = Number.NEGATIVE_INFINITY;
  const handle = (error: unknown, source: ErrorSource) => {
    const message = describeError(error);
    if (isBenign(message)) return;
    recordError(error, source);
    const now = clock();
    if (now - lastNotice < intervalMs) return;
    lastNotice = now;
    notify("Algo deu errado. Seus dados continuam salvos; se o problema voltar, recarregue o app.");
  };
  target.addEventListener("error", (event) => handle(event.error ?? event.message, "global"));
  target.addEventListener("unhandledrejection", (event) => handle(event.reason, "promessa"));
}
