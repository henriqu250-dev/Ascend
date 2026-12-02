import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  compareTimes,
  dayKey,
  daysBetween,
  formatDateTime,
  formatDayCompact,
  formatDayLong,
  formatDayShort,
  formatLongDate,
  greetingFor,
  isDayKey,
  isTimeOfDay,
  logicalDayKey,
  relativeDayLabel,
  relativeDays,
  timeSortKey,
  weekdayOfKey,
  weekdayOrder,
  weekOf,
  weekOfKey,
  weekStartKey,
} from "../../src/domain/time/dates.ts";

const SP = "America/Sao_Paulo";
const local = (iso: string) => new Date(`${iso}-03:00`);

test("data de calendário usa o fuso local, não UTC", () => {
  const d = new Date("2026-12-02T02:30:00Z"); // 23:30 de 1/12 em São Paulo
  assert.equal(dayKey(d, SP), "2026-12-01");
  assert.equal(dayKey(d, "UTC"), "2026-12-02");
});

test("dia lógico: até 03:59 ainda é o dia anterior; 04:00 já é o dia novo", () => {
  assert.equal(logicalDayKey(local("2026-12-02T00:00"), SP), "2026-12-01");
  assert.equal(logicalDayKey(local("2026-12-02T02:30"), SP), "2026-12-01");
  assert.equal(logicalDayKey(local("2026-12-02T03:59"), SP), "2026-12-01");
  assert.equal(logicalDayKey(local("2026-12-02T04:00"), SP), "2026-12-02");
  assert.equal(logicalDayKey(local("2026-12-02T23:59"), SP), "2026-12-02");
});

test("dia lógico atravessa virada de mês e de ano", () => {
  assert.equal(logicalDayKey(local("2026-12-01T01:00"), SP), "2026-11-30");
  assert.equal(logicalDayKey(local("2027-01-01T03:00"), SP), "2026-12-31");
  assert.equal(logicalDayKey(local("2028-03-01T03:00"), SP), "2028-02-29");
});

test("aritmética e validação de chaves de dia", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2026-03-01", -1), "2026-02-28");
  assert.equal(weekdayOfKey("2026-12-01"), 2); // terça
  assert.ok(isDayKey("2026-12-01"));
  assert.equal(isDayKey("2026-02-30"), false);
  assert.equal(isDayKey("01/12/2026"), false);
});

test("saudação segue o relógio real", () => {
  assert.equal(greetingFor(local("2026-12-02T04:59"), SP), "Boa noite");
  assert.equal(greetingFor(local("2026-12-02T05:00"), SP), "Bom dia");
  assert.equal(greetingFor(local("2026-12-02T11:59"), SP), "Bom dia");
  assert.equal(greetingFor(local("2026-12-02T12:00"), SP), "Boa tarde");
  assert.equal(greetingFor(local("2026-12-02T18:00"), SP), "Boa noite");
});

test("datas por extenso e curtas", () => {
  assert.equal(formatLongDate(local("2026-12-01T12:00"), SP), "terça-feira, 1 de dezembro");
  assert.equal(formatLongDate(local("2026-12-02T01:00"), SP), "terça-feira, 1 de dezembro", "à 01:00 ainda é terça");
  assert.equal(formatDayLong("2027-01-01"), "sexta-feira, 1 de janeiro");
  assert.equal(formatDayShort("2026-12-01"), "ter, 01/12");
  assert.equal(formatDayCompact("2026-12-01"), "1 dez");
  assert.equal(formatDateTime(new Date("2026-12-02T00:40:00Z"), SP), "01/12/2026 às 21:40");
});

test("rótulos relativos usam dias lógicos", () => {
  const now = local("2026-12-01T22:00");
  assert.equal(daysBetween(local("2026-12-01T04:10"), now, SP), 0);
  assert.equal(relativeDays(local("2026-12-01T04:10"), now, SP), "hoje");
  assert.equal(relativeDays(local("2026-12-01T03:10"), now, SP), "ontem", "03:10 pertence ao dia anterior");
  assert.equal(relativeDays(local("2026-11-24T12:00"), now, SP), "há 7 dias");
  assert.equal(relativeDayLabel("2026-12-01", "2026-12-01"), "Hoje");
  assert.equal(relativeDayLabel("2026-11-30", "2026-12-01"), "Ontem");
  assert.equal(relativeDayLabel("2026-12-02", "2026-12-01"), "Amanhã");
  assert.equal(relativeDayLabel("2026-11-20", "2026-12-01"), "sex, 20/11");
});

test("semana começando na segunda e no domingo", () => {
  const mon = weekOf(local("2026-12-01T12:00"), 1, SP);
  assert.deepEqual(mon.map((d) => d.shortLabel), ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]);
  assert.equal(mon[0]?.key, "2026-11-30");
  assert.deepEqual(mon.filter((d) => d.isToday).map((d) => d.key), ["2026-12-01"]);
  assert.equal(weekOf(local("2026-12-01T12:00"), 0, SP)[0]?.key, "2026-11-29");
  assert.equal(weekStartKey("2026-12-06", 1), "2026-11-30");
  assert.equal(weekStartKey("2026-12-06", 0), "2026-12-06");
  assert.deepEqual(weekdayOrder(1), [1, 2, 3, 4, 5, 6, 0]);
});

test("semana do dia lógico: domingo 02:00 ainda é sábado", () => {
  const days = weekOf(local("2026-12-06T02:00"), 0, SP); // domingo 02:00 → sábado 5/12
  assert.equal(days.find((d) => d.isToday)?.key, "2026-12-05");
  assert.equal(days[0]?.key, "2026-11-29");
});

test("semana atravessando a virada do ano", () => {
  assert.deepEqual(
    weekOfKey("2027-01-01", 1, "2027-01-01").map((d) => d.key),
    ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"],
  );
});

test("horários: validação e ordem a partir das 04:00", () => {
  assert.ok(isTimeOfDay("00:30"));
  assert.ok(isTimeOfDay("23:59"));
  assert.equal(isTimeOfDay("24:00"), false);
  assert.equal(isTimeOfDay("7:00"), false);
  assert.equal(timeSortKey("04:00"), 0);
  assert.equal(timeSortKey("03:59"), 1439);
  const sorted = ["00:30", "21:00", "07:00", "03:59", "12:30", "04:00"].sort(compareTimes);
  assert.deepEqual(sorted, ["04:00", "07:00", "12:30", "21:00", "00:30", "03:59"]);
});
