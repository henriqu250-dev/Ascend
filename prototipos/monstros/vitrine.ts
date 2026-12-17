// Vitrine dos monstros vivos (fase 2): toca cada monstro e cada estado sozinho, com o MESMO código do app — o ator
// com os 7 estados, o desenho dos quadros (espelhado, em pixel inteiro), a coreografia, os efeitos dos eventos de
// quadro, o clarão do dano e os blocos no fim da derrota. Fora do app; as folhas vão embutidas na página.
import { clipDuration, frameAt, type Clip } from "../../src/features/game/anim/clip.ts";
import { blockSize, DustFx, FragmentFx, FxSystem, opaqueBlocks, SparkFx, type View } from "../../src/features/game/anim/fx.ts";
import { MonsterActor } from "../../src/features/game/anim/monstros/actor.ts";
import { fxPoint, lerp, standStill, type Choreo, type Pos } from "../../src/features/game/anim/monstros/coreografia.ts";
import { drawFrameRect, frameCanvas, frameRect, HIT_FLASH_MS } from "../../src/features/game/anim/monstros/desenho.ts";
import { framedRig, rigFor, type FramedRigData, type MonsterRig, type MonsterState } from "../../src/features/game/anim/monstros/registro.ts";
import { C } from "../../src/features/game/pixel/official.ts";
import { spritePlace } from "../../src/features/game/scene/paint.ts";
import type { SpriteKey } from "../../src/features/game/sprites/manifest.ts";
import galope from "./lobo-galope.json";

declare global {
  interface Window {
    __SHEETS: Record<string, string>;
  }
}

type Mode = MonsterState | "exit" | "galope" | "corrida";
interface Who {
  id: string;
  name: string;
  sprite: SpriteKey;
  rig: () => MonsterRig;
  modes: { mode: Mode; label: string }[];
}

const STATES: { mode: Mode; label: string }[] = [
  { mode: "entrance", label: "Entrada" },
  { mode: "idle", label: "Espera" },
  { mode: "attack", label: "Ataque" },
  { mode: "hit", label: "Dano" },
  { mode: "defeat", label: "Derrota" },
  { mode: "exit", label: "Saída" },
];

// o galope do lobo (ponto de controle): os mesmos quadros em todos os clipes; a espera toca o ciclo
const g = galope as unknown as { sprite: SpriteKey; size: { w: number; h: number }; frames: FramedRigData["frames"]; galope: { frames: number[]; durations: number[]; events: { frame: number; name: string }[] } };
const GALOPE: FramedRigData = {
  sprite: g.sprite,
  size: g.size,
  sheets: ["lobo-galope.png", "lobo-galope.png"],
  frames: g.frames,
  clips: { entrance: g.galope, idle: g.galope, attack: g.galope, hit: g.galope, defeat: g.galope, exit: g.galope },
};
const GALOPE_CHOREO: Choreo = { fx: { passo: [{ kind: "dust", x: 60, y: 108, n: 3 }] } };

const WHO: Who[] = [
  { id: "slime", name: "Slime", sprite: "monstros/slime", rig: () => rigFor("monstros/slime"), modes: STATES },
  { id: "esqueleto", name: "Esqueleto", sprite: "monstros/esqueleto", rig: () => rigFor("monstros/esqueleto"), modes: STATES },
  {
    id: "lobo",
    name: "Lobo · galope",
    sprite: "monstros/lobo",
    rig: () => framedRig(GALOPE, GALOPE_CHOREO),
    modes: [
      { mode: "corrida", label: "Atravessando a praça" },
      { mode: "galope", label: "No lugar" },
    ],
  },
];

// ---------- imagens ----------

const images = new Map<string, HTMLImageElement>();
function img(file: string): HTMLImageElement | null {
  const hit = images.get(file);
  if (hit) return hit.complete && hit.naturalWidth ? hit : null;
  const src = window.__SHEETS[file];
  if (!src) return null;
  const im = new Image();
  im.src = src;
  images.set(file, im);
  return null;
}

// ---------- estado da vitrine ----------

let who = WHO[0]!;
let mode: Mode = "entrance";
let speed = 1;
let zoom = 1;
let paused = false;
let loop = true;
let t = 0; // tempo da vitrine (ms), com a velocidade aplicada
let actor: MonsterActor;
let exitClip: Clip | null = null;
let exitStart = 0;
let fx = new FxSystem();
let endedAt: number | null = null;
let info = "";

const LOGICAL = { factor: 5, spr: 2 }; // como num celular de 1080 px de largura

function restart(): void {
  t = 0;
  fx = new FxSystem();
  endedAt = null;
  exitClip = null;
  const rig = who.rig();
  actor = new MonsterActor("vitrine", who.sprite, rig, 0);
  if (mode === "entrance") actor.to("spawn", 0);
  else actor.to("idle", 0);
  if (mode === "attack" || mode === "hit" || mode === "defeat") actor.to(mode, 0);
  if (mode === "exit" && rig.framed) {
    const c = rig.framed.clips.exit;
    exitClip = { name: "exit", frames: c.frames, durations: c.durations, mode: "once", events: c.events };
    exitStart = 0;
  }
}

// ---------- palco ----------

const canvas = document.querySelector<HTMLCanvasElement>("#palco")!;
const ctx = canvas.getContext("2d")!;

function stage() {
  const dpr = window.devicePixelRatio || 1;
  const cssW = canvas.clientWidth;
  const cssH = canvas.clientHeight;
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
  }
  const factor = LOGICAL.factor * zoom;
  const W = canvas.width / factor;
  const H = canvas.height / factor;
  return { factor, scale: LOGICAL.spr * zoom, W, H, ground: Math.round(H * 0.78) };
}

function posOf(st: ReturnType<typeof stage>, spot: { x: number; y: number }, hero: { x: number; y: number }): Pos {
  if (mode === "corrida") {
    // do fundo, pela direita, em diagonal até a frente, a 65 pixels por segundo, e de novo
    const from = { x: st.W + 30, y: st.ground - 24 };
    const to = { x: st.W * 0.25, y: st.ground };
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const u = ((t / 1000) * 65) / dist;
    const v = u % 1;
    return { x: lerp(from.x, to.x, v), y: lerp(from.y, to.y, v), flip: true };
  }
  const choreo = actor.rig.choreo;
  const c = { spot, hero, S: 0, W: st.W };
  // a saída aqui é tocada no lugar (na cobrança, o app a coloca onde o monstro atacou)
  if (exitClip) return standStill(spot);
  return choreo?.at?.(actor.state, actor.elapsed(t), c) ?? standStill(spot);
}

function frameNow(): { idx: number; clip: Clip | null; local: number } {
  if (exitClip) {
    const f = frameAt(exitClip, t - exitStart);
    return { idx: f.frame, clip: exitClip, local: t - exitStart };
  }
  const st = actor.state;
  const clip = actor.rig.states[st].clip;
  return { idx: actor.frame(t), clip, local: actor.elapsed(t) };
}

function draw(): void {
  const st = stage();
  const view: View = { ctx, factor: st.factor, ox: 0, oy: 0 };
  ctx.imageSmoothingEnabled = false;
  // céu e chão nas cores do jogo
  ctx.fillStyle = "#3c2262";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#2c2a40";
  ctx.fillRect(0, st.ground * st.factor, canvas.width, canvas.height);
  ctx.fillStyle = "#474861";
  ctx.fillRect(0, st.ground * st.factor, canvas.width, Math.max(2, st.factor * 0.6));

  const spot = { x: Math.round(st.W * (who.id === "esqueleto" ? 0.72 : 0.66)), y: st.ground };
  const hero = { x: Math.round(st.W * 0.18), y: st.ground };
  // herói para escala (e alvo do ataque)
  const heroImg = img("game/protagonista/frente.png");
  if (heroImg && mode !== "corrida" && mode !== "galope") {
    const p = spritePlace({ factor: st.factor }, { key: "protagonista/frente", x: hero.x, y: hero.y, scale: st.scale });
    ctx.drawImage(heroImg, p.sx, p.sy, p.sw, p.sh, p.left, p.top, p.sw * p.k, p.sh * p.k);
  }

  const data = actor.rig.framed!;
  const visible = exitClip ? true : actor.visible();
  if (visible) {
    const pos = posOf(st, spot, hero);
    const place = spritePlace({ factor: st.factor }, { key: who.sprite, x: pos.x, y: pos.y, scale: st.scale, flip: pos.flip });
    const { idx } = frameNow();
    const r = frameRect(data, idx, place, pos.flip);
    const sheet = img(data.sheets[r.sheet]!);
    if (sheet) {
      drawFrameRect(ctx, sheet, r, pos.flip);
      if (!exitClip && actor.state === "hit" && actor.elapsed(t) < HIT_FLASH_MS) ctx.drawImage(frameCanvas(sheet, data, idx, pos.flip, true), r.x, r.y, r.w, r.h);
    }
  }
  fx.draw(view, t);

  const f = frameNow();
  const c = f.clip;
  const total = c ? clipDuration(c) : 0;
  const ev = c?.events?.find((e) => e.frame === frameIndexIn(c, f.local))?.name;
  const shown = c?.mode === "once" ? Math.min(f.local, total) : f.local % Math.max(1, total);
  info = c ? `quadro ${frameIndexIn(c, f.local) + 1} de ${c.frames.length} · ${Math.round(shown)} de ${Math.round(total)} ms${ev ? ` · evento “${ev}”` : ""}` : "";
  document.querySelector("#info")!.textContent = info;
}

function frameIndexIn(c: Clip, local: number): number {
  const d = c.durations ?? c.frames.map(() => 1000 / (c.fps ?? 8));
  const total = d.reduce((a, b) => a + b, 0);
  let x = c.mode === "once" ? Math.min(local, total - 0.001) : local % total;
  for (let i = 0; i < d.length; i++) {
    if (x < d[i]!) return i;
    x -= d[i]!;
  }
  return d.length - 1;
}

/** Efeitos dos eventos de quadro (como na cena do app) e os blocos no fim da derrota. */
function events(prevT: number): void {
  const st = stage();
  const spot = { x: Math.round(st.W * (who.id === "esqueleto" ? 0.72 : 0.66)), y: st.ground };
  const hero = { x: Math.round(st.W * 0.18), y: st.ground };
  const fire = (name: string) => {
    const specs = actor.rig.choreo?.fx?.[name];
    if (!specs) return;
    const pos = posOf(st, spot, hero);
    const place = spritePlace({ factor: st.factor }, { key: who.sprite, x: pos.x, y: pos.y, scale: st.scale, flip: pos.flip });
    specs.forEach((s, i) => {
      if (s.kind === "shake") return;
      const p = fxPoint(s, place, actor.rig.framed!.size.w, pos.flip, st.factor);
      const colors = s.colors?.map((k) => C[k]);
      if (s.kind === "spark") fx.add(new SparkFx(t, p.x, p.y, pos.flip ? -1 : 1, Math.floor(t) + i, colors, s.n ?? 4));
      else fx.add(new DustFx(t, p.x, p.y, Math.floor(t) + i, s.n ?? 4, colors));
    });
  };
  if (exitClip) {
    const c = exitClip;
    const d = c.durations!;
    let at = exitStart;
    c.frames.forEach((_, i) => {
      const ev = c.events?.find((e) => e.frame === i);
      if (ev && at > prevT && at <= t) fire(ev.name);
      at += d[i]!;
    });
    if (t - exitStart >= clipDuration(c) && endedAt === null) endedAt = t;
    return;
  }
  for (const e of actor.update(t)) {
    if (e.name !== "fim") fire(e.name);
    else if (e.state === "defeat") {
      // o último quadro se desfaz em blocos dos próprios pixels
      const data = actor.rig.framed!;
      const pos = standStill(spot);
      const place = spritePlace({ factor: st.factor }, { key: who.sprite, x: pos.x, y: pos.y, scale: st.scale, flip: true });
      const last = data.clips.defeat.frames.at(-1)!;
      const r = frameRect(data, last, place, true);
      const sheet = img(data.sheets[r.sheet]!);
      if (sheet) {
        const cv = frameCanvas(sheet, data, last, true);
        const a = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
        const blocks = opaqueBlocks(r.sw, r.sh, blockSize(r.sw, r.sh), (x, y) => a[(y * cv.width + x) * 4 + 3]!);
        fx.add(new FragmentFx(t, { img: cv, sx: 0, sy: 0, sw: r.sw, sh: r.sh, left: r.x, top: r.y, k: place.k, ground: place.ground }, blocks, r.x + r.w * 0.8, 3000));
      }
      fx.add(new DustFx(t, spot.x, spot.y, 3001));
    }
  }
  const once = mode === "entrance" || mode === "attack" || mode === "hit" || mode === "defeat";
  if (once && endedAt === null && (actor.state === "idle" || actor.state === "hidden") && t > 0) endedAt = t;
}

// ---------- laço ----------

let last = performance.now();
function tick(now: number): void {
  const dt = Math.min(100, now - last);
  last = now;
  if (!paused) advance(dt * speed);
  draw();
  requestAnimationFrame(tick);
}

function advance(dt: number): void {
  const prev = t;
  t += dt;
  events(prev);
  if (loop && endedAt !== null && t - endedAt > 900 && !fx.busy(t)) restart();
}

/** Um quadro para a frente: avança até o começo do próximo quadro do clipe atual. */
function step(): void {
  const f = frameNow();
  const c = f.clip;
  if (!c) return advance(16);
  const d = c.durations ?? c.frames.map(() => 1000 / (c.fps ?? 8));
  const i = frameIndexIn(c, f.local);
  const total = d.reduce((a, b) => a + b, 0);
  let start = 0;
  for (let k = 0; k <= i; k++) start += d[k]!;
  const local = c.mode === "once" ? f.local : f.local % total;
  advance(Math.max(1, start - local + 0.5));
}

// ---------- controles ----------

function chips(sel: string, items: { key: string; label: string }[], current: () => string, pick: (k: string) => void): void {
  const box = document.querySelector(sel)!;
  box.replaceChildren(
    ...items.map((it) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = it.label;
      b.setAttribute("aria-pressed", String(current() === it.key));
      b.addEventListener("click", () => {
        pick(it.key);
        render();
      });
      return b;
    }),
  );
}

function render(): void {
  chips("#quem", WHO.map((w) => ({ key: w.id, label: w.name })), () => who.id, (k) => {
    who = WHO.find((w) => w.id === k)!;
    mode = who.modes[0]!.mode;
    restart();
  });
  chips("#estado", who.modes.map((m) => ({ key: m.mode, label: m.label })), () => mode, (k) => {
    mode = k as Mode;
    restart();
  });
  chips("#vel", [{ key: "1", label: "1×" }, { key: "0.5", label: "½×" }, { key: "0.25", label: "¼×" }, { key: "0.1", label: "1/10×" }], () => String(speed), (k) => (speed = Number(k)));
  chips("#zoom", [{ key: "1", label: "Tamanho do jogo" }, { key: "2", label: "2×" }, { key: "3", label: "3×" }], () => String(zoom), (k) => (zoom = Number(k)));
  const pause = document.querySelector<HTMLButtonElement>("#pausa")!;
  pause.textContent = paused ? "Continuar" : "Pausar";
  pause.setAttribute("aria-pressed", String(paused));
  document.querySelector<HTMLButtonElement>("#repetir")!.setAttribute("aria-pressed", String(loop));
}

document.querySelector("#pausa")!.addEventListener("click", () => {
  paused = !paused;
  render();
});
document.querySelector("#quadro")!.addEventListener("click", () => {
  paused = true;
  step();
  render();
});
document.querySelector("#de-novo")!.addEventListener("click", () => {
  restart();
  render();
});
document.querySelector("#repetir")!.addEventListener("click", () => {
  loop = !loop;
  render();
});

// todas as folhas começam a carregar já
for (const f of Object.keys(window.__SHEETS)) img(f);
restart();
render();
requestAnimationFrame(tick);
