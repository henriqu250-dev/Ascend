// Combate (onda de hoje), direção de arte de 16/12/2026: arena ao pôr do sol, o herói à esquerda com o bichinho,
// cada tarefa pendente é um monstro da prancha na praça, o chefe atrás quando está na onda, a interface por cima.
// Animações só com os desenhos originais: parado (sobe e desce 1 pixel da imagem), surgir saindo do chão,
// ataque (o herói anda até o monstro com os quadros de lado, o monstro treme e afunda), dano (o herói treme).
import type { GameArea, TaskStatus } from "../../../domain/game/engine.ts";
import type { PetId } from "../../../domain/game/pets.ts";
import { BOSS_NAMES, type BossKind } from "../../../domain/game/rules.ts";
import { drawText, textWidth } from "../pixel/font.ts";
import { C } from "../pixel/official.ts";
import { Pix } from "../pixel/pix.ts";
import { touchPx, type Stage } from "../pixel/stage.ts";
import { ARROW, banner, chip, frame, goldButton, hud, iconButton, ICON_HOUSE, ICON_SHOP, ICON_SWORD, waveSign, type Rect } from "../pixel/ui.ts";
import { fitText } from "../pixel/font.ts";
import type { Images } from "../sprites/assets.ts";
import { bossSprite, HERO_SHEETS, monstersForWave, monsterSprite, petSprite, scaleFor, type MonsterId } from "../sprites/cast.ts";
import type { SpriteKey } from "../sprites/manifest.ts";
import { clear, drawArena, drawPix, drawSprite, spriteBox, type SpriteDraw } from "./paint.ts";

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

const DECOR: { sprite: SpriteKey; dx: number; from: "hz" | "fy"; dy: number }[] = [
  { sprite: "extras/poste", dx: 64, from: "hz", dy: 46 },
  { sprite: "extras/bau", dx: 108, from: "hz", dy: 34 },
  { sprite: "extras/fogueira", dx: 130, from: "hz", dy: 38 },
  { sprite: "extras/barril", dx: 150, from: "hz", dy: 30 },
  { sprite: "extras/flores", dx: 186, from: "hz", dy: 44 },
  { sprite: "extras/flores", dx: 10, from: "fy", dy: 64 },
  { sprite: "extras/placa", dx: 180, from: "fy", dy: 70 },
];

export const DECOR_SPRITES: readonly SpriteKey[] = [...new Set(DECOR.map((d) => d.sprite))];

function hitFor(key: SpriteKey, scale: number, x: number, y: number, s: Stage): Rect {
  const b = spriteBox(key, scale, s);
  const w = Math.max(24, b.w);
  const h = Math.max(24, b.h);
  return { x: x - w / 2, y: y - h, w, h };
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
  const front = [S + 88, S + 126, S + 164];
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
  if (m.tasks.length === 0) banner(p, cx, feetLine(s.H) - 40, "Dia de descanso", "purp");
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

// ---------- animação ----------

export interface Defeat {
  key: string;
  sprite: SpriteKey;
  x: number;
  y: number;
  scale: number;
}

export interface BattleEvents {
  /** Primeira vez que a onda de hoje aparece nesta sessão: os monstros saem do chão. */
  spawn: boolean;
  /** Monstros derrubados desde a última vez que a tela foi vista (o herói vai até eles). */
  defeats: Defeat[];
  /** Dano de ontem que ainda não foi mostrado. */
  hurt: { amount: number; floating: Pix } | null;
}

const ease = (t: number) => 1 - (1 - t) * (1 - t);
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
const STEP = 1400;

/** Até quando a animação dos eventos vai (ms desde o começo). */
export function eventsEnd(ev: BattleEvents, L: BattleLayout): number {
  const spawnEnd = ev.spawn ? 300 + L.slots.length * 110 + 500 : 0;
  const defeatEnd = ev.defeats.length ? Math.min(3, ev.defeats.length) * STEP + (ev.defeats.length > 3 ? 600 : 0) : 0;
  return Math.max(spawnEnd, defeatEnd, ev.hurt ? 1500 : 0);
}

/** Pinta um quadro. `t` = ms desde o começo dos eventos; `now` = relógio (sobe e desce). */
export function paintBattle(ctx: CanvasRenderingContext2D, s: Stage, images: Images, L: BattleLayout, ui: Pix, ev: BattleEvents, t: number, now: number, motion: boolean): void {
  clear(ctx, s);
  drawArena(ctx, s, images.arena);
  const bob = (phase: number, period = 500) => (motion ? -((Math.floor((now + phase) / period) % 2) as number) : 0);
  const draws: SpriteDraw[] = [];
  for (const d of L.decor) draws.push({ key: d.sprite, x: d.x, y: d.y, scale: d.scale });

  // herói: parado; no ataque, anda até o monstro com os quadros de lado e volta
  const hero: SpriteDraw = { key: HERO_SHEETS.frente, x: L.hero.x, y: L.hero.y, scale: L.hero.scale, frame: 0, dy: bob(0) };
  const hurtT = ev.hurt ? t : Infinity;
  if (motion && hurtT < 450) hero.dx = Math.floor(hurtT / 50) % 2 ? 1 : -1;
  const defeatsShown = ev.defeats.slice(0, 3);
  const ghosts: SpriteDraw[] = [];
  if (motion) {
    defeatsShown.forEach((d, i) => {
      const lt = t - i * STEP;
      const reach = ((d.x - 22 - L.hero.x) * s.factor) / L.hero.scale;
      if (lt >= 0 && lt < 400) {
        hero.key = HERO_SHEETS.lado;
        hero.frame = Math.floor(lt / 90) % 8;
        hero.dx = reach * ease(lt / 400);
        hero.dy = 0;
      } else if (lt >= 400 && lt < 1100) {
        hero.key = HERO_SHEETS.lado;
        hero.frame = 0;
        hero.dx = reach;
        hero.dy = 0;
      } else if (lt >= 1100 && lt < STEP) {
        hero.dx = reach * (1 - ease((lt - 1100) / 300));
        hero.dy = 0;
      }
      if (lt < 1100) {
        const shake = lt >= 400 && lt < 700 ? (Math.floor(lt / 60) % 2 ? 1 : -1) : 0;
        const emerged = lt >= 700 ? 1 - clamp01((lt - 700) / 400) : 1;
        ghosts.push({ key: d.sprite, x: d.x, y: d.y, scale: d.scale, dx: shake, emerged });
      }
    });
    // além do 3º, os outros afundam juntos no fim
    const rest = ev.defeats.slice(3);
    const restT = t - 3 * STEP;
    if (rest.length && restT < 600) for (const d of rest) ghosts.push({ key: d.sprite, x: d.x, y: d.y, scale: d.scale, emerged: restT < 0 ? 1 : 1 - clamp01(restT / 600) });
  }
  draws.push(hero);
  draws.push(...ghosts);
  if (L.pet) draws.push({ key: L.pet.sprite, x: L.pet.x, y: L.pet.y, scale: L.pet.scale, dy: bob(250) });
  if (L.boss) draws.push({ key: L.boss.sprite, x: L.boss.x, y: L.boss.y, scale: L.boss.scale, dy: bob(0, 800), emerged: motion && ev.spawn ? ease(clamp01(t / 900)) : 1 });
  L.slots.forEach((sl, i) => {
    const start = 300 + i * 110;
    const emerged = motion && ev.spawn ? ease(clamp01((t - start) / 500)) : 1;
    draws.push({ key: sl.sprite, x: sl.x, y: sl.y, scale: sl.scale, dy: emerged >= 1 ? bob(sl.phase) : 0, emerged });
  });
  draws.sort((a, b) => a.y - b.y);
  for (const d of draws) drawSprite(ctx, s, images, d);

  drawPix(ctx, s, ui);
  if (ev.hurt && t < 1500) {
    const a = 1 - clamp01((t - 900) / 600);
    drawPix(ctx, s, ev.hurt.floating, { x: L.hero.x - ev.hurt.floating.w / 2, y: L.hero.y - 60 - (motion ? (t / 1500) * 12 : 0) }, a);
  }
}

/** Número flutuante do dano ("−12"). */
export function floatingNumber(text: string): Pix {
  const w = textWidth(text) + 2;
  const p = new Pix(w, 10);
  drawText(p, text, 1, 1, C.red3, C.ink);
  return p;
}
