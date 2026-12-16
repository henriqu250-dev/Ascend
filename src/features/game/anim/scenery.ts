// Cenário vivo do combate (Etapa 1 de animação, 16/12/2026). O cenário é a arte aprovada, montada em pé para o
// celular (retrato) ou o original deitado (paisagem), feita por tools/arte/cenario.py. A cada quadro ele é montado
// numa tela do tamanho do próprio cenário (1 pixel = 1 pixel da arte): fundo, nuvens andando, copa e trepadeira no
// vento, estandarte ondulando, chama do lampião tremulando e a luz dela; depois essa tela é ampliada de uma vez só,
// sem suavizar, para a tela do aparelho. Assim as camadas nunca desalinham do fundo, em qualquer escala.
//
// Os movimentos são quadros: o tempo é arredondado para o ritmo de cada camada e o deslocamento é inteiro, em
// pixels da arte, por faixas de linhas (as camadas são os pixels originais, separados por cor; ver o montador).
import type { Stage } from "../pixel/stage.ts";
import { LAMPIAO_CHAMA, NUVENS, SCENE_PAISAGEM, SCENE_RETRATO, SCENE_RETRATO_SCALE, type SceneComposite } from "../scene/cenario.manifest.ts";

export type SceneMode = "retrato" | "paisagem";

export interface SceneView {
  mode: SceneMode;
  comp: SceneComposite;
  /** Pixels do aparelho por pixel da arte do cenário. */
  scale: number;
  /** Onde fica o canto do cenário na tela (pixels do aparelho, antes da câmera). */
  left: number;
  top: number;
}

/** Retrato quando a tela é em pé e o cenário em pé cobre a largura; senão, o original deitado. */
export function sceneMode(s: Pick<Stage, "W" | "H">): SceneMode {
  return s.W <= Math.floor(SCENE_RETRATO.w * SCENE_RETRATO_SCALE) && s.W / s.H < 0.9 ? "retrato" : "paisagem";
}

/** Escala e posição do cenário: o centro do cenário no centro da área segura, preso pela base. */
export function sceneView(s: Stage): SceneView {
  const devW = s.W * s.factor;
  const devH = s.H * s.factor;
  const center = (s.S + 96) * s.factor;
  const mode = sceneMode(s);
  if (mode === "retrato") {
    const comp = SCENE_RETRATO;
    const scale = s.factor * SCENE_RETRATO_SCALE;
    return { mode, comp, scale, left: Math.round(center - (comp.w / 2) * scale), top: devH - Math.round(comp.h * scale) };
  }
  const comp = SCENE_PAISAGEM;
  // inteiro e cobrindo a tela toda (nunca menor que o original)
  const scale = Math.max(1, Math.ceil(Math.max(devW / comp.w, devH / comp.h)));
  return { mode, comp, scale, left: Math.round(center - (comp.w / 2) * scale), top: devH - comp.h * scale };
}

/** Um ponto do cenário em pixels lógicos do palco. */
export function sceneToLogical(view: SceneView, s: Pick<Stage, "factor">, cx: number, cy: number): { x: number; y: number } {
  return { x: (view.left + cx * view.scale) / s.factor, y: (view.top + cy * view.scale) / s.factor };
}

// ---------- ritmos e deslocamentos (puros, testáveis) ----------

export interface Sway {
  /** Quadros por segundo da camada (o tempo é arredondado para este ritmo). */
  fps: number;
  /** Período da onda (ms). */
  period: number;
  /** Amplitude máxima (pixels da arte). */
  amp: number;
  /** Altura de cada faixa que anda junta (linhas). */
  band: number;
  /** Atraso da onda por linha (radianos): a onda desce pela camada. */
  lag: number;
  /** Rajada: período (ms) da variação lenta da força do vento; 0 = sem rajada. */
  gust: number;
  /** Linhas de cima que ficam presas (o estandarte pendurado). */
  pinned: number;
  /** Expoente do aumento da amplitude de cima para baixo (0 = igual em toda a altura). */
  growth: number;
}

export const WIND: Record<"copa" | "estandarte" | "trepadeira", Sway> = {
  copa: { fps: 8, period: 2600, amp: 2, band: 3, lag: 0.045, gust: 9000, pinned: 0, growth: 0 },
  estandarte: { fps: 10, period: 1500, amp: 2, band: 2, lag: 0.07, gust: 6000, pinned: 6, growth: 1.3 },
  trepadeira: { fps: 6, period: 3400, amp: 1, band: 3, lag: 0.05, gust: 0, pinned: 0, growth: 0 },
};

/** Tempo arredondado para o ritmo da camada (é isso que faz o movimento ser por quadros). */
export const quantize = (t: number, fps: number) => Math.floor(t / (1000 / fps)) * (1000 / fps);

/** Deslocamento horizontal (inteiro, pixels da arte) da faixa que começa na linha `row`, numa camada de `h` linhas. */
export function swayOffset(w: Sway, row: number, h: number, t: number): number {
  const tq = quantize(t, w.fps);
  if (row < w.pinned) return 0;
  const rel = w.growth > 0 ? Math.min(1, Math.max(0, (row - w.pinned) / Math.max(1, h - w.pinned))) ** w.growth : 1;
  const gust = w.gust > 0 ? 0.55 + 0.45 * (0.5 + 0.5 * Math.sin((tq / w.gust) * Math.PI * 2)) : 1;
  return Math.round(w.amp * rel * gust * Math.sin((tq / w.period) * Math.PI * 2 - row * w.lag));
}

/** Sequência irregular da chama do lampião (quadros da folha), a 9 quadros/s. */
export const FLAME_SEQUENCE = [0, 1, 0, 2, 3, 0, 4, 1, 0, 5, 3, 0, 2, 4, 1, 0] as const;
export const FLAME_FPS = 9;
export const flameFrame = (t: number) => FLAME_SEQUENCE[Math.floor(t / (1000 / FLAME_FPS)) % FLAME_SEQUENCE.length]!;

export interface CloudPlan {
  /** Qual recorte de NUVENS. */
  piece: number;
  /** Linha (pixels da arte) e ponto de partida. */
  y: number;
  x0: number;
  /** Pixels da arte por segundo (para a direita). */
  speed: number;
}

/** Nuvens soltas de cada composição: no céu acrescentado do retrato e no alto do céu da paisagem. */
export const CLOUDS: Record<SceneMode, CloudPlan[]> = {
  retrato: [
    { piece: 1, y: 70, x0: 380, speed: 2.4 },
    { piece: 0, y: 180, x0: 60, speed: 1.6 },
    { piece: 2, y: 268, x0: 470, speed: 3.1 },
    { piece: 3, y: 130, x0: 250, speed: 2.0 },
  ],
  paisagem: [
    { piece: 3, y: 4, x0: 700, speed: 2.2 },
    { piece: 2, y: 10, x0: 1100, speed: 2.8 },
  ],
};

/** Posição (inteira) de uma nuvem no instante `t`: anda para a direita e dá a volta. */
export function cloudX(c: CloudPlan, width: number, pieceW: number, t: number): number {
  const span = width + pieceW;
  const x = (c.x0 + pieceW + Math.floor((t / 1000) * c.speed)) % span;
  return x - pieceW;
}

// ---------- pintura ----------

export interface SceneImages {
  fundo: CanvasImageSource;
  copa: CanvasImageSource;
  estandarte: CanvasImageSource;
  trepadeira: CanvasImageSource;
  nuvens: CanvasImageSource;
  lampiao: CanvasImageSource;
}

/** Arquivos de uma composição. */
export function sceneFiles(mode: SceneMode): Record<keyof SceneImages, string> {
  const base = (mode === "retrato" ? SCENE_RETRATO : SCENE_PAISAGEM).file;
  return {
    fundo: `${base}fundo.png`,
    copa: `${base}copa.png`,
    estandarte: `${base}estandarte.png`,
    trepadeira: `${base}trepadeira.png`,
    nuvens: "game/cenario/nuvens.png",
    lampiao: "game/cenario/lampiao-chama.png",
  };
}

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

function clip(r: Rect, w: number, h: number): Rect | null {
  const x0 = Math.max(0, Math.floor(r.x));
  const y0 = Math.max(0, Math.floor(r.y));
  const x1 = Math.min(w, Math.ceil(r.x + r.w));
  const y1 = Math.min(h, Math.ceil(r.y + r.h));
  return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
}

/** Cor de cima do céu (para o que sobra acima do cenário em telas muito altas). */
const ZENITH = "#3c2262";

export class SceneryPainter {
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;

  readonly view: SceneView;
  readonly images: SceneImages;
  constructor(
    view: SceneView,
    images: SceneImages,
  ) {
    this.view = view;
    this.images = images;
  }

  private surface(): CanvasRenderingContext2D {
    if (!this.ctx) {
      const c = document.createElement("canvas");
      c.width = this.view.comp.w;
      c.height = this.view.comp.h;
      const ctx = c.getContext("2d")!;
      ctx.imageSmoothingEnabled = false;
      this.canvas = c;
      this.ctx = ctx;
    }
    return this.ctx;
  }

  /** O que cada camada mostra agora (assinatura) e onde. Só o que mudou é redesenhado na tela do cenário. */
  private state(t: number, motion: boolean): { id: string; sig: string; rect: Rect; draw: (c: CanvasRenderingContext2D) => void }[] {
    const v = this.view;
    const im = this.images;
    const tt = motion ? t : 0;
    const out: { id: string; sig: string; rect: Rect; draw: (c: CanvasRenderingContext2D) => void }[] = [];
    CLOUDS[v.mode].forEach((plan, i) => {
      const piece = NUVENS[plan.piece]!;
      const x = cloudX(plan, v.comp.w, piece.w, tt);
      out.push({ id: `nuvem${i}`, sig: String(x), rect: { x, y: plan.y, w: piece.w, h: piece.h }, draw: (c) => c.drawImage(im.nuvens, piece.sx, 0, piece.w, piece.h, x, plan.y, piece.w, piece.h) });
    });
    for (const name of ["trepadeira", "copa", "estandarte"] as const) {
      const r = v.comp.layers[name];
      const w = WIND[name];
      const img = im[name];
      const frame = motion ? Math.floor(tt / (1000 / w.fps)) : -1;
      out.push({
        id: name,
        sig: String(frame),
        rect: { x: r.x - w.amp, y: r.y, w: r.w + 2 * w.amp, h: r.h },
        draw: (c) => {
          for (let row = 0; row < r.h; row += w.band) {
            const h = Math.min(w.band, r.h - row);
            const dx = motion ? swayOffset(w, row, r.h, tt) : 0;
            c.drawImage(img, 0, row, r.w, h, r.x + dx, r.y + row, r.w, h);
          }
        },
      });
    }
    const f = motion ? flameFrame(tt) : 0;
    const [lx, ly] = v.comp.lampiaoTopo;
    const [cx, cy] = v.comp.lampiao;
    const R = 50;
    out.push({
      id: "lampiao",
      sig: String(f),
      rect: { x: Math.min(lx, cx - R), y: Math.min(ly, cy - R), w: Math.max(lx + LAMPIAO_CHAMA.w, cx + R) - Math.min(lx, cx - R), h: Math.max(ly + LAMPIAO_CHAMA.h, cy + R) - Math.min(ly, cy - R) },
      draw: (c) => {
        c.drawImage(im.lampiao, f * LAMPIAO_CHAMA.w, 0, LAMPIAO_CHAMA.w, LAMPIAO_CHAMA.h, lx, ly, LAMPIAO_CHAMA.w, LAMPIAO_CHAMA.h);
        this.light(c, cx, cy, f);
      },
    });
    return out;
  }

  private last = new Map<string, { sig: string; rect: Rect }>();

  /** Quantos pixels do cenário foram redesenhados no último quadro (para os testes de desempenho). */
  redrawn = 0;

  /**
   * Monta o cenário do instante `t` (tempo do jogo) e o amplia para a tela, deslocado pela câmera. Na tela do
   * cenário só se redesenha o retângulo de cada camada que mudou de quadro (com o fundo e as camadas que passam por
   * ali, na ordem); o resto fica como estava.
   */
  draw(target: CanvasRenderingContext2D, devW: number, devH: number, t: number, cam: { x: number; y: number }, motion: boolean): void {
    const v = this.view;
    const first = !this.canvas;
    const c = this.surface();
    const layers = this.state(t, motion);
    const dirty: Rect[] = [];
    if (first) dirty.push({ x: 0, y: 0, w: v.comp.w, h: v.comp.h });
    else {
      for (const l of layers) {
        const prev = this.last.get(l.id);
        if (prev && prev.sig === l.sig) continue;
        dirty.push(l.rect);
        if (prev) dirty.push(prev.rect);
      }
    }
    this.redrawn = 0;
    for (const r0 of dirty) {
      const r = clip(r0, v.comp.w, v.comp.h);
      if (!r) continue;
      this.redrawn += r.w * r.h;
      c.save();
      c.beginPath();
      c.rect(r.x, r.y, r.w, r.h);
      c.clip();
      c.drawImage(this.images.fundo, r.x, r.y, r.w, r.h, r.x, r.y, r.w, r.h);
      for (const l of layers) if (overlaps(l.rect, r)) l.draw(c);
      c.restore();
    }
    for (const l of layers) this.last.set(l.id, { sig: l.sig, rect: l.rect });
    // amplia de uma vez para a tela
    target.imageSmoothingEnabled = false;
    if (v.top + cam.y > 0) {
      target.fillStyle = ZENITH;
      target.fillRect(0, 0, devW, v.top + cam.y);
    }
    target.drawImage(this.canvas!, v.left + cam.x, v.top + cam.y, Math.round(v.comp.w * v.scale), Math.round(v.comp.h * v.scale));
  }

  /** Luz quente em volta da chama: três anéis de pixels, mais fortes quando a chama sobe. */
  private light(c: CanvasRenderingContext2D, x: number, y: number, frame: number): void {
    const level = [1, 0.85, 1, 0.92, 1.12, 0.8][frame] ?? 1;
    c.save();
    c.globalCompositeOperation = "lighter";
    const rings: [number, number][] = [
      [46, 0.05],
      [30, 0.06],
      [17, 0.08],
    ];
    for (const [r0, a] of rings) {
      const r = Math.round(r0 * (0.92 + 0.08 * level));
      c.globalAlpha = a * level;
      c.fillStyle = "#e0aa3c";
      // disco em pixels inteiros (linhas), sem degradê borrado
      for (let dy = -r; dy <= r; dy += 2) {
        const half = Math.floor(Math.sqrt(r * r - dy * dy));
        c.fillRect(x - half, y + dy, half * 2, 2);
      }
    }
    c.restore();
  }
}
