// Build de produção do ASCEND (executar com Bun: `bun tools/build.ts`).
// Opções: --out <pasta> (padrão dist)   --label <texto> (entra no ID do build; usado nos testes de atualização)
//
// Etapas: empacota o app (JS + CSS + fontes com hash), copia public/, calcula o ID do build,
// gera index.html e o service worker com a lista de pré-cache, e grava build-info.json.
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const root = path.resolve(import.meta.dir, "..");

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function listFiles(dir: string, base = dir): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) files.push(...(await listFiles(full, base)));
    else files.push(path.relative(base, full).split(path.sep).join("/"));
  }
  return files.sort();
}

function fail(logs: unknown[]): never {
  for (const l of logs) console.error(l);
  process.exit(1);
}

const pkg = JSON.parse(await fs.readFile(path.join(root, "package.json"), "utf8")) as { version: string };
const outDir = path.resolve(root, arg("--out") ?? "dist");
const label = arg("--label") ?? "";

await fs.rm(outDir, { recursive: true, force: true });
await fs.mkdir(outDir, { recursive: true });

// Os "paths" do tsconfig apontam react e react-dom para as declarações de tipo do projeto (types/), que servem só para
// a checagem de tipos. Algumas versões do Bun seguem esses paths também no bundle e tentam empacotar o .d.ts (a
// publicação na Netlify falhou assim em 14/12/2026, com o Bun 1.3.12). Aqui os pacotes vêm sempre do node_modules,
// em qualquer versão do Bun.
const REAL_PACKAGES: Record<string, string> = {
  react: "react/index.js",
  "react/jsx-runtime": "react/jsx-runtime.js",
  "react/jsx-dev-runtime": "react/jsx-dev-runtime.js",
  "react-dom": "react-dom/index.js",
  "react-dom/client": "react-dom/client.js",
};
const realPackages: BunPlugin = {
  name: "pacotes-reais",
  setup(build) {
    build.onResolve({ filter: /^react(-dom)?(\/(jsx-runtime|jsx-dev-runtime|client))?$/ }, (args) => {
      const file = REAL_PACKAGES[args.path];
      if (!file) throw new Error(`Pacote sem caminho conhecido: ${args.path}`);
      return { path: path.join(root, "node_modules", file) };
    });
  },
};

// 1. App: JS, CSS e fontes referenciadas pelo CSS, todos com hash no nome.
const app = await Bun.build({
  plugins: [realPackages],
  entrypoints: [path.join(root, "src/main.tsx")],
  outdir: path.join(outDir, "assets"),
  naming: { entry: "[name]-[hash].[ext]", chunk: "[name]-[hash].[ext]", asset: "[name]-[hash].[ext]" },
  minify: true,
  target: "browser",
  format: "esm",
  sourcemap: "none",
  // Fontes ficam fora do bundle (o Bun as embutiria no CSS como data URI e bloquearia a renderização).
  external: ["*.woff", "*.woff2"],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    __APP_VERSION__: JSON.stringify(pkg.version),
  },
});
if (!app.success) fail(app.logs);
const rel = (p: string) => path.relative(outDir, p).split(path.sep).join("/");
const js = app.outputs.map((o) => rel(o.path)).filter((p) => p.endsWith(".js"));
const css = app.outputs.map((o) => rel(o.path)).filter((p) => p.endsWith(".css"));
if (js.length !== 1) throw new Error(`Esperado 1 arquivo JS, obtido ${js.length}`);

// 2. Arquivos públicos (manifest, ícones, licenças) e fontes (referenciadas pelo CSS como ../fonts/).
await fs.cp(path.join(root, "public"), outDir, { recursive: true });
await fs.cp(path.join(root, "src/ui/fonts"), path.join(outDir, "fonts"), { recursive: true });

// 3. ID do build: hash de todo o conteúdo publicado + rótulo opcional.
const hash = createHash("sha256");
for (const f of await listFiles(outDir)) {
  hash.update(f);
  hash.update(await fs.readFile(path.join(outDir, f)));
}
hash.update(label);
const buildId = hash.digest("hex").slice(0, 12);

// 4. index.html
const template = await fs.readFile(path.join(root, "src/index.html"), "utf8");
const html = template
  .replace("<!--CSS-->", css.map((c) => `<link rel="stylesheet" href="./${c}">`).join("\n    "))
  .replace("%JS%", `./${js[0]}`)
  .replaceAll("%BUILD_ID%", buildId)
  .replaceAll("%VERSION%", pkg.version);
await fs.writeFile(path.join(outDir, "index.html"), html);

// 5. Service worker com a lista de pré-cache (tudo, exceto licenças e a configuração do servidor).
const NOT_PRECACHED = (f: string) => f.startsWith("licenses/") || f === "_headers";
const precache = ["./", ...(await listFiles(outDir)).filter((f) => !NOT_PRECACHED(f)).map((f) => `./${f}`)];
const sw = await Bun.build({
  entrypoints: [path.join(root, "src/sw/sw.ts")],
  outdir: outDir,
  naming: "sw.js",
  minify: true,
  target: "browser",
  format: "esm",
  define: {
    __BUILD_ID__: JSON.stringify(buildId),
    __PRECACHE__: JSON.stringify(precache),
  },
});
if (!sw.success) fail(sw.logs);

// 6. Relatório do build.
const files = [];
for (const f of await listFiles(outDir)) {
  const data = await fs.readFile(path.join(outDir, f));
  files.push({ path: f, bytes: data.length, gzip: gzipSync(data).length });
}
const info = { name: "ASCEND", version: pkg.version, buildId, label, builtAt: new Date().toISOString(), precache, files };
await fs.writeFile(path.join(outDir, "build-info.json"), JSON.stringify(info, null, 2));

const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`;
console.log(`ASCEND ${pkg.version} — build ${buildId}${label ? ` (${label})` : ""} em ${path.relative(root, outDir)}/`);
for (const f of files) console.log(`  ${f.path.padEnd(42)} ${kb(f.bytes).padStart(9)}  gzip ${kb(f.gzip).padStart(8)}`);
const total = files.reduce((s, f) => s + f.gzip, 0);
console.log(`  total transferido (gzip): ${kb(total)}`);
