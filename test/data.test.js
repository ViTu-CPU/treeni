import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PROGRAM, MEALS } from '../js/data.js';

test('jokaisella aterialla vähintään 3 vaihtoa', () => {
  assert.equal(MEALS.length, 5);
  for (const m of MEALS) assert.ok(m.options.length >= 3, m.name);
});

test('ohjelmassa ei dippejä eikä kyynärlankkua, liikkeiden id:t yksilöllisiä', () => {
  const all = [...PROGRAM.A, ...PROGRAM.B].flatMap((e) => [e, e.alt].filter(Boolean));
  for (const e of all) assert.doesNotMatch(e.name, /dippi|lankku/i);
  assert.equal(new Set(all.map((e) => e.id)).size, all.length);
  assert.equal(PROGRAM.A.length, 5);
  assert.equal(PROGRAM.B.length, 6);
});
