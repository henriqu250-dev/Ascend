// Boneco das demonstrações: esqueleto simples com medidas fixas, posicionado por alvos (bacia,
// direção da coluna, mãos e pés) e resolvido com cinemática inversa de dois ossos em braços e
// pernas. Os ossos nunca mudam de tamanho; mãos e pés ficam exatamente nos alvos quando alcançáveis.
// Tudo puro e testável: o desenho fica em features/training/library/ExerciseDemo.tsx.
// Unidades: metros e segundos. Eixos: x para a direita de quem olha de frente, y para cima, z para a frente.

export type Vec3 = readonly [number, number, number];

export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const length = (a: Vec3): number => Math.hypot(a[0], a[1], a[2]);
export const distance = (a: Vec3, b: Vec3): number => length(sub(a, b));
export const lerp = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export function normalize(a: Vec3): Vec3 {
  const l = length(a);
  return l < 1e-9 ? [0, 1, 0] : scale(a, 1 / l);
}
/** Combinação linear: soma de vetores multiplicados por pesos. */
export function combine(...terms: Array<readonly [Vec3, number]>): Vec3 {
  let out: Vec3 = [0, 0, 0];
  for (const [v, k] of terms) out = add(out, scale(v, k));
  return out;
}

/** Medidas do boneco (adulto de cerca de 1,75 m). */
export const BODY = {
  pelvisToChest: 0.27,
  chestToNeck: 0.2,
  neckToHead: 0.12,
  shoulderHalf: 0.19,
  shoulderDrop: 0.04,
  hipHalf: 0.095,
  hipDrop: 0.05,
  upperArm: 0.29,
  forearm: 0.26,
  hand: 0.08,
  thigh: 0.44,
  shin: 0.43,
  foot: 0.19,
} as const;

/** Alvo de um braço ou perna: onde fica o punho ou o tornozelo, e para onde aponta o cotovelo ou o joelho. */
export interface Limb {
  target: Vec3;
  pole: Vec3;
}

export interface Pose {
  pelvis: Vec3;
  /** Direção da bacia para o pescoço. */
  spine: Vec3;
  /** Para onde o peito está virado. */
  facing: Vec3;
  /**
   * Flexão da coluna, em graus: o tronco de cima (do meio das costas ao pescoço) dobra para a frente
   * em relação ao de baixo (abdominal). 0 ou ausente = coluna reta; negativo = estende para trás.
   */
  bend?: number;
  armLeft: Limb;
  armRight: Limb;
  legLeft: Limb;
  legRight: Limb;
  /** Direção da mão a partir do punho; null = continua o antebraço. */
  handLeft: Vec3 | null;
  handRight: Vec3 | null;
  /** Direção do tornozelo para a ponta do pé. */
  toeLeft: Vec3;
  toeRight: Vec3;
}

export interface Joints {
  pelvis: Vec3;
  chest: Vec3;
  neck: Vec3;
  head: Vec3;
  shoulderLeft: Vec3;
  shoulderRight: Vec3;
  elbowLeft: Vec3;
  elbowRight: Vec3;
  wristLeft: Vec3;
  wristRight: Vec3;
  handLeft: Vec3;
  handRight: Vec3;
  hipLeft: Vec3;
  hipRight: Vec3;
  kneeLeft: Vec3;
  kneeRight: Vec3;
  ankleLeft: Vec3;
  ankleRight: Vec3;
  toeLeft: Vec3;
  toeRight: Vec3;
}

/** Eixos do tronco: para cima (coluna), para a frente (peito) e para a direita da pessoa. */
export function torsoFrame(spine: Vec3, facing: Vec3): { up: Vec3; forward: Vec3; right: Vec3 } {
  const up = normalize(spine);
  const forward = normalize(sub(facing, scale(up, dot(facing, up))));
  return { up, forward, right: cross(forward, up) };
}

/**
 * Dois ossos (braço e antebraço, ou coxa e perna) da raiz até o alvo, com a articulação do meio
 * para o lado do polo. Devolve a articulação do meio, a ponta e quanto faltou para chegar ao alvo.
 */
export function solveTwoBone(root: Vec3, target: Vec3, a: number, b: number, pole: Vec3): { mid: Vec3; end: Vec3; miss: number } {
  const toTarget = sub(target, root);
  const want = length(toTarget);
  const dir = want < 1e-9 ? normalize(pole) : scale(toTarget, 1 / want);
  const reach = Math.min(Math.max(want, Math.abs(a - b) + 1e-6), a + b - 1e-6);
  const cosA = (a * a + reach * reach - b * b) / (2 * a * reach);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  let side = sub(pole, scale(dir, dot(pole, dir)));
  if (length(side) < 1e-6) side = Math.abs(dir[1]) < 0.9 ? cross(dir, [0, 1, 0]) : cross(dir, [1, 0, 0]);
  side = normalize(side);
  const mid = combine([root, 1], [dir, a * cosA], [side, a * sinA]);
  const end = combine([root, 1], [dir, reach]);
  return { mid, end, miss: distance(end, target) };
}

/** Posição de cada articulação para a pose; `miss` é a maior distância que mãos e pés ficaram do alvo. */
/** Eixos do tronco de cima, com a coluna dobrada `bend` graus para a frente. */
export function upperFrame(spine: Vec3, facing: Vec3, bend = 0): { up: Vec3; forward: Vec3; right: Vec3 } {
  const { up, forward, right } = torsoFrame(spine, facing);
  if (!bend) return { up, forward, right };
  const b = (bend * Math.PI) / 180;
  return { up: normalize(combine([up, Math.cos(b)], [forward, Math.sin(b)])), forward: normalize(combine([forward, Math.cos(b)], [up, -Math.sin(b)])), right };
}

export function solvePose(p: Pose): { joints: Joints; miss: number } {
  const { up, right } = torsoFrame(p.spine, p.facing);
  const upper = upperFrame(p.spine, p.facing, p.bend);
  const chest = combine([p.pelvis, 1], [up, BODY.pelvisToChest]);
  const neck = combine([chest, 1], [upper.up, BODY.chestToNeck]);
  const head = combine([neck, 1], [upper.up, BODY.neckToHead], [upper.forward, 0.02]);
  const shoulderLeft = combine([neck, 1], [upper.up, -BODY.shoulderDrop], [right, -BODY.shoulderHalf]);
  const shoulderRight = combine([neck, 1], [upper.up, -BODY.shoulderDrop], [right, BODY.shoulderHalf]);
  const hipLeft = combine([p.pelvis, 1], [up, -BODY.hipDrop], [right, -BODY.hipHalf]);
  const hipRight = combine([p.pelvis, 1], [up, -BODY.hipDrop], [right, BODY.hipHalf]);

  const armL = solveTwoBone(shoulderLeft, p.armLeft.target, BODY.upperArm, BODY.forearm, p.armLeft.pole);
  const armR = solveTwoBone(shoulderRight, p.armRight.target, BODY.upperArm, BODY.forearm, p.armRight.pole);
  const legL = solveTwoBone(hipLeft, p.legLeft.target, BODY.thigh, BODY.shin, p.legLeft.pole);
  const legR = solveTwoBone(hipRight, p.legRight.target, BODY.thigh, BODY.shin, p.legRight.pole);

  const handDir = (custom: Vec3 | null, elbow: Vec3, wrist: Vec3) => normalize(custom ?? sub(wrist, elbow));
  return {
    joints: {
      pelvis: p.pelvis,
      chest,
      neck,
      head,
      shoulderLeft,
      shoulderRight,
      elbowLeft: armL.mid,
      elbowRight: armR.mid,
      wristLeft: armL.end,
      wristRight: armR.end,
      handLeft: combine([armL.end, 1], [handDir(p.handLeft, armL.mid, armL.end), BODY.hand]),
      handRight: combine([armR.end, 1], [handDir(p.handRight, armR.mid, armR.end), BODY.hand]),
      hipLeft,
      hipRight,
      kneeLeft: legL.mid,
      kneeRight: legR.mid,
      ankleLeft: legL.end,
      ankleRight: legR.end,
      toeLeft: combine([legL.end, 1], [normalize(p.toeLeft), BODY.foot]),
      toeRight: combine([legR.end, 1], [normalize(p.toeRight), BODY.foot]),
    },
    miss: Math.max(armL.miss, armR.miss, legL.miss, legR.miss),
  };
}

// ---------- Animação ----------

export interface Keyframe {
  /** Segundos desde o começo do ciclo. */
  at: number;
  pose: Pose;
  /** O que acontece daqui até o próximo quadro-chave (ex.: "Descendo devagar"). */
  phase: string;
  /**
   * Caminho até o próximo quadro-chave (0 a 1), quando a reta entre as poses não serve: na rosca,
   * o punho gira em volta do cotovelo parado em vez de cortar caminho em linha reta.
   */
  path?: (t: number) => Pose;
  /** Sem aceleração e freada: velocidade constante (pedalar, caminhar). */
  linear?: boolean;
}

const lerpLimb = (a: Limb, b: Limb, t: number): Limb => ({ target: lerp(a.target, b.target, t), pole: lerp(a.pole, b.pole, t) });
const lerpDir = (a: Vec3 | null, b: Vec3 | null, t: number): Vec3 | null => (a && b ? normalize(lerp(a, b, t)) : t < 0.5 ? a : b);

export function lerpPose(a: Pose, b: Pose, t: number): Pose {
  return {
    pelvis: lerp(a.pelvis, b.pelvis, t),
    spine: normalize(lerp(a.spine, b.spine, t)),
    facing: normalize(lerp(a.facing, b.facing, t)),
    bend: (a.bend ?? 0) + ((b.bend ?? 0) - (a.bend ?? 0)) * t,
    armLeft: lerpLimb(a.armLeft, b.armLeft, t),
    armRight: lerpLimb(a.armRight, b.armRight, t),
    legLeft: lerpLimb(a.legLeft, b.legLeft, t),
    legRight: lerpLimb(a.legRight, b.legRight, t),
    handLeft: lerpDir(a.handLeft, b.handLeft, t),
    handRight: lerpDir(a.handRight, b.handRight, t),
    toeLeft: normalize(lerp(a.toeLeft, b.toeLeft, t)),
    toeRight: normalize(lerp(a.toeRight, b.toeRight, t)),
  };
}

/**
 * Aceleração e freada suaves entre dois quadros-chave: começa e termina parado e também sem tranco
 * (a aceleração começa e termina em zero), como um movimento controlado de verdade.
 */
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Pose no instante `time` de um ciclo que se repete: os quadros-chave em ordem de `at`, e o último
 * volta para o primeiro no fim do ciclo.
 */
export function poseAt(keys: readonly Keyframe[], cycleSec: number, time: number): { pose: Pose; phase: string; index: number } {
  const t = ((time % cycleSec) + cycleSec) % cycleSec;
  let i = keys.length - 1;
  while (i > 0 && keys[i]!.at > t) i--;
  const from = keys[i]!;
  const to = keys[(i + 1) % keys.length]!;
  const end = i + 1 < keys.length ? to.at : cycleSec;
  const span = end - from.at;
  const raw = span <= 0 ? 0 : Math.min(1, Math.max(0, (t - from.at) / span));
  const k = from.linear ? raw : ease(raw);
  return { pose: from.path ? from.path(k) : lerpPose(from.pose, to.pose, k), phase: from.phase, index: i };
}
