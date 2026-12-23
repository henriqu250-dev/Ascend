// Combate cartoon (RPG, Etapa 3): a camada dos personagens. Cada um é uma malha (corpos.ts diz para onde vai cada ponto),
// desenhada com WebGL, que já vem no navegador, direto numa tela transparente entre o campo e os efeitos.
import { piecesOf, pointOf, type Piece } from "../heroi/pecas.ts";
import type { BodyId, Motion } from "./corpos.ts";

const COLS = 22;
const ROWS = 22;

const VERTEX = `
attribute vec2 at; attribute vec2 uv; uniform vec2 size; varying vec2 v;
void main() { v = uv; gl_Position = vec4(at.x / size.x * 2.0 - 1.0, 1.0 - at.y / size.y * 2.0, 0.0, 1.0); }`;
const FRAGMENT = `
precision mediump float; uniform sampler2D art; uniform float flash; uniform float alpha; varying vec2 v;
void main() { vec4 c = texture2D(art, v); gl_FragColor = vec4(mix(c.rgb, vec3(c.a), flash), c.a) * alpha; }`;

export interface Figure {
  id: BodyId;
  img: HTMLImageElement;
  /** As peças, quando quem desenha já as montou (o herói com espada ou armadura). */
  pieces?: readonly Piece[];
  /** Pés, em pixels do aparelho. */
  x: number;
  y: number;
  /** Altura do desenho, em pixels do aparelho. */
  height: number;
  flip: boolean;
  motion: Motion;
  alpha?: number;
  /** Clarão branco do dano (0 a 1). */
  flash?: number;
  /** Só aparece acima desta linha (quem brota do chão). */
  ground?: number;
}

/** O que fica no chão ou por trás: a sombra, a marca de quem foi tocado e o fio da aranha. */
export interface Mark {
  kind: "sombra" | "marca" | "fio";
  /** Centro e meia largura/altura, em pixels do aparelho. */
  x: number;
  y: number;
  rx: number;
  ry: number;
  alpha: number;
}

/** Os desenhos simples das marcas (feitos uma vez, em código). */
function markArt(kind: Mark["kind"]): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  if (kind === "fio") {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 256, 64);
    return c;
  }
  g.beginPath();
  g.ellipse(128, 32, kind === "marca" ? 120 : 127, kind === "marca" ? 25 : 31, 0, 0, Math.PI * 2);
  if (kind === "sombra") {
    g.fillStyle = "#2b1d3a";
    g.fill();
    return c;
  }
  g.lineWidth = 11;
  g.strokeStyle = "#2b1d3a";
  g.stroke();
  g.lineWidth = 6;
  g.strokeStyle = "#ffd84a";
  g.stroke();
  return c;
}

type Source = HTMLImageElement | HTMLCanvasElement;

export class Mesh {
  private readonly canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null;
  private readonly textures = new Map<Source, WebGLTexture>();
  private readonly marks = { sombra: markArt("sombra"), marca: markArt("marca"), fio: markArt("fio") };
  private readonly points = new Float32Array((COLS + 1) * (ROWS + 1) * 2);
  private at: Record<"size" | "flash" | "alpha", WebGLUniformLocation | null> = { size: null, flash: null, alpha: null };

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.gl = this.start();
    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.textures.clear();
    });
    canvas.addEventListener("webglcontextrestored", () => {
      this.gl = this.start();
    });
  }

  /** Dá para desenhar? Sem WebGL (ou com o contexto perdido), quem pinta usa a pose parada. */
  get ready(): boolean {
    return this.gl !== null && !this.gl.isContextLost();
  }

  /** Sai da tela: devolve a memória de vídeo já. */
  release(): void {
    this.gl?.getExtension("WEBGL_lose_context")?.loseContext();
    this.gl = null;
  }

  private start(): WebGLRenderingContext | null {
    const gl = this.canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true, depth: false });
    if (!gl) return null;
    const program = gl.createProgram()!;
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
    gl.useProgram(program);
    const uv: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= ROWS; j++)
      for (let i = 0; i <= COLS; i++) {
        uv.push(i / COLS, j / ROWS);
        const a = j * (COLS + 1) + i;
        if (i < COLS && j < ROWS) index.push(a, a + 1, a + COLS + 1, a + 1, a + COLS + 2, a + COLS + 1);
      }
    const bind = (name: string, data: Float32Array<ArrayBuffer> | null) => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      const at = gl.getAttribLocation(program, name);
      gl.enableVertexAttribArray(at);
      gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
    };
    bind("uv", new Float32Array(uv));
    bind("at", null);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
    this.at = { size: gl.getUniformLocation(program, "size"), flash: gl.getUniformLocation(program, "flash"), alpha: gl.getUniformLocation(program, "alpha") };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    return gl;
  }

  /** Desenhos que não serão mais usados (a roupa trocada). */
  forget(arts: Iterable<Source>): void {
    for (const a of arts) {
      const tex = this.textures.get(a);
      if (tex) this.gl?.deleteTexture(tex);
      this.textures.delete(a);
    }
  }

  private texture(img: Source): void {
    const gl = this.gl!;
    const known = this.textures.get(img);
    if (known) {
      gl.bindTexture(gl.TEXTURE_2D, known);
      return;
    }
    const tex = gl.createTexture()!;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    for (const [k, v] of [
      [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    ] as const)
      gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.textures.set(img, tex);
  }

  /** Um quadro: as marcas no chão e os personagens, do fundo para a frente, deslocados pela câmera. */
  draw(list: readonly Figure[], marks: readonly Mark[], cam: { x: number; y: number }): void {
    const gl = this.gl;
    if (!gl) return;
    const { width, height } = this.canvas;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(this.at.size, width, height);
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    const pts = this.points;
    const paint = (img: Source, alpha: number, flash: number, point: (u: number, v: number) => { x: number; y: number }) => {
      for (let j = 0, k = 0; j <= ROWS; j++)
        for (let i = 0; i <= COLS; i++, k += 2) {
          const p = point(i / COLS, j / ROWS);
          pts[k] = p.x + cam.x;
          pts[k + 1] = p.y + cam.y;
        }
      this.texture(img);
      gl.uniform1f(this.at.flash, flash);
      gl.uniform1f(this.at.alpha, alpha);
      gl.bufferData(gl.ARRAY_BUFFER, pts, gl.DYNAMIC_DRAW);
      gl.drawElements(gl.TRIANGLES, COLS * ROWS * 6, gl.UNSIGNED_SHORT, 0);
    };
    for (const m of marks) paint(this.marks[m.kind], m.alpha, 0, (u, v) => ({ x: m.x + (u * 2 - 1) * m.rx, y: m.y + (v * 2 - 1) * m.ry }));
    for (const f of list) {
      const aspect = f.img.naturalWidth / f.img.naturalHeight;
      if (f.ground !== undefined) {
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, Math.max(0, Math.round(height - f.ground - cam.y)), width, height);
      }
      // quase todos são um desenho só; o herói é um boneco articulado
      for (const piece of f.pieces ?? piecesOf(f.id, f.img) ?? [{ id: f.id, art: f.img }]) {
        const point = pointOf(piece, aspect, f.motion);
        paint(piece.art, f.alpha ?? 1, f.flash ?? 0, (u, v) => {
          const p = point(u, v);
          return { x: f.x + (f.flip ? -p.x : p.x) * f.height, y: f.y - p.y * f.height };
        });
      }
      if (f.ground !== undefined) gl.disable(gl.SCISSOR_TEST);
    }
  }
}

/** Sem WebGL: a pose oficial, parada. */
export function drawStill(ctx: CanvasRenderingContext2D, f: Figure): void {
  const aspect = f.img.naturalWidth / f.img.naturalHeight;
  for (const piece of f.pieces ?? [{ id: f.id, art: f.img }]) {
    const point = pointOf(piece, aspect, { t: 0 });
    // três cantos dizem tudo: parada, a peça só muda de lugar, de tamanho e de ângulo
    const [o, a, b] = [point(0, 0), point(1, 0), point(0, 1)];
    const { width, height } = piece.art instanceof HTMLImageElement ? { width: piece.art.naturalWidth, height: piece.art.naturalHeight } : piece.art;
    const s = f.flip ? -f.height : f.height;
    ctx.save();
    ctx.globalAlpha = f.alpha ?? 1;
    ctx.transform(((a.x - o.x) * s) / width, (-(a.y - o.y) * f.height) / width, ((b.x - o.x) * s) / height, (-(b.y - o.y) * f.height) / height, f.x + o.x * s, f.y - o.y * f.height);
    ctx.drawImage(piece.art, 0, 0);
    ctx.restore();
  }
}
