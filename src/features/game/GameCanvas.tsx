// Palco do Jogo: um canvas do tamanho do espaço, em pixels do aparelho, pintado por quem usa. Mede a tela
// (192 px de arte ampliados por inteiro, stage.ts) e repinta com requestAnimationFrame no ritmo que o pintor pede a
// cada quadro (60 no combate, 30 com o ambiente se mexendo, 0 = pode parar). Com "reduzir movimento" do sistema, o
// pintor desenha quadros parados e a tela só repinta enquanto ele pedir (por exemplo, até o cenário carregar).
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { stageFor, type Stage } from "./pixel/stage.ts";

export type { Stage } from "./pixel/stage.ts";

export interface Painter {
  /** Pinta um quadro; devolve quantos quadros por segundo precisa a partir de agora (0 = nada mais muda). */
  paint(ctx: CanvasRenderingContext2D, s: Stage, now: number, motion: boolean): number;
}

/** Medidas de desempenho da pintura (lidas pelos testes; não guardam nada). */
export const paintStats = { frames: 0, totalMs: 0, maxMs: 0, reset() { this.frames = 0; this.totalMs = 0; this.maxMs = 0; } };
(globalThis as { __ascendPaint?: typeof paintStats }).__ascendPaint = paintStats;

export function prefersMotion(): boolean {
  return !(typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

export function GameCanvas({ label, painter, minCss = 0, children }: { label: string; painter: Painter | null; /** Ver `stageFor`. */ minCss?: number; children?: (s: Stage) => ReactNode }) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const measure = () => {
      const next = stageFor(el.clientWidth, el.clientHeight, window.devicePixelRatio || 1, minCss);
      setStage((cur) => (cur && next && cur.W === next.W && cur.H === next.H && cur.factor === next.factor && cur.dpr === next.dpr ? cur : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [minCss]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !stage || !painter) return undefined;
    c.width = stage.W * stage.factor;
    c.height = stage.H * stage.factor;
    c.style.width = `${(stage.W * stage.factor) / stage.dpr}px`;
    c.style.height = `${(stage.H * stage.factor) / stage.dpr}px`;
    const ctx = c.getContext("2d");
    if (!ctx) return undefined;
    ctx.imageSmoothingEnabled = false;
    const motion = prefersMotion();
    let raf = 0;
    let last = -Infinity;
    let fps = 60;
    const tick = (now: number) => {
      // pinta no ritmo pedido (com folga de 2 ms para não pular quadros de uma tela de 60 Hz)
      if (now - last >= 1000 / fps - 2) {
        const t0 = performance.now();
        fps = painter.paint(ctx, stage, now, motion);
        const ms = performance.now() - t0;
        paintStats.frames += 1;
        paintStats.totalMs += ms;
        paintStats.maxMs = Math.max(paintStats.maxMs, ms);
        last = now;
      }
      if (fps > 0) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stage, painter]);

  return (
    <div ref={wrap} className="pixel-stage" data-scroll={minCss > 0 ? "" : undefined}>
      <canvas ref={canvas} role="img" aria-label={label} />
      {stage && children ? children(stage) : null}
    </div>
  );
}
