// O herói como boneco articulado (RPG, Etapa 4): pernas, braços e ombreiras são recortes do próprio desenho oficial, feitos
// na hora, para se moverem por cima ou por baixo do corpo sem borrar. Parado, as peças juntas são o desenho original.
//
// Só há pixels do arquivo: onde o braço tapava o corpo aparece uma cópia do pedaço vizinho (túnica, cinto, forro da capa), e a
// parte da perna de trás que a da frente tapava é uma cópia da perna da frente. Nada é pintado nem recolorido.
import { deform, type BodyId, type Motion, type P } from "../combate/corpos.ts";
import type { HeroArt } from "../combate/elenco.ts";

export type HeroPiece = "heroi-lado#longe" | "heroi-lado#perto" | "heroi-lado#braco" | "heroi-lado#ombro" | "heroi-frente#bracos" | "heroi-frente#ombros" | `${"heroi-lado" | "heroi-frente"}#fundo`;

export type Point = readonly [number, number];
export type Polygon = readonly Point[];

// Em pixels do arquivo.
const SIDE = {
  near: [[31.5, 169], [58, 166], [57, 172], [54.5, 181], [51.5, 187], [49.5, 193], [47.5, 201], [51, 205], [57, 209.5], [58.5, 217], [24, 217], [26, 186], [31, 183]],
  far: [[58, 164], [72, 164], [72, 217], [58.5, 217], [57, 209.5], [51, 205], [47.5, 201], [49.5, 193], [51.5, 187], [54.5, 181], [57, 172]],
  arm: [[28, 124], [44, 124.5], [44, 133], [45.5, 139], [45, 149], [47.5, 156], [48.5, 160], [46, 162.5], [42.5, 168.5], [33, 168.5], [30.5, 163], [28, 153], [24, 146], [24, 140], [28.5, 134]],
  pad: [[21, 112], [30, 105.5], [42, 105.5], [51, 112], [50, 121], [46, 125], [28, 125.5], [20, 126]],
} satisfies Record<string, Polygon>;
export const FRONT = {
  armL: [[33, 133], [45, 134], [43.5, 144], [41, 150], [38.5, 160], [36, 170], [34, 173.5], [25, 173.5], [21.5, 167], [24, 156], [27.5, 142], [33, 139.5]],
  armR: [[88, 132], [103, 130.5], [105, 140], [108, 152], [111.5, 166], [109, 172], [99, 175], [93, 168.5], [92, 158], [88.5, 147], [92, 143]],
  padL: [[34, 114], [46, 117], [46, 135], [33, 134.5], [28, 130]],
  padR: [[80, 119], [97, 113], [110, 126], [104, 131.5], [88, 134], [82, 128]],
} satisfies Record<string, Polygon>;
/** Até onde a calça fica no corpo: as pernas saem de baixo dela. */
const HEM = 177;

type Draw = (g: CanvasRenderingContext2D) => void;

export function path(g: CanvasRenderingContext2D, p: Polygon): void {
  g.beginPath();
  p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
}

function canvasOf(img: HTMLImageElement, draw: Draw): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
  draw(c.getContext("2d")!);
  return c;
}

/** O desenho só dentro dos recortes, com um fio de folga para a emenda não aparecer. */
const only = (img: HTMLImageElement, polygons: readonly Polygon[]): HTMLCanvasElement =>
  canvasOf(img, (g) => {
    g.lineWidth = 1.6;
    for (const p of polygons) {
      path(g, p);
      g.fill();
      g.stroke();
    }
    g.globalCompositeOperation = "source-in";
    g.drawImage(img, 0, 0);
  });

/** O desenho sem os recortes. */
const without = (img: HTMLImageElement, polygons: readonly Polygon[], below = Infinity): HTMLCanvasElement =>
  canvasOf(img, (g) => {
    g.drawImage(img, 0, 0);
    g.globalCompositeOperation = "destination-out";
    if (below < Infinity) g.rect(24, below, 48, 60);
    if (below < Infinity) g.fill();
    for (const p of polygons) {
      path(g, p);
      g.fill();
    }
  });

/** Um retângulo no desenho, em alturas dele: canto de cima à esquerda (x a partir do centro, y a partir dos pés). */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Piece {
  id: BodyId;
  art: HTMLCanvasElement | HTMLImageElement;
  /** Sem ele, a peça ocupa o desenho inteiro. */
  box?: Box;
  /** Quem não se dobra (a espada): onde vai parar cada ponto da peça, de 0 a 1 em cada lado. */
  rigid?: (m: Motion) => (u: number, v: number) => P;
}

/** Onde vai parar o ponto (u, v) da peça, em alturas do desenho. */
export function pointOf(piece: Piece, aspect: number, m: Motion): (u: number, v: number) => P {
  if (piece.rigid) return piece.rigid(m);
  const { box } = piece;
  return box ? (u, v) => deform(piece.id, box.x + u * box.w, box.y - v * box.h, m) : (u, v) => deform(piece.id, (u - 0.5) * aspect, 1 - v, m);
}

/** Quem é um desenho só, mas com partes que se movem à parte: o mercador, com a manga e o antebraço do aceno. */
const MERCHANT = {
  sleeve: [[46, 118], [51, 131], [50, 153], [40, 165], [36, 173], [30, 168], [21, 173], [13, 182], [13, 190], [5, 184], [0, 176], [0, 150], [16, 135], [28, 121], [40, 116]],
  arm: [[29, 167], [36, 171], [37, 180], [48, 180], [57, 189], [58, 198], [52, 201], [50, 207], [44, 210], [37, 208], [32, 201], [28, 202], [15, 198], [9, 189], [12, 180], [20, 172]],
  /** O que a mão tapa: a lateral do corpo, entre o colete e as bolsas. */
  hip: [[44, 176], [60, 176], [60, 206], [48, 208], [43, 214], [38, 214], [36, 206], [41, 199]],
} satisfies Record<string, Polygon>;
function buildMerchant(img: HTMLImageElement): Piece[] {
  const { arm, sleeve, hip } = MERCHANT;
  return [
    {
      id: "mercador",
      art: canvasOf(img, (g) => {
        // atrás da mão, só visto no aceno: o avental, o cinto e a bolsa, copiados do pedaço vizinho, com o contorno dele
        g.save();
        path(g, hip);
        g.clip();
        g.drawImage(img, 57, 176, 14, 38, 41, 176, 20, 38);
        g.drawImage(img, 50, 204, 8, 10, 36, 204, 14, 10);
        g.restore();
        g.strokeStyle = "#2a1512";
        g.lineWidth = 1.8;
        g.beginPath();
        g.moveTo(44, 176);
        g.lineTo(41, 199);
        g.lineTo(36, 204);
        g.stroke();
        g.drawImage(without(img, [arm, sleeve]), 0, 0);
      }),
    },
    { id: "mercador#manga", art: only(img, [sleeve]) },
    { id: "mercador#braco", art: only(img, [arm]) },
  ];
}

function build(id: HeroArt, img: HTMLImageElement): Piece[] | null {
  if (id === "heroi-lado") {
    const near = only(img, [SIDE.near]);
    return [
      {
        id: "heroi-lado#longe",
        art: canvasOf(img, (g) => {
          g.drawImage(near, 11, -1.5);
          g.drawImage(only(img, [SIDE.far]), 0, 0);
        }),
      },
      { id: "heroi-lado#perto", art: near },
      {
        id: "heroi-lado#fundo",
        art: canvasOf(img, (g) => {
          // atrás do braço: o forro da capa e a túnica com o cinto
          path(g, SIDE.arm);
          g.clip();
          g.drawImage(img, 19, 163, 7, 12, 23, 124, 12, 45);
          g.drawImage(img, 46, 124, 13, 38, 31, 124, 16, 38);
          g.drawImage(img, 36, 169, 12, 6, 31, 161, 17, 9);
        }),
      },
      { id: "heroi-lado", art: without(img, [SIDE.arm], HEM) },
      { id: "heroi-lado#braco", art: only(img, [SIDE.arm]) },
      { id: "heroi-lado#ombro", art: only(img, [SIDE.pad]) },
    ];
  }
  if (id === "heroi-frente")
    return [
      {
        id: "heroi-frente#fundo",
        art: canvasOf(img, (g) => {
          g.beginPath();
          for (const p of [FRONT.armL, FRONT.armR]) p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
          g.clip();
          g.drawImage(img, 20, 176, 12, 9, 20, 131, 27, 45);
          g.drawImage(img, 98, 177, 14, 8, 86, 129, 27, 47);
        }),
      },
      { id: "heroi-frente", art: without(img, [FRONT.armL, FRONT.armR]) },
      { id: "heroi-frente#bracos", art: only(img, [FRONT.armL, FRONT.armR]) },
      { id: "heroi-frente#ombros", art: only(img, [FRONT.padL, FRONT.padR]) },
    ];
  return null;
}

const built = new WeakMap<HTMLImageElement, Piece[] | null>();

/** As peças de um desenho do herói, de trás para a frente; null para quem é um desenho só. */
export function piecesOf(id: string, img: HTMLImageElement): readonly Piece[] | null {
  if (!id.startsWith("heroi-") && id !== "mercador") return null;
  let p = built.get(img);
  if (p === undefined) built.set(img, (p = id === "mercador" ? buildMerchant(img) : build(id as HeroArt, img)));
  return p;
}
