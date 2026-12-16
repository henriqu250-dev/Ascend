// Palco do Jogo: um canvas do tamanho do espaço, em pixels do aparelho, pintado por quem usa. Mede a tela
// (192 px de arte ampliados por inteiro, stage.ts), repinta com requestAnimationFrame enquanto há animação e
// devagar (sobe e desce) no resto do tempo; com "reduzir movimento" do sistema, pinta uma vez e para.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { stageFor, type Stage } from "./pixel/stage.ts";

export type { Stage } from "./pixel/stage.ts";

export interface Painter {
  /** Pinta um quadro; devolve true enquanto uma animação de evento está rodando (precisa de 60 quadros/s). */
  paint(ctx: CanvasRenderingContext2D, s: Stage, now: number, motion: boolean): boolean;
}

function prefersMotion(): boolean {
  return !(typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
}

export function GameCanvas({ label, painter, children }: { label: string; painter: Painter | null; children?: (s: Stage) => ReactNode }) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const measure = () => {
      const next = stageFor(el.clientWidth, el.clientHeight, window.devicePixelRatio || 1);
      setStage((cur) => (cur && next && cur.W === next.W && cur.H === next.H && cur.factor === next.factor && cur.dpr === next.dpr ? cur : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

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
    const tick = (now: number) => {
      // eventos: todo quadro; parado: ~8 quadros/s bastam para o sobe e desce
      const busy = now - last >= 120 ? painter.paint(ctx, stage, now, motion) : null;
      if (busy !== null) last = busy ? -Infinity : now;
      if (motion) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stage, painter]);

  return (
    <div ref={wrap} className="pixel-stage">
      <canvas ref={canvas} role="img" aria-label={label} />
      {stage && children ? children(stage) : null}
    </div>
  );
}
