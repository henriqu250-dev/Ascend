// Formato da curadoria. Cada exercício aponta um registro de fonte e traz só o que a curadoria decide:
// nome brasileiro, outros nomes, família, tradução frase a frase e, quando preciso, correções de
// classificação (sempre com `why`). O resto da classificação sai da fonte pelas regras de rules.ts.
import type { Equipment, ExerciseCategory, Execution, LoadMode, Measure, Mechanic, MovementPattern, Muscle } from "../../../src/domain/training/types.ts";

/** Seções da ajuda: i início, m movimento, f finalização, d dica, c cuidado, e erro comum. */
export type Section = "i" | "m" | "f" | "d" | "c" | "e";

export interface Curated {
  /** Identificador permanente (sem o prefixo "lib:"). Nunca muda depois de publicado. */
  id: string;
  /** "fedb:<id>" (Free Exercise DB) ou "wger:<registro>". */
  src: string;
  name: string;
  /** Nome internacional; padrão: o nome da fonte. */
  en?: string;
  aliases?: string[];
  family?: string;
  primary?: Muscle[];
  secondary?: Muscle[];
  equipment?: Equipment;
  accessories?: Equipment[];
  pattern?: MovementPattern;
  execution?: Execution;
  measure?: Measure;
  loadMode?: LoadMode;
  category?: ExerciseCategory;
  mechanic?: Mechanic;
  /** Motivo de qualquer correção de músculos em relação à fonte. */
  why?: string;
  /**
   * Tradução, uma por frase da fonte, na mesma ordem. "-" = frase não exibida
   * (referência a algo que não existe no app, link externo); nunca se acrescenta conteúdo.
   */
  pt: string[];
  /**
   * Motivo de uma frase não exibida ("-") quando ela não é só uma referência a algo inexistente no app:
   * por exemplo, uma orientação da fonte que contraria o entendimento técnico atual. O texto original
   * continua disponível na seção "Texto original" e a decisão aparece no relatório da geração.
   */
  ocultas?: Record<number, string>;
  /**
   * Motivo de uma frase não exibida ("-") por ser só referência a algo que não existe no app (seção de
   * livro, vídeo, link, numeração solta). Toda frase não exibida precisa de motivo aqui ou em `ocultas`.
   */
  referencias?: Record<number, string>;
  /**
   * Trecho técnico tirado ou corrigido DENTRO de uma frase exibida (respiração, amplitude, pegada, termo
   * anatômico). A frase aparece, mas sem esse trecho ou com ele corrigido. Pendente de validação profissional.
   */
  parciais?: Record<number, string>;
  /**
   * Ajuste editorial DENTRO de uma frase exibida que tira ou muda conteúdo da fonte sem efeito técnico:
   * referência a seção de livro, erro de digitação, frase truncada, repetição de outra frase, título solto.
   */
  editoriais?: Record<number, string>;
  /** Seção de uma frase, quando a regra automática não acerta (índice da frase). */
  sec?: Record<number, Section>;
}

type Extra = Omit<Curated, "id" | "src" | "name" | "pt">;

/** Atalho de escrita: x(id, fonte, nome, extras, tradução). */
export const x = (id: string, src: string, name: string, extra: Extra, pt: string[]): Curated => ({ id, src, name, ...extra, pt });
