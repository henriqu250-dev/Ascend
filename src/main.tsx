// Ponto de entrada: estilos globais primeiro, depois a interface, o banco e o service worker.
import "./ui/styles.ts";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App.tsx";
import { boot } from "./app/boot.ts";
import { registerServiceWorker } from "./app/pwa.ts";

const container = document.getElementById("root");
if (container) {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void boot();
void registerServiceWorker();
