// Ver types/react/index.d.ts para o motivo destas declarações.
import type { ReactNode } from "../react/index.d.ts";

export interface Root {
  render(children: ReactNode): void;
  unmount(): void;
}

export interface RootOptions {
  onUncaughtError?: (error: unknown, errorInfo: { componentStack?: string }) => void;
  onCaughtError?: (error: unknown, errorInfo: { componentStack?: string }) => void;
}

export function createRoot(container: Element | DocumentFragment, options?: RootOptions): Root;
