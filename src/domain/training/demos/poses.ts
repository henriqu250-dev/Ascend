// Ajudas para montar poses: onde ficam ombros e quadris para uma bacia e uma coluna, e membros
// presos a um ponto fixo (cotovelo ou joelho parado) com o punho ou o tornozelo girando em volta.
import { BODY, combine, normalize, sub, torsoFrame, upperFrame, type Limb, type Pose, type Vec3 } from "./rig.ts";

export interface Trunk {
  pelvis: Vec3;
  spine: Vec3;
  facing: Vec3;
  bend?: number;
}

/** Ombros, quadris e eixos do tronco (os mesmos cálculos do boneco). */
export function trunkPoints(t: Trunk) {
  const lower = torsoFrame(t.spine, t.facing);
  const upper = upperFrame(t.spine, t.facing, t.bend);
  const chest = combine([t.pelvis, 1], [lower.up, BODY.pelvisToChest]);
  const neck = combine([chest, 1], [upper.up, BODY.chestToNeck]);
  const shoulder = (k: -1 | 1) => combine([neck, 1], [upper.up, -BODY.shoulderDrop], [lower.right, k * BODY.shoulderHalf]);
  const hip = (k: -1 | 1) => combine([t.pelvis, 1], [lower.up, -BODY.hipDrop], [lower.right, k * BODY.hipHalf]);
  return { lower, upper, chest, neck, shoulderLeft: shoulder(-1), shoulderRight: shoulder(1), hipLeft: hip(-1), hipRight: hip(1) };
}

/** Membro com a articulação do meio parada em `mid`: a ponta fica a `b` metros dela, na direção `dir`. */
export function hinged(root: Vec3, mid: Vec3, dir: Vec3, b: number): Limb {
  return { target: combine([mid, 1], [normalize(dir), b]), pole: sub(mid, root) };
}

/** Ponto a `a` metros da raiz na direção `dir` (cotovelo ou joelho parado). */
export const along = (root: Vec3, dir: Vec3, a: number): Vec3 => combine([root, 1], [normalize(dir), a]);

/** Direção num plano: `deg` graus a partir de `from` girando em direção a `to` (os dois unitários e perpendiculares). */
export function swing(from: Vec3, to: Vec3, deg: number): Vec3 {
  const r = (deg * Math.PI) / 180;
  return normalize(combine([from, Math.cos(r)], [to, Math.sin(r)]));
}

export function pose(t: Trunk, arms: { left: Limb; right: Limb }, legs: { left: Limb; right: Limb }, extra: { handLeft?: Vec3 | null; handRight?: Vec3 | null; toeLeft: Vec3; toeRight: Vec3 }): Pose {
  return {
    pelvis: t.pelvis,
    spine: t.spine,
    facing: t.facing,
    ...(t.bend ? { bend: t.bend } : {}),
    armLeft: arms.left,
    armRight: arms.right,
    legLeft: legs.left,
    legRight: legs.right,
    handLeft: extra.handLeft ?? null,
    handRight: extra.handRight ?? null,
    toeLeft: extra.toeLeft,
    toeRight: extra.toeRight,
  };
}

export const ARM = BODY.upperArm;
export const FOREARM = BODY.forearm;
export const THIGH = BODY.thigh;
export const SHIN = BODY.shin;
