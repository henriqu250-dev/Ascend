// Copia para tools/exercises/sources as fontes clonadas, com data e commit de origem.
// Rodar só para atualizar as fontes; o gerador (build.ts) trabalha sem rede, a partir desta cópia.
// Uso: bun tools/exercises/snapshot.ts <clone do free-exercise-db> <clone do wger>
import fs from "node:fs/promises";
import path from "node:path";
import { execFileSync } from "node:child_process";

const [fedbDir, wgerDir] = process.argv.slice(2);
if (!fedbDir || !wgerDir) throw new Error("Uso: bun tools/exercises/snapshot.ts <free-exercise-db> <wger>");
const out = path.join(import.meta.dir, "sources");
const commit = (dir: string) => execFileSync("git", ["-C", dir, "log", "-1", "--format=%H %cs"], { encoding: "utf8" }).trim().split(" ");

/** Registros do wger usados (todos CC BY-SA 4.0, com autor). Escolha da curadoria da T1; 2874 (elevação lateral na máquina) entrou com o Saiyan Project. */
export const WGER_RECORDS = [1923, 2161, 2199, 2465, 2520, 2576, 2578, 2588, 2590, 2770, 2849, 2865, 2874, 2887, 2910, 2957, 2977, 3032, 3062];

const readJson = async (p: string) => JSON.parse(await fs.readFile(p, "utf8"));

// Free Exercise DB: todos os registros, sem o campo de imagens (licença das imagens não declarada).
{
  const [sha, date] = commit(fedbDir);
  const all = (await readJson(path.join(fedbDir, "dist/exercises.json"))) as Record<string, unknown>[];
  const records = Object.fromEntries(all.map(({ images: _images, ...r }) => [r.id as string, r]));
  const meta = { name: "Free Exercise DB", url: "https://github.com/yuhonas/free-exercise-db", license: "Unlicense", licenseUrl: "https://unlicense.org/", commit: sha, commitDate: date, note: "Campo images removido: licença das imagens não declarada (issue #12)." };
  await fs.writeFile(path.join(out, "free-exercise-db.json"), JSON.stringify({ meta, records }, null, 1) + "\n");
  console.log(`Free Exercise DB: ${all.length} registros (${sha.slice(0, 8)}, ${date})`);
}

// wger: só os registros escolhidos, com licença e autor.
{
  const [sha, date] = commit(wgerDir);
  const fx = (f: string) => readJson(path.join(wgerDir, "wger/exercises/fixtures", f));
  const translations = (await fx("translations.json")) as { pk: number; fields: Record<string, unknown> }[];
  const bases = new Map(((await fx("exercise-base-data.json")) as { pk: number; fields: Record<string, unknown> }[]).map((b) => [b.pk, b.fields]));
  const names = async (f: string) => new Map(((await fx(f)) as { pk: number; fields: Record<string, string> }[]).map((x) => [x.pk, x.fields.name_en || x.fields.name]));
  const [muscles, equipment, categories] = await Promise.all([names("muscles.json"), names("equipment.json"), names("categories.json")]);
  const licenses = new Map(((await readJson(path.join(wgerDir, "wger/core/fixtures/licenses.json"))) as { pk: number; fields: Record<string, string> }[]).map((l) => [l.pk, l.fields]));
  const records: Record<string, unknown> = {};
  for (const pk of WGER_RECORDS) {
    const t = translations.find((x) => x.pk === pk);
    if (!t || t.fields.language !== 2) throw new Error(`wger ${pk}: registro em inglês não encontrado`);
    const lic = licenses.get(t.fields.license as number);
    if (lic?.short_name !== "CC-BY-SA 4") throw new Error(`wger ${pk}: licença ${lic?.short_name} fora da escolha (CC BY-SA 4.0)`);
    const b = bases.get(t.fields.exercise as number) ?? {};
    const ids = (k: string) => ((b[k] as number[] | undefined) ?? []);
    records[String(pk)] = {
      id: String(pk),
      name: t.fields.name,
      description: t.fields.description,
      license: "CC-BY-SA-4.0",
      licenseUrl: lic.url,
      author: t.fields.license_author,
      url: `https://wger.de/exercise/${t.fields.exercise as number}/view/`,
      category: categories.get(b.category as number) ?? null,
      muscles: ids("muscles").map((m) => muscles.get(m)),
      musclesSecondary: ids("muscles_secondary").map((m) => muscles.get(m)),
      equipment: ids("equipment").map((e) => equipment.get(e)),
    };
  }
  const meta = { name: "wger", url: "https://github.com/wger-project/wger", license: "CC-BY-SA-4.0 por registro (autor em cada um)", commit: sha, commitDate: date };
  await fs.writeFile(path.join(out, "wger.json"), JSON.stringify({ meta, records }, null, 1) + "\n");
  console.log(`wger: ${WGER_RECORDS.length} registros (${sha.slice(0, 8)}, ${date})`);
}
