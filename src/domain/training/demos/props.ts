// Peças de aparelho reaproveitadas nas demonstrações (banco, barra, halter, polia, estofados).
// Tudo genérico: não é o modelo de nenhuma academia, só o suficiente para entender o exercício.
import { combine, cross, normalize, sub, type Joints, type Vec3 } from "./rig.ts";
import type { Prop, Tone } from "./types.ts";

export const X: Vec3 = [1, 0, 0];
export const Y: Vec3 = [0, 1, 0];
export const Z: Vec3 = [0, 0, 1];

export const mid = (a: Vec3, b: Vec3): Vec3 => combine([a, 0.5], [b, 0.5]);
/** Direção a `deg` graus da vertical, inclinada para `toward` (vetor horizontal unitário). */
export const tilt = (deg: number, toward: Vec3): Vec3 => normalize(combine([Y, Math.cos((deg * Math.PI) / 180)], [toward, Math.sin((deg * Math.PI) / 180)]));

/** Ponto da pegada: onde a barra ou o pegador fica na mão. */
export const gripOf = (wrist: Vec3, hand: Vec3): Vec3 => combine([wrist, 1], [normalize(sub(hand, wrist)), 0.045]);
export const gripLeft = (j: Joints) => gripOf(j.wristLeft, j.handLeft);
export const gripRight = (j: Joints) => gripOf(j.wristRight, j.handRight);
export const gripCenter = (j: Joints) => mid(gripLeft(j), gripRight(j));

/**
 * Eixo do pegador atravessando a palma: a direção `prefer` sem a parte que vai ao longo do antebraço.
 * Assim o halter fica sempre perpendicular ao antebraço e as anilhas não entram no braço.
 */
export function palmAxis(j: Joints, side: -1 | 1, prefer: Vec3): Vec3 {
  const f = normalize(side < 0 ? sub(j.wristLeft, j.elbowLeft) : sub(j.wristRight, j.elbowRight));
  const d = prefer[0] * f[0] + prefer[1] * f[1] + prefer[2] * f[2];
  return normalize(combine([prefer, 1], [f, -d]));
}

/** Caixa inclinada: `along` e `across` são direções; os tamanhos são meias-medidas. */
export function slab(center: Vec3, along: Vec3, alongHalf: number, across: Vec3, acrossHalf: number, thickHalf: number, tone: Tone = "estofado"): Prop {
  const a = normalize(along);
  const b = normalize(sub(across, combine([a, a[0] * across[0] + a[1] * across[1] + a[2] * across[2]])));
  const c = normalize(cross(a, b));
  return { kind: "obox", center, axes: [combine([a, alongHalf]), combine([b, acrossHalf]), combine([c, thickHalf])], tone };
}

/** Banco reto: estofado de `half` de meia-largura entre z0 e z1, com pés e base. */
export function bench(half: number, z0: number, z1: number, top = 0.45): Prop[] {
  return [
    { kind: "box", min: [-half, top - 0.07, z0], max: [half, top, z1], tone: "estofado" },
    { kind: "box", min: [-0.05, 0, z0 + 0.08], max: [0.05, top - 0.07, z0 + 0.16], tone: "estrutura" },
    { kind: "box", min: [-0.05, 0, z1 - 0.16], max: [0.05, top - 0.07, z1 - 0.08], tone: "estrutura" },
    { kind: "box", min: [-0.24, 0, z0 + 0.06], max: [0.24, 0.035, z0 + 0.18], tone: "estrutura" },
    { kind: "box", min: [-0.24, 0, z1 - 0.18], max: [0.24, 0.035, z1 - 0.06], tone: "estrutura" },
  ];
}

/** Barra com anilhas: `half` é meio comprimento; `plates`, a distância de cada anilha ao centro. */
export function barbell(center: Vec3, axis: Vec3, half: number, plates: readonly number[], radius = 0.225): Prop[] {
  const n = normalize(axis);
  const at = (d: number) => combine([center, 1], [n, d]);
  const out: Prop[] = [{ kind: "rod", a: at(-half), b: at(half), radius: 0.014, tone: "metal" }];
  for (const d of plates) {
    out.push({ kind: "disc", center: at(d), axis: n, radius, tone: "anilha" });
    out.push({ kind: "disc", center: at(-d), axis: n, radius, tone: "anilha" });
  }
  return out;
}

/** Halter: pegador ao longo de `axis`, anilhas dos dois lados. */
export function dumbbell(center: Vec3, axis: Vec3): Prop[] {
  const n = normalize(axis);
  const at = (d: number) => combine([center, 1], [n, d]);
  return [
    { kind: "rod", a: at(-0.13), b: at(0.13), radius: 0.016, tone: "metal" },
    { kind: "disc", center: at(0.085), axis: n, radius: 0.072, tone: "anilha" },
    { kind: "disc", center: at(0.115), axis: n, radius: 0.072, tone: "anilha" },
    { kind: "disc", center: at(-0.085), axis: n, radius: 0.072, tone: "anilha" },
    { kind: "disc", center: at(-0.115), axis: n, radius: 0.072, tone: "anilha" },
  ];
}

/** Pegador curto atravessando a mão. */
export const handle = (center: Vec3, axis: Vec3, half = 0.07): Prop => {
  const n = normalize(axis);
  return { kind: "rod", a: combine([center, 1], [n, -half]), b: combine([center, 1], [n, half]), radius: 0.017, tone: "metal" };
};

/** Torre de polia: duas colunas, travessa no alto, pilha de anilhas que sobe `lift` metros. */
export function cableTower(z: number, lift: number, height = 2.1): Prop[] {
  return [
    { kind: "box", min: [-0.36, 0, z - 0.17], max: [0.36, 0.05, z + 0.2], tone: "estrutura" },
    { kind: "rod", a: [0.24, 0, z], b: [0.24, height, z], radius: 0.03, tone: "estrutura" },
    { kind: "rod", a: [-0.24, 0, z], b: [-0.24, height, z], radius: 0.03, tone: "estrutura" },
    { kind: "rod", a: [-0.24, height, z], b: [0.24, height, z], radius: 0.03, tone: "estrutura" },
    { kind: "rod", a: [0.07, 0.05, z], b: [0.07, height - 0.2, z], radius: 0.008, tone: "metal" },
    { kind: "rod", a: [-0.07, 0.05, z], b: [-0.07, height - 0.2, z], radius: 0.008, tone: "metal" },
    { kind: "box", min: [-0.13, 0.05, z - 0.06], max: [0.13, 0.36, z + 0.06], tone: "anilha" },
    { kind: "box", min: [-0.13, 0.37 + lift, z - 0.06], max: [0.13, 0.5 + lift, z + 0.06], tone: "anilha" },
  ];
}

/** Banco de máquina: assento e encosto (inclinado `backDeg` graus para trás da vertical). */
export function machineSeat(seatCenter: Vec3, seatHalf: [number, number], backBase: Vec3, backDeg: number, backLength = 0.62, backward: Vec3 = Z): Prop[] {
  const back = tilt(backDeg, backward);
  return [
    { kind: "box", min: [seatCenter[0] - seatHalf[0], seatCenter[1] - 0.05, seatCenter[2] - seatHalf[1]], max: [seatCenter[0] + seatHalf[0], seatCenter[1], seatCenter[2] + seatHalf[1]], tone: "estofado" },
    slab(combine([backBase, 1], [back, backLength / 2]), back, backLength / 2, X, 0.17, 0.035),
    { kind: "rod", a: [seatCenter[0], 0, seatCenter[2]], b: [seatCenter[0], seatCenter[1] - 0.05, seatCenter[2]], radius: 0.04, tone: "estrutura" },
    { kind: "box", min: [seatCenter[0] - 0.28, 0, seatCenter[2] - 0.3], max: [seatCenter[0] + 0.28, 0.04, seatCenter[2] + 0.3], tone: "estrutura" },
  ];
}
