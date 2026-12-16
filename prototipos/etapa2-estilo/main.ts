// Protótipo do TESTE DE ESTILO da Etapa 2 (16/12/2026). Página separada do aplicativo: não entra no dist nem no
// service worker. Mostra a praça e o interior da casa redesenhados em pixel art de verdade (grade fixa: 1 pixel de
// arte = 4 pixels do aparelho no celular de 1080), o herói respirando, piscando e dando um golpe completo.
// Usa a infraestrutura da Etapa 1 sem mudanças: relógio (congelamento no impacto), clipes, máquina de estados,
// câmera (tremor inteiro), efeitos (corte, faíscas, fragmentos, poeira, texto) e ambiente (vaga-lumes, brasas, folhas).
import { Ambient } from "../../src/features/game/anim/ambient.ts";
import { Camera } from "../../src/features/game/anim/camera.ts";
import { GameClock } from "../../src/features/game/anim/clock.ts";
import { type Clip } from "../../src/features/game/anim/clip.ts";
import { blockSize, DustFx, FloatTextFx, FragmentFx, FxSystem, opaqueBlocks, SlashFx, SparkFx, type SpritePlace, type View } from "../../src/features/game/anim/fx.ts";
import { Animator } from "../../src/features/game/anim/machine.ts";
import { drawText, textWidth } from "../../src/features/game/pixel/font.ts";
import { C } from "../../src/features/game/pixel/official.ts";
import { Pix } from "../../src/features/game/pixel/pix.ts";

declare const ARTE: Record<string, string>; // nome → data URI (injetado pelo build)
declare const QUADROS: { guarda: Meta[]; piscar: Meta[]; golpe: Meta[]; casa: Meta[] };
interface Meta {
  file: string;
  feet: [number, number];
}

// ---------- tela: grade inteira ----------

const PRACA = { w: 400, h: 600 };
const CASA = { w: 270, h: 552 };

interface Screen {
  S: number; // pixels do aparelho por pixel de arte (sempre par: o herói usa S/2)
  vw: number; // largura vista, em pixels de arte
  vh: number;
}

function measure(): Screen {
  const dpr = window.devicePixelRatio || 1;
  const devW = Math.round(window.innerWidth * dpr);
  const devH = Math.round(window.innerHeight * dpr);
  // o maior par que ainda mostra 270 de largura e 520 de altura (celular de 1080: 4; monitor 4K: 4; 1080p: 2)
  const fit = Math.min(devW / 270, devH / 520);
  const S = Math.max(2, 2 * Math.floor(fit / 2));
  return { S, vw: Math.ceil(devW / S), vh: Math.ceil(devH / S) };
}

// ---------- imagens ----------

const images = new Map<string, HTMLImageElement>();
function img(name: string): HTMLImageElement {
  const i = images.get(name);
  if (!i) throw new Error(`imagem ausente: ${name}`);
  return i;
}
async function loadAll(): Promise<void> {
  await Promise.all(
    Object.entries(ARTE).map(
      ([name, uri]) =>
        new Promise<void>((ok, bad) => {
          const i = new Image();
          i.onload = () => ok();
          i.onerror = () => bad(new Error(name));
          i.src = uri;
          images.set(name, i);
        }),
    ),
  );
}

/** Cópia espelhada (o monstro olha para o herói). */
function flipped(src: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext("2d")!;
  g.translate(src.width, 0);
  g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c;
}

/** Silhueta de uma cor (rastro azul do avanço, clarão branco do impacto): só a forma, nenhuma cor do personagem muda. */
const silCache = new Map<string, HTMLCanvasElement>();
function silhouette(src: CanvasImageSource & { width: number; height: number }, color: string, key: string): HTMLCanvasElement {
  const k = `${key}:${color}`;
  const hit = silCache.get(k);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext("2d")!;
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  silCache.set(k, c);
  return c;
}

function alphaReader(c: HTMLCanvasElement): (x: number, y: number) => number {
  const data = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height).data;
  return (x, y) => data[(y * c.width + x) * 4 + 3]!;
}

const pixCache = new WeakMap<Pix, HTMLCanvasElement>();
function pixCanvas(p: Pix): HTMLCanvasElement {
  const hit = pixCache.get(p);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = p.w;
  c.height = p.h;
  c.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(p.data), p.w, p.h), 0, 0);
  pixCache.set(p, c);
  return c;
}
const drawPixAt = (v: View, p: Pix, x: number, y: number, alpha = 1): void => {
  v.ctx.globalAlpha = alpha;
  v.ctx.drawImage(pixCanvas(p), Math.round(x) * v.factor + v.ox, Math.round(y) * v.factor + v.oy, p.w * v.factor, p.h * v.factor);
  v.ctx.globalAlpha = 1;
};
function floatText(text: string, color: number): Pix {
  const p = new Pix(textWidth(text) + 2, 10);
  drawText(p, text, 1, 1, color, C.ink);
  return p;
}

// ---------- herói: clipes e máquina de estados (Etapa 1) ----------

const GOLPE_MS = [70, 150, 60, 60, 45, 55, 110, 130, 150];
const HERO_STATES = {
  guarda: { clip: { name: "guarda", frames: [0, 1, 2, 3], durations: [820, 160, 640, 160], mode: "loop" } satisfies Clip, priority: 0 },
  golpe: {
    clip: {
      name: "golpe",
      frames: [0, 1, 2, 3, 4, 5, 6, 7, 8],
      durations: GOLPE_MS,
      mode: "once",
      events: [
        { frame: 2, name: "avanco" },
        { frame: 4, name: "corte" },
        { frame: 5, name: "impacto" },
        { frame: 7, name: "volta" },
      ],
    } satisfies Clip,
    priority: 3,
    next: "guarda",
  },
};
const startOf = (i: number) => GOLPE_MS.slice(0, i).reduce((a, b) => a + b, 0);
const DASH0 = startOf(2);
const DASH1 = startOf(4);
const BACK0 = startOf(7);
const GOLPE_END = startOf(9);

// ---------- estado do protótipo ----------

const params = new URLSearchParams(location.search);
let scene: "praca" | "casa" = params.get("cena") === "casa" ? "casa" : "praca";
let speed = params.get("lento") ? 0.25 : 1;
const manual = params.has("manual");
const autoplay = !params.has("parado");

let vt = 0; // tempo "real" virtual (permite câmera lenta e captura quadro a quadro)
let clock = new GameClock(0);
const camera = new Camera();
let fx = new FxSystem();
let hero = new Animator(HERO_STATES, "guarda", 0);

const HOME = { x: 146, y: 516 };
const WOLF = { x: 270, y: 516 };
const STRIKE_X = WOLF.x - 56;
type WolfState = "vivo" | "golpeado" | "longe" | "voltando";
let wolf: WolfState = "vivo";
let wolfSince = 0;
let impactAt = -1e9;
let impactReal = -1e9;
let nextAttack = 1800;
let nextBlink = 2600;
let blinkUntil = -1;
let trail: { x: number; y: number; f: number }[] = [];
let lastTrailT = -1e9;

let ambientPraca: Ambient;
let ambientCasa: Ambient;
let wolfImg: HTMLCanvasElement;
let wolfBlocks: { bx: number; by: number }[];
let boardPix: Pix;

function heroFrameName(state: string, f: number, t: number): string {
  if (state === "golpe") return `heroi-golpe-${f}`;
  if (t < blinkUntil && (f === 0 || f === 3)) return "heroi-piscar-0";
  return `heroi-guarda-${f}`;
}

/** Onde o herói está (pixels de arte do mundo) num instante do jogo. */
function heroPos(t: number): { x: number; y: number } {
  if (hero.state !== "golpe") return { ...HOME };
  const s = hero.elapsed(t);
  if (s < DASH0) return { ...HOME };
  if (s < DASH1) {
    const u = (s - DASH0) / (DASH1 - DASH0);
    return { x: Math.round(HOME.x + (STRIKE_X - HOME.x) * u * u), y: HOME.y }; // acelera até o alvo
  }
  if (s < BACK0) return { x: STRIKE_X, y: HOME.y };
  const u = Math.min(1, (s - BACK0) / (GOLPE_END - BACK0));
  const e = u * u * (3 - 2 * u);
  return { x: Math.round(STRIKE_X + (HOME.x - STRIKE_X) * e), y: Math.round(HOME.y - 7 * Math.sin(Math.PI * u)) }; // pulinho para trás
}

function wolfPlace(S: number): SpritePlace {
  const k = S / 2;
  const left = Math.round(WOLF.x - wolfImg.width / 4) * S;
  const top = (WOLF.y - Math.round(wolfImg.height / 2)) * S;
  return { img: wolfImg, sx: 0, sy: 0, sw: wolfImg.width, sh: wolfImg.height, left, top, k, ground: WOLF.y * S };
}

function attack(t: number): void {
  if (wolf !== "vivo" || hero.state !== "guarda") return;
  hero.play("golpe", t, { force: true, restart: true });
  trail = [];
}

function onEvent(name: string, t: number, S: number): void {
  const h = Math.round(wolfImg.height / 2);
  if (name === "avanco") {
    fx.add(new DustFx(t, HOME.x - 6, HOME.y, 11, 9));
  } else if (name === "corte") {
    // o arco acompanha a espada: centro no ombro do herói já no ponto do golpe, de cima para baixo pela frente
    fx.add(new SlashFx(t, STRIKE_X + 2, HOME.y - 26, 27, 1, drawPixAt));
    fx.add(new DustFx(t, STRIKE_X + 4, HOME.y, 12, 7));
  } else if (name === "impacto") {
    impactAt = t;
    impactReal = vt;
    clock.freeze(vt, 90);
    camera.shake(vt, S * 1.5, 260);
    fx.add(new SparkFx(t, WOLF.x - 14, WOLF.y - Math.round(h * 0.5), 1, 21, undefined, 12));
    wolf = "golpeado";
    wolfSince = t;
  }
}

// ---------- desenho ----------

let canvas: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;
let scr: Screen;

function resize(): void {
  scr = measure();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = scr.vw * scr.S;
  canvas.height = scr.vh * scr.S;
  canvas.style.width = `${canvas.width / dpr}px`;
  canvas.style.height = `${canvas.height / dpr}px`;
  ctx.imageSmoothingEnabled = false;
}

/** Desenha uma imagem de arte (1 pixel = S pixels do aparelho) na posição do mundo. */
function art(i: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, x: number, y: number, ox: number, oy: number): void {
  const S = scr.S;
  ctx.drawImage(i, sx, sy, sw, sh, x * S + ox, y * S + oy, sw * S, sh * S);
}

/** Desenha um quadro do herói ou do monstro (1 pixel do sprite = S/2 pixels do aparelho), pés em (x, y) do mundo. */
function sprite(i: CanvasImageSource & { width: number; height: number }, feetX: number, feetY: number, x: number, y: number, ox: number, oy: number, alpha = 1): void {
  const S = scr.S;
  const k = S / 2;
  ctx.globalAlpha = alpha;
  ctx.drawImage(i, x * S + ox - feetX * k, y * S + oy - feetY * k, i.width * k, i.height * k);
  ctx.globalAlpha = 1;
}

/** Sombra de contato pontilhada (só pixels da paleta, metade deles). */
function shadow(cx: number, cy: number, rx: number, ry: number, ox: number, oy: number): void {
  const S = scr.S;
  ctx.fillStyle = "#2a1d2e";
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      if ((x / rx) ** 2 + (y / ry) ** 2 > 1) continue;
      const inner = (x / (rx - 2)) ** 2 + (y / Math.max(1, ry - 1)) ** 2 <= 1;
      if (!inner && (x + y) % 2 !== 0) continue;
      if (inner || (x + y) % 2 === 0) ctx.fillRect((cx + x) * S + ox, (cy + y) * S + oy, S, S);
    }
  }
}

function drawPraca(real: number, t: number): void {
  const S = scr.S;
  const vx = Math.round(PRACA.w / 2 - scr.vw / 2);
  const vy = PRACA.h - scr.vh;
  const cam = camera.offset(real);
  const ox = -vx * S + cam.x;
  const oy = -vy * S + cam.y;
  const view: View = { ctx, factor: S, ox, oy };
  ctx.fillStyle = "#241a3c";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  art(img("praca-fundo"), 0, 0, PRACA.w, PRACA.h, 0, 0, ox, oy);
  // fogueira acesa (quadros desenhados à mão, 10 por segundo)
  const ff = Math.floor(t / 100) % 8;
  art(img("fogueira"), ff * 28, 0, 28, 40, 120 - 14, 446 - 40, ox, oy);
  ambientPraca.draw(view, t);

  // monstro
  const since = t - wolfSince;
  const wolfVisible = wolf === "vivo" || (wolf === "golpeado" && since < 120);
  if (wolf === "vivo" || wolf === "golpeado") shadow(WOLF.x, WOLF.y, 26, 4, ox, oy);
  if (wolfVisible) {
    // clarão branco curtíssimo (aprovado): só durante ~50 ms reais do impacto
    const flash = wolf === "golpeado" && real - impactReal < 50;
    const src = flash ? silhouette(wolfImg, "#ffffff", "lobo") : wolfImg;
    sprite(src, wolfImg.width / 2, wolfImg.height, WOLF.x, WOLF.y, ox, oy);
  }
  if (wolf === "golpeado" && since >= 120) {
    fx.add(new FragmentFx(t, wolfPlace(S), wolfBlocks, (WOLF.x - 30) * S, 31));
    fx.add(new FloatTextFx(t, WOLF.x, WOLF.y - 62, floatText("+25 XP", C.gold4), drawPixAt));
    fx.add(new DustFx(t, WOLF.x, WOLF.y, 32, 9));
    wolf = "longe";
    wolfSince = t;
  } else if (wolf === "longe" && since > 1700) {
    fx.add(new FragmentFx(t, wolfPlace(S), wolfBlocks, 0, 41, true));
    wolf = "voltando";
    wolfSince = t;
  } else if (wolf === "voltando" && since > 560) {
    wolf = "vivo";
    wolfSince = t;
    nextAttack = t + 2000;
  }

  // herói
  const pos = heroPos(t);
  const f = hero.frame(t);
  const name = heroFrameName(hero.state, f, t);
  const meta = QUADROS.golpe[0]!;
  shadow(pos.x, HOME.y, 16, 3, ox, oy);
  if (hero.state === "golpe") {
    const s = hero.elapsed(t);
    if (s >= DASH0 && s < DASH1 + 120 && t - lastTrailT > 22) {
      trail.push({ x: pos.x, y: pos.y, f });
      lastTrailT = t;
      if (trail.length > 4) trail.shift();
    }
    if (s >= DASH1 + 160) trail = [];
    // rastro azul do avanço: silhuetas do próprio quadro, cada vez mais fracas
    trail.forEach((p, i) => {
      if (Math.abs(p.x - pos.x) < 3) return;
      const im = img(`heroi-golpe-${p.f}`);
      const col = i % 2 ? "#8cc2ea" : "#5592d4";
      sprite(silhouette(im, col, `golpe-${p.f}`), meta.feet[0], meta.feet[1], p.x, p.y, ox, oy, 0.18 + 0.14 * i);
    });
  }
  sprite(img(name), meta.feet[0], meta.feet[1], pos.x, pos.y, ox, oy);

  fx.draw(view, t);
  art(img("praca-frente"), 0, 0, PRACA.w, PRACA.h, 0, 0, ox, oy);
}

function drawCasa(real: number, t: number): void {
  const S = scr.S;
  const vx = Math.round(CASA.w / 2 - scr.vw / 2);
  const vy = CASA.h - scr.vh;
  const cam = camera.offset(real);
  const ox = -vx * S + cam.x;
  const oy = -vy * S + cam.y;
  const view: View = { ctx, factor: S, ox, oy };
  ctx.fillStyle = "#2a1d2e";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  art(img("casa-fundo"), 0, 0, CASA.w, CASA.h, 0, 0, ox, oy);
  const ff = Math.floor(t / 95) % 8;
  art(img("casa-fogo"), ff * 44, 0, 44, 52, 78 - 22, 318 + 26 - 52, ox, oy);
  const vf = [0, 1, 0, 2, 3, 0, 2, 1][Math.floor(t / 140) % 8]!;
  art(img("casa-vela"), vf * 7, 0, 7, 11, 46 - 3, 432 - 10, ox, oy);
  ambientCasa.draw(view, t);
  drawPixAt(view, boardPix, 160 + 8, 222 + 9);
  // herói de frente perto da lareira, respirando e piscando
  const cyc = t % 2600;
  const breathe = cyc > 1100 && cyc < 2300;
  const name = t < blinkUntil && !breathe ? "heroi-casa-piscar" : breathe ? "heroi-casa-1" : "heroi-casa-0";
  const m = QUADROS.casa[0]!;
  shadow(118, 414, 14, 3, ox, oy);
  sprite(img(name), m.feet[0], m.feet[1], 118, 414, ox, oy);
  fx.draw(view, t);
}

function boardText(): Pix {
  const p = new Pix(82, 62);
  const rows: [string, string][] = [
    ["Nível", "12"],
    ["XP", "340/500"],
    ["Moedas", "87"],
    ["Chefes", "3"],
  ];
  drawText(p, "Herói", 1, 0, C.gold4, C.wood0, true);
  rows.forEach(([k, v], i) => {
    const y = 15 + i * 12;
    drawText(p, k, 1, y, C.paper2, C.wood0);
    drawText(p, v, 81 - textWidth(v), y, C.gold3, C.wood0);
  });
  return p;
}

function frame(real: number): void {
  const t = clock.at(real);
  for (const e of hero.update(t)) {
    if (e.state === "golpe") onEvent(e.name, t, scr.S);
  }
  if (autoplay && scene === "praca" && t > nextAttack && wolf === "vivo" && hero.state === "guarda") {
    attack(t);
    nextAttack = t + 1e9;
  }
  if (t > nextBlink) {
    // piscar ocasional, nunca durante o golpe
    if (hero.state === "guarda") blinkUntil = t + 120;
    nextBlink = t + 2400 + ((t * 7919) % 3100);
  }
  if (scene === "praca") drawPraca(real, t);
  else drawCasa(real, t);
}

function reset(): void {
  vt = 0;
  clock = new GameClock(0);
  fx = new FxSystem();
  hero = new Animator(HERO_STATES, "guarda", 0);
  wolf = "vivo";
  wolfSince = 0;
  impactAt = -1e9;
  impactReal = -1e9;
  nextAttack = 1800;
  nextBlink = 2600;
  blinkUntil = -1;
  trail = [];
}

function setScene(s: "praca" | "casa"): void {
  scene = s;
  reset();
  document.querySelectorAll<HTMLButtonElement>("[data-cena]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.cena === s)));
  document.getElementById("golpe")!.hidden = s !== "praca";
}

async function boot(): Promise<void> {
  canvas = document.getElementById("tela") as HTMLCanvasElement;
  ctx = canvas.getContext("2d")!;
  await loadAll();
  wolfImg = flipped(img("lobo"));
  const b = blockSize(wolfImg.width, wolfImg.height);
  wolfBlocks = opaqueBlocks(wolfImg.width, wolfImg.height, b, alphaReader(wolfImg));
  boardPix = boardText();
  ambientPraca = new Ambient({
    fireflies: { x0: 80, x1: 330, y0: 400, y1: 520 },
    embers: [
      { x: 120, y: 410, every: 240, spread: 6 },
      { x: 250, y: 330, every: 1400, spread: 2 },
    ],
    leaves: { x0: 70, x1: 210, y: 230, ground: 590 },
  });
  ambientCasa = new Ambient({ fireflies: { x0: 0, x1: 0, y0: -50, y1: -50 }, embers: [{ x: 78, y: 300, every: 300, spread: 10 }], leaves: null }, 3);
  resize();
  window.addEventListener("resize", resize);
  document.querySelectorAll<HTMLButtonElement>("[data-cena]").forEach((btn) => btn.addEventListener("click", () => setScene(btn.dataset.cena as "praca" | "casa")));
  document.getElementById("golpe")!.addEventListener("click", () => attack(clock.at(vt)));
  const lento = document.getElementById("lento") as HTMLButtonElement;
  lento.setAttribute("aria-pressed", String(speed < 1));
  lento.addEventListener("click", () => {
    speed = speed < 1 ? 1 : 0.25;
    lento.setAttribute("aria-pressed", String(speed < 1));
  });
  setScene(scene);
  const api = {
    /** Avança o relógio em `ms` (modo manual, para capturas quadro a quadro) e desenha. */
    step(ms: number): void {
      vt += ms;
      frame(vt);
    },
    attack: () => attack(clock.at(vt)),
    scene: setScene,
    state: () => ({ hero: hero.state, wolf, t: clock.at(vt), S: scr.S, vw: scr.vw, vh: scr.vh }),
  };
  (window as unknown as { __estilo: typeof api }).__estilo = api;
  if (manual) {
    frame(vt);
    return;
  }
  let last = performance.now();
  const loop = (now: number) => {
    vt += Math.min(100, now - last) * speed;
    last = now;
    frame(vt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

void boot();
