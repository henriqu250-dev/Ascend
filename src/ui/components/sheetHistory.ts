// Integra as folhas abertas ao botão/gesto "voltar" do sistema (Android) com uma única entrada no histórico.
//
// Uma entrada "marcador" é empilhada quando a primeira folha abre. O voltar do sistema remove o marcador:
// a folha do topo fecha e, se ainda houver outra aberta, o marcador volta. Ao fechar a última folha por um
// botão, o marcador sai — mas só depois do commit, para que trocar uma folha por outra (ex.: editar → confirmar
// exclusão) não feche a nova por engano.

export interface SheetHistoryEnv {
  history: Pick<History, "state" | "pushState" | "back">;
  addEventListener: (type: "popstate", listener: () => void) => void;
  defer: (fn: () => void) => void;
}

export interface SheetHandle {
  /** Chamado quando o voltar do sistema deve fechar esta folha. */
  close: () => void;
  /** false: o voltar é ignorado (ex.: enquanto salva). */
  dismissible: () => boolean;
}

const MARKER = "ascendSheet";

export interface SheetHistory {
  open(handle: SheetHandle): () => void;
  /** Quantas folhas estão abertas (para testes). */
  size(): number;
}

export function createSheetHistory(env: SheetHistoryEnv): SheetHistory {
  const stack: SheetHandle[] = [];
  let markerActive = false;
  let listening = false;

  const isMarker = () => {
    const state = env.history.state as Record<string, unknown> | null;
    return state !== null && typeof state === "object" && state[MARKER] === true;
  };

  const pushMarker = () => {
    const state = env.history.state as Record<string, unknown> | null;
    env.history.pushState({ ...(state && typeof state === "object" ? state : {}), [MARKER]: true }, "");
    markerActive = true;
  };

  const onPop = () => {
    if (stack.length === 0 || isMarker()) return;
    // O voltar consumiu o marcador.
    markerActive = false;
    const top = stack[stack.length - 1]!;
    if (!top.dismissible()) {
      pushMarker();
      return;
    }
    stack.pop();
    top.close();
    if (stack.length > 0) pushMarker();
  };

  return {
    open(handle) {
      if (!listening) {
        env.addEventListener("popstate", onPop);
        listening = true;
      }
      stack.push(handle);
      if (!markerActive) pushMarker();
      return () => {
        const index = stack.indexOf(handle);
        if (index === -1) return; // já fechada pelo voltar
        stack.splice(index, 1);
        env.defer(() => {
          if (stack.length > 0 || !markerActive) return;
          markerActive = false;
          // Só volta se o marcador ainda é a entrada atual (um link pode ter navegado por cima dele).
          if (isMarker()) env.history.back();
        });
      };
    },
    size: () => stack.length,
  };
}

let shared: SheetHistory | null = null;

/** Instância do app (navegador). */
export function sheetHistory(): SheetHistory {
  shared ??= createSheetHistory({
    history: window.history,
    addEventListener: (type, listener) => window.addEventListener(type, listener),
    defer: (fn) => setTimeout(fn, 0),
  });
  return shared;
}
