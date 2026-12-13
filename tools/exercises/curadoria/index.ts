// Todos os lotes da curadoria, na ordem em que entram na biblioteca.
import { ABDOMEN } from "./abdomen.ts";
import { ANTEBRACOS } from "./antebracos.ts";
import { BICEPS } from "./biceps.ts";
import { COSTAS } from "./costas.ts";
import { FUNCIONAL } from "./funcional.ts";
import { OMBROS } from "./ombros.ts";
import { PEITO } from "./peito.ts";
import { POSTERIORES_GLUTEOS } from "./posteriores-gluteos.ts";
import { QUADRICEPS } from "./quadriceps.ts";
import { QUADRIL_PANTURRILHAS } from "./quadril-panturrilhas.ts";
import { TRAPEZIO_LOMBAR } from "./trapezio-lombar.ts";
import { TRICEPS } from "./triceps.ts";
import type { Curated } from "./tipos.ts";

export const CURATED: Curated[] = [...PEITO, ...COSTAS, ...OMBROS, ...TRAPEZIO_LOMBAR, ...BICEPS, ...TRICEPS, ...ANTEBRACOS, ...QUADRICEPS, ...POSTERIORES_GLUTEOS, ...QUADRIL_PANTURRILHAS, ...ABDOMEN, ...FUNCIONAL];
