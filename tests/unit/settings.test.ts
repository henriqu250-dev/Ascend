import { test } from "node:test";
import assert from "node:assert/strict";
import { applySettingsInput, defaultSettings, DISPLAY_NAME_MAX, isSettingsRecord, validateSettingsInput } from "../../src/domain/settings/settings.ts";

const now = new Date("2026-12-01T21:00:00-03:00");

test("padrões: sem nome e semana começando na segunda", () => {
  const s = defaultSettings(now);
  assert.equal(s.displayName, "");
  assert.equal(s.weekStartsOn, 1);
  assert.ok(isSettingsRecord(s));
});

test("nome é limpo: espaços extras e caracteres de controle", () => {
  const r = validateSettingsInput({ displayName: "  Ana \u0007  Clara  ", weekStartsOn: 0 });
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.value, { displayName: "Ana Clara", weekStartsOn: 0 });
});

test("nome longo demais e início de semana inválido são rejeitados", () => {
  const r = validateSettingsInput({ displayName: "x".repeat(DISPLAY_NAME_MAX + 1), weekStartsOn: 3 });
  assert.equal(r.ok, false);
  if (!r.ok) {
    assert.match(r.errors.displayName ?? "", /no máximo 40/);
    assert.ok(r.errors.weekStartsOn);
  }
});

test("nome vazio é permitido (saudação sem nome)", () => {
  assert.ok(validateSettingsInput({ displayName: "   ", weekStartsOn: 1 }).ok);
});

test("aplicar alterações atualiza a data de modificação", () => {
  const later = new Date("2026-12-02T08:00:00-03:00");
  const s = applySettingsInput(defaultSettings(now), { displayName: "Ana", weekStartsOn: 0 }, later);
  assert.equal(s.updatedAt, later.toISOString());
  assert.ok(isSettingsRecord(s));
});

test("registro com campo extra, tipo errado ou data inválida não passa na validação", () => {
  const base = defaultSettings(now);
  assert.equal(isSettingsRecord({ ...base, extra: 1 }), false);
  assert.equal(isSettingsRecord({ ...base, weekStartsOn: "1" }), false);
  assert.equal(isSettingsRecord({ ...base, updatedAt: "ontem" }), false);
  assert.equal(isSettingsRecord({ ...base, displayName: " com espaço " }), false);
  assert.equal(isSettingsRecord(null), false);
  assert.equal(isSettingsRecord([base]), false);
});
