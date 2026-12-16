// Roteiro do combate (Etapa 1 de animação, 16/12/2026): liga os eventos do dia às animações e aos efeitos.
//
// - Surgir (primeira visita do dia): cada monstro se monta dos próprios pixels, subindo do chão, um depois do outro.
// - Derrubado desde a última visita: o herói anda até o monstro (ciclo de lado), o corte azul passa, no impacto o
//   jogo congela 90 ms, a câmera treme de leve, saem faíscas, poeira e o "+N XP", e o monstro se desfaz em blocos dos
//   próprios pixels; o herói volta andando (espelhado). Até 3 um a um; o resto se desfaz junto no fim.
// - Dano de ontem: faíscas vermelhas no herói e o "-N XP".
// Tudo no relógio do jogo (o congelamento para tudo junto); o tremor e a interface seguem o tempo real.
import { C } from "../pixel/official.ts";
import { Pix, type RGB } from "../pixel/pix.ts";
import { drawText, textWidth } from "../pixel/font.ts";
import type { Stage } from "../pixel/stage.ts";
import { battleLayout, battleUi, feetLine, type BattleEvents, type BattleLayout, type BattleModel, type Defeat } from "../scene/battle.ts";
import { FOGUEIRA_CHAMA, SCENE_PAISAGEM, SCENE_RETRATO } from "../scene/cenario.manifest.ts";
import { drawPix, drawSprite, spritePlace, type SpriteDraw } from "../scene/paint.ts";
import type { Images } from "../sprites/assets.ts";
import { SPRITES, type SpriteKey } from "../sprites/manifest.ts";
import { Ambient } from "./ambient.ts";
import { Camera } from "./camera.ts";
import { HERO_SHEET, HERO_STATES, type HeroState } from "./clips/hero.ts";
import { GameClock } from "./clock.ts";
import { blockSize, DustFx, FloatTextFx, FragmentFx, FxSystem, opaqueBlocks, SlashFx, slashImpactDelay, SparkFx, type SpritePlace, type View } from "./fx.ts";
import { Animator } from "./machine.ts";
import { flameFrame } from "./scenery.ts";
import { SceneHost } from "./scene-host.ts";
import { sceneToLogical, sceneView } from "./scenery.ts";

// ---------- roteiro (puro: só números, testável) ----------

export const SUMMON = { start: 250, step: 120, ms: 520 } as const;
export const STRIKE = { walk: 380, wait: 20, back: 380, after: 330, gap: 1300 } as const;
export const HIT_STOP_MS = 90;
/** Ritmo da tela quando só o ambiente se mexe (as camadas têm 6 a 10 quadros/s; partículas andam no máximo 1 pixel por quadro). */
export const AMBIENT_FPS = 24;

export interface DefeatPlan {
  key: string;
  /** Começa a andar, chega, impacto, começa a voltar, volta (tempo do jogo, ms). */
  go: number;
  arrive: number;
  impact: number;
  back: number;
  home: number;
  /** Onde o herói para (pixels lógicos): ao lado do monstro, na mesma linha do chão que ele. */
  tx: number;
  ty: number;
}

export interface Timeline {
  summons: { key: string; at: number }[];
  bossSummon: number | null;
  strikes: DefeatPlan[];
  /** Os derrotados além do 3º se desfazem juntos neste instante. */
  rest: { keys: string[]; at: number } | null;
  hurt: number | null;
  /** Quando o roteiro acaba (os efeitos ainda podem estar terminando). */
  end: number;
}

export function timeline(L: Pick<BattleLayout, "slots" | "boss" | "hero">, ev: Pick<BattleEvents, "spawn" | "defeats" | "hurt">): Timeline {
  const summons = ev.spawn ? L.slots.map((sl, i) => ({ key: sl.key, at: SUMMON.start + i * SUMMON.step })) : [];
  const bossSummon = ev.spawn && L.boss ? SUMMON.start : null;
  const spawnEnd = ev.spawn ? SUMMON.start + Math.max(0, L.slots.length - 1) * SUMMON.step + SUMMON.ms : 0;
  const d0 = spawnEnd + 300;
  const strikes = ev.defeats.slice(0, 3).map((d, i): DefeatPlan => {
    const go = d0 + i * STRIKE.gap;
    const arrive = go + STRIKE.walk;
    const impact = arrive + STRIKE.wait + slashImpactDelay();
    const back = impact + STRIKE.after;
    return { key: d.key, go, arrive, impact, back, home: back + STRIKE.back, tx: Math.round(d.x - 22), ty: Math.round(d.y + 1) };
  });
  const restKeys = ev.defeats.slice(3).map((d) => d.key);
  const rest = restKeys.length ? { keys: restKeys, at: d0 + 3 * STRIKE.gap } : null;
  const hurt = ev.hurt ? (ev.spawn ? 350 : 150) : null;
  const end = Math.max(spawnEnd, strikes.at(-1)?.home ?? 0, rest ? rest.at + 200 : 0, hurt !== null ? hurt + 1100 : 0);
  return { summons, bossSummon, strikes, rest, hurt, end };
}

const ease = (u: number) => (u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2);
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));

/**
 * Onde o herói está e em que estado, no tempo `t`: desvio (pixels lógicos) a partir da posição dele (`hx`, `hy`).
 * Ele anda até ficar ao lado do monstro, na linha do chão do monstro (fileira de trás ou da frente), e volta.
 */
export function heroAt(plan: readonly DefeatPlan[], hx: number, t: number, hy = 0): { dx: number; dy: number; state: HeroState; flip: boolean } {
  for (const p of plan) {
    const ty = p.ty || hy;
    if (t >= p.go && t < p.arrive) {
      const e = ease(clamp01((t - p.go) / (p.arrive - p.go)));
      return { dx: Math.round((p.tx - hx) * e), dy: Math.round((ty - hy) * e), state: "andar", flip: false };
    }
    if (t >= p.arrive && t < p.back) return { dx: p.tx - hx, dy: ty - hy, state: "parado", flip: false };
    if (t >= p.back && t < p.home) {
      const e = 1 - ease(clamp01((t - p.back) / (p.home - p.back)));
      return { dx: Math.round((p.tx - hx) * e), dy: Math.round((ty - hy) * e), state: "andar", flip: true };
    }
  }
  return { dx: 0, dy: 0, state: "parado", flip: false };
}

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

export class BattleScene {
  /** Relógio do jogo: começa no primeiro quadro com o cenário pronto (antes disso nada anima, para nada se perder). */
  private clockOrNull: GameClock | null = null;
  readonly camera = new Camera();
  readonly fx = new FxSystem();
  readonly plan: Timeline;
  private readonly hero: Animator;
  private readonly fired = new Set<string>();
  private readonly gone = new Set<string>();
  private per: PerStage | null = null;
  private readonly host = new SceneHost();

  private readonly model: BattleModel;
  private readonly ev: BattleEvents;
  private readonly images: Images;
  private readonly flame: HTMLImageElement | null;
  private readonly onLayout?: (L: BattleLayout) => void;
  constructor(
    model: BattleModel,
    ev: BattleEvents,
    images: Images,
    flame: HTMLImageElement | null,
    _now: number,
    onLayout?: (L: BattleLayout) => void,
  ) {
    this.model = model;
    this.ev = ev;
    this.images = images;
    this.flame = flame;
    this.onLayout = onLayout;
    this.hero = new Animator(HERO_STATES, "parado", 0);
    this.plan = timeline(battleLayout({ W: 216, H: 441, S: 12, factor: 5, spr: 2, css: 1, dpr: 1 }, model), ev);
  }

  get clock(): GameClock {
    return (this.clockOrNull ??= new GameClock(performance.now()));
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
    this.onLayout?.(L);
    return this.per;
  }

  /** Pinta um quadro; devolve quantos quadros por segundo a tela precisa agora (0 = pode parar). */
  paint(ctx: CanvasRenderingContext2D, s: Stage, now: number, motion: boolean): number {
    const { L, ui, ambient } = this.stageData(s);
    const devW = s.W * s.factor;
    const devH = s.H * s.factor;
    const scenery = this.host.painterFor(s);
    if (!scenery) {
      // cenário ainda carregando: só o céu e a interface; o roteiro espera
      ctx.fillStyle = "#3c2262";
      ctx.fillRect(0, 0, devW, devH);
      drawPix(ctx, s, ui);
      return 10;
    }
    this.clockOrNull ??= new GameClock(now);
    const t = motion ? this.clock.at(now) : Number.MAX_SAFE_INTEGER;
    if (motion) this.fire(s, L, t, now);
    for (const e of motion ? this.hero.update(t) : []) {
      if (e.name === "passo") {
        const q = heroAt(this.plan.strikes, L.hero.x, t, L.hero.y);
        this.fx.add(new DustFx(t, L.hero.x + q.dx, L.hero.y + q.dy, Math.floor(t), 3, [C.stone3, C.purp3]));
      }
    }
    const h = motion ? heroAt(this.plan.strikes, L.hero.x, t, L.hero.y) : { dx: 0, dy: 0, state: "parado" as HeroState, flip: false };
    this.hero.play(h.state, t);
    const cam = motion ? this.camera.offset(now) : { x: 0, y: 0 };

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
    for (const d of L.decor) {
      const draw: SpriteDraw & { after?: () => void } = { key: d.sprite, x: d.x, y: d.y, scale: d.scale };
      if (d.sprite === "extras/fogueira" && this.flame && motion) {
        draw.after = () => {
          const p = spritePlace(s, draw);
          const f = flameFrame(t + 333);
          ctx.drawImage(this.flame!, f * FOGUEIRA_CHAMA.w, 0, FOGUEIRA_CHAMA.w, FOGUEIRA_CHAMA.h, p.left, p.top, FOGUEIRA_CHAMA.w * p.k, FOGUEIRA_CHAMA.h * p.k);
        };
      }
      draws.push(draw);
    }
    const frame = this.hero.frame(t);
    draws.push({ key: HERO_SHEET[this.hero.state as HeroState], x: L.hero.x + h.dx, y: L.hero.y + h.dy, scale: L.hero.scale, frame, flip: h.flip });
    if (L.pet) draws.push({ key: L.pet.sprite, x: L.pet.x, y: L.pet.y, scale: L.pet.scale });
    const summoning = (key: string) => {
      const sm = this.plan.summons.find((x) => x.key === key);
      return motion && sm !== undefined && t < sm.at + 520;
    };
    if (L.boss && !(motion && this.plan.bossSummon !== null && t < this.plan.bossSummon + 520)) draws.push({ key: L.boss.sprite, x: L.boss.x, y: L.boss.y, scale: L.boss.scale });
    for (const sl of L.slots) if (!summoning(sl.key)) draws.push({ key: sl.sprite, x: sl.x, y: sl.y, scale: sl.scale });
    // derrotados desde a última visita: ficam de pé até o golpe
    if (motion) for (const d of this.ev.defeats) if (!this.gone.has(d.key)) draws.push({ key: d.sprite, x: d.x, y: d.y, scale: d.scale });
    draws.sort((a, b) => a.y - b.y);
    for (const d of draws) {
      drawSprite(ctx, s, this.images, d);
      d.after?.();
    }
    if (motion) this.fx.draw(view, t);
    ctx.restore();
    drawPix(ctx, s, ui);

    if (!motion) return 0;
    const busy = t < this.plan.end + 200 || this.fx.busy(t) || this.camera.busy(now) || this.clock.isFrozen(now);
    return busy ? 60 : AMBIENT_FPS;
  }

  /** Dispara o que o roteiro manda até o tempo `t` (cada coisa uma vez). */
  private fire(s: Stage, L: BattleLayout, t: number, now: number): void {
    const once = (id: string, at: number, run: () => void) => {
      if (t >= at && !this.fired.has(id)) {
        this.fired.add(id);
        run();
      }
    };
    const placeOf = (key: SpriteKey, x: number, y: number, scale: number): SpritePlace | null => {
      const img = this.images[key];
      if (!img) return null;
      const p = spritePlace(s, { key, x, y, scale });
      return { img, sx: p.sx, sy: p.sy, sw: p.sw, sh: p.sh, left: p.left, top: p.top, k: p.k, ground: p.ground };
    };
    const blocksOf = (key: SpriteKey, place: SpritePlace) => {
      const img = this.images[key];
      if (!img) return [];
      const a = alphaOf(img);
      return opaqueBlocks(place.sw, place.sh, blockSize(place.sw, place.sh), (x, y) => a(place.sx + x, place.sy + y));
    };
    for (const sm of this.plan.summons) {
      once(`surgir:${sm.key}`, sm.at, () => {
        const sl = L.slots.find((x) => x.key === sm.key);
        if (!sl) return;
        const place = placeOf(sl.sprite, sl.x, sl.y, sl.scale);
        if (place) this.fx.add(new FragmentFx(sm.at, place, blocksOf(sl.sprite, place), place.left, sm.at, true));
        this.fx.add(new SparkFx(sm.at + 300, sl.x, sl.y - 2, 1, sm.at, [C.purp3, C.dusk2, C.purp2], 6));
      });
    }
    if (this.plan.bossSummon !== null && L.boss) {
      const b = L.boss;
      once("surgir:chefe", this.plan.bossSummon, () => {
        const place = placeOf(b.sprite, b.x, b.y, b.scale);
        if (place) this.fx.add(new FragmentFx(this.plan.bossSummon!, place, blocksOf(b.sprite, place), place.left, 99, true));
      });
    }
    const defeatOf = (key: string) => this.ev.defeats.find((d) => d.key === key)!;
    const shatter = (d: Defeat, at: number, seed: number, withStrike: boolean) => {
      const place = placeOf(d.sprite, d.x, d.y, d.scale);
      const box = place ? { h: (place.sh * place.k) / s.factor } : { h: 20 };
      const mid = Math.round(d.y - box.h * 0.45);
      if (withStrike) {
        this.clock.freeze(now, HIT_STOP_MS);
        this.camera.shake(now, Math.max(2, Math.round(s.factor * 0.8)), 200);
        this.fx.add(new SparkFx(at, d.x - 4, mid, 1, seed, undefined, 11));
        this.fx.add(new FloatTextFx(at, d.x, Math.round(d.y - box.h - 4), floatText(`+${d.xp} XP`, C.gold4), drawPixAt));
      }
      if (place) this.fx.add(new FragmentFx(at, place, blocksOf(d.sprite, place), place.left + place.sw * place.k * 0.2, seed + 1));
      this.fx.add(new DustFx(at, d.x, d.y, seed + 2));
      this.gone.add(d.key);
    };
    this.plan.strikes.forEach((p, i) => {
      const d = defeatOf(p.key);
      once(`corte:${p.key}`, p.arrive + STRIKE.wait, () => {
        const place = placeOf(d.sprite, d.x, d.y, d.scale);
        const h = place ? (place.sh * place.k) / s.factor : 20;
        this.fx.add(new SlashFx(p.arrive + STRIKE.wait, d.x - 2, Math.round(d.y - h * 0.5), Math.max(16, Math.min(28, Math.round(h * 0.7))), 1, drawPixAt));
      });
      once(`impacto:${p.key}`, p.impact, () => shatter(d, p.impact, 1000 + i * 17, true));
    });
    if (this.plan.rest) {
      const r = this.plan.rest;
      once("resto", r.at, () => {
        this.camera.shake(now, Math.max(2, Math.round(s.factor * 0.6)), 160);
        r.keys.forEach((k, i) => shatter(defeatOf(k), r.at, 2000 + i * 13, false));
      });
    }
    if (this.plan.hurt !== null && this.ev.hurt) {
      const hurt = this.ev.hurt;
      once("dano", this.plan.hurt, () => {
        const hb = (((SPRITES[HERO_SHEET.parado] as { cell?: { h: number } }).cell?.h ?? 120) * L.hero.scale) / s.factor;
        this.camera.shake(now, Math.max(2, Math.round(s.factor * 0.5)), 180);
        this.fx.add(new SparkFx(this.plan.hurt!, L.hero.x, Math.round(L.hero.y - hb * 0.5), -1, 77, [C.white, C.red3, C.red2, C.red1], 7));
        this.fx.add(new FloatTextFx(this.plan.hurt!, L.hero.x, Math.round(L.hero.y - hb - 6), floatText(`-${hurt.amount} XP`, C.red3), drawPixAt, 1500));
      });
    }
  }
}
