// Casa, Equipamento e Lojinha (16/12/2026): painéis da interface sobre o mesmo cenário do combate, com o herói,
// os itens e os bichinhos da prancha. Layout puro (testável) e pintura separada.
import { formatDayCompact } from "../../../domain/time/dates.ts";
import type { DayOutcome, GameState } from "../../../domain/game/engine.ts";
import { ATTRIBUTE_NAMES, type AttributeState } from "../../../domain/game/attributes.ts";
import { PETS, type PetId } from "../../../domain/game/pets.ts";
import { BOSS_NAMES, GAME, MATERIAL_NAMES, MATERIALS, type Equipment, type Material } from "../../../domain/game/rules.ts";
import { drawText, drawTextCentered, fitText, textWidth, wrapText } from "../pixel/font.ts";
import { C, type ColorName } from "../pixel/official.ts";
import { Pix } from "../pixel/pix.ts";
import type { Stage } from "../pixel/stage.ts";
import { bar, chip, COIN, frame, goldButton, iconButton, ICON_BACK, medallion, plainButton, type Rect } from "../pixel/ui.ts";
import type { Images } from "../sprites/assets.ts";
import { HERO_SHEETS, petSprite, scaleFor } from "../sprites/cast.ts";
import type { SpriteKey } from "../sprites/manifest.ts";
import type { SceneryPainter } from "../anim/scenery.ts";
import { clear, drawPix, drawSprite, spriteBox, spritePlace, type SpriteDraw } from "./paint.ts";

export interface RoomLayout {
  back: Rect;
  panel: Rect;
}

export function roomLayout(s: Stage): RoomLayout {
  return { back: { x: s.S + 2, y: 2, w: 24, h: 24 }, panel: { x: s.S + 2, y: 30, w: 188, h: s.H - 32 } };
}

/** Moldura, botão de voltar e título; devolve a área de dentro do painel. */
function roomFrame(p: Pix, L: RoomLayout, title: string): Rect {
  iconButton(p, L.back, ICON_BACK);
  const tw = textWidth(title) + 16;
  const t = frame(p, { x: L.back.x + L.back.w + 4, y: 3, w: tw, h: 22 });
  drawText(p, title, t.x + 4, t.y + 4, C.gold3, C.ink);
  return frame(p, L.panel);
}

const MATERIAL_COLOR: Record<Material, ColorName> = {
  madeira: "wood2",
  pedra: "stone2",
  ferro: "stone3",
  ouro: "gold2",
  diamante: "sky3",
  prisma: "purp3",
  cromatica: "dusk2",
};

/** Sete pedrinhas: os materiais alcançados acesos, cada um na cor dele. */
function tierPips(p: Pix, x: number, y: number, tier: number): void {
  MATERIALS.forEach((m, i) => {
    const on = i < tier;
    p.rect(x + i * 8, y, 6, 6, C.ink);
    p.rect(x + i * 8 + 1, y + 1, 4, 4, on ? C[MATERIAL_COLOR[m]] : C.purp1);
    if (on) p.set(x + i * 8 + 1, y + 1, C.white);
  });
}

const OUTCOME: Record<DayOutcome, { label: string; color: "leaf" | "red" | "purp" | "gold" }> = {
  limpa: { label: "limpa", color: "leaf" },
  incompleta: { label: "faltou", color: "red" },
  "sem-onda": { label: "folga", color: "purp" },
  "em-andamento": { label: "hoje", color: "gold" },
};

/** Nada ficou por fazer, mas uma tarefa saiu do dia sem ser feita. */
const EDITED = { label: "editada", color: "red" } as const;

// ---------- Casa ----------

export interface HouseModel {
  name: string;
  state: GameState;
  attributes: readonly AttributeState[];
  /** Dias em que uma tarefa saiu sem ser feita, com o nome dela. */
  edited?: ReadonlyMap<string, string>;
  pet: PetId | null;
}

/** Espessura da moldura do painel (ver `frame`). */
const FRAME = 4;

/** Onde começam os números, a partir da área de dentro do painel, e até onde vai o espaço do herói (os atributos vêm depois). */
const HOUSE_NUMBERS = { x: 66, bottom: 108 };

export function houseLayout(s: Stage): RoomLayout & { numbers: { x: number; bottom: number }; evolution: Rect; hero: { x: number; y: number; scale: number }; pet: { sprite: SpriteKey; x: number; y: number; scale: number } | null } {
  const L = roomLayout(s);
  const numbers = { x: L.panel.x + FRAME + HOUSE_NUMBERS.x, bottom: L.panel.y + FRAME + HOUSE_NUMBERS.bottom };
  const at = { x: L.panel.x + 6, y: L.panel.y + 7 };
  const boxAt = (scale: number) => spriteBox(HERO_SHEETS.frente, scale, s);
  const fits = (scale: number) => at.x + Math.ceil(boxAt(scale).w / 2) + boxAt(scale).w / 2 <= numbers.x && at.y + Math.ceil(boxAt(scale).h) <= numbers.bottom;
  // o herói inteiro dentro da moldura, à esquerda dos números: a maior escala inteira que cabe (em janelas baixas a arte
  // tem poucos pixels do aparelho por pixel, e o herói cresceria sobre os números); na menor delas, metade
  let scale = s.spr + 1;
  while (scale > 1 && !fits(scale)) scale -= 1;
  if (!fits(scale)) scale = 0.5;
  const box = boxAt(scale);
  const evolution = { x: L.panel.x + 8, y: L.panel.y + L.panel.h - 30, w: L.panel.w - 16, h: 22 };
  return { ...L, numbers, evolution, hero: { x: at.x + Math.ceil(box.w / 2), y: at.y + Math.ceil(box.h), scale }, pet: null };
}

/** O bichinho ao lado do herói. Onde não cabe antes dos números, chega para perto dele e, se for largo demais, diminui. */
export function housePet(s: Stage, key: SpriteKey): SpriteDraw {
  const L = houseLayout(s);
  const place = (scale: number) => {
    const d = { key, x: L.hero.x + 30, y: L.hero.y, scale, frame: 0 };
    const p = spritePlace(s, d);
    return { d, right: (p.left + p.sw * p.k) / s.factor, w: (p.sw * p.k) / s.factor };
  };
  let at = place(scaleFor(key, s.spr));
  while (at.right > L.numbers.x && at.w > (L.numbers.x - L.panel.x) / 2) at = place(at.d.scale / 2);
  return { ...at.d, x: at.d.x - Math.max(0, Math.ceil(at.right - L.numbers.x)) };
}

export function houseUi(s: Stage, m: HouseModel): Pix {
  const p = new Pix(s.W, s.H);
  const L = houseLayout(s);
  const ir = roomFrame(p, L, "Casa");
  goldButton(p, L.evolution, "Evolução");
  /** Até onde vai o conteúdo: o botão fica embaixo. */
  const bottom = L.evolution.y - 3;
  const st = m.state;
  const x0 = L.numbers.x;
  drawText(p, fitText(m.name || "Herói", ir.x + ir.w - x0 - 4), x0, ir.y + 4, C.paper2, C.ink);
  medallion(p, x0, ir.y + 16, st.level);
  drawText(p, "Nível", x0 + 24, ir.y + 18, C.purp3);
  drawText(p, String(st.level), x0 + 24, ir.y + 28, C.gold3, null);
  let y = ir.y + 44;
  drawText(p, "Vida", x0, y, C.purp3);
  bar(p, x0, y + 10, ir.x + ir.w - x0 - 4, st.hp / GAME.hpMax, "red");
  drawText(p, `${st.hp} de ${GAME.hpMax}`, x0, y + 19, C.paper2);
  y += 31;
  drawText(p, "XP", x0, y, C.purp3);
  bar(p, x0, y + 10, ir.x + ir.w - x0 - 4, st.xp / st.xpMax, "sky");
  drawText(p, fitText(`${st.xp} de ${st.xpMax} · faltam ${st.xpToNext}`, ir.x + ir.w - x0 - 4), x0, y + 19, C.paper2);
  y = Math.max(y + 34, L.numbers.bottom);
  // os seis atributos em duas colunas: o nome e o nível de cada um
  const half = Math.floor((ir.w - 12) / 2);
  for (let i = 0; i < m.attributes.length && y + 10 <= bottom; i += 2) {
    m.attributes.slice(i, i + 2).forEach((a, col) => {
      const x = ir.x + 6 + col * (half + 3);
      const v = String(a.level);
      drawText(p, fitText(ATTRIBUTE_NAMES[a.id], half - 6 - textWidth(v)), x, y, C.purp3);
      drawText(p, v, x + half - 3 - textWidth(v), y, C.gold3);
      p.rect(x, y + 9, half - 3, 1, C.purp1);
    });
    y += 12;
  }
  const rows: [string, string][] = [
    ["Ondas limpas", String(st.cleanWaves)],
    ["Quedas", String(st.knockouts)],
    ["Chefes derrotados", String(st.bossesDefeated)],
    ["Próximo chefe", st.bossesWaiting > 0 ? `${BOSS_NAMES[st.bossKind]} já vem` : `nível ${st.nextBossLevel}`],
  ];
  for (const [k, v] of rows) {
    if (y + 10 > bottom - 24) break;
    drawText(p, k, ir.x + 6, y, C.purp3);
    drawText(p, v, ir.x + ir.w - 6 - textWidth(v), y, C.paper2);
    p.rect(ir.x + 6, y + 9, ir.w - 12, 1, C.purp1);
    y += 12;
  }
  // as mesmas 7 últimas ondas que a descrição da tela lê, quebrando a linha quando não cabem
  const last = st.days.slice(-7);
  if (last.length && y + 24 <= bottom) {
    drawText(p, "Últimas ondas", ir.x + 6, y + 2, C.purp3);
    let cx = ir.x + 6;
    let cy = y + 12;
    for (const d of last) {
      const o = d.outcome === "incompleta" && d.missed === 0 && m.edited?.has(d.dayKey) ? EDITED : OUTCOME[d.outcome];
      if (cx + textWidth(o.label) + 8 > ir.x + ir.w - 4) {
        cx = ir.x + 6;
        cy += 14;
      }
      if (cy + 12 > bottom) break;
      cx += chip(p, cx, cy, o.label, o.color) + 3;
    }
    // os dias não perfeitos por uma tarefa que saiu dizem qual foi, do mais novo ao mais antigo
    for (const d of [...last].reverse()) {
      const left = d.outcome === "limpa" || d.outcome === "sem-onda" ? undefined : m.edited?.get(d.dayKey);
      if (!left) continue;
      cy += 14;
      if (cy + 10 > bottom) break;
      drawText(p, fitText(`${formatDayCompact(d.dayKey)}: saiu ${left}`, ir.w - 12), ir.x + 6, cy + 2, C.paper2);
    }
  }
  return p;
}

// ---------- Equipamento ----------

export interface ArmoryModel {
  sword: Equipment;
  armor: Equipment;
  cleanToNext: number | null;
  lossCap: number;
}

export function armoryLayout(s: Stage): RoomLayout & { swordIcon: { x: number; y: number }; armorIcon: { x: number; y: number }; hero: { x: number; y: number; scale: number } } {
  const L = roomLayout(s);
  const ir = { x: L.panel.x + 4, y: L.panel.y + 4 };
  return { ...L, hero: { x: ir.x + 150, y: ir.y + 66, scale: s.spr }, swordIcon: { x: ir.x + 22, y: ir.y + 44 }, armorIcon: { x: ir.x + 22, y: ir.y + 122 } };
}

function equipBlock(p: Pix, x: number, y: number, w: number, label: string, e: Equipment, lines: string[], progress: number | null): void {
  drawText(p, `${label} de ${MATERIAL_NAMES[e.material]}`, x, y, C.paper2, C.ink);
  tierPips(p, x, y + 11, e.tier);
  let yy = y + 21;
  for (const l of lines) for (const part of wrapText(l, w)) {
    drawText(p, part, x, yy, C.purp3);
    yy += 10;
  }
  if (progress !== null) bar(p, x, yy + 1, w, progress, "gold");
}

export function armoryUi(s: Stage, m: ArmoryModel): Pix {
  const p = new Pix(s.W, s.H);
  const L = roomLayout(s);
  const ir = roomFrame(p, L, "Equipamento");
  const x = ir.x + 48;
  const w = ir.x + ir.w - x - 34;
  const { sword, armor } = m;
  const swordNext = sword.nextAt === null || sword.nextMaterial === null ? "Material mais alto." : `${sword.points} de ${sword.nextAt} pontos para ${MATERIAL_NAMES[sword.nextMaterial]}.`;
  equipBlock(p, x, ir.y + 8, w, "Espada", sword, [`+${sword.points} de Força`, swordNext], sword.nextAt === null ? null : sword.points / sword.nextAt);
  const armorNext = m.cleanToNext === null || armor.nextMaterial === null ? "Material mais alto." : `Faltam ${m.cleanToNext} ${m.cleanToNext === 1 ? "onda limpa" : "ondas limpas"} para ${MATERIAL_NAMES[armor.nextMaterial]}.`;
  equipBlock(p, x, ir.y + 86, w, "Armadura", armor, [`Um dia ruim tira no máximo ${m.lossCap} XP.`, armorNext], null);
  const note = "A espada cresce com os recordes do treino; a armadura, com as ondas limpas.";
  let y = ir.y + 160;
  for (const line of wrapText(note, ir.w - 12)) {
    if (y + 10 > ir.y + ir.h) break;
    drawText(p, line, ir.x + 6, y, C.purp2);
    y += 10;
  }
  return p;
}

// ---------- Lojinha ----------

export interface ShopModel {
  balance: number;
  owned: readonly PetId[];
  companion: PetId | null;
  selected: PetId | null;
}

export interface ShopCell {
  id: PetId;
  rect: Rect;
  sprite: SpriteKey | null;
  feet: { x: number; y: number };
  scale: number;
}

export function shopLayout(s: Stage): RoomLayout & { cells: ShopCell[]; action: Rect; detail: Rect } {
  const L = roomLayout(s);
  const ir = { x: L.panel.x + 4, y: L.panel.y + 4, w: L.panel.w - 8, h: L.panel.h - 8 };
  const top = ir.y + 18;
  const detailH = 40;
  const gridH = ir.y + ir.h - detailH - 4 - top;
  const cw = Math.floor(ir.w / 3);
  const chh = Math.floor(gridH / 3);
  const cells: ShopCell[] = PETS.map((pet, i) => {
    const rect = { x: ir.x + (i % 3) * cw, y: top + Math.floor(i / 3) * chh, w: cw, h: chh };
    const sprite = petSprite(pet.id, true);
    return { id: pet.id, rect, sprite, feet: { x: rect.x + rect.w / 2, y: rect.y + rect.h - 21 }, scale: sprite ? scaleFor(sprite, s.spr) : 1 };
  });
  const detail = { x: ir.x, y: ir.y + ir.h - detailH, w: ir.w, h: detailH };
  return { ...L, cells, detail, action: { x: detail.x + detail.w - 78, y: detail.y + detail.h - 22, w: 74, h: 19 } };
}

export function shopUi(s: Stage, m: ShopModel): Pix {
  const p = new Pix(s.W, s.H);
  const L = shopLayout(s);
  const ir = roomFrame(p, L, "Lojinha");
  p.blit(COIN, ir.x + 4, ir.y + 4);
  drawText(p, `${m.balance} ${m.balance === 1 ? "moeda" : "moedas"}`, ir.x + 13, ir.y + 3, C.gold3, C.ink);
  for (const c of L.cells) {
    const pet = PETS.find((x) => x.id === c.id)!;
    const sel = m.selected === c.id;
    if (sel) {
      p.rect(c.rect.x + 1, c.rect.y + 1, c.rect.w - 2, c.rect.h - 2, C.purp1);
      p.rect(c.rect.x + 1, c.rect.y + 1, c.rect.w - 2, 1, C.gold2);
      p.rect(c.rect.x + 1, c.rect.y + c.rect.h - 2, c.rect.w - 2, 1, C.gold2);
    }
    if (!c.sprite) drawTextCentered(p, "?", c.feet.x, c.feet.y - 12, C.purp2, null);
    const owned = m.owned.includes(c.id);
    drawTextCentered(p, fitText(pet.name, c.rect.w - 4), c.feet.x, c.rect.y + c.rect.h - 19, owned ? C.paper2 : C.purp3);
    if (owned) drawTextCentered(p, m.companion === c.id ? "com você" : "é seu", c.feet.x, c.rect.y + c.rect.h - 9, m.companion === c.id ? C.leaf4 : C.purp3);
    else {
      const label = `${pet.price}`;
      const w = textWidth(label) + 9;
      const x = Math.round(c.feet.x - w / 2);
      p.blit(COIN, x, c.rect.y + c.rect.h - 10);
      drawText(p, label, x + 9, c.rect.y + c.rect.h - 9, C.gold3);
    }
  }
  const d = L.detail;
  p.rect(d.x, d.y - 1, d.w, 1, C.purp1);
  const sel = m.selected ? PETS.find((x) => x.id === m.selected)! : null;
  if (!sel) {
    drawText(p, "Toque num bichinho.", d.x + 4, d.y + 6, C.purp3);
    drawText(p, "Moedas: 1 por nível, 3 por chefe.", d.x + 4, d.y + 18, C.purp2);
    return p;
  }
  const cell = L.cells.find((c) => c.id === sel.id)!;
  drawText(p, fitText(sel.name, d.w - 84), d.x + 4, d.y + 5, C.paper2, C.ink);
  const owned = m.owned.includes(sel.id);
  const action = shopAction(m, sel.id);
  const sub = !cell.sprite ? "Desenho a caminho." : owned ? (m.companion === sel.id ? "Está com você." : "Está em casa.") : `Custa ${sel.price} ${sel.price === 1 ? "moeda" : "moedas"}.`;
  drawText(p, fitText(sub, d.w - 84), d.x + 4, d.y + 18, C.purp3);
  if (action.kind === "comprar" || action.kind === "levar" || action.kind === "deixar") goldButton(p, L.action, action.label);
  else plainButton(p, L.action, action.label);
  return p;
}

export type ShopAction = { kind: "comprar" | "levar" | "deixar" | "sem-moedas" | "em-breve"; label: string };

export function shopAction(m: ShopModel, id: PetId): ShopAction {
  const pet = PETS.find((x) => x.id === id)!;
  if (!petSprite(id, true)) return { kind: "em-breve", label: "Em breve" };
  if (m.owned.includes(id)) return m.companion === id ? { kind: "deixar", label: "Deixar em casa" } : { kind: "levar", label: "Levar junto" };
  if (m.balance < pet.price) return { kind: "sem-moedas", label: `Faltam ${pet.price - m.balance}` };
  return { kind: "comprar", label: `Comprar` };
}

// ---------- pintura ----------

/** O cenário vivo atrás do painel (quando já carregou), o painel e os personagens, parados (desenho original). */
export function paintRoom(ctx: CanvasRenderingContext2D, s: Stage, images: Images, ui: Pix, sprites: SpriteDraw[], scenery: SceneryPainter | null, t: number, motion: boolean): void {
  clear(ctx, s);
  scenery?.draw(ctx, s.W * s.factor, s.H * s.factor, t, { x: 0, y: 0 }, motion);
  drawPix(ctx, s, ui);
  for (const d of sprites) drawSprite(ctx, s, images, d);
}

export { HERO_SHEETS, spriteBox };
