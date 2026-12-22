// Combate (onda de hoje): o cenário vivo (anim/scenery.ts), o herói à esquerda com o bichinho, cada tarefa pendente é
// um monstro da prancha na praça, o chefe atrás quando está na onda, a interface por cima. Aqui ficam a disposição
// e a interface; as animações e os efeitos estão no roteiro (anim/director.ts).
import type { GameArea, TaskStatus } from "../../../domain/game/engine.ts";
import type { PetId } from "../../../domain/game/pets.ts";
import { BOSS_NAMES, type BossKind } from "../../../domain/game/rules.ts";
import { drawText, textWidth } from "../pixel/font.ts";
import { C } from "../pixel/official.ts";
import { Pix } from "../pixel/pix.ts";
import { touchPx, type Stage } from "../pixel/stage.ts";
import { ARROW, banner, chip, frame, goldButton, hud, iconButton, ICON_HOUSE, ICON_SHOP, ICON_SWORD, waveSign, type Rect } from "../pixel/ui.ts";
import { fitText } from "../pixel/font.ts";
import { bossSprite, HERO_SHEETS, monstersForWave, monsterSprite, petSprite, scaleFor, type MonsterId } from "../sprites/cast.ts";
import type { SpriteKey } from "../sprites/manifest.ts";
import { spriteBox } from "./paint.ts";

export interface BattleTask {
  key: string;
  area: GameArea;
  name: string;
  status: TaskStatus;
  xp: number;
}

export interface BattleInfo {
  title: string;
  line: string;
  status: string;
  statusColor: "red" | "leaf" | "gold" | "purp";
  /** Texto do botão (ex.: "Rotina ›"). */
  go: string;
}

export interface BattleModel {
  tasks: readonly BattleTask[];
  level: number;
  xp: number;
  xpMax: number;
  hp: number;
  hpMax: number;
  coins: number;
  wave: number;
  done: number;
  missed: number;
  clean: boolean;
  /** As tarefas que saíram de hoje sem serem feitas (o dia não pode ser perfeito), ou null. */
  leftUndone?: string | null;
  boss: { kind: BossKind; state: "lutando" | "derrotado" } | null;
  pet: PetId | null;
  selected: string | null;
  info: BattleInfo | null;
}

export interface Slot {
  key: string;
  monster: MonsterId;
  sprite: SpriteKey;
  x: number;
  y: number;
  scale: number;
  hit: Rect;
  /** Fase do sobe e desce (para não andarem todos juntos). */
  phase: number;
}

export interface BattleLayout {
  hud: Rect;
  wave: Rect;
  sword: Rect;
  house: Rect;
  shop: Rect;
  hero: { x: number; y: number; scale: number };
  pet: { sprite: SpriteKey; x: number; y: number; scale: number } | null;
  boss: { sprite: SpriteKey; x: number; y: number; scale: number; hit: Rect } | null;
  slots: Slot[];
  /** Tarefas pendentes que não couberam na praça. */
  hidden: string[];
  decor: { sprite: SpriteKey; x: number; y: number; scale: number }[];
  info: Rect | null;
  go: Rect | null;
}

/** Linha dos pés no meio da praça (a arena é presa pela base). */
export const feetLine = (H: number) => H - 117;

// O cenário novo já tem lampião, estandarte, pedras e flores; da prancha de extras fica só a fogueira (animada),
// na beira da praça entre o pilar e o herói.
const DECOR: { sprite: SpriteKey; dx: number; from: "hz" | "fy"; dy: number }[] = [{ sprite: "extras/fogueira", dx: 66, from: "fy", dy: -16 }];

export const DECOR_SPRITES: readonly SpriteKey[] = [...new Set(DECOR.map((d) => d.sprite))];

function hitFor(key: SpriteKey, scale: number, x: number, y: number, s: Stage): Rect {
  const b = spriteBox(key, scale, s);
  const w = Math.max(24, b.w);
  const h = Math.max(24, b.h);
  return { x: x - w / 2, y: y - h, w, h };
}

/** Quantos monstros cabem na praça: 6, ou 3 quando o chefe está na onda (os outros ficam no "+N"). */
export const slotCount = (boss: BattleModel["boss"]): number => (boss && boss.state === "lutando" ? 3 : 6);

/** Os três lugares da fileira da frente (pés), os mesmos da disposição da batalha (a cobrança usa só estes). */
export function frontRow(s: Pick<Stage, "S" | "H">): { x: number; y: number }[] {
  const FY = feetLine(s.H);
  return [s.S + 88, s.S + 126, s.S + 164].map((x) => ({ x, y: FY + 36 }));
}

export function battleLayout(s: Stage, m: Pick<BattleModel, "tasks" | "boss" | "pet" | "selected">): BattleLayout {
  const { S, H, spr } = s;
  const FY = feetLine(H);
  const HZ = H - 236;
  const btn = 24;
  const right = S + 192 - btn - 2;
  const boss = m.boss && m.boss.state === "lutando" ? (() => {
    const sprite = bossSprite(m.boss.kind);
    const x = S + 150;
    const y = FY - 4;
    return { sprite, x, y, scale: spr, hit: hitFor(sprite, spr, x, y, s) };
  })() : null;
  const pending = m.tasks.filter((t) => t.status === "pendente");
  const wave = monstersForWave(m.tasks);
  // duas fileiras bem separadas na praça (a da frente quase na borda de baixo), alternando entre elas
  const front = frontRow(s).map((p) => p.x);
  const back = [S + 106, S + 144, S + 180];
  const spots = boss
    ? front.map((x) => ({ x, y: FY + 36 }))
    : [front[0]!, back[0]!, front[1]!, back[1]!, front[2]!, back[2]!].map((x, i) => ({ x, y: i % 2 === 0 ? FY + 36 : FY - 18 }));
  const slots: Slot[] = pending.slice(0, spots.length).map((t, i) => {
    const monster = wave.get(t.key)!;
    const sprite = monsterSprite(monster);
    const { x, y } = spots[i]!;
    return { key: t.key, monster, sprite, x, y, scale: spr, hit: hitFor(sprite, spr, x, y, s), phase: (i * 173) % 500 };
  });
  const petKey = m.pet ? petSprite(m.pet, true) : null;
  const info = m.selected ? { x: S + 2, y: H - 60, w: 188, h: 58 } : null;
  // botões da direita afastados o bastante para as áreas de toque (crescidas em telas de poucos pixels) não se sobreporem
  const gap = Math.max(btn + 2, touchPx(s) + 1);
  return {
    hud: { x: S + 2, y: 2, w: 104, h: 40 },
    wave: { x: S + 109, y: 4, w: 54, h: 36 },
    sword: { x: right, y: 2, w: btn, h: btn },
    house: { x: right, y: 2 + gap, w: btn, h: btn },
    shop: { x: right, y: 2 + 2 * gap, w: btn, h: btn },
    hero: { x: S + 38, y: FY + 14, scale: spr },
    pet: petKey ? { sprite: petKey, x: S + 14, y: FY + 26, scale: scaleFor(petKey, spr) } : null,
    boss,
    slots,
    hidden: pending.slice(spots.length).map((t) => t.key),
    decor: DECOR.map((d) => ({ sprite: d.sprite, x: S + d.dx, y: (d.from === "hz" ? HZ : FY) + d.dy, scale: scaleFor(d.sprite, spr) })),
    info,
    go: info ? { x: info.x + info.w - 58, y: info.y + info.h - 26, w: 52, h: 19 } : null,
  };
}

/** Imagens que o combate precisa. */
/** Imagens que a batalha usa, inclusive as dos monstros que ainda vão afundar (`defeats`). */
export function battleSprites(L: BattleLayout, defeats: readonly Defeat[] = []): SpriteKey[] {
  return [HERO_SHEETS.frente, HERO_SHEETS.lado, ...L.slots.map((x) => x.sprite), ...defeats.map((d) => d.sprite), ...(L.boss ? [L.boss.sprite] : []), ...(L.pet ? [L.pet.sprite] : []), ...L.decor.map((d) => d.sprite)];
}

/** A interface (camada de arte por cima dos personagens). */
export function battleUi(s: Stage, L: BattleLayout, m: BattleModel): Pix {
  const p = new Pix(s.W, s.H);
  hud(p, L.hud.x, L.hud.y, m);
  waveSign(p, L.wave.x + L.wave.w / 2, L.wave.y, m.wave, m.done, m.missed);
  iconButton(p, L.sword, ICON_SWORD);
  iconButton(p, L.house, ICON_HOUSE);
  iconButton(p, L.shop, ICON_SHOP);
  const cx = s.S + 96;
  if (m.boss?.state === "lutando") banner(p, cx, 46, `Chefe: ${BOSS_NAMES[m.boss.kind]}!`, "red");
  else if (m.boss?.state === "derrotado") banner(p, cx, 46, `${BOSS_NAMES[m.boss.kind]} derrotado!`);
  else if (m.clean) banner(p, cx, 46, "Onda limpa!");
  // tudo feito, mas uma tarefa saiu do dia sem ser feita: diz por que não é perfeito
  else if (m.leftUndone && m.tasks.length > 0 && m.done === m.tasks.length) {
    banner(p, cx, 46, "Dia não perfeito", "red");
    banner(p, cx, 70, fitText(`Saiu: ${m.leftUndone}`, 150), "purp");
  }
  // dia sem tarefas: a faixa fica no alto, como as outras (embaixo ela cobriria a fogueira)
  if (m.tasks.length === 0) banner(p, cx, m.boss || m.clean ? 70 : 46, "Dia de descanso", "purp");
  if (L.hidden.length > 0) {
    const last = L.slots.at(-1)!;
    const t = `+${L.hidden.length}`;
    chip(p, Math.min(s.S + 190 - textWidth(t) - 8, Math.round(last.hit.x + last.hit.w - 6)), Math.round(last.hit.y) - 4, t, "purp");
  }
  const sel = L.slots.find((x) => x.key === m.selected);
  if (sel) p.blit(ARROW, Math.round(sel.x - ARROW.w / 2), Math.max(L.hud.y + L.hud.h + 2, Math.round(sel.hit.y) - ARROW.h - 2));
  if (m.info && L.info && L.go) {
    const ir = frame(p, L.info);
    const textMax = L.go.x - ir.x - 6;
    drawText(p, fitText(m.info.title, textMax), ir.x + 4, ir.y + 4, C.paper2, C.ink);
    drawText(p, fitText(m.info.line, textMax), ir.x + 4, ir.y + 16, C.purp3);
    chip(p, ir.x + 4, ir.y + 28, m.info.status, m.info.statusColor);
    goldButton(p, L.go, m.info.go);
  }
  return p;
}

// ---------- monstro derrubado ----------

/** Um monstro derrubado, no lugar onde estava (as imagens a carregar incluem a dele). */
export interface Defeat {
  key: string;
  sprite: SpriteKey;
  x: number;
  y: number;
  scale: number;
  /** XP que a tarefa deu (aparece no golpe). */
  xp: number;
}
