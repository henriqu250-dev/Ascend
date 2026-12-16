// A cena do combate (Etapa 1 de animação, 16/12/2026; monstros vivos, fase 1): pinta o que o diretor do encontro
// (anim/encontro.ts) manda. A cena é recriada a cada mudança da tela; o diretor, não — por isso nada recomeça.
//
// - Entrada (uma vez por monstro e por dia, uma de cada vez): o monstro se monta dos próprios pixels.
// - Golpe (monstro derrubado desde que foi visto de pé): o herói anda até ele (ciclo de lado), o corte azul passa,
//   no impacto o jogo congela 90 ms, a câmera treme de leve, saem faíscas, poeira e o "+N XP", e o monstro se desfaz
//   em blocos dos próprios pixels; o herói volta andando (espelhado). Até 3 um a um; o resto se desfaz junto.
// - Cobrança (dano de ontem): faíscas vermelhas no herói e o "-N XP".
// - Chefe: monta-se como os monstros; na derrota se desfaz.
// Tudo no relógio do jogo (o congelamento para tudo junto); o tremor e a interface seguem o tempo real.
import { C } from "../pixel/official.ts";
import { Pix, type RGB } from "../pixel/pix.ts";
import { drawText, textWidth } from "../pixel/font.ts";
import type { Stage } from "../pixel/stage.ts";
import { battleLayout, battleUi, feetLine, type BattleLayout, type BattleModel } from "../scene/battle.ts";
import { FOGUEIRA_CHAMA, SCENE_PAISAGEM, SCENE_RETRATO } from "../scene/cenario.manifest.ts";
import { drawPix, drawSprite, spritePlace, type SpriteDraw } from "../scene/paint.ts";
import type { Images } from "../sprites/assets.ts";
import { SPRITES, type SpriteKey } from "../sprites/manifest.ts";
import { Ambient } from "./ambient.ts";
import { HERO_SHEET, type HeroState } from "./clips/hero.ts";
import { BOSS_KEY, type ActRunner, type Cue, type EncounterDirector } from "./encontro.ts";
import { blockSize, DustFx, FloatTextFx, FragmentFx, opaqueBlocks, SlashFx, SparkFx, type SpritePlace, type View } from "./fx.ts";
import { heroAt, HIT_STOP_MS } from "./golpe.ts";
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
function alphaOf(img: HTMLImageElement): (x: number, y: number) => number {
  const hit = alphaCache.get(img);
  if (hit) return hit;
  const c = document.createElement("canvas");
  c.width = img.naturalWidth;
  c.height = img.naturalHeight;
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
  constructor(model: BattleModel, director: EncounterDirector, images: Images, flame: HTMLImageElement | null) {
    this.model = model;
    this.director = director;
    this.images = images;
    this.flame = flame;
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

    const draws: (SpriteDraw & { after?: () => void })[] = [];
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
      const spot = a.key === BOSS_KEY ? P.boss : P.slots.find((x) => x.key === a.key);
      if (spot) draws.push({ key: a.sprite, x: spot.x, y: spot.y, scale: spot.scale });
    }
    draws.sort((a, b) => a.y - b.y);
    for (const dr of draws) {
      drawSprite(ctx, s, this.images, dr);
      dr.after?.();
    }
    if (motion) d.fx.draw(view, t);
    ctx.restore();
    drawPix(ctx, s, ui);

    if (!motion) return 0;
    const busy = d.presenting || d.fx.busy(t) || d.camera.busy(now) || d.isFrozen(now);
    return busy ? 60 : AMBIENT_FPS;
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
    switch (c.kind) {
      case "entrance": {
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
      case "charge": {
        const L = this.stageData(s).L;
        const hb = (((SPRITES[HERO_SHEET.parado] as { cell?: { h: number } }).cell?.h ?? 120) * L.hero.scale) / s.factor;
        d.camera.shake(now, Math.max(2, Math.round(s.factor * 0.5)), 180);
        d.fx.add(new SparkFx(t, L.hero.x, Math.round(L.hero.y - hb * 0.5), -1, 77, [C.white, C.red3, C.red2, C.red1], 7));
        d.fx.add(new FloatTextFx(t, L.hero.x, Math.round(L.hero.y - hb - 6), floatText(`-${c.amount} XP`, C.red3), drawPixAt, 1500));
        return;
      }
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
    if (place) d.fx.add(new FragmentFx(t, place, this.blocksOf(sl.sprite, place), place.left + place.sw * place.k * 0.2, seed + 1));
    d.fx.add(new DustFx(t, sl.x, sl.y, seed + 2));
  }
}
