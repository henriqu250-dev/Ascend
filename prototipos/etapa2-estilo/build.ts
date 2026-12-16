// Monta o protótipo do teste de estilo numa página só (executar com Bun: `bun prototipos/etapa2-estilo/build.ts`).
// 1) gera a arte com as ferramentas em Python (tools/estilo), 2) empacota main.ts, 3) embute as imagens na página.
// Saída: prototipos/etapa2-estilo/saida/index.html (fora do dist do aplicativo; nada aqui vai para o celular do
// usuário pelo app). A página não faz nenhuma chamada externa: tudo está dentro dela.
import { execFileSync } from "node:child_process";
import { promises as fs } from "node:fs";
import path from "node:path";

const here = import.meta.dir;
const root = path.resolve(here, "../..");
const arte = path.join(here, "arte");
const saida = path.join(here, "saida");
await fs.mkdir(arte, { recursive: true });
await fs.mkdir(saida, { recursive: true });

for (const tool of ["praca.py", "casa.py", "heroi.py"]) {
  execFileSync("python3", ["-I", path.join(root, "tools/estilo", tool), arte], { stdio: "inherit" });
}

const quadros = JSON.parse(await fs.readFile(path.join(arte, "heroi-quadros.json"), "utf8"));
const nomes = ["praca-fundo", "praca-frente", "fogueira", "casa-fundo", "casa-fogo", "casa-vela"];
for (const grupo of Object.values(quadros) as { file: string }[][]) for (const q of grupo) nomes.push(q.file.replace(/\.png$/, ""));
const uris: Record<string, string> = {};
for (const n of nomes) uris[n] = `data:image/png;base64,${(await fs.readFile(path.join(arte, `${n}.png`))).toString("base64")}`;
uris["lobo"] = `data:image/png;base64,${(await fs.readFile(path.join(root, "public/game/monstros/lobo.png"))).toString("base64")}`;

const out = await Bun.build({ entrypoints: [path.join(here, "main.ts")], target: "browser", minify: true });
if (!out.success) {
  for (const l of out.logs) console.error(l);
  process.exit(1);
}
const js = await out.outputs[0]!.text();
const html = (await fs.readFile(path.join(here, "index.html"), "utf8")).replace(
  "<!--SCRIPT-->",
  () => `<script>const ARTE=${JSON.stringify(uris)};const QUADROS=${JSON.stringify(quadros)};</script>\n<script type="module">${js.replace(/<\/script/g, "<\\/script")}</script>`,
);
await fs.writeFile(path.join(saida, "index.html"), html);
console.log(`protótipo: ${path.join(saida, "index.html")} (${Math.round(html.length / 1024)} KB)`);
