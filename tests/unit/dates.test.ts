import { test } from "node:test";
import assert from "node:assert/strict";
import { dayKey, daysBetween, formatDateTime, formatLongDate, greetingFor, relativeDays, weekOf } from "../../src/domain/time/dates.ts";

const SP = "America/Sao_Paulo";

test("dayKey usa o fuso local, não UTC", () => {
  // 02:30 UTC de 2/12 ainda é 23:30 de 1/12 em São Paulo (UTC−3)
  const d = new Date("2026-12-02T02:30:00Z");
  assert.equal(dayKey(d, SP), "2026-12-01");
  assert.equal(dayKey(d, "UTC"), "2026-12-02");
});

test("saudação muda nos limites de horário", () => {
  const at = (h: number, m = 0) => new Date(Date.UTC(2026, 11, 1, h + 3, m)); // hora local de SP
  assert.equal(greetingFor(at(4, 59), SP), "Boa noite");
  assert.equal(greetingFor(at(5), SP), "Bom dia");
  assert.equal(greetingFor(at(11, 59), SP), "Bom dia");
  assert.equal(greetingFor(at(12), SP), "Boa tarde");
  assert.equal(greetingFor(at(17, 59), SP), "Boa tarde");
  assert.equal(greetingFor(at(18), SP), "Boa noite");
});

test("data por extenso em português", () => {
  assert.equal(formatLongDate(new Date("2026-12-01T15:00:00Z"), SP), "terça-feira, 1 de dezembro");
});

test("data e hora curtas", () => {
  assert.equal(formatDateTime(new Date("2026-12-02T00:40:00Z"), SP), "01/12/2026 às 21:40");
});

test("dias de calendário entre datas e rótulo relativo", () => {
  const now = new Date("2026-12-01T22:00:00-03:00");
  assert.equal(daysBetween(new Date("2026-12-01T00:10:00-03:00"), now, SP), 0);
  assert.equal(relativeDays(new Date("2026-12-01T00:10:00-03:00"), now, SP), "hoje");
  assert.equal(relativeDays(new Date("2026-11-30T23:59:00-03:00"), now, SP), "ontem");
  assert.equal(relativeDays(new Date("2026-11-24T12:00:00-03:00"), now, SP), "há 7 dias");
});

test("semana começando na segunda e no domingo", () => {
  const tuesday = new Date("2026-12-01T12:00:00-03:00");
  const mon = weekOf(tuesday, 1, SP);
  assert.equal(mon.length, 7);
  assert.deepEqual(mon.map((d) => d.shortLabel), ["seg", "ter", "qua", "qui", "sex", "sáb", "dom"]);
  assert.equal(mon[0]?.key, "2026-11-30");
  assert.equal(mon[6]?.key, "2026-12-06");
  assert.deepEqual(mon.filter((d) => d.isToday).map((d) => d.key), ["2026-12-01"]);

  const sun = weekOf(tuesday, 0, SP);
  assert.equal(sun[0]?.key, "2026-11-29");
  assert.equal(sun[0]?.shortLabel, "dom");
});

test("semana atravessando a virada do ano", () => {
  const days = weekOf(new Date("2027-01-01T12:00:00-03:00"), 1, SP);
  assert.deepEqual(days.map((d) => d.key), ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
});
