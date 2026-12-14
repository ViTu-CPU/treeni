// Puhdas laskenta: ei DOM:ia eikä tallennusta.

export function parseNum(value) {
  const s = String(value ?? '').trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return n > 0 ? n : null;
}

export function isoDate(d = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function addDays(iso, days) {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export const daysBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

// Mifflin–St Jeor × 1,4 − 400 kcal. Aloitusarvio, jota säädetään painodatalla.
export function targets({ weight, height, age, sex = 'm' }, adjust = 0) {
  const bmr = 10 * weight + 6.25 * height - 5 * age + (sex === 'f' ? -161 : 5);
  const kcal = Math.max(2000, Math.round((bmr * 1.4 - 400) / 50) * 50 + adjust);
  const protein = Math.round((weight * 1.6) / 5) * 5;
  const fat = Math.round((kcal * 0.3) / 9);
  const carbs = Math.round((kcal - protein * 4 - fat * 9) / 4);
  return { kcal, protein, fat, carbs, fiber: 35 };
}

export function upsertByDate(list, entry) {
  return [...list.filter((e) => e.date !== entry.date), entry].sort((a, b) => a.date.localeCompare(b.date));
}

// Keskiarvo jaksolta [today - toAgo, today - fromAgo].
export function avgWindow(list, today, fromAgo, toAgo) {
  const hits = list.filter((e) => {
    const ago = daysBetween(e.date, today);
    return ago >= fromAgo && ago <= toAgo;
  });
  const n = hits.length;
  return { n, avg: n ? hits.reduce((s, e) => s + e.kg, 0) / n : null };
}

export function calorieAdvice(weights, today, lastAdjust) {
  if (lastAdjust && daysBetween(lastAdjust, today) < 14) return null;
  const now = avgWindow(weights, today, 0, 6);
  const before = avgWindow(weights, today, 14, 20);
  if (now.n < 3 || before.n < 3) return null;
  const rate = (before.avg - now.avg) / before.avg / 2; // osuus painosta viikossa
  const delta = rate < 0.0025 ? -150 : rate > 0.01 ? 150 : 0;
  return { delta, rate };
}

export function planFor(sessionCount) {
  const week = Math.floor(sessionCount / 2) + 1;
  const deload = week % 8 === 0;
  const early = week < 3;
  return {
    week,
    deload,
    sets: early || deload ? 2 : 3,
    coreSets: 2,
    reps: early ? [10, 10] : [8, 12],
    rir: early ? 3 : 2,
  };
}

export function nextWorkout(sessions) {
  return sessions.at(-1)?.type === 'A' ? 'B' : 'A';
}

export function suggestWeight(last, plan, step, required = plan.sets) {
  const loads = (last?.sets ?? []).map((s) => s.kg).filter((kg) => kg > 0);
  if (!loads.length) return null;
  const top = Math.max(...loads);
  const full = !last.pain && !plan.deload && last.sets.length >= required && last.sets.every((s) => s.reps >= 12);
  return full ? top + step : top;
}

export const remaining = (endTs, now) => Math.max(0, Math.ceil((endTs - now) / 1000));

const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);

export function validBackup(o) {
  if (!isObj(o) || o.v !== 1 || !isObj(o.profile)) return false;
  if (!['weight', 'height', 'birthYear'].every((k) => Number.isFinite(o.profile[k]))) return false;
  if (!['sessions', 'weights', 'waists'].every((k) => Array.isArray(o[k]) && o[k].every(isObj))) return false;
  return o.sessions.every((s) => Array.isArray(s.items) && s.items.every((i) => isObj(i) && Array.isArray(i.sets)));
}
