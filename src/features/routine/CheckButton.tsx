// O check da Rotina (escopo de 13/12/2026, variante A): um toque e o anel enche como uma barra de
// carregamento, o círculo se preenche de roxo e o check se desenha. Tocar de novo durante o
// carregamento cancela; tocar num item feito desfaz (ao contrário, rápido). Nos itens de várias vezes
// o anel é dividido em partes: cada toque enche uma, a última vira o check, e segurar tira uma.
// O estado muda (e é gravado) no toque; a animação é só o caminho até ele. Sem biblioteca: Web
// Animations API. Com "reduzir movimento", o estado aparece pronto e o celular não vibra.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";

/** Duração do check (ms). */
export const CHECK_MS = 900;
/** Desfazer (ms). */
const UNDO_MS = 260;
/** Segurar por quanto tempo (ms) tira uma vez marcada. */
const HOLD_MS = 500;
/** Folga entre as partes do anel (em % da volta). */
const GAP = 7;
const EASE = "cubic-bezier(.65,0,.35,1)";
const TICK = "M10.5 16.5L14.2 20L21.5 12.5";

const reducedMotion = () => typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function buzz() {
  try {
    navigator.vibrate?.(14);
  } catch {
    // sem vibração neste aparelho
  }
}

const segLen = (times: number) => 100 / times - GAP;
const segStyle = (i: number, times: number, full: boolean) => ({ strokeDasharray: `${full ? segLen(times) : 0} 100`, strokeDashoffset: -(i * 100) / times - GAP / 2 });

export interface CheckButtonProps {
  name: string;
  times: number;
  count: number;
  onChange: (next: number) => void;
}

export function CheckButton({ name, times, count, onChange }: CheckButtonProps) {
  const svg = useRef<SVGSVGElement | null>(null);
  const button = useRef<HTMLButtonElement | null>(null);
  const running = useRef<{ list: Animation[]; from: number } | null>(null);
  const hold = useRef<{ timer: number; fired: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const done = count >= times;

  useEffect(
    () => () => {
      running.current?.list.forEach((a) => a.cancel());
      if (hold.current) clearTimeout(hold.current.timer);
    },
    [],
  );

  function run(list: Animation[], from: number, completed: boolean) {
    running.current = { list, from };
    setBusy(true);
    Promise.all(list.map((a) => a.finished)).then(
      () => {
        if (running.current?.list !== list) return;
        running.current = null;
        list.forEach((a) => a.cancel());
        setBusy(false);
        if (completed) buzz();
      },
      () => undefined,
    );
  }

  const q = <T extends Element>(sel: string) => svg.current?.querySelector<T>(sel) ?? null;
  const anim = (el: Element | null, frames: Keyframe[], opts: KeyframeAnimationOptions): Animation[] => (el ? [el.animate(frames, { fill: "both", ...opts })] : []);

  /** De `from` para `from + 1` (a última vez vira o check). */
  function playOn(from: number) {
    const last = from + 1 >= times;
    const list: Animation[] = [];
    if (times > 1) list.push(...anim(q(`[data-seg="${from}"]`), [{ strokeDasharray: "0 100" }, { strokeDasharray: `${segLen(times)} 100` }], { duration: CHECK_MS * (last ? 0.62 : 0.8), easing: EASE }));
    else list.push(...anim(q(".ck__arc"), [{ strokeDashoffset: 100, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: CHECK_MS * 0.66, easing: EASE }));
    if (last) {
      list.push(...anim(q(".ck__disc"), [{ transform: "scale(0)" }, { transform: "scale(1)" }], { duration: CHECK_MS * 0.2, delay: CHECK_MS * 0.62, easing: "cubic-bezier(.3,1.4,.6,1)" }));
      list.push(...anim(q(".ck__tick"), [{ strokeDashoffset: 100, opacity: 1 }, { strokeDashoffset: 0, opacity: 1 }], { duration: CHECK_MS * 0.22, delay: CHECK_MS * 0.78, easing: "ease-out" }));
      list.push(...anim(svg.current, [{ transform: "scale(1)" }, { transform: "scale(1.12)", offset: 0.5 }, { transform: "scale(1)" }], { duration: CHECK_MS * 0.25, delay: CHECK_MS * 0.75 }));
    } else list.push(...anim(svg.current, [{ transform: "scale(1)" }, { transform: "scale(1.08)", offset: 0.85 }, { transform: "scale(1)" }], { duration: CHECK_MS * 0.95 }));
    run(list, from, last);
  }

  /** De `from` para `to` (menos): o que estava feito se desfaz, rápido. */
  function playOff(from: number, to: number) {
    const list: Animation[] = [];
    if (from >= times) {
      list.push(...anim(q(".ck__tick"), [{ strokeDashoffset: 0, opacity: 1 }, { strokeDashoffset: 100, opacity: 1 }], { duration: UNDO_MS * 0.6, easing: "ease-in" }));
      list.push(...anim(q(".ck__disc"), [{ transform: "scale(1)" }, { transform: "scale(0)" }], { duration: UNDO_MS * 0.6, delay: UNDO_MS * 0.3, easing: "ease-in" }));
      if (times === 1) list.push(...anim(q(".ck__arc"), [{ strokeDashoffset: 0, opacity: 1 }, { strokeDashoffset: 100, opacity: 1 }], { duration: UNDO_MS, delay: UNDO_MS * 0.3, easing: EASE }));
    }
    if (times > 1)
      for (let i = to; i < from; i++) list.push(...anim(q(`[data-seg="${i}"]`), [{ strokeDasharray: `${segLen(times)} 100` }, { strokeDasharray: "0 100" }], { duration: UNDO_MS, delay: UNDO_MS * 0.3, easing: EASE }));
    run(list, from, false);
  }

  function change(next: number) {
    const from = count;
    onChange(next);
    if (reducedMotion() || !svg.current) {
      if (next >= times && from < times && !reducedMotion()) buzz();
      return;
    }
    if (next > from) playOn(from);
    else playOff(from, next);
  }

  function tap() {
    const current = running.current;
    if (current) {
      // Tocou durante o carregamento: volta ao que era antes.
      current.list.forEach((a) => a.cancel());
      running.current = null;
      setBusy(false);
      onChange(current.from);
      return;
    }
    change(done ? 0 : count + 1);
  }

  function removeOne() {
    if (count <= 0) return;
    running.current?.list.forEach((a) => a.cancel());
    running.current = null;
    change(Math.min(count, times) - 1);
  }

  const onPointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button > 0 || count <= 0) return;
    const h = { timer: 0, fired: false };
    h.timer = window.setTimeout(() => {
      h.fired = true;
      removeOne();
    }, HOLD_MS);
    hold.current = h;
  };
  const endHold = () => {
    if (hold.current && !hold.current.fired) {
      clearTimeout(hold.current.timer);
      hold.current = null;
    }
  };
  const onClick = () => {
    // Depois de segurar (tirou uma vez), o clique que vem junto não conta.
    if (hold.current?.fired) {
      hold.current = null;
      return;
    }
    tap();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      removeOne();
    }
  };

  const label = `${done ? "Desmarcar" : "Marcar"} ${name}${times > 1 ? ` (${Math.min(count, times)} de ${times})` : ""}`;
  return (
    <button
      ref={button}
      type="button"
      className={`ck${done ? " ck--feito" : ""}`}
      aria-pressed={done}
      aria-label={label}
      data-count={Math.min(count, times)}
      data-state={busy ? "animando" : done ? "feito" : count > 0 ? "parcial" : "vazio"}
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerUp={endHold}
      onPointerLeave={endHold}
      onPointerCancel={endHold}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={onKeyDown}
    >
      <svg ref={svg} viewBox="0 0 32 32" aria-hidden="true">
        {times === 1 ? (
          <circle className="ck__track" cx="16" cy="16" r="12" />
        ) : (
          Array.from({ length: times }, (_, i) => <circle key={`t${i}`} className="ck__track" cx="16" cy="16" r="12" pathLength={100} transform="rotate(-90 16 16)" style={segStyle(i, times, true)} />)
        )}
        {times > 1 ? Array.from({ length: times }, (_, i) => <circle key={`f${i}`} data-seg={i} className="ck__seg" cx="16" cy="16" r="12" pathLength={100} transform="rotate(-90 16 16)" style={segStyle(i, times, i < count)} />) : null}
        <circle className={`ck__arc${times === 1 && done ? " ck__arc--cheio" : ""}`} cx="16" cy="16" r="12" pathLength={100} transform="rotate(-90 16 16)" />
        <circle className="ck__disc" cx="16" cy="16" r="12" />
        <path className="ck__tick" d={TICK} pathLength={100} />
      </svg>
    </button>
  );
}
