import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as L from '../js/logic.js';

const day = (n) => L.addDays('2026-12-31', -n);
const series = (from, to, kg) => Array.from({ length: to - from + 1 }, (_, i) => ({ date: day(from + i), kg }));

test('parseNum: desimaalipilkku ja roskasyöte', () => {
  assert.equal(L.parseNum('95,5'), 95.5);
  assert.equal(L.parseNum(' 92 '), 92);
  for (const bad of ['', 'abc', '-3', '0', '9a', null]) assert.equal(L.parseNum(bad), null);
});

test('targets: 80 kg, 180 cm, 30 v', () => {
  assert.deepEqual(L.targets({ weight: 80, height: 180, age: 30 }), { kcal: 2100, protein: 130, fat: 70, carbs: 238, fiber: 35 });
  assert.equal(L.targets({ weight: 80, height: 180, age: 30 }, -1000).kcal, 2000);
});

test('upsertByDate: saman päivän uusi punnitus korvaa', () => {
  const r = L.upsertByDate([{ date: '2026-12-02', kg: 80 }], { date: '2026-12-02', kg: 79.6 });
  assert.deepEqual(r, [{ date: '2026-12-02', kg: 79.6 }]);
  assert.equal(L.upsertByDate(r, { date: '2026-12-01', kg: 80 })[0].date, '2026-12-01');
});

test('calorieAdvice: liian vähän dataa', () => {
  assert.equal(L.calorieAdvice(series(0, 6, 80), '2026-12-31', null), null);
  assert.equal(L.calorieAdvice(series(0, 1, 80), '2026-12-31', null), null);
});

test('calorieAdvice: hidas, sopiva, nopea', () => {
  const run = (now, before) => L.calorieAdvice([...series(14, 20, before), ...series(0, 6, now)], '2026-12-31', null).delta;
  assert.equal(run(80, 80), -150);
  assert.equal(run(79.2, 80), 0);
  assert.equal(run(78, 80), 150);
});

test('calorieAdvice: ei uutta muutosta alle 14 vrk', () => {
  const w = [...series(14, 20, 80), ...series(0, 6, 80)];
  assert.equal(L.calorieAdvice(w, '2026-12-31', day(5)), null);
});

test('planFor: vaiheet ja kevyt viikko', () => {
  assert.deepEqual(L.planFor(0), { week: 1, deload: false, sets: 2, coreSets: 2, reps: [10, 10], rir: 3 });
  assert.deepEqual(L.planFor(4), { week: 3, deload: false, sets: 3, coreSets: 2, reps: [8, 12], rir: 2 });
  assert.equal(L.planFor(14).deload, true);
  assert.equal(L.planFor(14).sets, 2);
});

test('nextWorkout vuorottelee', () => {
  assert.equal(L.nextWorkout([]), 'A');
  assert.equal(L.nextWorkout([{ type: 'A' }]), 'B');
  assert.equal(L.nextWorkout([{ type: 'A' }, { type: 'B' }]), 'A');
});

test('suggestWeight: nosto vain kun kaikki sarjat 12 eikä kipua', () => {
  const plan = L.planFor(6);
  const full = { pain: false, sets: [{ kg: 40, reps: 12 }, { kg: 40, reps: 12 }, { kg: 40, reps: 12 }] };
  assert.equal(L.suggestWeight(full, plan, 2.5), 42.5);
  assert.equal(L.suggestWeight({ ...full, pain: true }, plan, 2.5), 40);
  assert.equal(L.suggestWeight({ pain: false, sets: full.sets.slice(0, 2) }, plan, 2.5), 40);
  assert.equal(L.suggestWeight(undefined, plan, 2.5), null);
});

test('remaining: taustalta palatessa oikea aika', () => {
  assert.equal(L.remaining(100_000, 40_000), 60);
  assert.equal(L.remaining(100_000, 500_000), 0);
});

test('validBackup hylkää väärän tiedoston', () => {
  const ok = { v: 1, profile: { weight: 80, height: 180, birthYear: 1996 }, sessions: [], weights: [], waists: [] };
  assert.equal(L.validBackup(ok), true);
  for (const bad of [null, [], {}, { v: 1 }, { ...ok, sessions: 'x' }, { ...ok, profile: null }, { ...ok, sessions: [null] }]) assert.equal(L.validBackup(bad), false);
});
