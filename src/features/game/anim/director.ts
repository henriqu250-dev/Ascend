// A cena do combate (Etapa 1 de animação, 16/12/2026; monstros vivos, fase 1): pinta o que o diretor do encontro
// (anim/encontro.ts) manda. A cena é recriada a cada mudança da tela; o diretor, não — por isso nada recomeça.
//
// - Entrada (uma vez por monstro e por dia, uma de cada vez): o monstro se monta dos próprios pixels.
// - Golpe (monstro derrubado desde que foi visto de pé): o herói anda até ele (ciclo de lado), o corte azul passa,
//   no impacto o jogo congela 90 ms, a câmera treme de leve, saem faíscas, poeira e o "+N XP", e o monstro se desfaz
//   em blocos dos próprios pixels; o herói volta andando (espelhado). Até 3 um a um; o resto se desfaz junto.
// - Cobrança (dano de ontem): faíscas vermelhas no herói e o "-N XP".
// - Chefe: monta-se como os monstros; na derrota se desfaz.
// - Monstros com quadros próprios (fase 2): desenhados quadro a quadro da folha, espelhados para olhar o herói, no
//   caminho da coreografia; os eventos dos quadros viram efeitos; o dano começa com um clarão branco; a derrota toca
//   inteira e só no fim o último quadro se desfaz em blocos.
// Tudo no relógio do jogo (o congelamento para tudo junto); o tremor e a interface seguem o tempo real.
import { C } from "../pixel/official.ts";
import { Pix, type RGB } from "../pixel/pix.ts";
import { drawText, textWidth } from "../pixel/font.ts";
import type { Stage } from "../pixel/stage.ts";
import { battleLayout, battleUi, feetLine, frontRow, type BattleLayout, type BattleModel } from "../scene/battle.ts";
import { FOGUEIRA_CHAMA, SCENE_PAISAGEM, SCENE_RETRATO } from "../scene/cenario.manifest.ts";
import { drawPix, drawSprite, spritePlace, type SpriteDraw } from "../scene/paint.ts";
import type { Images } from "../sprites/assets.ts";
import { SPRITES, type SpriteKey } from "../sprites/manifest.ts";
import { Ambient } from "./ambient.ts";
import { HERO_SHEET, type HeroState } from "./clips/hero.ts";
import { BOSS_KEY, CHARGE_PREFIX, encounterStats, type ActRunner, type Cue, type EncounterDirector } from "./encontro.ts";
import { blockSize, DustFx, FloatTextFx, FragmentFx, opaqueBlocks, SlashFx, SparkFx, type SpritePlace, type View } from "./fx.ts";
import { heroAt, HIT_STOP_MS } from "./golpe.ts";
import type { MonsterActor } from "./monstros/actor.ts";
import { fxPoint, standStill, type FxSpec, type Pos } from "./monstros/coreografia.ts";
import { drawFrameRect, frameCanvas, frameRect, HIT_FLASH_MS } from "./monstros/desenho.ts";
import { SceneHost } from "./scene-host.ts";
import { flameFrame, sceneToLogical, sceneView } from "./scenery.ts";

export { heroAt, HIT_STOP_MS, STRIKE, type DefeatPlan } from "./golpe.ts";

/** Ritmo da tela quando só o ambiente se mexe (as camadas têm 6 a 10 quadros/s; partículas andam no máximo 1 pixel por quadro). */
export const AMBIENT_FPS = 24;

// ---------- texto flutuante ----------

export function floatText(text: string, color: RGB): Pix {
  const w = textWidth(text) + 2;
  const p = new Pix(w, 10);
  drawText(p, text, 1, 1, color, C.ink);
  return p;
}

// ---------- leitura da transparência das imagens (para os blocos dos fragmentos) ----------

const alphaCache = new WeakMap<object, (x: number, y: number) => number>();
function alphaOf(img: HTMLImageElement | HTMLCanvasElement): (x: number, y: number) => number {
  const hit = alphaCache.get(img);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = img instanceof HTMLImageElement ? img.naturalWidth : img.width;
  c.height = img instanceof HTMLImageElement ? img.naturalHeight : img.height;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, c.width, c.height).data;
  const w = c.width;
  const f = (x: number, y: number) => data[(y * w + x) * 4 + 3]!;
  alphaCache.set(img, f);
  return f;
}

const drawPixAt = (v: View, p: Pix, x: number, y: number, alpha = 1) => {
  v.ctx.save();
  v.ctx.translate(v.ox, v.oy);
  drawPix(v.ctx, { factor: v.factor } as Stage, p, { x, y }, alpha);
  v.ctx.restore();
};

// ---------- a cena ----------

interface PerStage {
  stage: Stage;
  L: BattleLayout;
  ui: Pix;
  ambient: Ambient;
}

/** Onde cada monstro de pé está: a disposição com os de pé (pendentes com lugar e os que esperam o golpe). */
function standingLayout(s: Stage, model: BattleModel, standing: readonly string[], bossShown: boolean): BattleLayout {
  const tasks = model.tasks.filter((t) => standing.includes(t.key)).map((t) => ({ ...t, status: "pendente" as const }));
  const boss = model.boss && bossShown ? { ...model.boss, state: "lutando" as const } : null;
  return battleLayout(s, { ...model, tasks, boss });
}

export class BattleScene implements ActRunner {
  private per: PerStage | null = null;
  private placed: { stage: Stage; key: string; L: BattleLayout } | null = null;
  private readonly host = new SceneHost();
  private stageNow: Stage | null = null;

  private readonly model: BattleModel;
  readonly director: EncounterDirector;
  private readonly images: Images;
  private readonly flame: HTMLImageElement | null;
  /** Folhas dos monstros com quadros próprios, pelo arquivo (game/animacao/<id>/...). */
  private readonly sheets: Readonly<Record<string, HTMLImageElement>>;
  private readonly heldLayouts = new Map<string, BattleLayout>();
  constructor(model: BattleModel, director: EncounterDirector, images: Images, flame: HTMLImageElement | null, sheets: Readonly<Record<string, HTMLImageElement>> = {}) {
    this.model = model;
    this.director = director;
    this.images = images;
    this.flame = flame;
    this.sheets = sheets;
  }

  private stageData(s: Stage): PerStage {
    if (this.per?.stage === s) return this.per;
    const L = battleLayout(s, this.model);
    const ui = battleUi(s, L, this.model);
    const view = sceneView(s);
    const FY = feetLine(s.H);
    const comp = view.mode === "retrato" ? SCENE_RETRATO : SCENE_PAISAGEM;
    const lamp = sceneToLogical(view, s, comp.lampiao[0], comp.lampiao[1]);
    const copa = comp.layers.copa;
    const leafA = sceneToLogical(view, s, copa.x + copa.w * 0.35, copa.y + copa.h - 10);
    const leafB = sceneToLogical(view, s, copa.x + copa.w * 0.85, copa.y + copa.h - 10);
    const fire = L.decor.find((d) => d.sprite === "extras/fogueira");
    const fireTop = fire ? { x: fire.x, y: fire.y - ((SPRITES["extras/fogueira"].h * fire.scale) / s.factor) * 0.72 } : null;
    const ambient = new Ambient({
      fireflies: { x0: s.S + 6, x1: s.S + 186, y0: FY - 56, y1: FY - 26 },
      embers: [...(fireTop ? [{ x: fireTop.x, y: fireTop.y, every: 170, spread: 3 }] : []), { x: lamp.x, y: lamp.y - 4, every: 900, spread: 1 }],
      leaves: { x0: leafA.x, x1: leafB.x, y: Math.max(leafA.y, 40), ground: FY + 30 },
    });
    this.per = { stage: s, L, ui, ambient };
    return this.per;
  }

  /** A disposição dos monstros de pé (guardada enquanto a fila de pé e a tela não mudam). */
  private placedLayout(s: Stage, standing: readonly string[]): BattleLayout {
    const key = `${standing.join("|")}#${this.director.actor(BOSS_KEY) !== undefined}`;
    if (this.placed?.stage === s && this.placed.key === key) return this.placed.L;
    const L = this.layoutFor(s, standing);
    this.placed = { stage: s, key, L };
    return L;
  }

  /** Pinta um quadro; devolve quantos quadros por segundo a tela precisa agora (0 = pode parar). */
  paint(ctx: CanvasRenderingContext2D, s: Stage, now: number, motion: boolean): number {
    this.stageNow = s;
    const { L, ui, ambient } = this.stageData(s);
    const devW = s.W * s.factor;
    const devH = s.H * s.factor;
    const scenery = this.host.painterFor(s);
    if (!scenery) {
      // cenário ainda carregando: só o céu e a interface; o diretor espera (o relógio nem começou)
      ctx.fillStyle = "#3c2262";
      ctx.fillRect(0, 0, devW, devH);
      drawPix(ctx, s, ui);
      return 10;
    }
    const d = this.director;
    const t = motion ? d.clockAt(now) : Number.MAX_SAFE_INTEGER;
    d.update(motion ? t : 0, now, this, motion);
    for (const e of motion ? d.hero.update(t) : []) {
      if (e.name === "passo") {
        const q = heroAt(d.strikes, L.hero.x, t, L.hero.y);
        d.fx.add(new DustFx(t, L.hero.x + q.dx, L.hero.y + q.dy, Math.floor(t), 3, [C.stone3, C.purp3]));
      }
    }
    const h = motion ? heroAt(d.strikes, L.hero.x, t, L.hero.y) : { dx: 0, dy: 0, state: "parado" as HeroState, flip: false };
    d.hero.play(h.state, motion ? t : 0);
    const cam = motion ? d.camera.offset(now) : { x: 0, y: 0 };

    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#3c2262";
    ctx.fillRect(0, 0, devW, devH);
    ctx.save();
    ctx.translate(cam.x, cam.y);
    scenery.draw(ctx, devW, devH, motion ? t : 0, { x: 0, y: 0 }, motion);
    const view: View = { ctx, factor: s.factor, ox: 0, oy: 0 };
    if (motion) ambient.draw(view, t);

    const draws: (SpriteDraw & { after?: () => void; paint?: () => void })[] = [];
    for (const dc of L.decor) {
      const draw: SpriteDraw & { after?: () => void } = { key: dc.sprite, x: dc.x, y: dc.y, scale: dc.scale };
      if (dc.sprite === "extras/fogueira" && this.flame && motion) {
        draw.after = () => {
          const p = spritePlace(s, draw);
          const f = flameFrame(t + 333);
          ctx.drawImage(this.flame!, f * FOGUEIRA_CHAMA.w, 0, FOGUEIRA_CHAMA.w, FOGUEIRA_CHAMA.h, p.left, p.top, FOGUEIRA_CHAMA.w * p.k, FOGUEIRA_CHAMA.h * p.k);
        };
      }
      draws.push(draw);
    }
    const frame = d.hero.frame(motion ? t : 0);
    draws.push({ key: HERO_SHEET[d.hero.state as HeroState], x: L.hero.x + h.dx, y: L.hero.y + h.dy, scale: L.hero.scale, frame, flip: h.flip });
    if (L.pet) draws.push({ key: L.pet.sprite, x: L.pet.x, y: L.pet.y, scale: L.pet.scale });
    const P = this.placedLayout(s, d.standing());
    for (const a of d.actorList()) {
      if (!a.visible()) continue;
      const spot = this.spotFor(s, P, a);
      if (!spot) continue;
      if (!a.rig.framed) {
        draws.push({ key: a.sprite as SpriteKey, x: spot.x, y: spot.y, scale: spot.scale });
        continue;
      }
      const pos = motion ? this.posOf(a, spot, t, L) : standStill(spot);
      draws.push({ key: a.sprite as SpriteKey, x: pos.x, y: pos.y, scale: spot.scale, flip: pos.flip, paint: () => this.drawFramed(ctx, s, a, pos, spot.scale, t, motion) });
    }
    draws.sort((a, b) => a.y - b.y);
    for (const dr of draws) {
      if (dr.paint) dr.paint();
      else drawSprite(ctx, s, this.images, dr);
      dr.after?.();
    }
    if (motion) d.fx.draw(view, t);
    ctx.restore();
    drawPix(ctx, s, ui);

    if (!motion) return 0;
    const busy = d.presenting || d.fx.busy(t) || d.camera.busy(now) || d.isFrozen(now);
    return busy ? 60 : AMBIENT_FPS;
  }

  /** O herói leva o golpe da cobrança: tremor, faísca vermelha e, se `amount`, o "-N XP". */
  private heroHit(t: number, now: number, amount: number | null, seed: number): void {
    const s = this.stageNow!;
    const d = this.director;
    const L = this.stageData(s).L;
    const hb = (((SPRITES[HERO_SHEET.parado] as { cell?: { h: number } }).cell?.h ?? 120) * L.hero.scale) / s.factor;
    d.camera.shake(now, Math.max(2, Math.round(s.factor * 0.5)), 180);
    d.fx.add(new SparkFx(t, L.hero.x, Math.round(L.hero.y - hb * 0.5), -1, seed, [C.white, C.red3, C.red2, C.red1], 7));
    if (amount !== null) d.fx.add(new FloatTextFx(t, L.hero.x, Math.round(L.hero.y - hb - 6), floatText(`-${amount} XP`, C.red3), drawPixAt, 1500));
  }

  /** O lugar de um ator: o da disposição atual ou, se já foi derrubado, o da tela no instante do golpe. */
  private spotFor(s: Stage, P: BattleLayout, a: MonsterActor): { x: number; y: number; scale: number } | null {
    if (a.key === BOSS_KEY) return P.boss;
    if (a.key.startsWith(CHARGE_PREFIX)) {
      // monstros de ontem na cobrança: os lugares da fileira da frente, na ordem da cobrança
      const p = frontRow(s)[this.director.chargeOrder.indexOf(a.key)];
      return p ? { ...p, scale: s.spr } : null;
    }
    const now = P.slots.find((x) => x.key === a.key);
    if (now || !a.placedIn) return now ?? null;
    const id = `${s.W}x${s.H}@${s.factor}#${a.placedIn.join("|")}#${this.director.actor(BOSS_KEY) !== undefined}`;
    let held = this.heldLayouts.get(id);
    if (!held) {
      held = this.layoutFor(s, a.placedIn);
      if (this.heldLayouts.size > 16) this.heldLayouts.clear();
      this.heldLayouts.set(id, held);
    }
    return held.slots.find((x) => x.key === a.key) ?? null;
  }

  /** Onde o ator está agora (pés) e para onde olha, pela coreografia dele. */
  private posOf(a: MonsterActor, spot: { x: number; y: number }, t: number, L: BattleLayout): Pos {
    const s = this.stageNow!;
    return a.rig.choreo?.at?.(a.mode, a.elapsed(t), { spot, hero: { x: L.hero.x, y: L.hero.y }, S: s.S, W: s.W }) ?? standStill(spot);
  }

  /** Um ator com quadros próprios: o quadro atual da folha, no lugar e espelhado; o clarão no começo do dano. */
  private drawFramed(ctx: CanvasRenderingContext2D, s: Stage, a: MonsterActor, pos: Pos, scale: number, t: number, motion: boolean): void {
    const data = a.rig.framed!;
    const idx = motion ? a.frame(t) : data.clips.idle.frames[0]!;
    const place = spritePlace(s, { key: a.sprite as SpriteKey, x: pos.x, y: pos.y, scale, flip: pos.flip });
    const r = frameRect(data, idx, place, pos.flip);
    const img = this.sheets[data.sheets[r.sheet]!];
    if (!img) {
      // folha ainda não chegou: a pose oficial (o quadro 0 da espera é ela)
      drawSprite(ctx, s, this.images, { key: a.sprite as SpriteKey, x: pos.x, y: pos.y, scale, flip: pos.flip });
      return;
    }
    drawFrameRect(ctx, img, r, pos.flip);
    if (motion && a.state === "hit" && a.elapsed(t) < HIT_FLASH_MS) ctx.drawImage(frameCanvas(img, data, idx, pos.flip, true), r.x, r.y, r.w, r.h);
  }

  /** Os efeitos de um evento de quadro, no ponto do desenho onde o ator está agora. */
  private frameFx(key: string, name: string, t: number, now: number): void {
    const s = this.stageNow!;
    const d = this.director;
    const a = d.actor(key);
    const specs: readonly FxSpec[] | undefined = a?.rig.choreo?.fx?.[name];
    if (!a || !specs?.length) return;
    const L = this.stageData(s).L;
    const spot = this.spotFor(s, this.placedLayout(s, d.standing()), a);
    if (!spot) return;
    const pos = this.posOf(a, spot, t, L);
    const place = spritePlace(s, { key: a.sprite as SpriteKey, x: pos.x, y: pos.y, scale: spot.scale, flip: pos.flip });
    const w = a.rig.framed?.size.w ?? 0;
    specs.forEach((f, i) => {
      const seed = Math.floor(t) * 7 + i;
      if (f.kind === "shake") {
        d.camera.shake(now, Math.max(1, Math.round(f.px * s.factor)), f.ms);
        return;
      }
      const p = fxPoint(f, place, w, pos.flip, s.factor);
      const colors = f.colors?.map((c) => C[c]);
      if (f.kind === "spark") d.fx.add(new SparkFx(t, p.x, p.y, pos.flip ? -1 : 1, seed, colors, f.n ?? 4));
      else d.fx.add(new DustFx(t, p.x, p.y, seed, f.n ?? 4, colors));
    });
  }

  /** Fim da derrota com quadros: o último quadro se desfaz em blocos, onde ele estava. */
  private defeatEnd(c: Extract<Cue, { kind: "defeatEnd" }>, t: number): void {
    const s = this.stageNow!;
    const d = this.director;
    const sl = this.layoutFor(s, c.order).slots.find((x) => x.key === c.key);
    const data = (d.actor(c.key) ?? null)?.rig.framed;
    if (!sl || !data) return;
    const flip = true;
    const place = spritePlace(s, { key: sl.sprite, x: sl.x, y: sl.y, scale: sl.scale, flip });
    const r = frameRect(data, c.frame, place, flip);
    const img = this.sheets[data.sheets[r.sheet]!];
    if (img) {
      const canvas = frameCanvas(img, data, c.frame, flip);
      const fp: SpritePlace = { img: canvas, sx: 0, sy: 0, sw: r.sw, sh: r.sh, left: r.x, top: r.y, k: place.k, ground: place.ground };
      const a = alphaOf(canvas);
      const blocks = opaqueBlocks(r.sw, r.sh, blockSize(r.sw, r.sh), a);
      d.fx.add(new FragmentFx(t, fp, blocks, r.x + r.w * 0.8, 3000 + c.order.indexOf(c.key) * 17));
    }
    d.fx.add(new DustFx(t, sl.x, sl.y, 3001 + c.order.indexOf(c.key) * 17));
  }

  /** Pular a apresentação (o botão que cobre o palco). */
  skip(now: number): void {
    this.director.skip(this.director.clockAt(now), now, this);
  }

  // ---------- efeitos de cada momento (ActRunner) ----------

  private placeOf(key: SpriteKey, x: number, y: number, scale: number): SpritePlace | null {
    const img = this.images[key];
    if (!img || !this.stageNow) return null;
    const p = spritePlace(this.stageNow, { key, x, y, scale });
    return { img, sx: p.sx, sy: p.sy, sw: p.sw, sh: p.sh, left: p.left, top: p.top, k: p.k, ground: p.ground };
  }

  private blocksOf(key: SpriteKey, place: SpritePlace) {
    const img = this.images[key];
    if (!img) return [];
    const a = alphaOf(img);
    return opaqueBlocks(place.sw, place.sh, blockSize(place.sw, place.sh), (x, y) => a(place.sx + x, place.sy + y));
  }

  /**
   * A disposição com os monstros de pé em `order` — a mesma que é desenhada: com o chefe na tela, os monstros ficam
   * na fileira da frente (o golpe, a entrada e os blocos miram lá).
   */
  layoutFor(s: Stage, order: readonly string[]): BattleLayout {
    return standingLayout(s, this.model, order, this.director.actor(BOSS_KEY) !== undefined);
  }

  /** O monstro `key` com a tela como estava (`order`): sprite e lugar. */
  private spotOf(key: string, order: readonly string[]) {
    if (!this.stageNow) return null;
    return this.layoutFor(this.stageNow, order).slots.find((x) => x.key === key) ?? null;
  }

  strikeTarget(key: string, order: readonly string[]): { tx: number; ty: number } | null {
    const sl = this.spotOf(key, order);
    return sl ? { tx: Math.round(sl.x - 22), ty: Math.round(sl.y + 1) } : null;
  }

  cue(c: Cue, t: number, now: number): void {
    const s = this.stageNow;
    if (!s) return;
    const d = this.director;
    const log = encounterStats.cues;
    log.push(`${c.kind}:${"key" in c ? c.key : ""}:${"name" in c ? c.name : "amount" in c ? String(c.amount) : ""}`);
    if (log.length > 600) log.splice(0, log.length - 600);
    switch (c.kind) {
      case "entrance": {
        if (d.actor(c.key)?.rig.framed) return;
        const sl = this.spotOf(c.key, d.standing());
        if (!sl) return;
        const place = this.placeOf(sl.sprite, sl.x, sl.y, sl.scale);
        if (place) d.fx.add(new FragmentFx(t, place, this.blocksOf(sl.sprite, place), place.left, t, true));
        d.fx.add(new SparkFx(t + 300, sl.x, sl.y - 2, 1, t, [C.purp3, C.dusk2, C.purp2], 6));
        return;
      }
      case "bossIntro": {
        const b = standingLayout(s, this.model, d.standing(), true).boss;
        const place = b ? this.placeOf(b.sprite, b.x, b.y, b.scale) : null;
        if (b && place) d.fx.add(new FragmentFx(t, place, this.blocksOf(b.sprite, place), place.left, 99, true));
        return;
      }
      case "charge":
        this.heroHit(t, now, c.amount, 77);
        return;
      case "chargeHit":
        // o golpe de um monstro de ontem: o mesmo dano no herói da fase 1, no quadro do golpe ("-N XP" só no 1º)
        this.heroHit(t, now, c.amount, 77 + d.chargeOrder.indexOf(c.key) * 11);
        return;
      case "slash": {
        const sl = this.spotOf(c.key, c.order);
        if (!sl) return;
        const place = this.placeOf(sl.sprite, sl.x, sl.y, sl.scale);
        const h = place ? (place.sh * place.k) / s.factor : 20;
        d.fx.add(new SlashFx(t, sl.x - 2, Math.round(sl.y - h * 0.5), Math.max(16, Math.min(28, Math.round(h * 0.7))), 1, drawPixAt));
        return;
      }
      case "impact":
        this.shatter(c.key, c.order, t, now, 1000 + c.order.indexOf(c.key) * 17, true);
        return;
      case "rest":
        d.camera.shake(now, Math.max(2, Math.round(s.factor * 0.6)), 160);
        c.keys.forEach((k, i) => this.shatter(k, c.order, t, now, 2000 + i * 13, false));
        return;
      case "bossDefeat": {
        const b = standingLayout(s, this.model, d.standing(), true).boss;
        if (!b) return;
        const place = this.placeOf(b.sprite, b.x, b.y, b.scale);
        d.camera.shake(now, Math.max(2, Math.round(s.factor * 0.8)), 220);
        if (place) {
          const h = (place.sh * place.k) / s.factor;
          d.fx.add(new SparkFx(t, b.x - 6, Math.round(b.y - h * 0.5), 1, 501, undefined, 14));
          d.fx.add(new FragmentFx(t, place, this.blocksOf(b.sprite, place), place.left + place.sw * place.k * 0.2, 502));
        }
        d.fx.add(new DustFx(t, b.x, b.y, 503));
        return;
      }
      case "frame":
        this.frameFx(c.key, c.name, t, now);
        return;
      case "defeatEnd":
        this.defeatEnd(c, t);
        return;
    }
  }

  private shatter(key: string, order: readonly string[], t: number, now: number, seed: number, withStrike: boolean): void {
    const s = this.stageNow!;
    const d = this.director;
    const sl = this.spotOf(key, order);
    if (!sl) return;
    const place = this.placeOf(sl.sprite, sl.x, sl.y, sl.scale);
    const box = place ? { h: (place.sh * place.k) / s.factor } : { h: 20 };
    const mid = Math.round(sl.y - box.h * 0.45);
    if (withStrike) {
      d.freeze(now, HIT_STOP_MS);
      d.camera.shake(now, Math.max(2, Math.round(s.factor * 0.8)), 200);
      d.fx.add(new SparkFx(t, sl.x - 4, mid, 1, seed, undefined, 11));
      const xp = this.model.tasks.find((x) => x.key === key)?.xp ?? 0;
      d.fx.add(new FloatTextFx(t, sl.x, Math.round(sl.y - box.h - 4), floatText(`+${xp} XP`, C.gold4), drawPixAt));
    }
    // com quadros próprios, o monstro toca o dano e a derrota inteiros e só no fim se desfaz (defeatEnd)
    if (d.actor(key)?.rig.framed) return;
    if (place) d.fx.add(new FragmentFx(t, place, this.blocksOf(sl.sprite, place), place.left + place.sw * place.k * 0.2, seed + 1));
    d.fx.add(new DustFx(t, sl.x, sl.y, seed + 2));
  }
}
