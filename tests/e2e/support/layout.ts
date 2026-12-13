// Auditoria de layout usada pelos testes de responsividade: transbordo, navegação, texto e alvos de toque.
import type { Page } from "playwright";

export interface Audit {
  overflowX: number;
  nav: { x: number; y: number; width: number; height: number; bottom: number };
  minFont: { size: number; text: string };
  smallTargets: string[];
  bottomPadding: number;
}

export async function auditLayout(page: Page): Promise<Audit> {
  // Mede a tela já parada: a animação de entrada desloca a tela por frações de pixel, e no meio dela
  // um botão de 40 px chega a medir 39,9999 px (erro de arredondamento, não um alvo pequeno de verdade).
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => undefined)),
    ),
  );
  return (await page.evaluate(() => {
          const nav = document.querySelector(".tabbar")!.getBoundingClientRect();
          let minFont = { size: 99, text: "" };
          for (const el of Array.from(document.querySelectorAll<HTMLElement>("main *, nav *"))) {
            const own = Array.from(el.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== "");
            if (!own || el.closest("svg") || el.getClientRects().length === 0 || el.closest(".visually-hidden")) continue;
            const size = parseFloat(getComputedStyle(el).fontSize);
            if (size < minFont.size) minFont = { size, text: el.textContent!.trim().slice(0, 40) };
          }
          const smallTargets: string[] = [];
          for (const el of Array.from(document.querySelectorAll<HTMLElement>("main button, main a, main input, nav a, main label.segmented__option"))) {
            // Rádios do controle segmentado são ocultos de propósito: o alvo de toque é o rótulo (medido à parte).
            if (el.closest("p") || el.classList.contains("visually-hidden") || el.classList.contains("segmented__input") || el.getClientRects().length === 0) continue;
            const r = el.getBoundingClientRect();
            if (r.height < 40) smallTargets.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? el.getAttribute("aria-label") ?? "").trim().slice(0, 30)}" ${Math.round(r.height)}px`);
          }
          return {
            overflowX: document.documentElement.scrollWidth - window.innerWidth,
            nav: { x: nav.x, y: nav.y, width: nav.width, height: nav.height, bottom: nav.bottom },
            minFont,
            smallTargets,
            bottomPadding: parseFloat(getComputedStyle(document.querySelector(".app-main")!).paddingBottom),
          };
})) as Audit;
}
