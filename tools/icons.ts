// Gera os ícones do PWA a partir do logo em SVG (executar uma vez: `node tools/icons.ts`).
// O logo (13/12/2026, escolhido por você entre três opções): uma figura em salto, de braços para
// cima e joelho à frente, feita de fitas em menta e azul que dobram uma por baixo da outra, com
// brilho, sobre preto. As fontes ficam em tools/logo/:
//  - logo.svg: com os cantos arredondados (favicon);
//  - icone.svg: quadrado inteiro ("any");
//  - icone-seguro.svg: a figura menor, dentro da zona segura dos ícones "maskable" (círculo de 80%);
//  - icone-apple.svg: quadrado inteiro com a figura um pouco menor (o iPhone arredonda os cantos).
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const outDir = path.join(root, "public/icons");
const read = (name: string) => fs.readFile(path.join(root, "tools/logo", name), "utf8");

const logo = await read("logo.svg");
const full = await read("icone.svg");
const safe = await read("icone-seguro.svg");
const apple = await read("icone-apple.svg");

await fs.mkdir(outDir, { recursive: true });
await fs.writeFile(path.join(outDir, "favicon.svg"), logo);

const targets: Array<[string, string, number]> = [
  ["icon-192.png", full, 192],
  ["icon-512.png", full, 512],
  ["icon-maskable-192.png", safe, 192],
  ["icon-maskable-512.png", safe, 512],
  ["apple-touch-icon.png", apple, 180],
  ["favicon-32.png", logo, 32],
];
for (const [name, svg, size] of targets) {
  await sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9, palette: true, quality: 95, dither: 1 }).toFile(path.join(outDir, name));
  console.log(`gerado ${name} (${size}×${size})`);
}

// favicon.ico na raiz (navegadores e ferramentas pedem esse endereço por padrão): contêiner ICO com um PNG 32×32.
const png = await sharp(Buffer.from(logo)).resize(32, 32).png().toBuffer();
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
