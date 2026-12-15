// Palco do Jogo: um canvas que ocupa todo o espaço do pai, com a arte numa resolução baixa (cerca de `targetW`
// pixels de largura) ampliada por um fator inteiro de pixels do aparelho: os pixels ficam todos do mesmo tamanho
// e nítidos. Os filhos (botões e links por cima do desenho) recebem a medida para se posicionar.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Pix } from "./pix.ts";
import { stageFor, type Stage } from "./stage.ts";

export { over, type Stage } from "./stage.ts";

export function PixelStage({
  targetW,
  minH,
  label,
  draw,
  children,
}: {
  targetW: number;
  minH: number;
  label: string;
  draw: (p: Pix, s: Stage) => void;
  children?: (s: Stage) => ReactNode;
}) {
  const wrap = useRef<HTMLDivElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const [box, setBox] = useState<{ w: number; h: number; dpr: number } | null>(null);

  useLayoutEffect(() => {
    const el = wrap.current;
    if (!el) return undefined;
    const measure = () => setBox({ w: el.clientWidth, h: el.clientHeight, dpr: window.devicePixelRatio || 1 });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const stage = useMemo(() => (box ? stageFor(box.w, box.h, box.dpr, targetW, minH) : null), [box, targetW, minH]);

  useEffect(() => {
    const c = canvas.current;
    if (!c || !stage) return;
    const pix = new Pix(stage.W, stage.H);
    draw(pix, stage);
    const off = document.createElement("canvas");
    off.width = stage.W;
    off.height = stage.H;
    const octx = off.getContext("2d");
    const ctx = c.getContext("2d");
    if (!octx || !ctx) return;
    octx.putImageData(new ImageData(pix.data, stage.W, stage.H), 0, 0);
    c.width = stage.W * stage.factor;
    c.height = stage.H * stage.factor;
    c.style.width = `${stage.W * stage.css}px`;
    c.style.height = `${stage.H * stage.css}px`;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(off, 0, 0, c.width, c.height);
  }, [stage, draw]);

  return (
    <div ref={wrap} className="pixel-stage">
      <canvas ref={canvas} role="img" aria-label={label} />
      {stage && children ? children(stage) : null}
    </div>
  );
}
