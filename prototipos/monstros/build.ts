// Monta a vitrine numa página só (prototipos/monstros/dist/vitrine.html): o código do app que desenha os monstros,
// empacotado pelo Bun, e as folhas embutidas. Uso: bun prototipos/monstros/build.ts
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const here = import.meta.dir;
const root = join(here, "..", "..");
const out = await Bun.build({ entrypoints: [join(here, "vitrine.ts")], target: "browser", minify: true });
if (!out.success) {
  for (const l of out.logs) console.error(l);
  process.exit(1);
}
const js = await out.outputs[0]!.text();
const sheets: Record<string, string> = {};
const add = (key: string, file: string) => (sheets[key] = `data:image/png;base64,${readFileSync(file).toString("base64")}`);
for (const id of ["slime", "esqueleto"]) {
  for (const f of ["folha.png", "entrada.png"]) add(`game/animacao/${id}/${f}`, join(root, "public", "game", "animacao", id, f));
}
add("lobo-galope.png", join(here, "lobo-galope.png"));
add("game/protagonista/frente.png", join(root, "public", "game", "protagonista", "frente.png"));
const html = readFileSync(join(here, "pagina.html"), "utf8").replace("__SHEETS__", () => JSON.stringify(sheets)).replace("__SCRIPT__", () => js.replace(/<\/script/gi, "<\\/script"));
mkdirSync(join(here, "dist"), { recursive: true });
writeFileSync(join(here, "dist", "vitrine.html"), html);
console.log(`vitrine: ${(html.length / 1024).toFixed(0)} KB`);
