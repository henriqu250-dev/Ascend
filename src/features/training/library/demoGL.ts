// Desenho do boneco na placa de vídeo (WebGL 2, sem biblioteca). As peças e a pintura dos músculos
// são as mesmas do desenho no processador (demoRaster.ts); muda só onde as contas rodam:
//  - cada peça vira um polígono na tela, e cada pixel dele calcula a interseção exata do raio com a
//    peça (esfera, cone de pontas redondas, cilindro ou caixa). O buffer de profundidade da placa
//    escolhe o que fica na frente, como no desenho com profundidade;
//  - o contorno é a mesma peça um pouco maior, escura e empurrada para trás: aparece onde a peça
//    termina contra o fundo ou na frente de algo bem mais longe, com borda exata (lisa);
//  - o desenho é feito em até 2× a resolução da tela (no máximo 3840 px de largura, 4K) e reduzido
//    pela média dos pixels: as bordas ficam lisas, sem serrilhado.
// Sem WebGL 2 (ou se a placa falhar), o app volta para o desenho no processador.
import { PAINT_FEATHER, type Paint, type Prim, type View } from "./demoRaster.ts";

/** Espessura das linhas finas que marcam a forma dos músculos (fração do contorno). */
const LINE_FRACTION = 0.5;
/** Quanto (m) o contorno fica atrás da peça: só aparece contra o que está mais longe que isso. */
const OUTLINE_PUSH = 0.04;
/** O mesmo para as linhas dos músculos: aparecem onde o músculo sai do corpo. */
const LINE_PUSH = 0.012;
/** Tom do contorno e das linhas dos músculos (fração da cor da peça). */
const OUTLINE_TONE = 0.42;
const LINE_TONE = 0.7;
/** A partir de quanto (m) do plano do meio do corpo uma parte é "do lado de lá", e o tom dela. */
const FAR_GAP = 0.04;
const FAR_TONE = 0.74;
/** Onde fica a borda do rosa: um pouco para dentro do volume de pintura (o meio da passagem antiga). */
const PAINT_EDGE = PAINT_FEATHER * 0.3;

const TEXELS = 8;

const FIGURE_VS = `#version 300 es
in vec2 aPos;
in float aEntry;
uniform vec2 uSize;
flat out int vEntry;
void main() {
  vEntry = int(aEntry + 0.5);
  gl_Position = vec4(aPos.x / uSize.x * 2.0 - 1.0, 1.0 - aPos.y / uSize.y * 2.0, 0.0, 1.0);
}`;

const FIGURE_FS = `#version 300 es
precision highp float;
precision highp int;
precision highp sampler2D;
uniform sampler2D uPrims;
uniform sampler2D uPaints;
uniform vec3 uForward;
uniform vec3 uRight;
uniform vec3 uUp;
uniform float uFocal;
uniform vec2 uSize;
uniform float uZNear;
uniform float uZRange;
uniform vec3 uStrong;
uniform vec3 uSoft;
uniform float uLineHalf;
flat in int vEntry;
out vec4 outColor;

const float FAR_GAP = ${FAR_GAP.toFixed(4)};
const float FAR_TONE = ${FAR_TONE.toFixed(4)};
const float PAINT_EDGE = ${PAINT_EDGE.toFixed(5)};

vec4 E(int i) { return texelFetch(uPrims, ivec2(i, vEntry), 0); }

float iSphere(vec3 ro, vec3 rd, float r) {
  float b = dot(ro, rd);
  float h = b * b - (dot(ro, ro) - r * r);
  if (h < 0.0) return -1.0;
  return -b - sqrt(h);
}

// Cone de pontas redondas (fórmula de Inigo Quilez, a mesma do desenho no processador).
float iCone(vec3 ro, vec3 rd, vec3 pa, vec3 pb, float ra, float rb) {
  vec3 ba = pb - pa;
  vec3 oa = ro - pa;
  vec3 ob = ro - pb;
  float rr = ra - rb;
  float m0 = dot(ba, ba);
  float m1 = dot(ba, oa);
  float m2 = dot(ba, rd);
  float m3 = dot(rd, oa);
  float m5 = dot(oa, oa);
  float m6 = dot(ob, rd);
  float m7 = dot(ob, ob);
  float d2 = m0 - rr * rr;
  if (d2 > 1e-9) {
    float k2 = d2 - m2 * m2;
    float k1 = d2 * m3 - m1 * m2 + m2 * rr * ra;
    float k0 = d2 * m5 - m1 * m1 + m1 * rr * ra * 2.0 - m0 * ra * ra;
    float h = k1 * k1 - k0 * k2;
    if (h < 0.0) return -1.0;
    if (abs(k2) > 1e-12) {
      float t = (-sqrt(h) - k1) / k2;
      float y = m1 - ra * rr + t * m2;
      if (t > 0.0 && y > 0.0 && y < d2) return t;
    }
  }
  float best = 1e20;
  float h1 = m3 * m3 - m5 + ra * ra;
  if (h1 > 0.0) {
    float t = -m3 - sqrt(h1);
    if (t > 0.0) best = t;
  }
  float h2 = m6 * m6 - m7 + rb * rb;
  if (h2 > 0.0) {
    float t = -m6 - sqrt(h2);
    if (t > 0.0 && t < best) best = t;
  }
  return best < 1e19 ? best : -1.0;
}

float iCylinder(vec3 ro, vec3 rd, vec3 a, vec3 b, float r) {
  vec3 ba = b - a;
  vec3 oc = ro - a;
  float baba = dot(ba, ba);
  float bard = dot(ba, rd);
  float baoc = dot(ba, oc);
  float k2 = baba - bard * bard;
  float k1 = baba * dot(oc, rd) - baoc * bard;
  float k0 = baba * dot(oc, oc) - baoc * baoc - r * r * baba;
  float h = k1 * k1 - k2 * k0;
  if (h < 0.0) return -1.0;
  h = sqrt(h);
  if (abs(k2) > 1e-12) {
    float t = (-k1 - h) / k2;
    float y = baoc + t * bard;
    if (t > 0.0 && y > 0.0 && y < baba) return t;
    if (abs(bard) < 1e-12) return -1.0;
    float tc = ((y < 0.0 ? 0.0 : baba) - baoc) / bard;
    if (tc > 0.0 && abs(k1 + k2 * tc) < h) return tc;
    return -1.0;
  }
  if (abs(bard) < 1e-12 || k0 / baba > 0.0) return -1.0;
  float t = min(-baoc / bard, (baba - baoc) / bard);
  return t > 0.0 ? t : -1.0;
}

float iBox(vec3 ro, vec3 rd, vec4 u0, vec4 u1, vec4 u2, float grow) {
  float tN = -1e20;
  float tF = 1e20;
  for (int i = 0; i < 3; i++) {
    vec4 u = i == 0 ? u0 : (i == 1 ? u1 : u2);
    float len = u.w + grow;
    float o = dot(ro, u.xyz);
    float d = dot(rd, u.xyz);
    if (abs(d) < 1e-12) {
      if (abs(o) > len) return -1.0;
      continue;
    }
    float t1 = (-len - o) / d;
    float t2 = (len - o) / d;
    if (t1 > t2) { float s = t1; t1 = t2; t2 = s; }
    tN = max(tN, t1);
    tF = min(tF, t2);
    if (tN > tF || tF < 0.0) return -1.0;
  }
  return tN > 0.0 ? tN : -1.0;
}

// Distância até o volume de pintura (cone de pontas redondas; esfera quando a = b e ra = rb).
float sdCone(vec3 p, vec3 a, vec3 b, float ra, float rb) {
  vec3 ba = b - a;
  float l2 = dot(ba, ba);
  if (l2 < 1e-12) return length(p - a) - ra;
  float rr = ra - rb;
  float a2 = l2 - rr * rr;
  float il2 = 1.0 / l2;
  vec3 pa = p - a;
  float y = dot(pa, ba);
  float z = y - l2;
  vec3 q = pa * l2 - ba * y;
  float x2 = dot(q, q);
  float y2 = y * y * l2;
  float z2 = z * z * l2;
  float k = sign(rr) * rr * rr * x2;
  if (sign(z) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - rb;
  if (sign(y) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - ra;
  return (sqrt(x2 * a2 * il2) + y * rr) * il2 - ra;
}

void main() {
  vec4 t0 = E(0); // tipo, tom do lado de lá (0/1), início e quantidade das pinturas
  vec4 t1 = E(1); // cor (0-255), tom (1 = peça; menos = contorno e linhas)
  vec4 t2 = E(2); // olho - centro da peça, raio que a envolve
  vec4 g0 = E(3);
  vec4 g1 = E(4);
  vec4 g2 = E(5);
  vec4 t6 = E(6); // direção do lado de lá e posição da peça nela
  vec4 t7 = E(7); // quanto a peça cresce (contorno), quanto fica para trás, profundidade do centro

  vec2 px = gl_FragCoord.xy - 0.5 * uSize;
  vec3 rd = normalize(uForward * uFocal + uRight * px.x + uUp * px.y);
  // O raio começa perto da peça (as contas ficam pequenas e precisas mesmo com a câmera longe).
  float s = dot(-t2.xyz, rd) - t2.w - 0.01;
  vec3 ro = t2.xyz + rd * s;
  int kind = int(t0.x + 0.5);
  float grow = t7.x;
  float t;
  if (kind == 0) t = iSphere(ro, rd, g0.w + grow);
  else if (kind == 1) t = iCone(ro, rd, g0.xyz, g1.xyz, g0.w + grow, g1.w + grow);
  else if (kind == 2) {
    vec3 ax = normalize(g1.xyz - g0.xyz) * grow;
    t = iCylinder(ro, rd, g0.xyz - ax, g1.xyz + ax, g0.w + grow);
  } else t = iBox(ro, rd, g0, g1, g2, grow);
  if (t <= 0.0) discard;
  float depth = s + t;
  gl_FragDepth = clamp((depth + t7.y - uZNear) / uZRange, 0.0, 1.0);
  vec3 p = ro + rd * t;

  vec3 col = t1.rgb;
  // O contorno não precisa do rosa (fica escuro de qualquer jeito): só as peças e as linhas.
  int count = t7.y > 0.03 ? 0 : int(t0.w + 0.5);
  if (count > 0) {
    // Músculos: o rosa ocupa a parte da pele dentro do volume de pintura, com borda lisa (a largura
    // de um pixel na superfície, que é maior onde a pele fica de lado para a câmera) e uma linha mais
    // escura em volta, que deixa a forma do músculo clara.
    vec3 n;
    if (kind == 0) n = normalize(p - g0.xyz);
    else {
      vec3 ba = g1.xyz - g0.xyz;
      float h = clamp(dot(p - g0.xyz, ba) / max(dot(ba, ba), 1e-9), 0.0, 1.0);
      n = normalize(p - g0.xyz - ba * h);
    }
    float foot = (t7.z / uFocal) / max(0.3, abs(dot(n, rd)));
    int start = int(t0.z + 0.5);
    float dStrong = 1e9;
    float dSoft = 1e9;
    float reach = PAINT_EDGE + 2.0 * foot * (uLineHalf + 1.0);
    for (int i = 0; i < count; i++) {
      vec4 a = texelFetch(uPaints, ivec2(0, start + i), 0);
      vec4 b = texelFetch(uPaints, ivec2(1, start + i), 0);
      // Raio negativo = músculo principal (rosa forte).
      float ra = abs(a.w);
      float rb = abs(b.w);
      // Longe do volume (pela esfera que o envolve), nem calcula a distância exata.
      vec3 mid = 0.5 * (a.xyz + b.xyz);
      float bound = 0.5 * length(b.xyz - a.xyz) + max(ra, rb) + reach;
      vec3 off = p - mid;
      if (dot(off, off) > bound * bound) continue;
      float d = sdCone(p, a.xyz, b.xyz, ra, rb) - grow;
      if (a.w < 0.0) dStrong = min(dStrong, d);
      else dSoft = min(dSoft, d);
    }
    float edgeS = (dStrong + PAINT_EDGE) / foot;
    float edgeF = (dSoft + PAINT_EDGE) / foot;
    float wS = clamp(0.5 - edgeS, 0.0, 1.0);
    float wF = clamp(0.5 - edgeF, 0.0, 1.0);
    float lS = clamp(uLineHalf + 0.5 - abs(edgeS), 0.0, 1.0);
    float lF = clamp(uLineHalf + 0.5 - abs(edgeF), 0.0, 1.0) * (1.0 - wS);
    col = mix(col, uSoft, wF);
    col = mix(col, uStrong, wS);
    col = mix(col, uSoft * 0.66, lF);
    col = mix(col, uStrong * 0.6, lS);
  }
  if (t0.y > 0.5) {
    float side = dot(p, t6.xyz) + t6.w;
    float u = clamp((side - FAR_GAP) / 0.03, 0.0, 1.0);
    col *= 1.0 - (1.0 - FAR_TONE) * u * u * (3.0 - 2.0 * u);
  }
  outColor = vec4(col * t1.w / 255.0, 1.0);
}`;

const SHRINK_VS = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`;

// Redução: a média dos pixels do desenho grande que caem em cada pixel da tela (cores já
// multiplicadas pela opacidade, então a borda se mistura certo com o fundo).
const SHRINK_FS = `#version 300 es
precision highp float;
uniform sampler2D uImage;
uniform vec2 uTexel;
uniform float uScale;
in vec2 vUv;
out vec4 outColor;
void main() {
  if (uScale < 1.01) { outColor = texture(uImage, vUv); return; }
  vec2 o = uTexel * uScale * 0.25;
  outColor = 0.25 * (texture(uImage, vUv + vec2(-o.x, -o.y)) + texture(uImage, vUv + vec2(o.x, -o.y)) + texture(uImage, vUv + vec2(-o.x, o.y)) + texture(uImage, vUv + vec2(o.x, o.y)));
}`;

type Vec = readonly [number, number, number];

interface Entry {
  prim: Prim;
  /** Quanto a peça cresce (m): 0 na peça, a espessura do contorno no contorno. */
  grow: number;
  /** Quanto fica para trás (m). */
  push: number;
  /** Tom (1 = cor da peça). */
  tone: number;
  /** 0 = peça, 1 = contorno, 2 = linha de músculo. */
  pass: 0 | 1 | 2;
  paintStart: number;
  paintCount: number;
}

function compile(gl: WebGL2RenderingContext, vs: string, fs: string): WebGLProgram | null {
  const program = gl.createProgram();
  for (const [type, src] of [
    [gl.VERTEX_SHADER, vs],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const sh = gl.createShader(type);
    if (!sh || !program) return null;
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) return null;
    gl.attachShader(program, sh);
  }
  if (!program) return null;
  gl.linkProgram(program);
  return gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null;
}

const sub = (a: Vec, b: Vec): [number, number, number] => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot3 = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

/** Centro e raio da esfera que envolve a peça. */
function enclosing(p: Prim): { c: Vec; r: number } {
  switch (p.kind) {
    case "sphere":
      return { c: p.c, r: p.r };
    case "cone":
    case "cylinder": {
      const c: Vec = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2, (p.a[2] + p.b[2]) / 2];
      const half = Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1], p.b[2] - p.a[2]) / 2;
      return { c, r: p.kind === "cone" ? half + Math.max(p.ra, p.rb) : Math.hypot(half, p.r) };
    }
    case "box": {
      const [a, b, c] = p.axes;
      return { c: p.c, r: Math.hypot(a[0], a[1], a[2]) + Math.hypot(b[0], b[1], b[2]) + Math.hypot(c[0], c[1], c[2]) };
    }
  }
}

/** Envoltório convexo (cadeia monótona) de pontos 2D. */
function hull(flat: readonly number[]): number[] {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < flat.length; i += 2) pts.push([flat[i]!, flat[i + 1]!]);
  pts.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  if (pts.length < 3) return [];
  const cz = (o: [number, number], a: [number, number], b: [number, number]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Array<[number, number]> = [];
  for (const p of pts) {
    while (lower.length >= 2 && cz(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: Array<[number, number]> = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && cz(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper).flat();
}

/** Desenho do boneco na placa de vídeo, numa tela própria (compartilhada por todas as demonstrações). */
export class GLFigure {
  readonly canvas: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private figure: WebGLProgram;
  private shrink: WebGLProgram;
  private prims: WebGLTexture;
  private paints: WebGLTexture;
  private vertices: WebGLBuffer;
  private quad: WebGLBuffer;
  private fbo: WebGLFramebuffer;
  private color: WebGLTexture;
  private depth: WebGLRenderbuffer;
  private fboSize: [number, number] = [0, 0];
  private figureVao: WebGLVertexArrayObject;
  private shrinkVao: WebGLVertexArrayObject;
  private uniforms = new Map<string, WebGLUniformLocation | null>();
  lost = false;

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext, figure: WebGLProgram, shrink: WebGLProgram) {
    this.canvas = canvas;
    this.gl = gl;
    this.figure = figure;
    this.shrink = shrink;
    const texture = () => {
      const t = gl.createTexture()!;
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      return t;
    };
    this.prims = texture();
    this.paints = texture();
    this.color = texture();
    gl.bindTexture(gl.TEXTURE_2D, this.color);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.depth = gl.createRenderbuffer()!;
    this.fbo = gl.createFramebuffer()!;
    this.vertices = gl.createBuffer()!;
    this.quad = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);

    this.figureVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.figureVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    const aPos = gl.getAttribLocation(figure, "aPos");
    const aEntry = gl.getAttribLocation(figure, "aEntry");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 12, 0);
    gl.enableVertexAttribArray(aEntry);
    gl.vertexAttribPointer(aEntry, 1, gl.FLOAT, false, 12, 8);

    this.shrinkVao = gl.createVertexArray()!;
    gl.bindVertexArray(this.shrinkVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quad);
    const sPos = gl.getAttribLocation(shrink, "aPos");
    gl.enableVertexAttribArray(sPos);
    gl.vertexAttribPointer(sPos, 2, gl.FLOAT, false, 8, 0);
    gl.bindVertexArray(null);

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      this.lost = true;
    });
  }

  /** A placa de vídeo, se o aparelho tiver WebGL 2 e os programas compilarem; senão, null. */
  static create(): GLFigure | null {
    if (typeof document === "undefined") return null;
    try {
      const canvas = document.createElement("canvas");
      const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false });
      if (!gl) return null;
      const figure = compile(gl, FIGURE_VS, FIGURE_FS);
      const shrink = compile(gl, SHRINK_VS, SHRINK_FS);
      if (!figure || !shrink) return null;
      return new GLFigure(canvas, gl, figure, shrink);
    } catch {
      return null;
    }
  }

  private u(program: WebGLProgram, name: string): WebGLUniformLocation | null {
    const key = `${program === this.figure ? "f" : "s"}:${name}`;
    if (!this.uniforms.has(key)) this.uniforms.set(key, this.gl.getUniformLocation(program, name));
    return this.uniforms.get(key)!;
  }

  /**
   * Desenha o boneco em `this.canvas`, do tamanho da vista (fundo transparente), calculando em
   * `scale` vezes a resolução e reduzindo. Devolve false se a placa de vídeo não pôde desenhar.
   */
  render(view: View, prims: readonly Prim[], scale: number, colors: { strong: readonly number[]; soft: readonly number[] }): boolean {
    const gl = this.gl;
    if (this.lost || gl.isContextLost()) {
      this.lost = true;
      return false;
    }
    const W = Math.max(1, Math.round(view.width * scale));
    const H = Math.max(1, Math.round(view.height * scale));
    const focal = view.focal * scale;
    const cx = W / 2;
    const cy = H / 2;
    const { eye, forward, right, up } = view;
    const outlinePx = view.outline ?? 2;

    // Peças, contornos e linhas dos músculos.
    const entries: Entry[] = [];
    const paints: number[] = [];
    let zNear = Infinity;
    let zFar = -Infinity;
    for (const prim of prims) {
      const { c, r } = enclosing(prim);
      const d = dot3(sub(c, eye), forward);
      const pixel = d / view.focal;
      let paintStart = 0;
      let paintCount = 0;
      if (prim.paint?.length) {
        paintStart = paints.length / 8;
        paintCount = prim.paint.length;
        for (const q of prim.paint) paints.push(...packPaint(q, c));
      }
      const grow = outlinePx * pixel;
      entries.push({ prim, grow: 0, push: 0, tone: 1, pass: 0, paintStart, paintCount });
      // Cabos e barras bem finos ficam sem contorno (com ele, pareceriam grossos).
      const thin = prim.kind === "cone" && !prim.depthTint && Math.max(prim.ra, prim.rb) < grow * 1.5;
      if (!thin) entries.push({ prim, grow, push: OUTLINE_PUSH, tone: OUTLINE_TONE, pass: 1, paintStart, paintCount });
      if (prim.line) entries.push({ prim, grow: grow * LINE_FRACTION, push: LINE_PUSH, tone: LINE_TONE, pass: 2, paintStart, paintCount });
      zNear = Math.min(zNear, d - r - grow);
      zFar = Math.max(zFar, d + r + grow + OUTLINE_PUSH);
    }
    // A profundidade é a distância ao longo do raio, um pouco maior que a da frente nos cantos da tela.
    const corner = Math.hypot(1, Math.hypot(view.width, view.height) / 2 / view.focal);
    zNear -= 0.05;
    zFar = zFar * corner + 0.05;
    // Peças, depois contornos, depois linhas (cada grupo numa chamada, com o seu uso do stencil).
    entries.sort((a, b) => a.pass - b.pass);

    const data = new Float32Array(Math.max(1, entries.length) * TEXELS * 4);
    const verts: number[] = [];
    /** Quantos vértices de cada grupo (peças, contornos, linhas). */
    const counts = [0, 0, 0];
    const pts: number[] = [];
    const project = (x: number, y: number, z: number): [number, number] | null => {
      const vx = x - eye[0];
      const vy = y - eye[1];
      const vz = z - eye[2];
      const dd = vx * forward[0] + vy * forward[1] + vz * forward[2];
      if (dd < 0.1) return null;
      return [cx + ((vx * right[0] + vy * right[1] + vz * right[2]) / dd) * focal, cy - ((vx * up[0] + vy * up[1] + vz * up[2]) / dd) * focal];
    };
    entries.forEach((e, i) => {
      const p = e.prim;
      const { c, r } = enclosing(p);
      const o = i * TEXELS * 4;
      const kind = p.kind === "sphere" ? 0 : p.kind === "cone" ? 1 : p.kind === "cylinder" ? 2 : 3;
      data[o] = kind;
      data[o + 1] = p.depthTint ? 1 : 0;
      data[o + 2] = e.paintStart;
      data[o + 3] = e.paintCount;
      data[o + 4] = p.color[0];
      data[o + 5] = p.color[1];
      data[o + 6] = p.color[2];
      data[o + 7] = e.tone;
      data[o + 8] = eye[0] - c[0];
      data[o + 9] = eye[1] - c[1];
      data[o + 10] = eye[2] - c[2];
      data[o + 11] = r + 2 * e.grow;
      if (p.kind === "sphere") {
        data[o + 15] = p.r;
      } else if (p.kind === "cone" || p.kind === "cylinder") {
        const a = sub(p.a, c);
        const b = sub(p.b, c);
        data.set([a[0], a[1], a[2], p.kind === "cone" ? p.ra : p.r, b[0], b[1], b[2], p.kind === "cone" ? p.rb : p.r], o + 12);
      } else {
        for (let k = 0; k < 3; k++) {
          const ax = p.axes[k]!;
          const len = Math.hypot(ax[0], ax[1], ax[2]) || 1e-9;
          data.set([ax[0] / len, ax[1] / len, ax[2] / len, len], o + 12 + k * 4);
        }
      }
      if (view.far && p.depthTint) {
        const f = view.far;
        data.set([f.axis[0], f.axis[1], f.axis[2], dot3(sub(c, f.origin), f.axis)], o + 24);
      }
      data[o + 28] = e.grow;
      data[o + 29] = e.push;
      data[o + 30] = dot3(sub(c, eye), forward);

      // Polígono na tela que cobre a peça (com folga de 2 pixels).
      pts.length = 0;
      const margin = 1.5;
      const circle = (x: number, y: number, z: number, rr: number, n: number) => {
        const q = project(x, y, z);
        if (!q) return false;
        const rs = (rr / Math.max(0.05, dot3(sub([x, y, z], eye), forward) - rr)) * focal + margin;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2;
          pts.push(q[0] + Math.cos(a) * rs * 1.04, q[1] + Math.sin(a) * rs * 1.04);
        }
        return true;
      };
      let ok = true;
      if (p.kind === "sphere") ok = circle(p.c[0], p.c[1], p.c[2], p.r + e.grow, 16);
      else if (p.kind === "cone") ok = circle(p.a[0], p.a[1], p.a[2], p.ra + e.grow, 12) && circle(p.b[0], p.b[1], p.b[2], p.rb + e.grow, 12);
      else if (p.kind === "cylinder") ok = circle(p.a[0], p.a[1], p.a[2], p.r + e.grow * 2, 12) && circle(p.b[0], p.b[1], p.b[2], p.r + e.grow * 2, 12);
      else {
        const [a, b, cc] = p.axes;
        const g = (v: Vec) => 1 + e.grow / (Math.hypot(v[0], v[1], v[2]) || 1e-9);
        for (const sa of [-1, 1])
          for (const sb of [-1, 1])
            for (const sc of [-1, 1]) {
              const ka = sa * g(a);
              const kb = sb * g(b);
              const kc = sc * g(cc);
              ok &&= circle(p.c[0] + ka * a[0] + kb * b[0] + kc * cc[0], p.c[1] + ka * a[1] + kb * b[1] + kc * cc[1], p.c[2] + ka * a[2] + kb * b[2] + kc * cc[2], 0, 4);
            }
      }
      if (!ok) return;
      const poly = hull(pts);
      const n = poly.length / 2;
      for (let k = 1; k + 1 < n; k++) {
        verts.push(poly[0]!, poly[1]!, i, poly[k * 2]!, poly[k * 2 + 1]!, i, poly[k * 2 + 2]!, poly[k * 2 + 3]!, i);
        counts[e.pass]! += 3;
      }
    });

    // Imagem grande (com profundidade) para o desenho.
    if (this.fboSize[0] !== W || this.fboSize[1] !== H) {
      gl.bindTexture(gl.TEXTURE_2D, this.color);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindRenderbuffer(gl.RENDERBUFFER, this.depth);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH24_STENCIL8, W, H);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.color, 0);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_STENCIL_ATTACHMENT, gl.RENDERBUFFER, this.depth);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        return false;
      }
      this.fboSize = [W, H];
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, W, H);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LESS);
    gl.depthMask(true);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clearStencil(0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);

    gl.useProgram(this.figure);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.prims);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, TEXELS, Math.max(1, entries.length), 0, gl.RGBA, gl.FLOAT, data);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.paints);
    const paintRows = Math.max(1, paints.length / 8);
    const paintData = new Float32Array(paintRows * 8);
    paintData.set(paints);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, 2, paintRows, 0, gl.RGBA, gl.FLOAT, paintData);
    gl.uniform1i(this.u(this.figure, "uPrims"), 0);
    gl.uniform1i(this.u(this.figure, "uPaints"), 1);
    gl.uniform3f(this.u(this.figure, "uForward"), forward[0], forward[1], forward[2]);
    gl.uniform3f(this.u(this.figure, "uRight"), right[0], right[1], right[2]);
    gl.uniform3f(this.u(this.figure, "uUp"), up[0], up[1], up[2]);
    gl.uniform1f(this.u(this.figure, "uFocal"), focal);
    gl.uniform2f(this.u(this.figure, "uSize"), W, H);
    gl.uniform1f(this.u(this.figure, "uZNear"), zNear);
    gl.uniform1f(this.u(this.figure, "uZRange"), Math.max(1e-3, zFar - zNear));
    gl.uniform3f(this.u(this.figure, "uStrong"), colors.strong[0]!, colors.strong[1]!, colors.strong[2]!);
    gl.uniform3f(this.u(this.figure, "uSoft"), colors.soft[0]!, colors.soft[1]!, colors.soft[2]!);
    // Linha em volta do rosa: 1,1 pixel da tela de largura.
    gl.uniform1f(this.u(this.figure, "uLineHalf"), 0.55 * scale * Math.max(1, outlinePx / 3));
    gl.bindVertexArray(this.figureVao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vertices);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STREAM_DRAW);
    // O stencil guarda se o que está na frente em cada pixel é uma peça (1) ou um contorno (0). As
    // linhas dos músculos só aparecem por cima de peça: nunca na borda do boneco contra o fundo.
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.ALWAYS, 1, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE);
    gl.drawArrays(gl.TRIANGLES, 0, counts[0]!);
    gl.stencilFunc(gl.ALWAYS, 0, 0xff);
    gl.drawArrays(gl.TRIANGLES, counts[0]!, counts[1]!);
    gl.stencilFunc(gl.EQUAL, 1, 0xff);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP);
    gl.depthMask(false);
    gl.drawArrays(gl.TRIANGLES, counts[0]! + counts[1]!, counts[2]!);
    gl.depthMask(true);
    gl.disable(gl.STENCIL_TEST);

    // Redução para a tela.
    const outW = view.width;
    const outH = view.height;
    if (this.canvas.width !== outW || this.canvas.height !== outH) {
      this.canvas.width = outW;
      this.canvas.height = outH;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, outW, outH);
    gl.disable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(this.shrink);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.color);
    gl.uniform1i(this.u(this.shrink, "uImage"), 0);
    gl.uniform2f(this.u(this.shrink, "uTexel"), 1 / W, 1 / H);
    gl.uniform1f(this.u(this.shrink, "uScale"), scale);
    gl.bindVertexArray(this.shrinkVao);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
    return !gl.isContextLost();
  }
}

/** Pintura em 2 texels: pontas a e b (relativas ao centro da peça) e raios; raio negativo = principal. */
function packPaint(q: Paint, c: Vec): number[] {
  const k = q.level >= 2 ? -1 : 1;
  if (q.kind === "sphere") {
    const a = sub(q.c, c);
    return [a[0], a[1], a[2], q.r * k, a[0], a[1], a[2], q.r * k];
  }
  const a = sub(q.a, c);
  const b = sub(q.b, c);
  return [a[0], a[1], a[2], q.ra * k, b[0], b[1], b[2], q.rb * k];
}

let shared: GLFigure | null | undefined;
/** A placa de vídeo compartilhada (criada na primeira vez); null quando não há ou quando falhou. */
export function sharedGL(): GLFigure | null {
  if (shared === undefined) shared = GLFigure.create();
  if (shared?.lost) shared = null;
  return shared;
}
