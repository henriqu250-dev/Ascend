// O herói na vila (RPG, Etapa 4): onde ele fica para falar com cada um e por onde passa. Em pixels da arte da vila; o chafariz
// e o que está atrás dele não são caminho. Puro.
import { HERO } from "../combate/elenco.ts";
import { depth, SPOTS, VILLAGERS, type Standing } from "./lugares.ts";

export interface Point {
  x: number;
  y: number;
}

/** O chafariz com o canteiro e a folga do corpo; atrás dele ficam a barraca e as caixas. */
const FOUNTAIN = { x: 860, y: 665, rx: 302, ry: 92 } as const;
/** Por onde se dá a volta: os dois lados e a frente. */
const AROUND: readonly Point[] = [{ x: 555, y: 742 }, { x: 860, y: 776 }, { x: 1165, y: 742 }];
/** Lugares na frente da praça para esperar quando não há conversa. */
const REST: readonly Point[] = [{ x: 500, y: 772 }, { x: 700, y: 900 }, { x: 890, y: 905 }, { x: 1080, y: 900 }, { x: 1290, y: 850 }, { x: 1440, y: 790 }];

export function blocked({ x, y }: Point): boolean {
  if (x < 330 || x > 1650 || y < 590 || y > 915) return true;
  const { x: cx, y: cy, rx, ry } = FOUNTAIN;
  return Math.abs(x - cx) < rx && (y < cy || ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1);
}

const far = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

function clear(a: Point, b: Point): boolean {
  const n = Math.max(1, Math.ceil(far(a, b) / 8));
  // as pontas valem mesmo em cima da linha: é onde ele já está ou precisa chegar
  for (let i = 1; i < n; i++) if (blocked({ x: a.x + ((b.x - a.x) * i) / n, y: a.y + ((b.y - a.y) * i) / n })) return false;
  return true;
}

export const lengthOf = (path: readonly Point[]): number => path.slice(1).reduce((s, p, i) => s + far(path[i]!, p), 0);

/** O caminho mais curto de `a` até `b` dando a volta no chafariz. */
export function route(a: Point, b: Point): Point[] {
  const [l, c, r] = AROUND as [Point, Point, Point];
  const ways = [[], [l], [c], [r], [l, c], [c, r], [c, l], [r, c], [l, c, r], [r, c, l]].map((via) => [a, ...via, b]);
  const open = ways.filter((w) => w.slice(1).every((p, i) => clear(w[i]!, p)));
  return open.sort((p, q) => lengthOf(p) - lengthOf(q))[0] ?? [a, b];
}

/** Onde ele está depois de andar `d` pelo caminho, e para onde vai. */
export function along(path: readonly Point[], d: number): Point & { dx: number; dy: number } {
  let left = d;
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1]!, path[i]!];
    const len = far(a, b);
    if (left <= len || i === path.length - 1) {
      const k = len === 0 ? 1 : Math.min(1, left / len);
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, dx: b.x - a.x, dy: b.y - a.y };
    }
    left -= len;
  }
  return { ...path[0]!, dx: 0, dy: 0 };
}

const half = (w: number, y: number) => (w * depth(y)) / 2;
/** Quanto dois corpos se cobrem na largura, se estão em alturas próximas (0 = nada). */
export function overlap(p: Point, who: Standing): number {
  const at = SPOTS[who.spot]!;
  if (Math.abs(p.y - at.y) > 190) return 0;
  return Math.max(0, half(HERO.lado.w, p.y) + half(VILLAGERS[who.npc].w, at.y) - Math.abs(p.x - at.x));
}

/** Ao lado de um morador, um passo à frente dele, do lado livre mais perto de onde o herói vem. */
export function standBy(who: Standing, here: readonly Standing[], from: Point): Point {
  const at = SPOTS[who.spot]!;
  const gap = half(VILLAGERS[who.npc].w, at.y) + half(HERO.lado.w, at.y) + 10;
  const others = here.filter((r) => r.npc !== who.npc);
  const cost = (p: Point) => (blocked(p) ? 1e6 : 0) + others.reduce((s, r) => s + overlap(p, r), 0) * 40 + lengthOf(route(from, p));
  const [a, b] = [{ x: at.x - gap, y: at.y + 5 }, { x: at.x + gap, y: at.y + 5 }];
  return cost(a) <= cost(b) ? a : b;
}

/** Onde esperar, perto de alguém e sem tapar ninguém; `reach` = o mais longe dele que ainda cabe na mesma tela. */
export function restNear(near: Standing | null, here: readonly Standing[], reach = Infinity): Point {
  const at = near ? SPOTS[near.spot]! : { x: 860, y: 900 };
  const cost = (p: Point) => here.reduce((s, r) => s + overlap(p, r), 0) * 40 + far(p, at) + (near && Math.abs(p.x - at.x) > reach ? 1e6 : 0);
  return [...REST].sort((a, b) => cost(a) - cost(b))[0]!;
}
