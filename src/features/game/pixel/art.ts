// Desenhos do Jogo (todos feitos para o ASCEND): herói, monstros, ícones e objetos do cenário.
// Cada letra da grade é uma parte; a legenda diz a rampa de cor. O sombreado e o contorno saem automáticos (sprite.ts).
import type { Material } from "../../../domain/game/rules.ts";
import { materialRamp, RAMPS, OUTLINE, WHITE, type Ramp } from "./palette.ts";
import type { Pix } from "./pix.ts";
import { faded, flipX, renderSprite, rotate90, sprite, upscaleGrid, type Legend, type Sprite } from "./sprite.ts";

const EYE = { color: OUTLINE };
const SHINE = { color: WHITE };

// ---------- Herói ----------

/** Herói virado para a direita. A armadura (A, P, B, G) muda com o material; a espada vai na mão (HERO_HAND). */
export const HERO = sprite(`
....h.....h...........
....hh...hh..h........
.....hhhhhhhhh........
.hh.hhhhhhhhhhh.......
..hhhhhhhhhhhhhh......
hhhhhhhhhhhhhhhhh.....
.hhhhhhhhhhhhhhhs.....
..hhhhhhhhhssshhs.....
.hhhhhhhhssssswess....
..hhhhhhsssssseesss...
...hhhhhsssssssss.....
....hhhhsssssmss......
.....hhh.sssss........
....ccPPPPsssPPP......
...cPPPPPPAAPPPPP.....
...cPPPPAAAAAAPPPP....
..ccPPPAAAAAAAABBBB...
..cccAAAAAAAAAABBBBB..
..cccAAAAAAAAAAABBBkk.
..ccccAAAAAAAAA..Bkkkk
.cccccAAAAAAAAA...kkk.
.cccccllllllgll.......
.ccccuuuuuuuuuuu......
.cccuuuuuuuuuuuuu.....
.cccuuuuuuuuuuuuu.....
.cc...GGG...GGGG......
.cc...GGG...GGGG......
.c....GGG...GGGG......
......GGG....GGG......
.....bbbbb...bbbbb....
.....bbbbb...bbbbbb...
....bbbbbb...bbbbbbb..
`);
/** Onde fica a mão (coordenadas da grade). */
export const HERO_HAND = { x: 19, y: 19 };

function heroLegend(armor: Material, phase: number): Legend {
  const mat = (x: number, y: number): Ramp => materialRamp(armor, x, y, phase);
  return {
    h: { ramp: RAMPS.hair },
    s: { ramp: RAMPS.skin, base: 3 },
    e: EYE,
    w: SHINE,
    m: { ramp: RAMPS.skin, shade: 1 },
    A: { ramp: mat },
    P: { ramp: mat, base: 3 },
    B: { ramp: mat },
    G: { ramp: mat },
    k: { ramp: RAMPS.leather },
    c: { ramp: RAMPS.cape },
    u: { ramp: RAMPS.tunic },
    l: { ramp: RAMPS.leather, shade: 1 },
    g: { ramp: RAMPS.gold, shade: 3 },
    b: { ramp: RAMPS.boots },
  };
}

/** Espada: lâmina na diagonal (cabo embaixo à esquerda), do tamanho pedido. */
export function swordGrid(size: number): Sprite {
  const g = Array.from({ length: size }, () => Array.from({ length: size }, () => "."));
  const put = (x: number, y: number, c: string) => {
    if (x >= 0 && y >= 0 && x < size && y < size) g[y]![x] = c;
  };
  const hilt = Math.max(3, Math.round(size * 0.28));
  // Lâmina: duas diagonais (fio claro em cima, corpo embaixo) e a ponta.
  for (let t = hilt + 1; t < size - 1; t++) {
    put(t, size - 1 - t, "W");
    put(t, size - t, "w");
    if (size >= 18 && t < size - 3) put(t + 1, size - t, "w");
  }
  put(size - 1, 0, "W");
  // Guarda perpendicular, cabo e pomo.
  const gy = size - 1 - hilt;
  for (let k = -2; k <= 2; k++) put(hilt + k, gy + k, "g");
  if (size >= 18) for (let k = -2; k <= 1; k++) put(hilt + k + 1, gy + k, "g");
  const grip = Math.max(2, Math.round(size * 0.14));
  for (let i = 1; i <= grip; i++) put(hilt - i, gy + i, "r");
  put(hilt - grip - 1, gy + grip + 1, "o");
  return { w: size, h: size, rows: g.map((r) => r.join("")) };
}

function swordLegend(material: Material, phase: number): Legend {
  const mat = (x: number, y: number): Ramp => materialRamp(material, x, y, phase);
  return {
    w: { ramp: mat, shade: 2, region: "blade" },
    W: { ramp: mat, shade: 4, region: "blade" },
    g: { ramp: material === "madeira" || material === "pedra" ? RAMPS.leather : RAMPS.gold, region: "guard" },
    r: { ramp: RAMPS.leather, shade: 1 },
    o: { ramp: RAMPS.gold, shade: 3 },
  };
}

const cache = new Map<string, Pix>();
function cached(key: string, make: () => Pix): Pix {
  let p = cache.get(key);
  if (!p) {
    p = make();
    cache.set(key, p);
    if (cache.size > 200) cache.delete(cache.keys().next().value!);
  }
  return p;
}

export function swordPix(material: Material, size: number, phase = 0): Pix {
  return cached(`sword:${material}:${size}:${phase}`, () => renderSprite(swordGrid(size), swordLegend(material, phase)));
}

/** Onde fica o cabo da espada no quadro dela (para encaixar na mão). */
export function swordGrip(size: number): { x: number; y: number } {
  const hilt = Math.max(3, Math.round(size * 0.28));
  return { x: hilt, y: size - hilt + 1 };
}

/** Espada de ferro do botão de atalho. */
export function swordIconPix(): Pix {
  return cached("sword-icon", () => renderSprite(swordGrid(14), swordLegend("ferro", 0)));
}

/** Herói; `scale` 2 desenha a mesma figura com o dobro de detalhe (Casa). */
export function heroPix(armor: Material, phase = 0, scale = 1): Pix {
  return cached(`hero:${armor}:${phase}:${scale}`, () => renderSprite(upscaleGrid(HERO, scale), heroLegend(armor, phase)));
}

// ---------- Monstros ----------

/** Goblin (Rotina), virado para a esquerda: orelhas compridas, capuz na cor da área e uma adaga. */
export const GOBLIN = sprite(`
.......gggggg.......
......gggggggg......
.....gggggggggg.....
gg...gggggggggg...gg
.ggggggwwgggwwgggggg
..gggggwxgggwxgggg..
...ggggggggggggggg..
.....ggtgtgtgtggg...
......ggggggggg.....
.....hhhhhhhhhhh....
....hhhhhhhhhhhhh...
...ggghhhhhhhhhhggg.
..dggghhhhhhhhhhggg.
.ddggshhhhhhhhhh.gg.
dd...shhhhhhhhhh....
.....llllllllllll...
......ppp....ppp....
......ppp....ppp....
.....fffff..fffff...
`);

const goblinLegend: Legend = {
  g: { ramp: RAMPS.goblin },
  w: SHINE,
  x: EYE,
  t: { ramp: RAMPS.bone, shade: 3 },
  h: { ramp: RAMPS.rotina },
  l: { ramp: RAMPS.leather, shade: 1 },
  p: { ramp: RAMPS.goblin, base: 1 },
  f: { ramp: RAMPS.boots },
  d: { ramp: RAMPS.steel, base: 3 },
  s: { ramp: RAMPS.leather },
};

/** Orc (Treino), virado para a esquerda: grandalhão de ombreiras, presas, olhos vermelhos, tanga na cor da área e porrete com cravos. */
export const ORC = sprite(`
...............mmmm..........
..S...........mmmmmm.........
.SSS........oommmmmmoo.......
SSSSS......oooooooooooo......
.SSS......oooooooooooooo.....
SSSSS.....oEEEooooooEEEo.....
.SSS......oRxooooooRxooo.....
..w.......ooooonnoooooooo....
..w.......ottooooooootto.....
..w.......ottooooooootto.....
..w........oojjjjjjjjoo......
..w...ppp...oooooooooo..ppp..
..w..ppppp.oooooooooooopppppp
..w.pppppppoooooooooooopppppp
..w..ppppp.ssoooooooossppppp.
..w...ooo.oooossssssoooo.ooo.
..w..oooooooooossssooooo..ooo
.FFFoooo..ooooooooooooooo.ooo
.FFFooo...oooooooooooooo..ooo
.FFF......cccccccccccccc..FFF
..w.......cccccccccccccc..FFF
..........cccccccccccc.......
..........ooo......ooo.......
..........ooo......ooo.......
.........oooo......oooo......
........bbbbb......bbbbb.....
........bbbbbb.....bbbbbb....
`);

const orcLegend: Legend = {
  o: { ramp: RAMPS.orc },
  E: { ramp: RAMPS.orc, shade: 0 },
  j: { ramp: RAMPS.orc, shade: 1 },
  n: { ramp: RAMPS.orc, shade: 1 },
  R: { ramp: RAMPS.red, shade: 3 },
  x: EYE,
  t: { ramp: RAMPS.bone, base: 3 },
  w: { ramp: RAMPS.wood },
  S: { ramp: RAMPS.steel, base: 3 },
  F: { ramp: RAMPS.orc, base: 3 },
  p: { ramp: RAMPS.steel, base: 3 },
  m: { ramp: RAMPS.hair, base: 1 },
  s: { ramp: RAMPS.leather },
  c: { ramp: RAMPS.treino },
  b: { ramp: RAMPS.boots },
};

/** Gosma (Alimentação): verde da área, com brilho e olhinhos. */
export const SLIME = sprite(`
......ssss......
....ssssssss....
...sssssssssss..
..ssWWsssssssss.
.ssWsssssssssss.
.ssssxwssxwsssss
sssssxxssxxsssss
ssssssssssssssss
sssssssmmsssssss
ssssssssssssssss
.ssssssssssssss.
..ssssssssssss..
`);

const slimeLegend: Legend = {
  s: { ramp: RAMPS.slime },
  W: { ramp: RAMPS.slime, shade: 4 },
  x: EYE,
  w: SHINE,
  m: { ramp: RAMPS.slime, shade: 0 },
};

export type MonsterKind = "goblin" | "orc" | "slime";
const MONSTERS: Record<MonsterKind, [Sprite, Legend]> = { goblin: [GOBLIN, goblinLegend], orc: [ORC, orcLegend], slime: [SLIME, slimeLegend] };

/** Monstro em pé (virado para a esquerda) ou derrubado (deitado e apagado). */
export function monsterPix(kind: MonsterKind, down = false): Pix {
  return cached(`m:${kind}:${down}`, () => {
    const [s, legend] = MONSTERS[kind];
    const p = renderSprite(s, legend);
    return down ? faded(kind === "slime" ? p : rotate90(p, false)) : p;
  });
}

// ---------- Ícones ----------

export const HEART = sprite(`
.rr.rr.
rRrrrrr
rrrrrrr
.rrrrr.
..rrr..
...r...
`);
export const STAR = sprite(`
...y...
...y...
yyyyyyy
.yyyyy.
.yy.yy.
y.....y
`);

export const HOUSE_ICON = sprite(`
......rr......
.....rrrr..cc.
....rrrrrr.cc.
...rrrrrrrrcc.
..rrrrrrrrrrr.
.rrrrrrrrrrrrr
..wwwwwwwwwww.
..wwnnwwwddww.
..wwnnwwwddww.
..wwwwwwwddww.
..wwwwwwwddww.
`);

const iconLegend: Legend = {
  r: { ramp: RAMPS.red },
  R: { ramp: RAMPS.red, shade: 4 },
  y: { ramp: RAMPS.gold },
  w: { ramp: RAMPS.cream },
  n: { ramp: RAMPS.tunic, base: 3 },
  d: { ramp: RAMPS.wood },
  c: { ramp: RAMPS.stone },
};

export function iconPix(icon: Sprite): Pix {
  return cached(`icon:${icon.rows.join("")}`, () => renderSprite(icon, iconLegend));
}

/** Seta de voltar. */
export const BACK_ICON = sprite(`
....aa....
...aa.....
..aa......
.aaaaaaaaa
aaaaaaaaaa
.aaaaaaaaa
..aa......
...aa.....
....aa....
`);

export function backIconPix(): Pix {
  return cached("back", () => renderSprite(BACK_ICON, { a: { ramp: RAMPS.cream, base: 3 } }));
}

// ---------- Armadura em exposição ----------

/** Armadura no suporte (tela de Equipamento): ombreiras (P), peito (A), cinto e saiote (S) no material. */
export const ARMOR_STAND = sprite(`
.....PPP....PPP.....
...PPPPPAAAAPPPPP...
..PPPPPAAAAAAPPPPP..
.PPPPPPAAAAAAPPPPPP.
.PPPPPAAAAAAAAPPPPP.
..PPPAAAAAAAAAAPPP..
....AAAAAAAAAAAA....
....AAAAAAAAAAAA....
....AAAAAAAAAAAA....
.....AAAAAAAAAA.....
.....llllggllll.....
.....SSSSSSSSSS.....
....SSSSSSSSSSSS....
....SSS.SSSS.SSS....
`);

/** Armadura pequena (escada de materiais). */
export const ARMOR_MINI = sprite(`
.PP...PP.
PPPAAAPPP
.PAAAAAP.
..AAAAA..
..AAAAA..
..SSSSS..
`);

function armorLegend(material: Material, phase: number): Legend {
  const mat = (x: number, y: number): Ramp => materialRamp(material, x, y, phase);
  return {
    P: { ramp: mat, base: 3 },
    A: { ramp: mat },
    S: { ramp: mat, base: 1 },
    l: { ramp: RAMPS.leather, shade: 1 },
    g: { ramp: RAMPS.gold, shade: 3 },
  };
}

export function armorPix(material: Material, mini = false, phase = 0, scale = 1): Pix {
  return cached(`armor:${material}:${mini}:${phase}:${scale}`, () => renderSprite(upscaleGrid(mini ? ARMOR_MINI : ARMOR_STAND, scale), armorLegend(material, phase)));
}

/** Versão apagada (material ainda não alcançado). */
export function lockedPix(key: string, src: Pix): Pix {
  return cached(`locked:${key}`, () => {
    const p = faded(src, 1);
    for (let i = 0; i < p.data.length; i += 4) for (let k = 0; k < 3; k++) p.data[i + k] = p.data[i + k]! * 0.55;
    return p;
  });
}

export { flipX };
