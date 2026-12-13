// Textos curtos do Treino (configuração, descanso, dias da semana). Sem julgamento nem recomendação.
import { plural } from "../shared/format.ts";
import { weekdayOrder, weekdayShortLabel, type WeekStart } from "../time/dates.ts";
import { formatLoadKg } from "./loads.ts";
import { TECHNIQUE_LABELS, type ExerciseConfig, type Target } from "./types.ts";

/** "90 s", "2 min", "1 min 30 s", "Sem descanso". */
export function restLabel(sec: number): string {
  if (sec === 0) return "Sem descanso";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s} s`;
  return s === 0 ? `${m} min` : `${m} min ${s} s`;
}

export function targetLabel(target: Target | null, unit: "reps" | "s"): string | null {
  if (!target) return null;
  const value = target.min === target.max ? `${target.min}` : `${target.min}–${target.max}`;
  return unit === "s" ? `${value} s` : value;
}

/** "3 × 8–12, 90 s", "3 × 30–45 s, 45 s, Isometria", "4 séries, 60 s" (metas diferentes por série). */
export function describeConfig(config: ExerciseConfig): string {
  const unit = config.measure === "tempo" ? "s" : "reps";
  const targets = config.sets.filter((s) => !s.warmup).map((s) => targetLabel(s.target, unit));
  const same = targets.length > 0 && targets.every((t) => t === targets[0]);
  const work = config.sets.filter((s) => !s.warmup).length;
  const warm = config.sets.length - work;
  const head = same && targets[0] ? `${work} × ${targets[0]}` : plural(work, "série", "séries");
  const parts = [warm > 0 ? `${head} (+ ${plural(warm, "aquecimento", "aquecimentos")})` : head, restLabel(config.restSec)];
  if (config.technique !== "normal") parts.push(TECHNIQUE_LABELS[config.technique]);
  const loads = [...new Set(config.sets.filter((s) => !s.warmup && s.load !== null).map((s) => s.load))];
  if (loads.length === 1) parts.push(formatLoadKg(loads[0] as number));
  return parts.join(", ");
}

/** "Seg e Qui", "Seg, Qua e Sex", "Todos os dias", ou null sem dias. Na ordem da semana dos Ajustes. */
export function weekdaysShort(weekdays: readonly number[], weekStart: WeekStart): string | null {
  if (weekdays.length === 0) return null;
  if (weekdays.length === 7) return "Todos os dias";
  const labels = weekdayOrder(weekStart)
    .filter((d) => weekdays.includes(d))
    .map((d) => weekdayShortLabel(d));
  const text = labels.length === 1 ? (labels[0] as string) : `${labels.slice(0, -1).join(", ")} e ${labels[labels.length - 1]}`;
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Cronômetro: "4:07", "12:30", "1:02:03". */
export function clockLabel(totalSec: number): string {
  const sec = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** Duração de um treino: "45 s", "52 min", "1 h 05 min". */
export function durationLabel(totalSec: number): string {
  const sec = Math.max(0, Math.round(totalSec));
  if (sec < 60) return `${sec} s`;
  const minutes = Math.round(sec / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h === 0 ? `${m} min` : `${h} h ${String(m).padStart(2, "0")} min`;
}

/** "3 × 8–12" (ou "4 séries" com metas diferentes), sem descanso nem método. */
export function setsLabel(config: ExerciseConfig): string {
  return describeConfig({ ...config, restSec: 0, technique: "normal", sets: config.sets.map((s) => ({ ...s, load: null })) }).split(", ")[0] as string;
}
