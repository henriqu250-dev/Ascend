// Canvas de pixel art: desenha em pixels lógicos e amplia por um fator inteiro (sem borrar),
// do maior tamanho que cabe na largura disponível.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CELL_H, drawText, textWidth } from "./font.ts";

interface PixelCanvasProps {
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D) => void;
  /** Descrição para leitores de tela (a imagem é uma só). */
  label: string;
  /** Ampliação fixa (em pixels de tela por pixel lógico); sem ela, ocupa a largura disponível. */
  scale?: number;
  /** Teto da ampliação automática (em pixels de tela). */
  maxScale?: number;
  className?: string;
}

export function PixelCanvas({ width, height, draw, label, scale, maxScale = 12, className }: PixelCanvasProps) {
  const wrap = useRef<HTMLSpanElement | null>(null);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  /** Largura disponível em px de CSS (só sem ampliação fixa). */
  const [avail, setAvail] = useState(0);
  const dpr = typeof window === "undefined" ? 1 : window.devicePixelRatio || 1;

  useLayoutEffect(() => {
    if (scale !== undefined || !wrap.current) return undefined;
    const el = wrap.current;
    // Largura útil, sem o recuo interno: o canvas não pode passar da moldura.
    const measure = () => {
      const style = getComputedStyle(el);
      setAvail(el.clientWidth - parseFloat(style.paddingLeft || "0") - parseFloat(style.paddingRight || "0"));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [scale]);

  // Com ampliação fixa: um fator inteiro. Sem ela: ocupa a largura disponível até `maxScale`; o desenho é feito
  // num fator inteiro igual ou maior e reduzido só um pouco, o que mantém os pixels nítidos em telas de alta densidade.
  const cssScale = scale !== undefined ? scale : Math.min(maxScale, Math.max(1, avail / width));
  const factor = Math.max(1, Math.ceil(cssScale * dpr));

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    c.width = width * factor;
    c.height = height * factor;
    c.style.width = `${width * cssScale}px`;
    c.style.height = `${height * cssScale}px`;
    const off = document.createElement("canvas");
    off.width = width;
    off.height = height;
    const octx = off.getContext("2d");
    const ctx = c.getContext("2d");
    if (!octx || !ctx) return;
    draw(octx);
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    ctx.drawImage(off, 0, 0, c.width, c.height);
  }, [width, height, factor, cssScale, draw]);

  return (
    <span ref={wrap} className={className ? `pixel-canvas ${className}` : "pixel-canvas"}>
      {label ? <canvas ref={canvas} role="img" aria-label={label} /> : <canvas ref={canvas} aria-hidden="true" />}
    </span>
  );
}

/**
 * Texto na fonte de pixels do Jogo. `fit`: encolhe para caber na largura, até o tamanho `scale`.
 * `label`: o que o leitor de tela lê (padrão: o próprio texto; "" quando um título oculto já diz o mesmo).
 */
export function PixelText({ text, color = "#ffffff", scale = 3, fit = false, label = text, className }: { text: string; color?: string; scale?: number; fit?: boolean; label?: string; className?: string }) {
  const draw = (ctx: CanvasRenderingContext2D) => drawText(ctx, text, 0, 0, color, "rgba(0,0,0,0.55)");
  const classes = ["pixel-text", fit ? "pixel-text--fit" : "", className ?? ""].filter(Boolean).join(" ");
  return <PixelCanvas width={textWidth(text) + 1} height={CELL_H + 1} draw={draw} label={label} scale={fit ? undefined : scale} maxScale={scale} className={classes} />;
}
