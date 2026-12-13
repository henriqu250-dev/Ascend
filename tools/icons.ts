// Gera os ícones do PWA a partir do emblema em SVG (executar uma vez: `node tools/icons.ts`).
// O emblema (reformulação, dez/2026): anel em três arcos, um por área (rosa Treino, verde Alimentação,
// roxo Rotina), e o pináculo (a subida) em branco ao centro, sobre preto.
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public/icons");

const AREAS = ["#FF4F9A", "#3BD98A", "#A07CFF"];

// scale < 1 encolhe o emblema para caber na zona segura dos ícones "maskable" (círculo de 80%).
function emblem(scale: number, rounded: boolean): string {
  const s = 512;
  const c = s / 2;
  const r = 168 * scale;
  const circ = 2 * Math.PI * r;
  const k = scale;
  const gap = 34 * k;
  const arc = circ / 3 - gap;
  const arcs = AREAS.map(
    (color, i) =>
      `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${color}" stroke-width="${22 * k}" stroke-linecap="round"
    stroke-dasharray="${arc.toFixed(1)} ${(circ - arc).toFixed(1)}" stroke-dashoffset="${(-(i * circ) / 3 - gap / 2).toFixed(1)}" transform="rotate(-90 ${c} ${c})"/>`,
  ).join("\n  ");
  const peak = `M ${c} ${c - 104 * k} L ${c + 70 * k} ${c + 80 * k} L ${c} ${c + 42 * k} L ${c - 70 * k} ${c + 80 * k} Z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${s} ${s}" width="${s}" height="${s}">
  <rect width="${s}" height="${s}" ${rounded ? 'rx="112"' : ""} fill="#000000"/>
  ${arcs}
  <path d="${peak}" fill="#F4F4F6"/>
</svg>`;
}

await fs.mkdir(outDir, { recursive: true });
const full = emblem(1, false);
const safe = emblem(0.78, false);
await fs.writeFile(path.join(outDir, "favicon.svg"), emblem(1, true));

const targets: Array<[string, string, number]> = [
  ["icon-192.png", full, 192],
  ["icon-512.png", full, 512],
  ["icon-maskable-192.png", safe, 192],
  ["icon-maskable-512.png", safe, 512],
  ["apple-touch-icon.png", safe, 180],
  ["favicon-32.png", emblem(1, true), 32],
];
for (const [name, svg, size] of targets) {
  await sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toFile(path.join(outDir, name));
  console.log(`gerado ${name} (${size}×${size})`);
}

// favicon.ico na raiz (navegadores e ferramentas pedem esse endereço por padrão): contêiner ICO com um PNG 32×32.
const png = await sharp(Buffer.from(emblem(1, true))).resize(32, 32).png().toBuffer();
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); // reservado
header.writeUInt16LE(1, 2); // tipo: ícone
header.writeUInt16LE(1, 4); // quantidade de imagens
header.writeUInt8(32, 6); // largura
header.writeUInt8(32, 7); // altura
header.writeUInt8(0, 8); // paleta
header.writeUInt8(0, 9); // reservado
header.writeUInt16LE(1, 10); // planos
header.writeUInt16LE(32, 12); // bits por pixel
header.writeUInt32LE(png.length, 14); // tamanho dos dados
header.writeUInt32LE(22, 18); // deslocamento dos dados
await fs.writeFile(path.join(root, "public/favicon.ico"), Buffer.concat([header, png]));
console.log("gerado favicon.ico (32×32)");
