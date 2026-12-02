// Monta uma tela que falha ao desenhar, dentro do mesmo ErrorBoundary usado pelo app.
import { createRoot } from "react-dom/client";
import { ErrorBoundary } from "../../../src/app/ErrorBoundary.tsx";
import { recentErrors } from "../../../src/app/errors.ts";

let broken = true;

function Fragile() {
  if (broken) throw new Error("Falha simulada ao desenhar");
  return <p data-testid="recovered">Tela recuperada</p>;
}

export function mountCrash(container: HTMLElement) {
  createRoot(container).render(
    <div>
      <ErrorBoundary
        source="tela"
        fallback={({ message, reset }) => (
          <div role="alert">
            <p data-testid="message">{message}</p>
            <button type="button" onClick={reset}>
              Tentar de novo
            </button>
          </div>
        )}
      >
        <Fragile />
      </ErrorBoundary>
      <p data-testid="sibling">Menu continua de pé</p>
    </div>,
  );
  return {
    heal: () => {
      broken = false;
    },
    errors: () => recentErrors().map((e) => `${e.source}: ${e.message}`),
  };
}
