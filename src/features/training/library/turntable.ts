// Câmera das demonstrações que gira: arrastar para os lados gira o boneco junto com o dedo (e ele
// continua girando um pouco depois de soltar, cada vez mais devagar); os botões de ângulo e as setas
// do teclado levam a câmera até lá numa passagem suave, pelo caminho mais curto. Com "reduzir
// movimento", tudo muda na hora, sem passagem e sem embalo.
import type { Camera } from "./demoRender.ts";

/** Graus de giro por ponto arrastado. */
export const DEG_PER_PX = 0.6;
/** Abaixo disso (pontos), é um toque, não um arraste. */
export const TAP_PX = 6;
/** Duração da passagem até um ângulo (s). */
const TWEEN_SEC = 0.5;
/** Quanto cada seta do teclado gira (graus). */
export const NUDGE_DEG = 30;
/** Embalo máximo depois de soltar (graus por segundo) e quanto ele perde por segundo. */
const MAX_SPIN = 540;
const SPIN_DECAY = 4;

const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class Turntable {
  camera: Camera;
  private readonly still: boolean;
  private tween: { from: Camera; to: Camera; start: number } | null = null;
  private spin = 0;
  private hold: { id: number; x: number; yaw: number; lastX: number; lastT: number; vel: number; moved: boolean } | null = null;

  constructor(camera: Camera, still = false) {
    this.camera = { ...camera };
    this.still = still;
  }

  /** Vai até um ângulo (pelo caminho mais curto). */
  aim(to: Camera, now: number) {
    const from = { ...this.camera };
    const delta = ((((to.yaw - from.yaw) % 360) + 540) % 360) - 180;
    const target = { yaw: from.yaw + delta, pitch: to.pitch };
    this.spin = 0;
    if (this.still) {
      this.camera = target;
      this.tween = null;
    } else this.tween = { from, to: target, start: now };
  }

  /** Gira um passo para um lado (1 = como arrastar para a direita). */
  nudge(dir: 1 | -1, now: number) {
    const base = this.tween ? this.tween.to : this.camera;
    this.aim({ yaw: base.yaw - dir * NUDGE_DEG, pitch: base.pitch }, now);
  }

  grab(id: number, x: number, now: number) {
    this.hold = { id, x, yaw: this.camera.yaw, lastX: x, lastT: now, vel: 0, moved: false };
  }

  /** Arraste; devolve true quando a câmera mudou (o toque já virou arraste). */
  drag(id: number, x: number, now: number): boolean {
    const h = this.hold;
    if (!h || h.id !== id) return false;
    const dx = x - h.x;
    if (!h.moved && Math.abs(dx) < TAP_PX) return false;
    if (!h.moved) {
      h.moved = true;
      this.tween = null;
      this.spin = 0;
    }
    const dt = Math.max(1, now - h.lastT) / 1000;
    const vel = (-(x - h.lastX) * DEG_PER_PX) / dt;
    h.vel = h.vel * 0.6 + vel * 0.4;
    h.lastX = x;
    h.lastT = now;
    this.camera = { yaw: h.yaw - dx * DEG_PER_PX, pitch: this.camera.pitch };
    return true;
  }

  release(id: number, now: number) {
    const h = this.hold;
    if (!h || h.id !== id) return;
    this.hold = null;
    // Embalo só se o dedo ainda estava se mexendo ao soltar.
    if (h.moved && !this.still && now - h.lastT < 80) this.spin = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, h.vel));
  }

  /** Avança a passagem e o embalo; devolve true quando a câmera mudou. */
  step(now: number, dt: number): boolean {
    if (this.tween) {
      const k = Math.min(1, (now - this.tween.start) / 1000 / TWEEN_SEC);
      const e = ease(Math.max(0, k));
      const { from, to } = this.tween;
      this.camera = k >= 1 ? { ...to } : { yaw: from.yaw + (to.yaw - from.yaw) * e, pitch: from.pitch + (to.pitch - from.pitch) * e };
      if (k >= 1) this.tween = null;
      return true;
    }
    if (this.spin !== 0 && !this.hold) {
      this.camera = { yaw: this.camera.yaw + this.spin * dt, pitch: this.camera.pitch };
      this.spin *= Math.exp(-dt * SPIN_DECAY);
      if (Math.abs(this.spin) < 4) this.spin = 0;
      return true;
    }
    return false;
  }
}
