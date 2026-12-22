// Gera ASCEND.html: o app inteiro num arquivo só, para abrir sem servidor (ex.: baixar e abrir no navegador).
// Uso: npm run build:html   (ou: node tools/single-html.ts [pasta do build] [arquivo de saída])
//
// - Parte do build normal (dist/): script, estilo, fontes, ícone, biblioteca de exercícios e licenças vão para dentro.
// - A política de segurança continua estrita: script e estilo só entram pela impressão digital exata (sha256),
//   sem 'unsafe-inline'; fontes e ícone vêm da própria página (data:); nenhuma chamada externa.
// - Biblioteca e licenças ficam em <script type="text/plain" data-embedded="…">, lidas por src/app/embedded.ts.
// - As artes do jogo também vão para dentro.
// - Sem service worker nem instalação (não existem fora de um endereço http/https); os dados ficam no navegador.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const sha256 = (text: string) => `'sha256-${createHash("sha256").update(text, "utf8").digest("base64")}'`;
const dataUrl = (mime: string, bytes: Buffer) => `data:${mime};base64,${bytes.toString("base64")}`;

/** Trechos que encerrariam ou confundiriam um bloco <script> no meio do conteúdo. */
function assertSafeInScript(text: string, what: string): void {
  if (/<\/script/i.test(text)) throw new Error(`${what}: contém "</script" e não pode ser embutido.`);
  if (text.includes("<!--")) throw new Error(`${what}: contém "<!--" e não pode ser embutido.`);
}

function escapeAttr(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
}

export function buildSingleHtml(distDir: string): string {
  const html = readFileSync(path.join(distDir, "index.html"), "utf8");
  const cssHref = /<link rel="stylesheet" href="\.\/([^"]+)">/.exec(html)?.[1];
  const jsSrc = /<script type="module" src="\.\/([^"]+)"><\/script>/.exec(html)?.[1];
  if (!cssHref || !jsSrc) throw new Error("index.html do build sem o estilo ou o script esperados.");

  // Estilo: fontes viram data: (mesmos arquivos, sem rede).
  const css = readFileSync(path.join(distDir, cssHref), "utf8").replace(/url\(\.\.\/fonts\/([^)]+)\)/g, (_m, file: string) =>
    `url(${dataUrl("font/woff", readFileSync(path.join(distDir, "fonts", file)))})`,
  );
  if (/url\((?!data:)/.test(css)) throw new Error("O estilo ainda aponta para arquivos de fora.");
  if (/<\/style/i.test(css)) throw new Error('O estilo contém "</style".');

  // Script: o único "</script" do React fica dentro de um texto ("<script></script>"), onde "<\/" vale o mesmo.
  let js = readFileSync(path.join(distDir, jsSrc), "utf8");
  js = js.replace(/<\/script/gi, "<\\/script");
  assertSafeInScript(js, "script");

  // Arquivos lidos pelo app em tempo de execução, embutidos como texto.
  const embedded: Array<[string, string]> = [];
  for (const dir of ["library", "licenses"]) {
    for (const file of readdirSync(path.join(distDir, dir)).sort()) {
      const rel = `${dir}/${file}`;
      const text = readFileSync(path.join(distDir, rel), "utf8");
      assertSafeInScript(text, rel);
      embedded.push([rel, text]);
    }
  }

  // Artes do jogo, embutidas como data: (o endereço fica no mesmo bloco de texto dos outros arquivos).
  for (const file of (readdirSync(path.join(distDir, "game"), { recursive: true }) as string[]).filter((f) => f.endsWith(".png")).sort()) {
    embedded.push([`game/${file.split(path.sep).join("/")}`, dataUrl("image/png", readFileSync(path.join(distDir, "game", file)))]);
  }

  // Onde o navegador bloqueia o banco (prévia de arquivo, moldura isolada), a cópia guarda os dados na memória e avisa.
  const memory = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "single-html-memoria.js"), "utf8");
  assertSafeInScript(memory, "memória");

  const csp = [
    "default-src 'self'",
    `script-src ${sha256(js)} ${sha256(memory)}`,
    `style-src ${sha256(css)}`,
    "img-src 'self' data: blob:",
    "font-src data:",
    "connect-src 'self'",
    "manifest-src 'none'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self' about:",
    "form-action 'none'",
  ].join("; ");

  const favicon = dataUrl("image/svg+xml", readFileSync(path.join(distDir, "icons", "favicon.svg")));
  const keep = (re: RegExp) => html.match(re)?.[0] ?? "";
  const metas = [
    keep(/<meta charset="utf-8" \/>/),
    keep(/<meta name="viewport"[^>]*\/>/),
    keep(/<meta name="theme-color"[^>]*\/>/),
    keep(/<meta name="color-scheme"[^>]*\/>/),
    keep(/<meta name="description"[^>]*\/>/),
    keep(/<meta name="ascend-build"[^>]*\/>/),
    keep(/<meta name="ascend-version"[^>]*\/>/),
  ].filter(Boolean);

  return [
    "<!doctype html>",
    '<html lang="pt-BR">',
    "  <head>",
    ...metas.map((m) => `    ${m}`),
    `    <meta http-equiv="Content-Security-Policy" content="${csp}" />`,
    '    <meta name="ascend-variant" content="arquivo-unico" />',
    "    <title>ASCEND</title>",
    `    <link rel="icon" href="${favicon}" type="image/svg+xml" />`,
    `    <style>${css}</style>`,
    `    <script>${memory}</script>`,
    `    <script type="module">${js}</script>`,
    "  </head>",
    "  <body>",
    '    <div id="root"><div class="boot-splash" aria-hidden="true"></div></div>',
    "    <noscript>O ASCEND precisa de JavaScript ativado para funcionar.</noscript>",
    ...embedded.map(([rel, text]) => `    <script type="text/plain" data-embedded="${escapeAttr(rel)}">${text}</script>`),
    "  </body>",
    "</html>",
    "",
  ].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = path.resolve(process.argv[2] ?? "dist");
  const out = path.resolve(process.argv[3] ?? "dist-html/ASCEND.html");
  mkdirSync(path.dirname(out), { recursive: true });
  const html = buildSingleHtml(dist);
  writeFileSync(out, html);
  console.log(`${out} (${(Buffer.byteLength(html) / 1024 / 1024).toFixed(2)} MB)`);
}
