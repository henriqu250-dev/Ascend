// Demonstração animada do exercício: boneco desenhado pelo app (sem biblioteca), com a fase do
// movimento, os músculos trabalhados em rosa, a trajetória com setas de ida e volta e ângulos de
// câmera. Arrastar o dedo gira o boneco (e ele continua girando um pouco depois de soltar); os botões
// e as setas do teclado levam a câmera devagar até o ângulo. Com "reduzir movimento", tudo é
// instantâneo e o boneco começa parado.
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { workedFor, type ExerciseDemo as Demo } from "../../../domain/training/demos/catalog.ts";
import type { CatalogEntry } from "../../../domain/training/library.ts";
import { MUSCLE_LABELS } from "../../../domain/training/taxonomy.ts";
import { Button, Chip } from "../../../ui/index.ts";
import { IconPause, IconPlay } from "../../../ui/icons.ts";
import { drawFrame, trajectory, viewCamera, type Camera } from "./demoRender.ts";
import { Turntable } from "./turntable.ts";

const reducedMotion = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Largura máxima do canvas, em pixels do aparelho (o boneco é calculado em até 2× isso, até 4K). */
const MAX_WIDTH = 1920;

export function ExerciseDemo({ demo, entry }: { demo: Demo; entry: CatalogEntry }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [view, setView] = useState(0);
  const [playing, setPlaying] = useState(() => !reducedMotion());
  const [phase, setPhase] = useState(demo.keys[0]?.phase ?? "");
  const turn = useRef<Turntable>(new Turntable(viewCamera(demo.camera.views[0]!), reducedMotion()));
  const time = useRef(0);
  const dirty = useRef(true);
  const path = useMemo(() => trajectory(demo), [demo]);
  const worked = useMemo(() => workedFor(demo, entry), [demo, entry]);
  const playingRef = useRef(playing);
  playingRef.current = playing;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const accent = getComputedStyle(canvas).getPropertyValue("--area").trim() || "#ff4f9a";
    let frame = 0;
    let last = performance.now();
    let shownPhase = "";
    const resize = () => {
      // Resolução do aparelho (até 3 pixels por ponto).
      const ratio = Math.min(3, window.devicePixelRatio || 1, MAX_WIDTH / Math.max(1, canvas.clientWidth));
      const w = Math.max(1, Math.round(canvas.clientWidth * ratio));
      const h = Math.max(1, Math.round(canvas.clientHeight * ratio));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
        dirty.current = true;
      }
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (playingRef.current) {
        time.current += dt;
        dirty.current = true;
      }
      if (turn.current.step(now, dt)) dirty.current = true;
      if (dirty.current) {
        dirty.current = false;
        const info = drawFrame(ctx, canvas.width, canvas.height, demo, { time: time.current, camera: turn.current.camera }, path, { accent, worked, side: demo.workingSide });
        canvas.dataset.renderer = info.renderer;
        canvas.dataset.pixels = String(info.pixels);
        if (info.phase !== shownPhase) {
          shownPhase = info.phase;
          setPhase(info.phase);
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [demo, path, worked]);

  function chooseView(i: number) {
    setView(i);
    turn.current.aim(viewCamera(demo.camera.views[i]!), performance.now());
    dirty.current = true;
  }

  // Arrastar o dedo (ou o mouse) para os lados gira o boneco; um toque curto não muda nada.
  function onPointerDown(e: PointerEvent<HTMLCanvasElement>) {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    turn.current.grab(e.pointerId, e.clientX, performance.now());
  }
  function onPointerMove(e: PointerEvent<HTMLCanvasElement>) {
    if (turn.current.drag(e.pointerId, e.clientX, performance.now())) {
      setView(-1);
      dirty.current = true;
    }
  }
  function onPointerUp(e: PointerEvent<HTMLCanvasElement>) {
    turn.current.release(e.pointerId, performance.now());
  }
  function onKeyDown(e: KeyboardEvent<HTMLCanvasElement>) {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    turn.current.nudge(e.key === "ArrowRight" ? 1 : -1, performance.now());
    setView(-1);
    dirty.current = true;
  }

  return (
    <section className="help__block demo" aria-label="Demonstração">
      <h3 className="help__title">Demonstração</h3>
      <canvas
        ref={canvasRef}
        className="demo__stage"
        role="img"
        aria-label={`Boneco fazendo ${entry.name}. Arraste ou use as setas do teclado para girar.`}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      />
      <p className="demo__phase" aria-hidden="true">
        {phase}
      </p>
      <div className="demo__controls">
        <Button size="sm" variant="secondary" icon={playing ? <IconPause /> : <IconPlay />} onClick={() => setPlaying(!playing)}>
          {playing ? "Pausar" : "Continuar"}
        </Button>
        <div className="chip-row" role="group" aria-label="Ângulo">
          {demo.camera.views.map((v, i) => (
            <Chip key={v.label} pressed={view === i} onClick={() => chooseView(i)}>
              {v.label}
            </Chip>
          ))}
        </div>
      </div>
      <ul className="demo__key" aria-label="Cores dos músculos">
        <li>
          <span className="demo__swatch demo__swatch--strong" aria-hidden="true" />
          <span>
            <strong>{worked.primary.length > 1 ? "Principais" : "Principal"}:</strong> {worked.primary.map((m) => MUSCLE_LABELS[m]).join(", ")}
          </span>
        </li>
        {worked.secondary.length > 0 && (
          <li>
            <span className="demo__swatch demo__swatch--soft" aria-hidden="true" />
            <span>
              <strong>Secundários:</strong> {worked.secondary.map((m) => MUSCLE_LABELS[m]).join(", ")}
            </span>
          </li>
        )}
      </ul>
      <p className="help__meta">
        Demonstração em desenvolvimento, sem revisão de profissional de Educação Física.
      </p>
    </section>
  );
}
