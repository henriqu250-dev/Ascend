// A cena do combate cartoon (RPG, Etapa 3; docs/rpg-etapa3.md): pinta o que o diretor do encontro manda (anim/encontro.ts),
// com o campo, o herói, os monstros e os chefes da arte oficial de 21/12/2026. A ordem de cada luta: o inimigo chega e é
// apresentado, o herói vai até ele, bate, o inimigo reage, cai, a recompensa aparece e o herói volta.
import { BOSS_TITLES, STRENGTH, type Strength } from "../../../domain/game/bestiario.ts";
import { BOSS_NAMES, type BossKind } from "../../../domain/game/rules.ts";
import { plural } from "../../../domain/shared/format.ts";
import { BOSS_KEY, CHARGE_PREFIX, encounterStats, type ActRunner, type Cue, type EncounterDirector } from "../anim/encontro.ts";
import { heroAt, HIT_STOP_MS, type StrikeStyle } from "../anim/golpe.ts";
import { ATTACK, Hero, HURT_MS } from "../heroi/estados.ts";
import type { Wardrobe } from "../heroi/traje.ts";
import { PRANCHA } from "../itens-arte/prancha.manifest.ts";
import type { MonsterActor } from "../anim/monstros/actor.ts";
import { lensView, type Framing } from "../anim/camera.ts";
import type { Ambiente } from "../cenarios/ambientes.ts";
import type { Motion, PetArt } from "./corpos.ts";
import { assignSlots, fieldFor, heroWidth, nearFor, petHeight, placed, sizeOf, SLOTS, SLOTS_WITH_BOSS, type Field, type Spot } from "./disposicao.ts";
import { Charge, easeIn, easeOut, Impact, INK, NameTag, overshoot, Puffs, Ribbon, Rising, Slash, Sparkles } from "./efeitos.ts";
import { CREATURES, HERO, TIMES, type CreatureId, type HeroArt } from "./elenco.ts";
import { drawStill, type Figure, type Mark, type Mesh } from "./malha.ts";

export interface Fighter {
  key: string;
  id: CreatureId;
  name: string;
  strength: Strength;
  /** O que a atividade deu, como as outras telas mostram. */
  xp: number;
  coins: number;
}

export interface FightModel {
  fighters: ReadonlyMap<string, Fighter>;
  boss: BossKind | null;
  /** Ontem: os inimigos das tarefas perdidas (a cobrança). */
  yesterday: ReadonlyMap<string, Fighter>;
  clean: boolean;
  selected: string | null;
  /** A queda de ontem: o que ela tirou da barra de XP. */
  fall: { xp: number } | null;
  /** O companheiro que anda com ele; null = nenhum (ou sem desenho no estilo da cena). */
  pet: PetArt | null;
}

export type Art = ReadonlyMap<string, HTMLImageElement>;
export interface View {
  W: number;
  H: number;
  dpr: number;
}

/** As camadas da tela, de trás para a frente: o cenário, os personagens (WebGL), o primeiro plano do cenário e os efeitos. */
export interface Layers {
  campo: HTMLCanvasElement;
  frente: HTMLCanvasElement;
  mesh: Mesh;
  fx: CanvasRenderingContext2D;
}
/** Quanto o campo passa da tela em cada lado, para o tremor da câmera não mostrar a borda. */
export const BLEED = 14;
/** O primeiro plano se aproxima mais que o resto quando a câmera avança. */
const NEAR = 1.6;

/** Ritmo com só a espera em cena. */
const IDLE_FPS = 30;
const STYLES: Record<Strength, StrikeStyle> = {
  pequeno: { hits: STRENGTH.pequeno.hits, windup: 0 },
  normal: { hits: STRENGTH.normal.hits, windup: 0 },
  forte: { hits: STRENGTH.forte.hits, windup: STRENGTH.forte.special ? 620 : 0 },
};
/** O aceno do mercador: de tempos em tempos, quando não há luta acontecendo. */
const WAVE = { every: 6200, first: 1400, up: 340, hold: 1500, down: 420, beat: 430 } as const;
export function waveAt(t: number): { wave: number; sway: number } {
  const e = (((t - WAVE.first) % WAVE.every) + WAVE.every) % WAVE.every;
  if (t < WAVE.first || e > WAVE.up + WAVE.hold + WAVE.down) return { wave: 0, sway: 0 };
  const wave = e < WAVE.up ? easeOut(e / WAVE.up) : e < WAVE.up + WAVE.hold ? 1 : 1 - easeIn((e - WAVE.up - WAVE.hold) / WAVE.down);
  return { wave, sway: wave === 1 ? Math.sin(((e - WAVE.up) / WAVE.beat) * Math.PI * 2) : 0 };
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const seedOf = (key: string) => [...key].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Um personagem neste instante: pés, corpo, e o que mais o desenho precisa. */
interface Pose {
  x: number;
  y: number;
  motion: Motion;
  flip?: boolean;
  alpha?: number;
  flash?: number;
  ground?: number;
  /** Altura do chão (a sombra encolhe). */
  air?: number;
  thread?: boolean;
}

/** Os lugares de cada um sobrevivem à tela recriada, como o diretor. */
const seats = new WeakMap<EncounterDirector, Map<string, number>>();
/** O herói também: ele não recomeça quando os dados mudam. */
const heroes = new WeakMap<EncounterDirector, Hero>();
/** Voltar para o lugar quando a luta é pulada no meio. */
const RETREAT_MS = 320;

export class FightScene implements ActRunner {
  model: FightModel;
  readonly director: EncounterDirector;
  private readonly art: Art;
  readonly place: Ambiente;
  readonly wardrobe: Wardrobe;
  private opened = false;
  private field: Field;
  private view: View = { W: 390, H: 780, dpr: 1 };
  /** Quem caiu nesta sequência, para a faixa do fim. */
  private tally = { n: 0, xp: 0, coins: 0 };
  /** Onde o herói está agora, e de onde volta correndo se a luta parar no meio. */
  private feet: Spot | null = null;
  private retreat: (Spot & { t: number }) | null = null;
  /** O último golpe já começado (instante do impacto). */
  private lastHit = -Infinity;

  constructor(model: FightModel, director: EncounterDirector, art: Art, place: Ambiente, wardrobe: Wardrobe) {
    this.model = model;
    this.director = director;
    this.art = art;
    this.place = place;
    this.wardrobe = wardrobe;
    this.field = fieldFor(390, 780, place.floor);
  }

  // ---------- lugares ----------

  private slots(): readonly Spot[] {
    return this.model.boss ? this.field.slotsWithBoss : this.field.slots;
  }

  private seat(key: string): number | undefined {
    const d = this.director;
    // na ordem da onda, e não na de chegada: reabrir o app põe cada um no mesmo lugar
    const present = [...this.model.fighters.values()].filter((f) => d.actor(f.key));
    const map = assignSlots(seats.get(d) ?? new Map(), present, this.model.boss ? SLOTS_WITH_BOSS : SLOTS);
    seats.set(d, map);
    return map.get(key);
  }

  /** Quem é, onde pisa e de que tamanho. */
  private body(key: string): { id: CreatureId; spot: Spot; w: number; h: number; hover: number } | null {
    const f = this.field;
    if (key === BOSS_KEY) {
      const id = this.model.boss;
      if (!id) return null;
      const s = sizeOf(id, f);
      return { id, spot: placed(f.boss, s.w, f), ...s };
    }
    if (key.startsWith(CHARGE_PREFIX)) {
      const who = this.model.yesterday.get(key.slice(CHARGE_PREFIX.length));
      const spot = f.slotsWithBoss[this.director.chargeOrder.indexOf(key)];
      if (!who || !spot) return null;
      const s = sizeOf(who.id, f);
      return { id: who.id, spot: placed(spot, s.w, f), ...s };
    }
    const who = this.model.fighters.get(key);
    const seat = this.seat(key);
    const spot = seat === undefined ? undefined : this.slots()[seat];
    if (!who || !spot) return null;
    const s = sizeOf(who.id, f);
    return { id: who.id, spot: placed(spot, s.w, f), ...s };
  }

  /** Onde tocar em cada um (a tela usa para os botões). */
  hitBox(key: string): { left: number; top: number; width: number; height: number } | null {
    const b = this.body(key);
    if (!b) return null;
    const [width, height] = [Math.max(48, b.w * 0.92), Math.max(48, b.h)];
    return { left: b.spot.x - width / 2, top: b.spot.y - b.hover - Math.max(b.h, height), width, height };
  }

  /** Onde ele pisa: é o que diz quem está na frente de quem. */
  ground(key: string): number {
    return this.body(key)?.spot.y ?? 0;
  }

  /** Onde tocar no mercador: ele, e não a barraca. */
  merchantBox(): { left: number; top: number; width: number; height: number } {
    const { x, y, h } = this.field.merchant;
    const width = Math.max(56, (h * PRANCHA.mercador.w) / PRANCHA.mercador.h);
    return { left: x - width / 2, top: y - Math.max(h, 56), width, height: Math.max(h, 56) + 6 };
  }

  resize(v: View): void {
    if (this.view.W === v.W && this.view.H === v.H && this.view.dpr === v.dpr) return;
    this.view = v;
    this.field = fieldFor(v.W, v.H, this.place.floor);
    this.feet = this.retreat = null;
  }

  // ---------- o quadro ----------

  /** Pinta um quadro; devolve quantos por segundo a tela precisa agora (0 = pode parar). */
  paint(layers: Layers, v: View, now: number, motion: boolean): number {
    this.resize(v);
    const ctx = layers.fx;
    const d = this.director;
    const t = motion ? d.clockAt(now) : Number.MAX_SAFE_INTEGER;
    d.update(motion ? t : 0, now, this, motion);
    if (motion && this.tally.n > 0 && !d.presenting && !d.more) this.victory(t);
    const T = motion ? t : 0;
    const cam = motion ? d.camera.offset(now) : { x: 0, y: 0 };
    if (motion && !this.opened) {
      // a luta abre de perto e mostra o palco
      this.opened = true;
      if (d.presenting) d.lens.open(t, { x: v.W * 0.5, y: this.field.hero.y, z: 1.14 }, 900);
    }
    const aim: Framing = motion ? d.lens.at(t) : { x: 0, y: 0, z: 1 };
    const lens = lensView(aim, v.W, v.H);
    this.move(layers.campo, lens, cam);
    this.move(layers.frente, lensView(aim, v.W, v.H, NEAR), cam);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.save();
    ctx.translate(cam.x + lens.x * v.dpr, cam.y + lens.y * v.dpr);
    ctx.scale(lens.z, lens.z);
    if (motion && this.place.leaves) this.leaves(ctx, t);
    if (motion && this.place.torches) this.torchlight(ctx, t);

    const cast: { pose: Pose; id: Figure["id"]; h: number; w: number; key: string }[] = [];
    for (const a of d.actorList()) {
      const b = a.visible() ? this.body(a.key) : null;
      if (!b) continue;
      const pose = motion ? this.monsterPose(a, b, t) : { x: b.spot.x, y: b.spot.y - b.hover, motion: { t: 0 }, air: b.hover };
      cast.push({ pose, id: b.id, h: b.h, w: b.w, key: a.key });
    }
    const foes = cast.length > 0;
    // a arte da barraca e do mercador fica no fundo: ele acena quando ninguém está lutando
    const { merchant } = this.field;
    if (this.art.has("mercador")) cast.push({ pose: { x: merchant.x, y: merchant.y, motion: { t: T, ...(motion && !d.presenting ? waveAt(T) : {}) } }, id: "mercador", h: merchant.h, w: (merchant.h * PRANCHA.mercador.w) / PRANCHA.mercador.h, key: "mercador" });
    const hero = this.heroPose(T, motion, foes);
    const { pet } = this.model;
    if (pet && this.art.has(`pet-${pet}`)) {
      const h = petHeight(pet, this.field);
      const joy = motion && heroes.get(d)?.act === "vitoria";
      const hop = joy ? Math.abs(Math.sin(T / 150)) * h * 0.28 : 0;
      cast.push({ pose: { x: Math.max((h * PRANCHA.pets[pet].w) / PRANCHA.pets[pet].h / 2 + 2, this.field.pet.x), y: this.field.pet.y - hop, air: hop, motion: { t: T + 900 } }, id: `pet-${pet}`, h, w: (h * PRANCHA.pets[pet].w) / PRANCHA.pets[pet].h, key: "companheiro" });
    }
    // os três desenhos do herói estão na mesma escala na prancha
    const native = Object.values(HERO).find((x) => x.file === hero.id)!.h;
    cast.push({ pose: hero.pose, id: hero.id, h: (this.field.tall * native) / HERO.lado.h, w: heroWidth(this.field), key: "heroi" });
    const base = (c: (typeof cast)[number]) => c.pose.y + (c.pose.air ?? 0);
    cast.sort((p, q) => base(p) - base(q) || (p.key === "heroi" ? 1 : -1));

    const k = v.dpr;
    const figures: Figure[] = [];
    const marks: Mark[] = [];
    for (const c of cast) {
      const img = this.art.get(c.id);
      if (!img) continue;
      this.marksOf(c, k, marks);
      figures.push({ id: c.id, img, pieces: c.key === "heroi" ? this.wardrobe.pieces(hero.id) : undefined, x: (c.pose.x * lens.z + lens.x) * k, y: (c.pose.y * lens.z + lens.y) * k, height: c.h * k * lens.z, flip: c.pose.flip ?? false, motion: c.pose.motion, alpha: c.pose.alpha, flash: c.pose.flash, ground: c.pose.ground === undefined ? undefined : (c.pose.ground * lens.z + lens.y) * k });
    }
    for (const m of marks) Object.assign(m, { x: m.x * lens.z + lens.x * k, y: m.y * lens.z + lens.y * k, rx: m.rx * lens.z, ry: m.ry * lens.z });
    if (layers.mesh.ready) layers.mesh.draw(figures, marks, cam);
    else figures.forEach((f) => drawStill(ctx, f));
    if (motion) {
      this.bars(ctx, t);
      d.fx.draw({ ctx, factor: k, ox: 0, oy: 0 }, t);
    }
    ctx.restore();
    if (motion) d.titles.draw({ ctx, factor: k, ox: 0, oy: 0 }, t);
    if (!motion) return 0;
    const busy = d.presenting || d.fx.busy(t) || d.titles.busy(t) || d.lens.busy(t) || d.camera.busy(now) || d.isFrozen(now) || heroes.get(d)?.act !== "parado";
    return busy ? 60 : IDLE_FPS;
  }

  private move(canvas: HTMLCanvasElement, lens: Framing, cam: { x: number; y: number }): void {
    const { dpr } = this.view;
    const [x, y] = [lens.x + cam.x / dpr, lens.y + cam.y / dpr];
    canvas.style.transform = x || y || lens.z !== 1 ? `translate(${x}px, ${y}px) scale(${lens.z})` : "";
  }

  /** O cenário oficial e o seu primeiro plano, cortados para a tela (a arte não é esticada). Só quando a tela muda de tamanho. */
  paintField(layers: Pick<Layers, "campo" | "frente">, v: View): void {
    const { art } = this.place;
    if (!art) return;
    for (const [canvas, img] of [[layers.campo, this.art.get("cenario")], [layers.frente, this.art.get("frente")]] as const) {
      canvas.width = Math.round((v.W + BLEED * 2) * v.dpr);
      canvas.height = Math.round((v.H + BLEED * 2) * v.dpr);
      const g = canvas.getContext("2d")!;
      g.imageSmoothingQuality = "high";
      const { x, y, s } = this.cover(canvas.width, canvas.height);
      if (img) g.drawImage(img, x, y, art.w * s, art.h * s);
      if (canvas === layers.campo) this.paintStall(g, v.dpr);
    }
  }

  /** A barraca é parte do cenário: pisa no chão, com sombra, e fica atrás de todos. */
  private paintStall(g: CanvasRenderingContext2D, k: number): void {
    const img = this.art.get("barraca");
    if (!img) return;
    this.resize(this.view);
    const { x, y, h } = this.field.stall;
    const w = (h * PRANCHA.barraca.w) / PRANCHA.barraca.h;
    g.save();
    g.scale(k, k);
    g.translate(BLEED, BLEED);
    g.fillStyle = "rgb(43 29 58 / 0.3)";
    g.beginPath();
    g.ellipse(x, y - h * 0.035, w * 0.5, h * 0.085, 0, 0, Math.PI * 2);
    g.fill();
    g.drawImage(img, x - w / 2, y - h, w, h);
    g.restore();
  }

  /** Como a arte cobre uma tela: a escala e o canto, presa pelo chão. */
  private cover(W: number, H: number): { x: number; y: number; s: number } {
    const { art, focus, floor } = this.place;
    const { w, h } = art!;
    const s = Math.max(W / w, H / h) * nearFor(W, H, floor);
    return { s, x: Math.min(0, Math.max(W - w * s, W / 2 - w * s * (W > H ? focus.lying : focus.standing))), y: H - h * s };
  }

  /** A luz das tochas na parede, tremendo de leve. A arte não muda: é um brilho por cima. */
  private torchlight(ctx: CanvasRenderingContext2D, t: number): void {
    const k = this.view.dpr;
    const c = this.cover(this.view.W + BLEED * 2, this.view.H + BLEED * 2);
    ctx.save();
    ctx.scale(k, k);
    ctx.globalCompositeOperation = "lighter";
    this.place.torches!.forEach((p, i) => {
      const [x, y] = [p.x * c.s + c.x - BLEED, p.y * c.s + c.y - BLEED];
      const flicker = 0.5 + 0.22 * Math.sin(t / 130 + i * 2) + 0.16 * Math.sin(t / 57 + i * 5) + 0.12 * Math.sin(t / 310);
      const r = c.s * (78 + 10 * flicker);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
      glow.addColorStop(0, `rgb(255 150 50 / ${0.2 * flicker})`);
      glow.addColorStop(1, "rgb(255 110 30 / 0)");
      ctx.fillStyle = glow;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    });
    ctx.restore();
  }

  /** Onde passam as faixas de texto: abaixo do painel, também no celular deitado. */
  private get ribbonY(): number {
    return this.view.H < 420 ? this.view.H * 0.44 : Math.max(215, this.view.H * 0.36);
  }

  /** Folhas soltas da árvore, atravessando o campo com o vento. */
  private leaves(ctx: CanvasRenderingContext2D, t: number): void {
    const { W, H } = this.view;
    const k = this.view.dpr;
    for (let i = 0; i < 7; i++) {
      const ms = 9000 + i * 1300;
      const u = ((t + i * 2900) % ms) / ms;
      const x = lerp(-20, W * (0.75 + (i % 3) * 0.16), u) + Math.sin(u * 14 + i) * 14;
      const y = lerp(H * (0.12 + (i % 4) * 0.07), H * (0.72 + (i % 3) * 0.08), u ** 1.2) + Math.sin(u * 22 + i * 2) * 8;
      ctx.save();
      ctx.scale(k, k);
      ctx.translate(x, y);
      ctx.rotate(u * 9 + i);
      ctx.scale(1, 0.55 + 0.45 * Math.sin(u * 26 + i));
      ctx.globalAlpha = 0.9 * Math.min(1, u * 8, (1 - u) * 8);
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.quadraticCurveTo(0, -4.5, 6, 0);
      ctx.quadraticCurveTo(0, 4.5, -6, 0);
      ctx.fillStyle = i % 2 ? "#a5d84a" : "#6fb33b";
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = "#2f5a2a";
      ctx.stroke();
      ctx.restore();
    }
  }

  /** O que fica por baixo do personagem: a sombra, a marca de quem foi tocado e o fio da aranha. */
  private marksOf(c: { pose: Pose; w: number; h: number; key: string }, k: number, out: Mark[]): void {
    const { pose, w } = c;
    const air = pose.air ?? 0;
    const y = (pose.y + air) * k;
    const x = pose.x * k;
    if (pose.thread) {
      const end = (pose.y - c.h * 0.6) * k;
      out.push({ kind: "fio", x, y: end / 2, rx: 0.8 * k, ry: end / 2, alpha: 0.85 });
    }
    const rx = w * 0.42 * Math.max(0.35, 1 - air / (this.field.tall * 2.2)) * k;
    out.push({ kind: "sombra", x, y, rx, ry: Math.max(4 * k, rx * 0.2), alpha: (pose.alpha ?? 1) * 0.36 });
    if (c.key === this.model.selected) out.push({ kind: "marca", x, y, rx: w * 0.62 * k, ry: Math.max(12, w * 0.17) * k, alpha: 1 });
  }

  /** A vida de quem está apanhando: uma parte por golpe. */
  private bars(ctx: CanvasRenderingContext2D, t: number): void {
    const p = this.director.strikes.find((x) => t >= x.go && t < x.impact + 260);
    const b = p ? this.body(p.key) : null;
    if (!p || !b) return;
    const hits = p.hits ?? [p.impact];
    // esvazia com uma animação curta a partir de cada impacto
    const left = 1 - hits.reduce((s, h) => s + (t < h ? 0 : easeOut((t - h) / 180)), 0) / hits.length;
    const k = this.view.dpr;
    const w = Math.max(54, Math.min(110, b.w * 0.8));
    const [x, y] = [b.spot.x - w / 2, b.spot.y - b.hover - b.h - 20];
    ctx.save();
    ctx.scale(k, k);
    ctx.globalAlpha = easeOut((t - p.go) / 200);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.roundRect(x - 3, y - 3, w + 6, 14, 7);
    ctx.fill();
    ctx.fillStyle = "#6b5a7d";
    ctx.beginPath();
    ctx.roundRect(x, y, w, 8, 4);
    ctx.fill();
    if (left > 0.01) {
      ctx.fillStyle = "#ff5d6c";
      ctx.beginPath();
      ctx.roundRect(x, y, w * left, 8, 4);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- poses ----------

  private monsterPose(a: MonsterActor, b: { id: CreatureId; spot: Spot; w: number; h: number; hover: number }, t: number): Pose {
    const c = CREATURES[b.id];
    const e = a.elapsed(t);
    const { spot, w, h, hover } = b;
    const flip = c.flip ?? false;
    // no arquivo espelhado, "para a direita" é para a esquerda da tela
    const side = flip ? -1 : 1;
    const phase = t + (seedOf(a.key) % 5000);
    const still: Pose = { x: spot.x, y: spot.y - hover, flip, air: hover, motion: { t: phase } };
    switch (a.mode) {
      case "spawn":
        return this.arriving(b, 0, phase, flip);
      case "entrance": {
        if (e < TIMES.land) return this.arriving(b, e / TIMES.land, phase, flip);
        const dt = e - TIMES.land;
        return { ...still, motion: { t: phase, squash: 1 - 0.22 * Math.cos(dt / 45) * Math.exp(-dt / 60) } };
      }
      case "exit":
        return { ...this.arriving(b, 1 - Math.min(1, e / TIMES.exit), phase, c.arrival === "corre" ? !flip : flip) };
      case "attack": {
        const k = e / TIMES.attack;
        const hx = this.field.hero.x + heroWidth(this.field) * 0.5 + w * 0.42;
        const hy = this.field.hero.y + 1 - hover * 0.6;
        const out = k < 0.28 ? 0 : k < 0.5 ? easeIn((k - 0.28) / 0.2) : k < 0.62 ? 1 : 1 - easeOut((k - 0.62) / 0.38);
        const hop = Math.sin(Math.PI * Math.min(1, Math.max(0, k < 0.5 ? (k - 0.28) / 0.22 : (k - 0.62) / 0.38))) * h * 0.35;
        const back = k < 0.28 ? Math.sin((k / 0.28) * Math.PI * 0.5) : 0;
        const bite = k >= 0.44 && k < 0.66 ? 1 : 0;
        const y = lerp(spot.y - hover, hy, out) - hop;
        return { x: lerp(spot.x, hx, out), y, flip, air: lerp(spot.y, this.field.hero.y, out) - y, motion: { t: phase, lean: side * (back * 0.2 - out * 0.16), swing: bite ? 1 : -back, squash: 1 - back * 0.12, run: c.arrival === "corre" || c.arrival === "voa" ? Math.min(1, out * 2) * (bite ? 0.2 : 1) : 0, step: t * 0.026 } };
      }
      case "hit": {
        const k = e / TIMES.hit;
        const push = Math.sin(Math.PI * Math.min(1, k)) * this.field.tall * 0.11;
        return { ...still, x: spot.x + push, flash: Math.max(0, 1 - e / 110), motion: { t: phase, lean: side * 0.32 * (1 - k * 0.6), squash: 0.9, swing: -0.6 } };
      }
      case "defeat": {
        const k = e / TIMES.defeat;
        const fly = Math.min(1, k / 0.55);
        const melt = Math.max(0, (k - 0.55) / 0.45);
        const up = Math.sin(Math.PI * fly) * h * 0.34;
        const drop = hover * easeIn(fly);
        const y = spot.y - hover + drop - up;
        return { x: spot.x + this.field.tall * (0.11 + 0.14 * easeOut(fly)), y, flip, air: spot.y - y, alpha: 1 - easeIn(melt), motion: { t: phase, lean: side * (0.2 + 0.22 * fly), squash: 1.04 - 0.1 * fly - 0.7 * easeOut(melt), swing: -1 } };
      }
      default:
        return still;
    }
  }

  /** A chegada de cada um, do jeito dele; `k` de 0 a 1 (ao contrário, é a saída). */
  private arriving(b: { id: CreatureId; spot: Spot; w: number; h: number; hover: number }, k: number, t: number, flip: boolean): Pose {
    const { spot, w, h, hover } = b;
    const off = this.view.W + w;
    switch (CREATURES[b.id].arrival) {
      case "corre": {
        const x = lerp(off, spot.x, easeOut(k));
        return { x, y: spot.y, flip, motion: { t, run: 1 - k * 0.4, step: t * 0.024, lean: (flip ? 1 : -1) * 0.08 } };
      }
      case "salta": {
        const hop = Math.abs(Math.sin(k * Math.PI * 3));
        return { x: lerp(off, spot.x, k), y: spot.y - hop * h * 0.55, flip, air: hop * h * 0.55, motion: { t, squash: 0.84 + 0.3 * hop } };
      }
      case "voa": {
        const e = easeOut(k);
        const y = lerp(spot.y - this.field.tall * 2.6, spot.y - hover, e);
        return { x: lerp(off, spot.x, e), y, flip, air: spot.y - y, motion: { t, run: 1, step: 0, lean: (flip ? 1 : -1) * 0.12 * (1 - e) } };
      }
      case "brota":
        return { x: spot.x, y: spot.y + (1 - overshoot(k)) * h, flip, air: 0, ground: spot.y + 3, motion: { t, squash: 0.8 + 0.2 * k } };
      case "desce": {
        const y = lerp(-20, spot.y, easeOut(k));
        return { x: spot.x, y, flip, air: spot.y - y, thread: true, motion: { t, run: 1 } };
      }
      case "acende":
        return { x: spot.x, y: spot.y - hover, flip, air: hover, alpha: Math.min(1, k * 2.2), motion: { t, squash: 0.3 + 0.7 * overshoot(k) } };
      case "cai": {
        const y = lerp(-h * 0.2, spot.y, easeIn(k));
        return { x: spot.x, y, flip, air: spot.y - y, motion: { t, squash: 1.15, swing: -0.8 } };
      }
    }
  }

  private hero(t: number): Hero {
    let h = heroes.get(this.director);
    if (!h) heroes.set(this.director, (h = new Hero("frente", t)));
    return h;
  }

  /** Onde o herói está, o que faz e para onde olha: o roteiro é do diretor; a passagem de um estado ao outro, do herói. */
  private heroPose(t: number, motion: boolean, foes: boolean): { id: HeroArt; pose: Pose } {
    const home = this.field.hero;
    if (!motion) return { id: foes && !this.wardrobe.dressed ? "heroi-lado" : "heroi-frente", pose: { ...home, motion: { t: 0 } } };
    const d = this.director;
    const hero = this.hero(t);
    const { tall } = this.field;
    const plan = d.strikes.find((p) => t >= p.go && t < p.home);
    let at: Spot = home;
    if (plan) {
      this.retreat = null;
      const step = heroAt([plan], home.x, t, home.y);
      at = { x: home.x + step.dx, y: home.y + step.dy };
      if (step.state === "andar") {
        hero.play("correr", t);
        hero.look(step.flip ? "esquerda" : "direita", t);
      } else {
        hero.look("direita", t);
        const next = (plan.hits ?? [plan.impact]).find((h) => h > this.lastHit && t >= h - ATTACK.strike);
        if (next !== undefined) {
          this.lastHit = next;
          hero.play("atacar", next - ATTACK.strike, { restart: true });
        } else if (t < (plan.hits?.[0] ?? plan.impact)) hero.play("preparar", t);
      }
    } else {
      // a luta parou no meio (alguém tocou para pular): ele volta correndo, sem sumir de um lugar e aparecer no outro
      if (!this.retreat && this.feet && Math.hypot(this.feet.x - home.x, this.feet.y - home.y) > tall * 0.3) this.retreat = { ...this.feet, t };
      const k = this.retreat ? (t - this.retreat.t) / RETREAT_MS : 1;
      if (this.retreat && k < 1) {
        at = { x: lerp(this.retreat.x, home.x, k), y: lerp(this.retreat.y, home.y, k) };
        hero.play("correr", t, { force: hero.act === "preparar" || hero.act === "atacar" });
        hero.look("esquerda", t);
      } else {
        this.retreat = null;
        if (hero.act === "correr" || hero.act === "preparar") hero.play("parado", t, { force: true });
        hero.look(hero.act !== "vitoria" && (foes || d.presenting) ? "direita" : "frente", t);
      }
    }
    this.feet = at;
    for (const e of hero.update(t, at.x, at.y, tall)) {
      if (e === "passo") d.fx.add(new Puffs(t, { x: at.x, y: at.y, spread: tall * 0.07, n: 3, seed: Math.floor(t), size: tall * 0.028, color: "#f3dcb2", rise: 0.1 }));
      if (e === "caiu") {
        d.camera.shake(performance.now(), 5 * this.view.dpr, 220);
        d.fx.add(new Puffs(t, { x: at.x, y: at.y, spread: tall * 0.26, n: 5, seed: 9, size: tall * 0.05, color: "#f3dcb2", rise: 0.12 }));
      }
    }
    const p = hero.pose(t);
    // a armadura só tem vista de frente: vestido, ele fica de frente, virado para o lado em que anda
    if (this.wardrobe.dressed) p.art = "heroi-frente";
    const e = hero.anim.elapsed(t);
    const flash = hero.act === "dano" ? Math.max(0, 0.42 - e / HURT_MS) : 0;
    return { id: p.art, pose: { x: at.x + p.dx * tall, y: at.y - p.up * tall, air: p.up * tall, flip: p.flip, flash, motion: p.motion } };
  }

  // ---------- o diretor manda ----------

  strikeTarget(key: string): { tx: number; ty: number; style: StrikeStyle } | null {
    const b = this.body(key);
    const who = this.model.fighters.get(key);
    if (!b || !who) return null;
    const hw = heroWidth(this.field);
    return { tx: Math.round(Math.max(hw * 0.6, b.spot.x - b.w * 0.42 - hw * 0.62)), ty: b.spot.y + 1, style: STYLES[who.strength] };
  }

  cue(c: Cue, t: number, now: number): void {
    const d = this.director;
    const log = encounterStats.cues;
    log.push(`${c.kind}:${"key" in c ? c.key : ""}:${"name" in c ? c.name : "amount" in c ? String(c.amount) : ""}`);
    if (log.length > 600) log.splice(0, log.length - 600);
    const k = this.view.dpr;
    const { tall, W } = this.field;
    switch (c.kind) {
      case "bossIntro": {
        const boss = this.model.boss;
        const b = this.body(BOSS_KEY);
        if (b) d.lens.aim(t, { x: b.spot.x, y: b.spot.y - b.h * 0.5, z: 1.22 }, { into: 380, hold: 500, out: 520 });
        if (boss) d.titles.add(new Ribbon(t, 1700, { W, y: this.ribbonY, H: this.view.H, title: BOSS_NAMES[boss], line: BOSS_TITLES[boss], dark: true }));
        return;
      }
      case "frame":
        this.frame(c.key, c.name, t, now);
        return;
      case "charge":
      case "chargeHit": {
        const { x, y } = this.field.hero;
        this.hero(t).play("dano", t, { restart: true });
        d.freeze(now, 60);
        d.camera.shake(now, 4 * k, 200);
        d.fx.add(new Impact(t, { x: x + tall * 0.1, y: y - tall * 0.45, r: tall * 0.3, seed: Math.floor(t) }));
        if (c.amount !== null) d.fx.add(new Rising(t, { x, y: y - tall * 1.05, text: `-${c.amount} XP`, color: "#ff7a86", size: 22 }));
        return;
      }
      case "fall": {
        const { fall } = this.model;
        this.hero(t).play("derrota", t, { restart: true });
        d.lens.aim(t, { x: this.field.hero.x, y: this.field.hero.y - tall * 0.4, z: 1.18 }, { into: 260, hold: 1100, out: 520 });
        d.titles.add(new Ribbon(t, 1700, { W, y: this.ribbonY, H: this.view.H, title: "Você caiu", line: fall && fall.xp > 0 ? `A vida zerou: -${fall.xp} XP` : "A vida zerou", dark: true }));
        return;
      }
      case "windup": {
        const p = d.strikes.find((x) => x.key === c.key);
        if (p) d.lens.aim(t, { x: p.tx + tall * 0.3, y: p.ty - tall * 0.5, z: 1.17 }, { into: c.ms * 0.85, hold: 380, out: 460 });
        if (p) d.fx.add(new Charge(t, c.ms, { x: p.tx, y: p.ty - tall * 0.5, r: tall * 0.75, seed: 5 }));
        return;
      }
      case "slash": {
        const b = this.body(c.key);
        const p = d.strikes.find((x) => x.key === c.key);
        if (!b || !p) return;
        const special = p.impact - p.arrive > 500 && this.model.fighters.get(c.key)?.strength === "forte";
        const n = (p.hits ?? []).filter((h) => h < t).length;
        d.fx.add(new Slash(t, { x: b.spot.x - b.w * 0.1, y: b.spot.y - b.hover - b.h * 0.5, r: Math.max(34, Math.min(b.h, tall) * (special ? 0.95 : 0.6)), special, up: n % 2 === 1 }));
        return;
      }
      case "hurt":
        this.blow(c.key, t, now, false);
        return;
      case "impact":
        this.blow(c.key, t, now, true);
        this.reward(c.key, t);
        return;
      case "rest":
        d.camera.shake(now, 5 * k, 200);
        for (const key of c.keys) {
          this.blow(key, t, now, true, false);
          this.reward(key, t);
        }
        return;
      case "bossDefeat": {
        const b = this.body(BOSS_KEY);
        if (!b) return;
        d.lens.aim(t, { x: b.spot.x, y: b.spot.y - b.h * 0.5, z: 1.2 }, { into: 180, hold: 760, out: 520 });
        d.freeze(now, 160);
        d.camera.shake(now, 9 * k, 420);
        d.fx.add(new Slash(t, { x: b.spot.x, y: b.spot.y - b.h * 0.5, r: b.h * 0.6, special: true, up: false }));
        d.fx.add(new Impact(t, { x: b.spot.x, y: b.spot.y - b.h * 0.5, r: b.h * 0.5, seed: 77 }));
        this.tally.n += 1;
        return;
      }
      case "defeatEnd": {
        const b = this.body(c.key);
        if (!b) return;
        const x = b.spot.x + tall * 0.25;
        const seed = seedOf(c.key);
        d.fx.add(new Puffs(t - 120, { x, y: b.spot.y, spread: b.w * 0.42, n: b.h > tall ? 11 : 7, seed, size: Math.max(9, b.h * 0.13), rise: 0.7 }));
        d.fx.add(new Sparkles(t - 120, { x, y: b.spot.y - b.h * 0.3, n: b.h > tall ? 16 : 8, seed, reach: b.h * 0.8 }));
        return;
      }
      case "entrance":
        return;
    }
  }

  /** Eventos dos quadros: quem surge levanta terra; quem pousa é apresentado. */
  private frame(key: string, name: string, t: number, now: number): void {
    const b = this.body(key);
    if (!b) return;
    const d = this.director;
    const { arrival } = CREATURES[b.id];
    const big = b.h > this.field.tall;
    const dust = (at: number) => d.fx.add(new Puffs(at, { x: b.spot.x, y: b.spot.y, spread: b.w * 0.5, n: big ? 9 : 6, seed: seedOf(key), size: Math.max(9, Math.min(15, b.w * 0.12)), color: "#f3dcb2", rise: 0.12 }));
    if (name === "surge" && arrival === "brota") dust(t + 60);
    if (name !== "pouso") return;
    if (b.hover === 0 && arrival !== "brota" && arrival !== "acende") dust(t);
    if (arrival === "acende") d.fx.add(new Sparkles(t, { x: b.spot.x, y: b.spot.y - b.h * 0.5, n: 8, seed: 3, reach: b.h * 0.7, colors: ["#8fd0ff", "#fffdf0", "#c78bff"] }));
    if (big) d.camera.shake(now, 6 * this.view.dpr, 320);
    const who = this.model.fighters.get(key);
    if (who) d.fx.add(new NameTag(t, { x: b.spot.x, y: b.spot.y - b.hover - b.h - 20, name: who.name, max: this.view.W }));
  }

  private blow(key: string, t: number, now: number, last: boolean, stop = true): void {
    const b = this.body(key);
    if (!b) return;
    const d = this.director;
    const strong = this.model.fighters.get(key)?.strength === "forte";
    if (stop) {
      d.freeze(now, last ? (strong ? 170 : HIT_STOP_MS) : 50);
      d.camera.shake(now, (last ? (strong ? 9 : 5) : 3) * this.view.dpr, strong ? 340 : 200);
    }
    const y = b.spot.y - b.hover - b.h * 0.5;
    d.fx.add(new Impact(t, { x: b.spot.x - b.w * 0.12, y, r: Math.max(26, b.h * (last ? 0.42 : 0.3)), seed: seedOf(key) + (last ? 1 : 0) }));
    if (last && strong) d.fx.add(new Sparkles(t, { x: b.spot.x, y, n: 14, seed: 11, reach: b.h }));
  }

  private reward(key: string, t: number): void {
    const b = this.body(key);
    const who = this.model.fighters.get(key);
    if (!b || !who) return;
    const top = b.spot.y - b.hover - b.h - 6;
    const x = Math.max(44, Math.min(this.view.W - 44, b.spot.x));
    this.director.fx.add(new Rising(t, { x, y: top, text: `+${who.xp} XP`, color: "#bfe8ff", size: who.strength === "forte" ? 28 : 22 }));
    if (who.coins > 0) this.director.fx.add(new Rising(t + 160, { x, y: top + 26, text: `+${plural(who.coins, "moeda", "moedas")}`, color: "#ffd84a", size: 19 }));
    this.tally = { n: this.tally.n + 1, xp: this.tally.xp + who.xp, coins: this.tally.coins + who.coins };
  }

  private victory(t: number): void {
    const { xp, coins } = this.tally;
    this.tally = { n: 0, xp: 0, coins: 0 };
    const line = [xp > 0 ? `+${xp} XP` : "", coins > 0 ? `+${plural(coins, "moeda", "moedas")}` : ""].filter(Boolean).join("  ");
    const { x, y } = this.field.hero;
    this.director.lens.aim(t, { x, y: y - this.field.tall * 0.5, z: 1.13 }, { into: 260, hold: 760, out: 520 });
    this.director.titles.add(new Ribbon(t, 1500, { W: this.view.W, y: this.ribbonY, H: this.view.H, title: this.model.clean ? "Onda limpa!" : "Vitória!", line, dark: false }));
    const hero = this.hero(t);
    if (hero.play("vitoria", t, { restart: true })) hero.look("frente", t);
  }

  /** Tocar na tela durante a apresentação: pula o que falta. */
  skip(now: number): void {
    this.director.skip(this.director.clockAt(now), now, this);
    this.tally = { n: 0, xp: 0, coins: 0 };
  }
}
