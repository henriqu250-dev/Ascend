// Lembretes do treino na agenda do celular (arquivo .ics, RFC 5545): um evento semanal por dia da ficha com dias da
// semana, no horário do aviso, com alerta na hora. Horário "flutuante" (sem fuso): vale a hora local do celular.
import { addDays, dayKey, minutesOf, weekdayOfKey, type TimeOfDay } from "../time/dates.ts";
import type { TrainingProgram } from "./types.ts";

const BYDAY = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"] as const;
const DEFAULT_MINUTES = 60;

/** Texto escapado (\\ ; , e quebras de linha). */
function text(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Dobra linhas acima de 75 bytes (continuação começa com espaço), sem partir caracteres. */
const encoder = new TextEncoder();
function fold(line: string): string {
  const out: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const size = encoder.encode(ch).length;
    if (bytes + size > (out.length === 0 ? 75 : 74)) {
      out.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += size;
  }
  out.push(current);
  return out.join("\r\n ");
}

const pad = (n: number) => String(n).padStart(2, "0");
/** "2026-12-15" + minutos desde 00:00 → "20261215T140000" (passa de meia-noite se precisar). */
function local(key: string, minutes: number): string {
  const day = addDays(key, Math.floor(minutes / 1440));
  const m = ((minutes % 1440) + 1440) % 1440;
  return `${day.replace(/-/g, "")}T${pad(Math.floor(m / 60))}${pad(m % 60)}00`;
}

const utcStamp = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

/** O .ics da ficha, ou null se nenhum dia tem dias da semana. */
export function trainingCalendar(program: TrainingProgram, time: TimeOfDay, now: Date, timeZone: string): string | null {
  const days = program.days.filter((d) => d.weekdays.length > 0 && d.exercises.length > 0);
  if (days.length === 0) return null;
  const today = dayKey(now, timeZone);
  const start = minutesOf(time);
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ASCEND//Treino//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", `X-WR-CALNAME:${text(`Treinos — ${program.name}`)}`];
  for (const d of days) {
    // Primeira data a partir de hoje num dos dias da semana do treino.
    let first = today;
    while (!d.weekdays.includes(weekdayOfKey(first))) first = addDays(first, 1);
    const summary = `Treino: ${d.name}`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${d.id}@ascend`,
      `DTSTAMP:${utcStamp(now)}`,
      `DTSTART:${local(first, start)}`,
      `DTEND:${local(first, start + (d.estimatedMinutes ?? DEFAULT_MINUTES))}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${[...d.weekdays].sort((a, b) => a - b).map((w) => BYDAY[w]).join(",")}`,
      `SUMMARY:${text(summary)}`,
      `DESCRIPTION:${text(`Ficha ${program.name}. Abra o ASCEND para começar.`)}`,
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${text(summary)}`,
      "TRIGGER:PT0M",
      "END:VALARM",
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
