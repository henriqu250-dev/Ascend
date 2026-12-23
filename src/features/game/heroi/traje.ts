// O que o herói veste e segura (docs/rpg-equipamentos.md): monta as peças da prancha de 23/12/2026 sobre o desenho oficial dele.
//
// - Só a espada: os três desenhos do herói (frente, lado e costas), com ela presa à mão. A mão vai por cima do cabo.
// - Com elmo, armadura ou botas da prancha: a arte dessas peças só existe de frente, então ele fica de frente em qualquer
//   direção. O elmo aberto mostra o rosto dele; o que não veste continua dele (cabeça, túnica, cachecol, botas).
// Nenhum desenho é redesenhado: só recortes, encaixe e movimento.
import { swordArt, type ArmorSet, type GearId, type Slot, type SwordArt } from "../../../domain/game/itens.ts";
import { deform, type BodyId, type Motion, type P } from "../combate/corpos.ts";
import type { HeroArt } from "../combate/elenco.ts";
import { PRANCHA } from "../itens-arte/prancha.manifest.ts";
import { FRONT, path, piecesOf, type Box, type Piece, type Polygon } from "./pecas.ts";

export interface Outfit {
  arma: SwordArt | null;
  elmo: ArmorSet | null;
  corpo: ArmorSet | null;
  botas: ArmorSet | null;
}
export const PLAIN: Outfit = { arma: null, elmo: null, corpo: null, botas: null };

const setOf = (id: GearId | null): ArmorSet | null => (id && id !== "armadura" ? (id.slice(id.indexOf("-") + 1) as ArmorSet) : null);
export const outfitOf = (worn: Record<Slot, GearId | null>): Outfit => ({ arma: worn.arma ? swordArt(worn.arma) : null, elmo: setOf(worn.chapeu), corpo: setOf(worn.armadura), botas: setOf(worn.botas) });
export const outfitKey = (o: Outfit): string => [o.arma, o.elmo, o.corpo, o.botas].join("|");
/** Veste alguma peça da prancha: ele fica de frente. */
export const isDressed = (o: Outfit): boolean => Boolean(o.elmo || o.corpo || o.botas);

/** Os arquivos de que o traje precisa, pela chave com que `dress` os procura. */
export function outfitFiles(o: Outfit): [string, string][] {
  const out: [string, string][] = [];
  const armor = (set: ArmorSet, part: string) => out.push([`${set}-${part}`, `game/armaduras/${set}-${part}.png`]);
  if (o.arma) out.push([`espada-${o.arma}`, `game/espadas/${o.arma}.png`]);
  if (o.elmo) {
    armor(o.elmo, "elmo");
    if ("rosto" in PRANCHA.armaduras[o.elmo]) armor(o.elmo, "rosto");
  }
  if (o.corpo) {
    armor(o.corpo, "corpo");
    if (o.corpo !== o.botas) armor(o.corpo, "botas");
  }
  if (o.botas) armor(o.botas, "botas");
  return out;
}

// ---------- medidas ----------

/** O herói de frente, em pixels do arquivo. */
const HERO_W = 135;
const HERO_H = 224;
/** Quanto a armadura e o elmo encolhem para o tamanho dele, e onde encostam: os pés no chão, o queixo no queixo. */
const BODY = { k: 0.587, from: [113, 365], to: [66, 222] } as const;
const HEAD = { k: 0.75, from: [113, 158], to: [64, 102.5] } as const;
/** Botas da prancha na perna do herói, e as do herói na perna da armadura (centro de cada pé). */
const ON_HERO = { k: 0.75, feet: [42, 91] } as const;
const OWN = { k: 0.84, from: [42, 91], to: [44, 88] } as const;

const HEAD_CUT: Polygon = [[0, 0], [135, 0], [135, 86], [112, 92], [95, 93], [84, 98], [74, 101.5], [64, 102.5], [52, 101.5], [42, 97], [33, 93], [0, 92]];
const SCARF: Polygon = [[41, 92], [100, 92], [104, 112], [88, 124], [66, 128], [46, 122], [36, 112]];
const OWN_BOOTS: readonly Polygon[] = [
  [[33, 186], [60, 186], [60, 224], [24, 224], [24, 205]],
  [[74, 186], [100, 186], [108, 205], [108, 224], [74, 224]],
];
/** O braço da armadura, da borda da ombreira à mão, na caixa do manequim (à esquerda; o outro é o espelho). */
const ARM: Polygon = [[0, 197], [56, 196], [68, 206], [68, 222], [62, 240], [52, 254], [49, 275], [40, 290], [0, 290]];
/** Com capa atrás, o corte é rente ao braço, e o pedaço de capa que ele tapava é uma cópia do vizinho. */
const ARM_CAPE: Polygon = [[0, 197], [56, 196], [68, 206], [66, 218], [62, 231], [52, 245], [47, 256], [47, 272], [38, 290], [0, 290]];
const CAPED: readonly ArmorSet[] = ["sombra", "magico", "celestial"];
const PAD: Polygon = [[0, 120], [72, 120], [72, 207], [56, 199], [0, 201]];
const mirror = (p: Polygon): Polygon => p.map(([x, y]) => [226 - x, y] as const);

/** De pixels do desenho do herói para alturas dele. */
const unit = (x: number, y: number): P => ({ x: (x - HERO_W / 2) / HERO_H, y: (HERO_H - y) / HERO_H });
const boxOf = (x: number, y: number, w: number, h: number): Box => ({ ...unit(x, y), w: w / HERO_H, h: h / HERO_H });
interface Fit {
  k: number;
  from: readonly [number, number];
  to: readonly [number, number];
}
interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
const fitBox = (r: Rect, f: Fit): Box => boxOf(f.to[0] + (r.x - f.from[0]) * f.k, f.to[1] + (r.y - f.from[1]) * f.k, r.w * f.k, r.h * f.k);

type Draw = (g: CanvasRenderingContext2D) => void;
function sheet(w: number, h: number, draw: Draw): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  return c;
}
/** Só o que está dentro (ou fora) dos contornos. `r` diz onde o arquivo fica na folha dos contornos. */
const cut = (img: HTMLImageElement, r: Rect, polygons: readonly Polygon[], keep: boolean, before?: Draw): HTMLCanvasElement =>
  sheet(r.w, r.h, (g) => {
    g.translate(-r.x, -r.y);
    before?.(g);
    const layer = sheet(r.w, r.h, (l) => {
      l.translate(-r.x, -r.y);
      if (keep) {
        l.lineWidth = 1.4;
        for (const p of polygons) {
          path(l, p);
          l.fill();
          l.stroke();
        }
        l.globalCompositeOperation = "source-in";
        l.drawImage(img, r.x, r.y);
      } else {
        l.drawImage(img, r.x, r.y);
        l.globalCompositeOperation = "destination-out";
        for (const p of polygons) {
          path(l, p);
          l.fill();
        }
      }
    });
    g.drawImage(layer, r.x, r.y);
  });

// ---------- a espada na mão ----------

interface Hold {
  /** O braço que a leva e o ponto da mão, em pixels do desenho. */
  arm: BodyId;
  hand: readonly [number, number];
  /** Para onde a ponta aponta com o braço parado (graus, a partir da direita, para cima). */
  angle: number;
  /** O punho: quanto a lâmina gira além do braço ao armar, no golpe e com os braços no alto (radianos). */
  back: number;
  strike: number;
  raise: number;
  width: number;
}
const HOLDS: Record<HeroArt | "boneco", Hold> = {
  "heroi-lado": { arm: "heroi-lado#braco", hand: [37, 162], angle: 38, back: 2.7, strike: -1.75, raise: 0, width: 91 },
  "heroi-frente": { arm: "heroi-frente#bracos", hand: [29, 168], angle: 118, back: -0.8, strike: 0.6, raise: 2.2, width: HERO_W },
  "heroi-costas": { arm: "heroi-costas", hand: [92, 166], angle: 58, back: 0, strike: 0, raise: 0, width: 117 },
  boneco: { arm: "boneco#braco-d", hand: [112.5, 170], angle: 62, back: -1.2, strike: -1.6, raise: -1.45, width: HERO_W },
};
const HEIGHTS: Record<HeroArt | "boneco", number> = { "heroi-lado": 217, "heroi-frente": HERO_H, "heroi-costas": 220, boneco: HERO_H };
/** Da mão à ponta, em pixels do herói: a mesma medida para todas. */
const REACH = 116;

export function swordPiece(art: SwordArt, img: HTMLImageElement, on: HeroArt | "boneco"): Piece {
  const s = PRANCHA.espadas[art];
  const h = HOLDS[on];
  const H = HEIGHTS[on];
  const [gx, gy] = s.grip;
  const [dx, dy] = [s.tip[0] - gx, gy - s.tip[1]];
  const k = REACH / Math.hypot(dx, dy) / H;
  const lies = Math.atan2(dy, dx);
  const at = { x: (h.hand[0] - h.width / 2) / H, y: 1 - h.hand[1] / H };
  return {
    id: h.arm,
    art: img,
    rigid: (m) => {
      // a mão, e para onde o braço a levou
      const p = deform(h.arm, at.x, at.y, m);
      const q = deform(h.arm, at.x, at.y + 0.04, m);
      const swing = m.swing ?? 0;
      const arm = Math.atan2(q.y - p.y, q.x - p.x) - Math.PI / 2;
      const a = (h.angle * Math.PI) / 180 + arm + (swing < 0 ? -swing * h.back : swing * h.strike) + (m.raise ?? 0) * h.raise - lies;
      const [c, n] = [Math.cos(a) * k, Math.sin(a) * k];
      const wide = m.turn ?? 1;
      return (u, v) => {
        const [x, y] = [u * s.w - gx, gy - v * s.h];
        return { x: p.x + (x * c - y * n) * wide, y: p.y + x * n + y * c };
      };
    },
  };
}

// ---------- o traje inteiro ----------

type Images = ReadonlyMap<string, HTMLImageElement>;
const whole: Rect = { x: 0, y: 0, w: HERO_W, h: HERO_H };
const wholeBox = boxOf(0, 0, HERO_W, HERO_H);

/** O boneco de frente, de trás para a frente. */
function dollPieces(o: Outfit, hero: HTMLImageElement, images: Images): Piece[] {
  const out: Piece[] = [];
  const get = (key: string) => images.get(key)!;
  const { armaduras } = PRANCHA;
  const arms: Piece[] = [];
  const pads: Piece[] = [];
  const boots = o.botas ? armaduras[o.botas].botas : null;

  if (o.corpo) {
    const r = armaduras[o.corpo].corpo;
    const img = get(`${o.corpo}-corpo`);
    const box = fitBox(r, BODY);
    const caped = CAPED.includes(o.corpo);
    const arm = caped ? ARM_CAPE : ARM;
    // sem elmo, o cachecol dele aparece na gola
    out.push({ id: "boneco", art: cut(hero, whole, [SCARF], true), box: wholeBox });
    // as pernas da própria armadura vão até a canela; as botas escolhidas ficam por cima
    const own = armaduras[o.corpo].botas;
    out.push({ id: "boneco", art: cut(get(`${o.corpo}-botas`), own, [[[0, 0], [226, 0], [226, 336], [0, 336]]], true), box: fitBox(own, BODY) });
    const cape: Draw = (g) => {
      for (const flip of [false, true]) {
        g.save();
        if (flip) {
          g.translate(226, 0);
          g.scale(-1, 1);
        }
        path(g, [[66, 214], [66, 291], [38, 291], [46, 262]]);
        g.clip();
        // a capa ao lado da mão, esticada até onde a mão a tapava
        if (flip) {
          g.translate(226, 0);
          g.scale(-1, 1);
          g.drawImage(img, 226 - 60 - r.x, 226 - r.y, 8, 66, 226 - 68, 226, 32, 66);
        } else g.drawImage(img, 52 - r.x, 226 - r.y, 8, 66, 36, 226, 32, 66);
        g.restore();
      }
    };
    out.push({ id: "boneco", art: cut(img, r, [arm, mirror(arm)], false, caped ? cape : undefined), box });
    arms.push({ id: "boneco#braco-e", art: cut(img, r, [arm], true), box }, { id: "boneco#braco-d", art: cut(img, r, [mirror(arm)], true), box });
    pads.push({ id: "boneco", art: cut(img, r, [PAD, mirror(PAD)], true), box });
  } else {
    const [back] = piecesOf("heroi-frente", hero)!;
    out.push({ ...back!, id: "boneco" });
    out.push({ id: "boneco", art: cut(hero, whole, [HEAD_CUT, FRONT.armL, FRONT.armR], false), box: wholeBox });
    arms.push({ id: "boneco#braco-e", art: cut(hero, whole, [FRONT.armL], true), box: wholeBox }, { id: "boneco#braco-d", art: cut(hero, whole, [FRONT.armR], true), box: wholeBox });
    pads.push({ id: "boneco", art: cut(hero, whole, [FRONT.padL, FRONT.padR], true), box: wholeBox });
  }

  if (boots && o.botas) {
    const img = get(`${o.botas}-botas`);
    if (o.corpo) out.push({ id: "boneco", art: img, box: fitBox(boots, BODY) });
    else {
      const half = Math.round(boots.w / 2);
      [0, 1].forEach((i) => {
        const r = { x: boots.x + i * half, y: boots.y, w: half, h: boots.h };
        const foot = r.x + half * (i ? 0.56 : 0.44);
        out.push({ id: "boneco", art: sheet(half, boots.h, (g) => g.drawImage(img, -i * half, 0)), box: fitBox(r, { k: ON_HERO.k, from: [foot, 365], to: [ON_HERO.feet[i]!, 222.5] }) });
      });
    }
  } else if (o.corpo) {
    OWN_BOOTS.forEach((p, i) => out.push({ id: "boneco", art: cut(hero, whole, [p], true), box: fitBox(whole, { k: OWN.k, from: [OWN.from[i]!, 222], to: [OWN.to[i]!, 222] }) }));
  }

  if (o.elmo) {
    const set = armaduras[o.elmo];
    if ("rosto" in set) out.push({ id: "boneco#cabeca", art: get(`${o.elmo}-rosto`), box: boxOf(set.rosto.x, set.rosto.y, set.rosto.w, set.rosto.h) });
    out.push({ id: "boneco#cabeca", art: get(`${o.elmo}-elmo`), box: fitBox(set.elmo, HEAD) });
  } else out.push({ id: "boneco#cabeca", art: cut(hero, whole, [HEAD_CUT], true), box: wholeBox });

  // a mão por cima do cabo, a ombreira por cima do braço
  if (o.arma) out.push(swordPiece(o.arma, get(`espada-${o.arma}`), "boneco"));
  return [...out, ...arms, ...pads];
}

/** Guarda as peças prontas de um traje: cada desenho do herói é montado uma vez. */
export class Wardrobe {
  readonly outfit: Outfit;
  readonly dressed: boolean;
  private readonly images: Images;
  private readonly made = new Map<HeroArt, readonly Piece[]>();

  constructor(outfit: Outfit, images: Images) {
    this.outfit = outfit;
    this.images = images;
    this.dressed = isDressed(outfit);
  }

  /** As peças para este desenho do herói (com armadura, é sempre o de frente). */
  pieces(art: HeroArt): readonly Piece[] {
    let p = this.made.get(art);
    if (!p) this.made.set(art, (p = this.make(art)));
    return p;
  }

  /** Os desenhos já montados, para a malha soltar a memória quando ele troca de roupa. */
  arts(): Piece["art"][] {
    return [...this.made.values()].flatMap((list) => list.map((p) => p.art));
  }

  private make(art: HeroArt): readonly Piece[] {
    const img = this.images.get(art)!;
    if (this.dressed) return dollPieces(this.outfit, img, this.images);
    const base = piecesOf(art, img) ?? [{ id: art, art: img }];
    const { arma } = this.outfit;
    if (!arma) return base;
    const sword = swordPiece(arma, this.images.get(`espada-${arma}`)!, art);
    // de costas ela fica atrás dele; nos outros, entre o corpo e o braço
    if (art === "heroi-costas") return [sword, ...base];
    const at = base.findIndex((x) => x.id === (art === "heroi-lado" ? "heroi-lado#braco" : "heroi-frente#bracos"));
    return [...base.slice(0, at), sword, ...base.slice(at)];
  }
}

export type { Motion };
