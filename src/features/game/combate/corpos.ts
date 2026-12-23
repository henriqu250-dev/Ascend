// Combate cartoon (RPG, Etapa 3): o movimento dentro de cada desenho. A prancha oficial tem uma pose por personagem, então
// ninguém ganha pose nova: o desenho é uma malha, e cada parte (asa, cauda, braço, capa, cabeça, patas) se move em volta
// da própria articulação, com o resto do corpo acompanhando de leve. As cores e os traços são os do arquivo.
//
// Coordenadas em alturas do desenho: x a partir do centro (positivo para a direita do arquivo), y a partir dos pés (0) até
// o topo (1). Puro: sem canvas.
import { NPC_IDS, type NpcId } from "../../../domain/game/missoes.ts";
import type { CreatureId } from "./elenco.ts";

export type BodyId = CreatureId | NpcId | "heroi-lado" | "heroi-frente";

export interface Motion {
  /** Tempo do jogo (ms), já com a fase de cada um. */
  t: number;
  /** Inclinação do corpo a partir dos pés: positivo para a direita do arquivo. */
  lean?: number;
  /** Achatar (menor que 1) ou esticar (maior que 1); a largura compensa. */
  squash?: number;
  /** Passada: 0 parado, 1 correndo; `step` é a fase (radianos). */
  run?: number;
  step?: number;
  /** O golpe: de -1 (braço para trás) a 1 (braço à frente). */
  swing?: number;
}

export interface P {
  x: number;
  y: number;
}

const TAU = Math.PI * 2;
const smooth = (a: number, b: number, x: number): number => {
  const k = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
const wave = (t: number, ms: number, phase = 0): number => Math.sin((t / ms) * TAU + phase);

/** Gira em volta de uma articulação, com peso. */
function turn(p: P, cx: number, cy: number, angle: number, w: number): void {
  if (w <= 0) return;
  const a = angle * w;
  const [dx, dy, c, s] = [p.x - cx, p.y - cy, Math.cos(a), Math.sin(a)];
  p.x = cx + dx * c - dy * s;
  p.y = cy + dx * s + dy * c;
}

type Body = (p: P, m: Required<Motion>) => void;

/** Pernas em tesoura: a da frente e a de trás alternam, presas no quadril. */
function legs(p: P, m: Required<Motion>, hip: number, mid: number, reach: number): void {
  if (m.run === 0) return;
  const w = smooth(hip, 0, p.y) * m.run;
  const side = Math.tanh((p.x - mid) * 26);
  p.x += Math.sin(m.step) * reach * w * side;
  p.y += Math.max(0, Math.cos(m.step) * side) * reach * 0.5 * w;
}

const breathe = (p: P, m: Required<Motion>, ms: number, amp: number): void => {
  const s = wave(m.t, ms);
  p.x *= 1 + amp * 0.8 * s * smooth(0.1, 0.35, p.y) * smooth(0.75, 0.45, p.y);
  p.y *= 1 + amp * s;
};

const heroSide: Body = (p, m) => {
  const { x, y } = p;
  // capa: presa no pescoço, a barra voa para trás na corrida
  const cape = smooth(-0.02, -0.13, x) * smooth(0.52, 0.14, y) * smooth(0.02, 0.12, y);
  p.x += cape * (wave(m.t, 1900, y * 5) * 0.022 - m.run * (0.16 + 0.03 * wave(m.t, 190, y * 9)));
  p.y += cape * m.run * 0.1;
  // braço, no ombro
  const arm = smooth(0.09, 0.03, Math.abs(x + 0.045)) * smooth(0.5, 0.44, y) * smooth(0.2, 0.27, y);
  turn(p, -0.045, 0.47, m.swing * 0.9 + Math.sin(m.step) * 0.5 * m.run, arm);
  legs(p, m, 0.27, 0.02, 0.11);
  turn(p, 0, 0.55, wave(m.t, 2600, 0.6) * 0.018 - m.swing * 0.08, smooth(0.52, 0.62, y));
  // pontas do cabelo
  p.x += smooth(0.72, 1, y) * smooth(0.05, -0.2, x) * (wave(m.t, 1500, y * 6) * 0.008 - m.run * 0.03);
  breathe(p, m, 2600, 0.009);
};

const heroFront: Body = (p, m) => {
  const cape = smooth(0.13, 0.28, Math.abs(p.x)) * smooth(0.55, 0.12, p.y);
  p.x += cape * wave(m.t, 2100, p.y * 5 + Math.sign(p.x)) * 0.024;
  turn(p, 0, 0.55, wave(m.t, 3000) * 0.022, smooth(0.52, 0.62, p.y));
  breathe(p, m, 2600, 0.011);
};

const slime: Body = (p, m) => {
  const s = wave(m.t, 1300);
  p.x *= 1 - 0.05 * s * smooth(1.1, 0, p.y);
  p.y *= 1 + 0.075 * s;
  p.x += p.y * p.y * wave(m.t, 1300, 1.1) * 0.05;
};

const bat: Body = (p, m) => {
  const wing = smooth(0.24, 0.85, Math.abs(p.x));
  const a = wave(m.t, m.run > 0 ? 260 : 460);
  p.y += wing * (a * 0.3 - 0.04) - (1 - wing) * a * 0.035;
  p.x *= 1 - wing * 0.13 * Math.abs(a);
};

const mushroom: Body = (p, m) => {
  breathe(p, m, 1700, 0.028);
  turn(p, 0, 0.42, wave(m.t, 1700, 0.9) * 0.055 + m.swing * -0.2, smooth(0.4, 0.62, p.y));
};

const spider: Body = (p, m) => {
  const leg = smooth(0.24, 0.45, Math.abs(p.x));
  p.y += leg * (wave(m.t, m.run > 0 ? 200 : 900, p.x * 9) * 0.05 * (1 + m.run));
  p.y += (1 - leg) * wave(m.t, 900) * 0.022;
  p.x += leg * m.swing * 0.12;
};

const flame: Body = (p, m) => {
  const up = smooth(0.25, 1, p.y);
  p.x += up * (Math.sin(p.y * 9 - m.t * 0.0085) * 0.06 + Math.sin(p.y * 17 - m.t * 0.014) * 0.022);
  p.y += up * wave(m.t, 430) * 0.045 + smooth(0.2, 0, p.y) * wave(m.t, 700) * 0.02;
};

/** De pé, de frente: cabeça, tronco e o braço da arma (à esquerda do arquivo). */
const walker = (armX: number, armY: number, headY: number, armW = 0.16): Body => (p, m) => {
  const { x, y } = p;
  const arm = smooth(armX + armW * 0.45, armX - armW * 0.5, x) * smooth(headY + 0.55, headY + 0.3, y);
  turn(p, armX + armW * 0.4, armY, -m.swing * 0.95 + wave(m.t, 1500) * 0.07, arm);
  legs(p, m, 0.22, 0, 0.07);
  turn(p, 0, headY, wave(m.t, 1500, 0.8) * 0.045, smooth(headY - 0.02, headY + 0.1, y) * (1 - arm));
  p.x += y * wave(m.t, 1500) * 0.012;
  breathe(p, m, 1500, 0.014);
};

/** De quatro patas, olhando para a esquerda do arquivo. */
const beast = (neck: P, tail: P, wag: number): Body => (p, m) => {
  const { x, y } = p;
  turn(p, tail.x, tail.y, wave(m.t, m.run > 0 ? 260 : 700) * wag, smooth(tail.x, tail.x + 0.14, x));
  if (m.run > 0) {
    // galope: as patas da frente e as de trás se abrem e se juntam
    const w = smooth(0.34, 0, y) * m.run;
    p.x += w * Math.sin(m.step) * 0.16 * (x < 0 ? -1 : 1);
    p.y += Math.abs(Math.sin(m.step)) * 0.05 * m.run;
  }
  turn(p, neck.x, neck.y, wave(m.t, 1900, 0.7) * 0.035 + m.swing * 0.28, smooth(neck.x + 0.06, neck.x - 0.12, x) * smooth(0.12, 0.34, y));
  breathe(p, m, 1300, 0.018);
};

const golem: Body = (p, m) => {
  const { x, y } = p;
  const left = smooth(-0.3, -0.42, x) * smooth(0.02, 0.2, y);
  const right = smooth(0.3, 0.42, x) * smooth(0.02, 0.2, y);
  turn(p, -0.32, 0.72, wave(m.t, 2800) * 0.05 - m.swing * 0.5, left);
  turn(p, 0.32, 0.72, -wave(m.t, 2800) * 0.05, right);
  p.y += smooth(0.3, 0.6, y) * wave(m.t, 2800) * 0.02;
  p.y += smooth(0.6, 0.72, y) * smooth(0.28, 0.16, Math.abs(x)) * wave(m.t, 2800, -0.7) * 0.014;
};

const dragon: Body = (p, m) => {
  const { x, y } = p;
  const beat = wave(m.t, m.run > 0 ? 520 : 2200);
  const power = 0.13 + m.run * 0.3;
  turn(p, -0.42, 0.62, -beat * power, smooth(-0.42, -0.6, x) * smooth(0.18, 0.4, y));
  turn(p, 0.2, 0.62, beat * power, smooth(0.2, 0.42, x) * smooth(0.3, 0.46, y));
  turn(p, -0.05, 0.5, wave(m.t, 2700, 0.8) * 0.035 + m.swing * 0.22, smooth(0.08, -0.1, x) * smooth(0.45, 0.62, y) * smooth(-0.55, -0.48, x));
  const tail = smooth(0.36, 0.62, x) * smooth(0.36, 0.2, y);
  p.y += tail * wave(m.t, 1700, x * 5) * 0.035;
  breathe(p, m, 2700, 0.012);
};

const lich: Body = (p, m) => {
  const { x, y } = p;
  const staff = smooth(-0.2, -0.3, x);
  // a chama do cajado e a barra do manto
  const fire = staff * smooth(0.8, 1, y);
  p.x += fire * Math.sin(y * 24 - m.t * 0.01) * 0.02;
  p.x += smooth(0.3, 0, y) * (1 - staff) * wave(m.t, 2300, x * 7) * 0.028;
  turn(p, -0.18, 0.5, wave(m.t, 2600) * 0.025 - m.swing * 0.3, staff);
  turn(p, 0.05, 0.62, wave(m.t, 3100, 0.5) * 0.025, smooth(0.58, 0.7, y) * (1 - staff));
  breathe(p, m, 2600, 0.012);
};

/** Morador, de frente e em paz: respira, balança a cabeça de leve, e a barra da roupa acompanha. */
const villager: Body = (p, m) => {
  const { x, y } = p;
  p.x += smooth(0.42, 0.1, y) * smooth(0.02, 0.1, y) * smooth(0.12, 0.3, Math.abs(x)) * wave(m.t, 2300, y * 5 + Math.sign(x)) * 0.014;
  turn(p, 0, 0.52, wave(m.t, 3200) * 0.024, smooth(0.5, 0.62, y));
  p.x += smooth(0.1, 0.9, y) * wave(m.t, 3200, 0.9) * 0.006;
  breathe(p, m, 2500, 0.012);
};

const goblin = walker(-0.2, 0.5, 0.5);
const skeleton = walker(-0.2, 0.46, 0.48);
const imp = walker(-0.2, 0.48, 0.48);
const wolf = beast({ x: -0.12, y: 0.42 }, { x: 0.3, y: 0.52 }, 0.2);
const boar = beast({ x: -0.18, y: 0.4 }, { x: 0.52, y: 0.5 }, 0.12);

const BODIES: Record<BodyId, Body> = {
  "heroi-lado": heroSide,
  "heroi-frente": heroFront,
  "slime-verde": slime,
  "slime-azul": slime,
  "slime-roxo": slime,
  "morcego-a": bat,
  "morcego-b": bat,
  "morcego-filhote": bat,
  cogumelo: mushroom,
  aranha: spider,
  "chama-azul": flame,
  "goblin-clava": goblin,
  "goblin-escudo": goblin,
  "goblin-adaga": goblin,
  "esqueleto-espada": skeleton,
  "esqueleto-a": skeleton,
  "esqueleto-b": skeleton,
  "diabrete-tridente": imp,
  "diabrete-lanca": imp,
  "lobo-esquerda": wolf,
  "javali-a": boar,
  "javali-b": boar,
  golem,
  dragao: dragon,
  lich,
  ...(Object.fromEntries(NPC_IDS.map((id) => [id, villager])) as Record<NpcId, Body>),
};

/** Onde vai parar o ponto (x, y) do desenho neste instante. */
export function deform(id: BodyId, x: number, y: number, m: Motion): P {
  const full: Required<Motion> = { t: m.t, lean: m.lean ?? 0, squash: m.squash ?? 1, run: m.run ?? 0, step: m.step ?? 0, swing: m.swing ?? 0 };
  const p = { x, y };
  BODIES[id](p, full);
  if (full.lean !== 0) {
    const up = Math.max(0, p.y);
    p.x += full.lean * up ** 1.35;
    p.y -= Math.abs(full.lean) * 0.16 * up;
  }
  if (full.squash !== 1) {
    p.y *= full.squash;
    p.x /= Math.sqrt(Math.max(0.2, full.squash));
  }
  return p;
}
