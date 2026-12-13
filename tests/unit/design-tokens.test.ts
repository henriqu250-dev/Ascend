// Identidade da reformulação: contraste da paleta lido do próprio tokens.css (WCAG 2.1).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../../src/ui/styles/tokens.css", import.meta.url), "utf8");
const hex = (name: string): string => {
  const m = css.match(new RegExp(`--${name}:\\s*(#[0-9a-fA-F]{6})`));
  assert.ok(m, `token --${name} não encontrado`);
  return m[1] as string;
};
function luminance(h: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};
const SURFACES = ["preto", "grafite-1", "grafite-2", "grafite-3"];

test("fundo preto e superfícies grafite", () => {
  assert.equal(hex("preto").toLowerCase(), "#000000");
  assert.match(css, /--bg: var\(--preto\)/);
  assert.match(css, /--surface: var\(--grafite-1\)/);
});

test("texto, texto secundário, cores das áreas e erro legíveis (≥ 4,5:1) em todas as superfícies", () => {
  for (const fg of ["branco", "cinza", "rosa", "verde", "roxo", "vermelho"]) {
    for (const bg of SURFACES) assert.ok(contrast(hex(fg), hex(bg)) >= 4.5, `${fg} sobre ${bg}: ${contrast(hex(fg), hex(bg)).toFixed(2)}`);
  }
});

test("texto preto sobre as cores das áreas (botões principais) ≥ 4,5:1", () => {
  for (const area of ["rosa", "verde", "roxo"]) assert.ok(contrast(hex("preto"), hex(area)) >= 4.5, area);
});

test("borda de controles ≥ 3:1 sobre fundo, cartão e folha", () => {
  for (const bg of ["preto", "grafite-1", "grafite-2"]) assert.ok(contrast(hex("linha-controle"), hex(bg)) >= 3, bg);
});

test("cada área tem a sua cor: rosa no Treino, verde na Alimentação, roxo na Rotina", () => {
  assert.match(css, /\[data-area="treino"\] \{\s*--area: var\(--rosa\)/);
  assert.match(css, /\[data-area="alimentacao"\] \{\s*--area: var\(--verde\)/);
  assert.match(css, /\[data-area="rotina"\] \{\s*--area: var\(--roxo\)/);
});

test("uma família só (Fira Sans) e movimento desligado com \"reduzir movimento\"", () => {
  assert.doesNotMatch(css, /Cardo/);
  assert.match(css, /--font-display: var\(--font-ui\)/);
  assert.match(css, /prefers-reduced-motion: reduce\)[\s\S]*--dur-fill: 0ms/);
});
