// Ponto de entrada: estilos globais primeiro, depois a interface, o banco e o service worker.
import "./ui/styles.ts";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import { boot } from "./app/boot.ts";
import { ErrorBoundary } from "./app/ErrorBoundary.tsx";
import { installGlobalErrorHandlers } from "./app/errors.ts";
import { AppError } from "./app/ErrorScreens.tsx";
import { registerServiceWorker } from "./app/pwa.ts";
import { showToast } from "./ui/index.ts";

installGlobalErrorHandlers(window, (message) => showToast({ tone: "error", message }));

const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <StrictMode>
      <ErrorBoundary source="app" fallback={({ message }) => <AppError message={message} />}>
        <App />
      </ErrorBoundary>
    </StrictMode>,
  );
}

void boot();
void registerServiceWorker();
