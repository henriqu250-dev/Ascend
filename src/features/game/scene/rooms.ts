// Casa (16/12/2026): painel da interface sobre o cenário, com o herói e o companheiro da prancha. Layout puro (testável) e
// pintura separada. Equipamento e Lojinha saíram daqui na Etapa 6 (loja/).
import { formatDayCompact } from "../../../domain/time/dates.ts";
import type { DayOutcome, GameState } from "../../../domain/game/engine.ts";
import { ATTRIBUTE_NAMES, type AttributeState } from "../../../domain/game/attributes.ts";
import type { PetId } from "../../../domain/game/pets.ts";
import { BOSS_NAMES, GAME } from "../../../domain/game/rules.ts";
import { drawText, fitText, textWidth } from "../pixel/font.ts";
import { C } from "../pixel/official.ts";
import { Pix } from "../pixel/pix.ts";
import type { Stage } from "../pixel/stage.ts";
import { bar, chip, frame, goldButton, iconButton, ICON_BACK, medallion, type Rect } from "../pixel/ui.ts";
import type { Images } from "../sprites/assets.ts";
import { HERO_SHEETS, scaleFor } from "../sprites/cast.ts";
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

export function houseLayout(s: Stage): RoomLayout & { numbers: { x: number; bottom: number }; evolution: Rect; portrait: Rect; hero: { x: number; y: number; scale: number }; pet: { sprite: SpriteKey; x: number; y: number; scale: number } | null } {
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
  return { ...L, numbers, evolution, portrait: { x: at.x, y: at.y, w: numbers.x - at.x - 2, h: numbers.bottom - at.y - 3 }, hero: { x: at.x + Math.ceil(box.w / 2), y: at.y + Math.ceil(box.h), scale }, pet: null };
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

// ---------- pintura ----------

/** O cenário vivo atrás do painel (quando já carregou), o painel e os personagens, parados (desenho original). */
export function paintRoom(ctx: CanvasRenderingContext2D, s: Stage, images: Images, ui: Pix, sprites: SpriteDraw[], scenery: SceneryPainter | null, t: number, motion: boolean): void {
  clear(ctx, s);
  scenery?.draw(ctx, s.W * s.factor, s.H * s.factor, t, { x: 0, y: 0 }, motion);
  drawPix(ctx, s, ui);
  for (const d of sprites) drawSprite(ctx, s, images, d);
}

export { HERO_SHEETS, spriteBox };
