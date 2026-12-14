// Biblioteca de exercícios do app, gerada por tools/exercises a partir do Free Exercise DB (Unlicense) e
// de registros selecionados do wger (CC BY-SA 4.0), com tradução frase a frase, fonte e licença.
// - O índice (nomes e classificação) vai no pacote do app, num formato compacto (indexCodec.ts).
// - As instruções ficam em public/library/exercicios-v<versão>.json: pré-cacheadas pelo service worker
//   (funcionam offline) e lidas só quando a ajuda de um exercício é aberta.
import type { ExerciseId, LibraryDetail, LibraryExercise } from "../../domain/training/types.ts";
import { decodeEntry } from "./indexCodec.ts";
import { LIBRARY_DETAILS_FILE, LIBRARY_INDEX_ROWS, LIBRARY_VERSION } from "./libraryIndex.ts";
import { embeddedText } from "../../app/embedded.ts";

export { LIBRARY_DETAILS_FILE, LIBRARY_VERSION };

let entries: readonly LibraryExercise[] | null = null;
let byId: ReadonlyMap<ExerciseId, LibraryExercise> | null = null;

export function libraryExercises(): readonly LibraryExercise[] {
  entries ??= LIBRARY_INDEX_ROWS.map(decodeEntry);
  return entries;
}

/** Inclui as lápides (exercícios retirados), para o histórico e as referências continuarem válidos. */
export function libraryById(): ReadonlyMap<ExerciseId, LibraryExercise> {
  byId ??= new Map(libraryExercises().map((e) => [e.id, e]));
  return byId;
}

// ---------- Instruções (carregadas sob demanda) ----------

export interface LibraryDetailsFile {
  version: number;
  exercises: LibraryDetail[];
}

export type DetailsLoader = (file: string) => Promise<unknown>;

const defaultLoader: DetailsLoader = async (file) => {
  // Versão em arquivo único: as instruções vêm dentro da página.
  const embedded = embeddedText(file);
  if (embedded !== null) return JSON.parse(embedded) as unknown;
  const res = await fetch(`./${file}`);
  if (!res.ok) throw new Error(`instruções da biblioteca: HTTP ${res.status}`);
  return res.json();
};

/** Confere o formato do arquivo antes de usar (um arquivo de outra versão ou corrompido não entra). */
export function parseDetailsFile(data: unknown): Map<ExerciseId, LibraryDetail> {
  if (typeof data !== "object" || data === null) throw new Error("instruções da biblioteca: formato inválido");
  const { version, exercises } = data as Partial<LibraryDetailsFile>;
  if (version !== LIBRARY_VERSION) throw new Error(`instruções da biblioteca: versão ${String(version)}, esperada ${LIBRARY_VERSION}`);
  if (!Array.isArray(exercises)) throw new Error("instruções da biblioteca: lista ausente");
  const out = new Map<ExerciseId, LibraryDetail>();
  for (const d of exercises) {
    if (typeof d?.id !== "string" || typeof d.help !== "object" || !Array.isArray(d.sources)) throw new Error("instruções da biblioteca: registro inválido");
    out.set(d.id, d);
  }
  return out;
}

let details: Promise<Map<ExerciseId, LibraryDetail>> | null = null;

/** Carrega as instruções uma vez por sessão; se falhar, a próxima chamada tenta de novo. */
export function loadLibraryDetails(loader: DetailsLoader = defaultLoader): Promise<Map<ExerciseId, LibraryDetail>> {
  details ??= loader(LIBRARY_DETAILS_FILE)
    .then(parseDetailsFile)
    .catch((err: unknown) => {
      details = null;
      throw err;
    });
  return details;
}

/** Instruções de um exercício da biblioteca, ou null se o arquivo não tem esse registro. */
export async function libraryDetail(id: ExerciseId, loader?: DetailsLoader): Promise<LibraryDetail | null> {
  return (await loadLibraryDetails(loader)).get(id) ?? null;
}

/** Só para testes: esquece o que foi carregado. */
export function resetLibraryDetailsCache(): void {
  details = null;
}
