// Combate cartoon (RPG, Etapa 3): o movimento dentro de cada desenho. A prancha oficial tem uma pose por personagem, então
// ninguém ganha pose nova: o desenho é uma malha, e cada parte (asa, cauda, braço, capa, cabeça, patas) se move em volta
// da própria articulação, com o resto do corpo acompanhando de leve. As cores e os traços são os do arquivo.
//
// Coordenadas em alturas do desenho: x a partir do centro (positivo para a direita do arquivo), y a partir dos pés (0) até
// o topo (1). Puro: sem canvas.
import { NPC_IDS, type NpcId } from "../../../domain/game/missoes.ts";
import { PRANCHA } from "../itens-arte/prancha.manifest.ts";
import type { HeroPiece } from "../heroi/pecas.ts";
import type { CreatureId } from "./elenco.ts";

export type BodyId = CreatureId | NpcId | "heroi-lado" | "heroi-frente" | "heroi-costas" | HeroPiece | DollPiece | PetBody | "mercador" | "mercador#manga" | "mercador#braco";

/** O herói vestido com peças da prancha (heroi/traje.ts): só há vista de frente, e as partes se movem juntas. */
export type DollPiece = "boneco" | "boneco#cabeca" | "boneco#braco-e" | "boneco#braco-d";
export type PetArt = keyof typeof PRANCHA.pets;
export type PetBody = `pet-${PetArt}`;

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
  /** Só o herói (heroi/estados.ts). Joelhos: 0 em pé, 1 agachado. */
  crouch?: number;
  /** Pernas abertas, uma à frente da outra (a base do golpe). */
  stance?: number;
  /** Braços para o alto (de frente). */
  raise?: number;
  /** Cabeça: positivo baixa, negativo levanta; `shake` vira para os lados. */
  nod?: number;
  shake?: number;
  /** Virando de um desenho para o outro: a largura do corpo no meio da volta (1 = inteiro). */
  turn?: number;
  /** Só o mercador: o braço no alto (0 a 1) e o balanço da mão (-1 a 1). */
  wave?: number;
  sway?: number;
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

/** Joelhos: a perna dobra entre a bota e o quadril, e o corpo todo desce com ela; os pés não saem do chão. */
function crouch(p: P, m: Required<Motion>, y: number): void {
  if (m.crouch === 0) return;
  p.y -= smooth(0.09, 0.27, y) * 0.115 * m.crouch;
  p.x *= 1 + 0.2 * m.crouch * smooth(0.02, 0.12, y) * smooth(0.3, 0.16, y);
}

/** O quadril das duas pernas e o ombro do herói de lado, e até onde a perna abre. */
const HIP = { perto: { x: -0.002, y: 0.235 }, longe: { x: 0.048, y: 0.24 } } as const;
const SHOULDER = { x: -0.045, y: 0.435 };
const OPEN = 0.62;

/** Ângulo de cada perna: a passada, mais a base do golpe (a de trás fica, a da frente avança). */
const legAngle = (m: Required<Motion>, far: boolean): number => {
  const phase = m.step + (far ? Math.PI : 0);
  return Math.sin(phase) * OPEN * (0.75 + 0.45 * m.run) * m.run + (far ? 0.62 : -0.5) * m.stance;
};

/** Com as pernas abertas o quadril desce: o pé de apoio continua no chão. */
const hipDrop = (m: Required<Motion>): number => HIP.perto.y * (1 - Math.cos(Math.min(Math.abs(legAngle(m, false)), Math.abs(legAngle(m, true)))));

const sideLeg = (far: boolean): Body => (p, m) => {
  const hip = far ? HIP.longe : HIP.perto;
  const phase = m.step + (far ? Math.PI : 0);
  const a = legAngle(m, far);
  const y = p.y;
  // a perna que vem para a frente dobra o joelho; a sola assenta quando toca o chão
  const knee = Math.max(0, Math.cos(phase)) * (0.5 + 0.65 * m.run) * m.run;
  turn(p, hip.x, 0.07, -a * (0.35 + 0.5 * Math.min(1, m.stance)) + knee * 0.2, smooth(0.09, 0.05, y));
  turn(p, hip.x, 0.15, -knee, smooth(0.175, 0.125, y));
  turn(p, hip.x, hip.y, a, 1);
  crouch(p, m, y);
  p.y -= hipDrop(m);
};

const sideArm: Body = (p, m) => {
  turn(p, SHOULDER.x, SHOULDER.y - 0.13, 0.35 * m.run + 0.25 * Math.max(0, -m.swing), smooth(0.33, 0.27, p.y));
  turn(p, SHOULDER.x, SHOULDER.y, m.swing * 1.25 - Math.sin(m.step) * 0.62 * m.run, 1);
  upper(p, m);
};

/** O que vale para tudo do quadril para cima: descer com as pernas e respirar. */
function upper(p: P, m: Required<Motion>): void {
  p.y -= 0.115 * m.crouch + hipDrop(m);
  breathe(p, m, 2600, 0.009);
}

const heroSide: Body = (p, m) => {
  const { x, y } = p;
  // capa: presa no pescoço, a barra voa para trás na corrida
  const cape = smooth(-0.06, -0.15, x) * smooth(0.52, 0.14, y) * smooth(0.02, 0.12, y);
  p.x += cape * (wave(m.t, 1900, y * 5) * 0.022 - m.run * (0.15 + 0.03 * wave(m.t, 190, y * 9)) - Math.max(0, m.lean) * 0.25);
  p.y += cape * (m.run * 0.1 + Math.max(0, m.lean) * 0.12);
  turn(p, 0, 0.55, wave(m.t, 2600, 0.6) * 0.018 - m.swing * 0.05 - m.nod * 0.3, smooth(0.52, 0.62, y));
  p.x += smooth(0.55, 0.75, y) * m.shake * 0.025;
  // pontas do cabelo
  p.x += smooth(0.72, 1, y) * smooth(0.05, -0.2, x) * (wave(m.t, 1500, y * 6) * 0.008 - m.run * 0.03);
  upper(p, m);
};

/** De frente ou de costas: um pé sai do chão por vez, os braços alternam e o corpo pesa para o lado do apoio. */
function march(p: P, m: Required<Motion>, x: number, y: number): void {
  if (m.run === 0) return;
  const s = Math.sin(m.step);
  const side = Math.tanh(x * 30);
  p.y += smooth(0.25, 0.04, y) * Math.max(0, s * side) * 0.075 * m.run;
  p.y += smooth(0.1, 0.16, Math.abs(x)) * smooth(0.22, 0.3, y) * smooth(0.5, 0.42, y) * -s * side * 0.03 * m.run;
  p.x -= smooth(0.05, 0.6, y) * s * 0.022 * m.run;
}

const heroBack: Body = (p, m) => {
  const { x, y } = p;
  const cape = smooth(0.52, 0.12, y) * smooth(0.1, 0.2, y) * smooth(-0.14, -0.04, x);
  p.x += cape * (wave(m.t, 2000, y * 5) * 0.02 + m.run * wave(m.t, 430, y * 7) * 0.03);
  p.y += cape * m.run * 0.035;
  march(p, m, x + 0.02, y);
  crouch(p, m, y);
  turn(p, 0, 0.55, wave(m.t, 2800) * 0.016, smooth(0.52, 0.62, y));
  breathe(p, m, 2600, 0.01);
};

const HEAD = (y: number): number => smooth(0.52, 0.62, y);

const heroFront: Body = (p, m) => {
  const [x0, y0] = [p.x, p.y];
  const cape = smooth(0.17, 0.3, Math.abs(x0)) * smooth(0.55, 0.12, y0);
  p.x += cape * (wave(m.t, 2100, y0 * 5 + Math.sign(x0)) * 0.024 + Math.sign(x0) * m.raise * 0.035);
  march(p, m, x0, y0);
  crouch(p, m, y0);
  turn(p, 0, 0.55, wave(m.t, 3000) * 0.022, HEAD(y0));
  p.y -= HEAD(y0) * m.nod * 0.035;
  p.x += HEAD(y0) * m.shake * 0.03;
  breathe(p, m, 2600, 0.011);
};

/** Os dois braços: giram no ombro, cada um para o seu lado, até o alto. */
const frontArms: Body = (p, m) => {
  const [x0, y0] = [p.x, p.y];
  const s = x0 < 0 ? -1 : 1;
  turn(p, s * 0.15, 0.33, s * m.raise * 0.45, smooth(0.36, 0.3, y0));
  turn(p, s * 0.13, 0.405, s * m.raise * 2.1, 1);
  if (m.raise < 0.5) march(p, m, x0, y0);
  p.y -= 0.115 * m.crouch;
  breathe(p, m, 2600, 0.011);
};

/** O boneco vestido, de frente mas andando de lado: as pernas abrem e fecham, um pé por vez, e o corpo todo acompanha. */
function dollBase(p: P, m: Required<Motion>, x: number, y: number): void {
  const side = Math.tanh(x * 26);
  const leg = smooth(0.3, 0.08, y) * smooth(0.34, 0.2, Math.abs(x));
  p.x += side * leg * (Math.sin(m.step) * 0.06 * m.run + 0.05 * m.stance);
  p.y += Math.max(0, Math.cos(m.step) * side) * 0.075 * m.run * leg;
  crouch(p, m, y);
  breathe(p, m, 2600, 0.01);
}
const doll: Body = (p, m) => {
  const { x, y } = p;
  // capa, saia e pontas do cinto
  p.x += smooth(0.42, 0.16, y) * smooth(0.1, 0.26, Math.abs(x)) * (wave(m.t, 2100, y * 5 + Math.sign(x)) * 0.014 - m.run * 0.03);
  dollBase(p, m, x, y);
};
const dollHead: Body = (p, m) => {
  const { x, y } = p;
  turn(p, 0, 0.55, wave(m.t, 3000) * 0.02 - m.swing * 0.04, 1);
  p.y -= m.nod * 0.035;
  p.x += m.shake * 0.03;
  dollBase(p, m, x, y);
};
/** O ombro do boneco e o quanto cada braço gira: o da arma (à direita do desenho) sobe para armar e desce no golpe. */
export const DOLL_SHOULDER = { x: 0.152, y: 0.462 };
const dollArm = (s: 1 | -1): Body => (p, m) => {
  const beat = Math.sin(m.step) * 0.34 * m.run;
  const a = s > 0 ? (m.swing < 0 ? -m.swing * 2.3 : m.swing * 0.75) + beat + m.raise * 2.05 : -m.raise * 2.05 + beat - Math.abs(m.swing) * 0.3;
  turn(p, s * DOLL_SHOULDER.x, DOLL_SHOULDER.y, a + s * wave(m.t, 2600, 0.8) * 0.02, 1);
  crouch(p, m, 0.4);
  breathe(p, m, 2600, 0.01);
};

/** Os companheiros da prancha: respiram, a cabeça pende de leve, e cada um mexe o que tem para mexer (cauda, asa, folha, chama). */
interface PetWay {
  /** Onde a cabeça se prende, e o quanto ela pende. */
  neck: number;
  /** O que balança: em volta de que ponto, a partir de onde (para fora dele) e quanto. */
  sway?: { x: number; y: number; from: number; to: number; amount: number; ms: number };
  soft?: number;
}
const PETS_WAY: Record<PetArt, PetWay> = {
  dragao: { neck: 0.42, sway: { x: -0.16, y: 0.42, from: -0.2, to: -0.42, amount: 0.12, ms: 1900 } },
  raposa: { neck: 0.42, sway: { x: -0.12, y: 0.12, from: -0.12, to: -0.3, amount: 0.12, ms: 1700 } },
  lobo: { neck: 0.5, sway: { x: -0.2, y: 0.42, from: -0.18, to: -0.34, amount: 0.2, ms: 620 } },
  gato: { neck: 0.5, sway: { x: 0.2, y: 0.12, from: 0.17, to: 0.34, amount: 0.12, ms: 2300 } },
  coruja: { neck: 0.56 },
  slime: { neck: 2, soft: 1 },
  coelho: { neck: 0.42 },
  golem: { neck: 0.6 },
  fenix: { neck: 0.5, sway: { x: 0.18, y: 0.2, from: 0.12, to: 0.3, amount: 0.1, ms: 900 } },
  grifo: { neck: 0.48, sway: { x: 0.16, y: 0.42, from: 0.14, to: 0.36, amount: 0.14, ms: 1500 } },
  ourico: { neck: 2 },
  treant: { neck: 0.48 },
  pinguim: { neck: 0.56, sway: { x: 0, y: 0, from: -9, to: -9, amount: 0.05, ms: 2200 } },
  tartaruga: { neck: 2 },
};
const petBody = (way: PetWay): Body => (p, m) => {
  const { x, y } = p;
  if (way.soft) return slime(p, m);
  const s = way.sway;
  if (s) turn(p, s.x, s.y, wave(m.t, s.ms) * s.amount, s.from < s.to ? smooth(s.from, s.to, x) : s.from > s.to ? smooth(-s.from, -s.to, -x) : smooth(0, 1, y));
  turn(p, 0, way.neck, wave(m.t, 3400, 0.5) * 0.035, smooth(way.neck, way.neck + 0.12, y) * (s && s.from !== s.to ? 1 - smooth(Math.abs(s.from), Math.abs(s.to), Math.sign(s.to) * x) : 1));
  if (m.run > 0) {
    p.y += Math.abs(Math.sin(m.step)) * 0.07 * m.run;
    legs(p, m, 0.2, 0, 0.05);
  }
  breathe(p, m, 1900, 0.018);
};

/** O mercador respira e olha em volta; no aceno o braço abre no ombro, o antebraço sobe no cotovelo e a mão balança. */
const MERCHANT_SHOULDER = { x: -0.207, y: 0.535 };
const MERCHANT_ELBOW = { x: -0.292, y: 0.385 };
const merchantBody: Body = (p, m) => {
  const { y } = p;
  turn(p, -0.02, 0.5, wave(m.t, 3600) * 0.02 - m.wave * 0.035, smooth(0.5, 0.6, y));
  p.x += smooth(0.1, 0.9, y) * wave(m.t, 3600, 0.9) * 0.005;
  breathe(p, m, 2700, 0.011);
};
const merchantSleeve: Body = (p, m) => {
  turn(p, MERCHANT_SHOULDER.x, MERCHANT_SHOULDER.y, -m.wave * 1.1, 1);
  breathe(p, m, 2700, 0.011);
};
const merchantArm: Body = (p, m) => {
  turn(p, MERCHANT_ELBOW.x, MERCHANT_ELBOW.y, -(m.wave * 2.75 + m.sway * 0.32), 1);
  merchantSleeve(p, m);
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
  "heroi-costas": heroBack,
  "heroi-lado#longe": sideLeg(true),
  "heroi-lado#perto": sideLeg(false),
  "heroi-lado#fundo": heroSide,
  "heroi-lado#braco": sideArm,
  "heroi-lado#ombro": heroSide,
  "heroi-frente#fundo": heroFront,
  "heroi-frente#bracos": frontArms,
  "heroi-frente#ombros": heroFront,
  boneco: doll,
  "boneco#cabeca": dollHead,
  "boneco#braco-e": dollArm(-1),
  "boneco#braco-d": dollArm(1),
  mercador: merchantBody,
  "mercador#manga": merchantSleeve,
  "mercador#braco": merchantArm,
  ...(Object.fromEntries(Object.entries(PETS_WAY).map(([id, way]) => [`pet-${id}`, petBody(way)])) as unknown as Record<PetBody, Body>),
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
  const full: Required<Motion> = { t: m.t, lean: m.lean ?? 0, squash: m.squash ?? 1, run: m.run ?? 0, step: m.step ?? 0, swing: m.swing ?? 0, crouch: m.crouch ?? 0, stance: m.stance ?? 0, raise: m.raise ?? 0, nod: m.nod ?? 0, shake: m.shake ?? 0, turn: m.turn ?? 1, wave: m.wave ?? 0, sway: m.sway ?? 0 };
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
  p.x *= full.turn;
  return p;
}
