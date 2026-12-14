import * as L from './logic.js';
import * as D from './data.js';
import { load, save } from './db.js';

const view = document.getElementById('view');
const tabs = document.getElementById('tabs');
const TABS = [['today', 'Tänään'], ['workout', 'Treeni'], ['food', 'Ruoka'], ['track', 'Seuranta'], ['settings', 'Asetukset']];

let state = null;
let tab = 'today';
let message = '';
let wakeLock = null;
let audio = null;

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const fi = (n, d = 1) => (Number.isFinite(n) ? n.toLocaleString('fi-FI', { maximumFractionDigits: d }) : '–');
const today = () => L.isoDate();
const persist = () => save(state).catch(() => { message = 'Tallennus epäonnistui. Vie varmuuskopio Asetuksista.'; });

const EXERCISES = Object.fromEntries(
  [...D.PROGRAM.A, ...D.PROGRAM.B].flatMap((e) => [e, e.alt].filter(Boolean)).map((e) => [e.id, e]),
);

function fresh(profile) {
  return {
    v: 1, profile, sessions: [], weights: [{ date: today(), kg: profile.weight }],
    waists: profile.waist ? [{ date: today(), cm: profile.waist }] : [],
    kcalAdjust: 0, lastAdjust: null, current: null, proteinLog: { date: today(), g: 0 }, foods: [],
    lastBackup: null, created: today(),
  };
}

const targets = () => L.targets(
  { ...state.profile, age: new Date().getFullYear() - state.profile.birthYear },
  state.kcalAdjust,
);

function safety(extra = true) {
  const p = state.profile;
  const items = [...D.SAFETY.all];
  if (extra && p.statin) items.push(D.SAFETY.statin);
  if (extra && p.ulnar) items.push(D.SAFETY.ulnar);
  return `<div class="card warn">${items.map((t) => `<p>${esc(t)}</p>`).join('')}</div>`;
}

/* ---------- Alkukysely ---------- */
function onboarding() {
  const field = (name, label, mode = 'decimal') => `<label for="${name}">${label}</label><input id="${name}" name="${name}" inputmode="${mode}" autocomplete="off">`;
  return `<h1>Aloitetaan</h1>
  <p class="muted">Tiedot tallentuvat vain tähän puhelimeen.</p>
  <form id="onboard" class="card" novalidate>
    ${field('weight', 'Paino (kg)')}
    ${field('height', 'Pituus (cm)')}
    ${field('birthYear', 'Syntymävuosi', 'numeric')}
    ${field('waist', 'Vyötärö (cm), valinnainen')}
    <label for="sex">Sukupuoli (energialaskentaa varten)</label>
    <select id="sex" name="sex"><option value="m">Mies</option><option value="f">Nainen</option></select>
    <p class="muted">Rastita, jos koskee sinua. Näytämme vastaavat varoitukset.</p>
    <label class="check"><input type="checkbox" name="statin"> Käytän kolesterolilääkettä</label>
    <label class="check"><input type="checkbox" name="thyroxine"> Käytän tyroksiinia</label>
    <label class="check"><input type="checkbox" name="ulnar"> Kädessä on oireita kyynärpäästä pikkurilliin</label>
    <label class="check"><input type="checkbox" name="trapbar" checked> Salilla on trap bar</label>
    <p class="msg" role="alert">${esc(message)}</p>
    <button class="primary">Tallenna ja aloita</button>
  </form>`;
}

function submitOnboarding(form) {
  const f = new FormData(form);
  const weight = L.parseNum(f.get('weight'));
  const height = L.parseNum(f.get('height'));
  const birthYear = L.parseNum(f.get('birthYear'));
  const age = new Date().getFullYear() - birthYear;
  if (!(weight >= 40 && weight <= 250 && height >= 130 && height <= 230 && age >= 18 && age <= 90)) {
    form.querySelector('.msg').textContent = 'Tarkista paino, pituus ja syntymävuosi.';
    return;
  }
  state = fresh({
    weight, height, birthYear, waist: L.parseNum(f.get('waist')), sex: f.get('sex'),
    statin: f.has('statin'), thyroxine: f.has('thyroxine'), ulnar: f.has('ulnar'), trapbar: f.has('trapbar'),
  });
  navigator.storage?.persist?.().catch(() => {});
  message = '';
  persist();
  render();
}

/* ---------- Tänään ---------- */
function todayView() {
  const t = targets();
  const next = state.current?.type ?? L.nextWorkout(state.sessions);
  const plan = L.planFor(state.sessions.length);
  const last = state.sessions.at(-1);
  const resting = last && L.daysBetween(last.date, today()) < 2;
  const advice = L.calorieAdvice(state.weights, today(), state.lastAdjust);
  const sinceBackup = L.daysBetween(state.lastBackup ?? state.created, today());
  const dayNo = L.daysBetween(state.created, today());
  return `<h1>Tänään</h1>
  <div class="card">
    <h2>Treeni ${next}</h2>
    <p class="muted">Treeniviikko ${plan.week}${plan.deload ? ' (kevyt viikko)' : ''} · ${plan.sets} sarjaa · noin 45 min</p>
    ${resting && !state.current ? '<p>Edellisestä treenistä on alle 2 päivää. Pidä vähintään yksi lepopäivä välissä.</p>' : ''}
    <button class="primary" data-act="start">${state.current ? 'Jatka treeniä' : `Aloita treeni ${next}`}</button>
  </div>
  <div class="card stats">
    <div class="stat"><b>${t.kcal}</b><span>kcal / päivä (arvio)</span></div>
    <div class="stat"><b>${t.protein} g</b><span>proteiinia</span></div>
  </div>
  ${advice && advice.delta && !(advice.delta < 0 && t.kcal <= 2000) ? `<div class="card warn">
    <p>Paino on ${advice.rate >= 0 ? 'laskenut' : 'noussut'} ${fi(Math.abs(advice.rate) * 100, 2)} % viikossa (tavoite: laskua 0,5–0,7 %). Ehdotus: ${advice.delta > 0 ? '+' : '−'}${Math.abs(advice.delta)} kcal päivässä.</p>
    <div class="row"><button data-act="adjust" data-delta="${advice.delta}">Hyväksy</button><button data-act="adjust" data-delta="0">Ei nyt</button></div></div>` : ''}
  ${sinceBackup >= 14 ? '<div class="card warn"><p>Varmuuskopiosta on yli 2 viikkoa. Vie uusi Asetuksista.</p></div>' : ''}
  <div class="card"><h2>Vinkki</h2><p>${esc(D.TIPS[dayNo % D.TIPS.length] ?? D.TIPS[0])}</p></div>`;
}

/* ---------- Treeni ---------- */
const lastFor = (id) => state.sessions.toReversed().flatMap((s) => s.items).find((i) => i.id === id && i.sets.length);

function makeItem(exercise, plan) {
  const count = exercise.core ? plan.coreSets : plan.sets;
  const last = lastFor(exercise.id);
  const weight = L.suggestWeight(last, plan, exercise.step, count);
  return {
    id: exercise.id, slot: exercise.id, pain: false, skipped: false,
    sets: Array.from({ length: count }, () => ({ kg: weight ?? '', reps: plan.reps[0], done: false })),
  };
}

function startWorkout() {
  if (!state.current) {
    const type = L.nextWorkout(state.sessions);
    const plan = L.planFor(state.sessions.length);
    const list = D.PROGRAM[type].map((e) => (e.trapbar && !state.profile.trapbar ? { ...e.alt, alt: null, base: e.id } : e));
    state.current = {
      type, startedAt: Date.now(), index: 0, restEndsAt: null,
      items: list.map((e) => ({ ...makeItem(e, plan), slot: e.base ?? e.id })),
    };
    persist();
  }
  tab = 'workout';
  render();
}

function workoutView() {
  const c = state.current;
  if (!c) {
    return `<h1>Treeni</h1><div class="card"><p>${esc(D.WARMUP)}</p><button class="primary" data-act="start">Aloita treeni ${L.nextWorkout(state.sessions)}</button></div>${safety()}`;
  }
  const item = c.items[c.index];
  const exercise = EXERCISES[item.id];
  const slot = EXERCISES[item.slot];
  const canSwap = slot.alt && !(slot.trapbar && !state.profile.trapbar);
  const plan = L.planFor(state.sessions.length);
  const reps = plan.reps[0] === plan.reps[1] ? plan.reps[0] : `${plan.reps[0]}–${plan.reps[1]}`;
  const last = lastFor(item.id);
  const rest = exercise.core ? 60 : 105;
  return `<div class="steps">${c.items.map((it, i) => `<button data-act="go" data-i="${i}" class="${it.sets.every((s) => s.done) || it.skipped ? 'on' : ''} ${i === c.index ? 'cur' : ''}" aria-label="Liike ${i + 1}">${i + 1}</button>`).join('')}</div>
  <p class="muted">Treeni ${c.type} · kesto <span id="elapsed"></span></p>
  <h1>${esc(exercise.name)}</h1>
  ${c.index === 0 ? `<p class="muted">${esc(D.WARMUP)}</p>` : ''}
  <div class="card">
    <p class="muted">${item.sets.length} × ${reps} toistoa, jätä ${plan.rir} varastoon${last ? ` · viimeksi ${last.sets.map((s) => `${exercise.bw ? '' : `${fi(s.kg)}×`}${esc(s.reps)}`).join(', ')}` : ''}</p>
    <div class="set head"><span></span><span>${exercise.bw ? '' : esc(exercise.unit ?? 'kg')}</span><span>toistot</span><span></span></div>
    ${item.sets.map((s, i) => `<div class="set"><b>${i + 1}</b>
      ${exercise.bw ? '<span></span>' : `<input inputmode="decimal" aria-label="Paino sarja ${i + 1}" data-set="${i}" data-field="kg" value="${esc(String(s.kg).replace('.', ','))}">`}
      <input inputmode="numeric" aria-label="Toistot sarja ${i + 1}" data-set="${i}" data-field="reps" value="${esc(s.reps)}">
      <button data-act="set" data-i="${i}" data-rest="${rest}" class="${s.done ? 'on' : ''}" aria-pressed="${s.done}" aria-label="Sarja ${i + 1} tehty">✓</button></div>`).join('')}
  </div>
  <div class="card" id="restcard" ${c.restEndsAt ? '' : 'hidden'}>
    <div class="timer" id="rest"></div>
    <div class="row"><button data-act="rest-add">+30 s</button><button data-act="rest-stop">Ohita lepo</button></div>
  </div>
  ${item.pain ? `<div class="card warn"><p>${esc(state.profile.ulnar ? D.SAFETY.ulnar : 'Keskeytä liike, jos se sattuu. Vaihda liike tai ohita se. Jos kipu toistuu, mene lääkärille tai fysioterapeutille.')}</p></div>` : ''}
  <div class="row">
    ${canSwap ? '<button data-act="swap">Vaihda liike</button>' : ''}
    <button data-act="pain" class="${item.pain ? 'on' : ''}" aria-pressed="${item.pain}">Kipu</button>
    <button data-act="skip" class="${item.skipped ? 'on' : ''}" aria-pressed="${item.skipped}">Ohita</button>
  </div>
  <div class="row">
    ${c.index > 0 ? `<button data-act="go" data-i="${c.index - 1}">Edellinen</button>` : ''}
    ${c.index < c.items.length - 1 ? `<button data-act="go" data-i="${c.index + 1}">Seuraava</button>` : ''}
  </div>
  <p class="msg" role="alert">${esc(message)}</p>
  <button class="primary" data-act="finish">Lopeta ja tallenna</button>
  <div class="row"><button class="quiet" data-act="cancel">Hylkää treeni</button></div>
  ${safety()}`;
}

function finishWorkout() {
  const c = state.current;
  const items = c.items.map((i) => ({
    id: i.id, pain: i.pain, skipped: i.skipped,
    sets: i.sets.filter((s) => s.done).map((s) => ({ kg: L.parseNum(s.kg) ?? 0, reps: L.parseNum(s.reps) ?? 0 })),
  }));
  if (!items.some((i) => i.sets.length)) {
    message = 'Yhtään sarjaa ei ole kuitattu. Kuittaa ✓ tai hylkää treeni.';
    return render();
  }
  state.sessions.push({ type: c.type, date: L.isoDate(new Date(c.startedAt)), durationMin: Math.round((Date.now() - c.startedAt) / 60000), items });
  state.current = null;
  message = '';
  tab = 'track';
  persist();
  render();
}

/* ---------- Ruoka ---------- */
function foodView() {
  const t = targets();
  if (state.proteinLog.date !== today()) state.proteinLog = { date: today(), g: 0 };
  const colors = ['#3f9b4f', '#d9774a', '#d8b45a'];
  const foods = [...D.PRESETS, ...state.foods];
  return `<h1>Ruoka</h1>
  <div class="card stats">
    <div class="stat"><b>${t.kcal}</b><span>kcal</span></div><div class="stat"><b>${t.protein} g</b><span>proteiini</span></div>
    <div class="stat"><b>${t.fat} g</b><span>rasva</span></div><div class="stat"><b>${t.carbs} g</b><span>hiilihydraatit</span></div>
  </div>
  <p class="muted">Kuitua vähintään ${t.fiber} g. Tyydyttynyttä rasvaa alle 10 % energiasta. Luvut ovat arvioita.</p>
  <div class="card">
    <h2>Proteiini tänään: ${fi(state.proteinLog.g, 0)} / ${t.protein} g</h2>
    <progress max="${t.protein}" value="${state.proteinLog.g}" style="width:100%;accent-color:var(--accent)"></progress>
    <div class="row"><button data-act="protein" data-g="10">+10 g</button><button data-act="protein" data-g="25">+25 g</button><button data-act="protein" data-g="40">+40 g</button><button data-act="protein" data-g="reset">Nollaa</button></div>
    <label for="food">Ruoka</label>
    <select id="food">${foods.map((f, i) => `<option value="${i}">${esc(f.name)} (${fi(f.per100)} g / 100 g)</option>`).join('')}</select>
    <label for="grams">Määrä (g)</label><input id="grams" inputmode="decimal">
    <div class="row"><button data-act="add-food">Lisää päivään</button></div>
    <details><summary>Lisää oma ruoka pakkauksesta</summary>
      <label for="fname">Nimi</label><input id="fname">
      <label for="fper">Proteiinia g / 100 g</label><input id="fper" inputmode="decimal">
      <div class="row"><button data-act="save-food">Tallenna ruoka</button></div></details>
    <p class="msg" role="alert">${esc(message)}</p>
  </div>
  <div class="card"><h2>Lautasmalli</h2><div class="plate" role="img" aria-label="Puolet kasviksia, neljännes proteiinia, neljännes perunaa tai viljaa"></div>
    ${D.PLATE.map((p, i) => `<p><span class="dot" style="background:${colors[i]}"></span>${p.part} ${esc(p.label)}</p>`).join('')}
    <p class="muted">Lisäksi kasviöljyä.</p></div>
  <div class="card"><h2>Esimerkkipäivä</h2><p class="muted">Valitse joka aterialle yksi. Määrät ovat suuntaa antavia, eikä niitä ole tarkistettu Finelistä.</p>
    ${D.MEALS.map((m) => `<details><summary>${m.name}</summary>${m.options.map((o) => `<p>• ${esc(o)}</p>`).join('')}</details>`).join('')}</div>
  <div class="card"><h2>Paljonko proteiinia?</h2><table>${D.PORTIONS.map(([n, a, g]) => `<tr><td>${esc(n)}<br><span class="muted">${esc(a)}</span></td><td>noin ${g} g</td></tr>`).join('')}</table></div>
  ${state.profile.thyroxine ? `<div class="card warn"><p>${esc(D.SAFETY.thyroxine)}</p></div>` : ''}`;
}

/* ---------- Seuranta ---------- */
function chart(values, label) {
  if (values.length < 2) return '<p class="muted">Käyrä näkyy, kun merkintöjä on vähintään kaksi.</p>';
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map((v, i) => `${(i / (values.length - 1)) * 296 + 2},${max === min ? 50 : 96 - ((v - min) / (max - min)) * 90}`).join(' ');
  return `<svg class="chart" viewBox="0 0 300 100" preserveAspectRatio="none" role="img" aria-label="${esc(label)}"><polyline points="${pts}"/></svg>
  <p class="muted">${fi(values[0])} → ${fi(values.at(-1))} (vaihteluväli ${fi(min)}–${fi(max)})</p>`;
}

const weekStart = (iso) => L.addDays(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));

function streak() {
  const count = {};
  for (const s of state.sessions) count[weekStart(s.date)] = (count[weekStart(s.date)] ?? 0) + 1;
  let week = weekStart(today());
  const thisWeek = count[week] ?? 0;
  let weeks = thisWeek >= 2 ? 1 : 0;
  for (week = L.addDays(week, -7); (count[week] ?? 0) >= 2; week = L.addDays(week, -7)) weeks += 1;
  return { thisWeek, weeks };
}

function trackView() {
  const s = streak();
  const avg = state.weights.map((w) => L.avgWindow(state.weights, w.date, 0, 6).avg);
  const ids = [...new Set(state.sessions.flatMap((x) => x.items.filter((i) => i.sets.some((z) => z.kg > 0)).map((i) => i.id)))].filter((id) => EXERCISES[id]);
  return `<h1>Seuranta</h1>
  <div class="card stats"><div class="stat"><b>${s.thisWeek} / 2</b><span>treeniä tällä viikolla</span></div><div class="stat"><b>${s.weeks}</b><span>täyttä viikkoa putkeen</span></div></div>
  <div class="card"><h2>Paino, 7 pv keskiarvo</h2>${chart(avg, 'Painon kehitys')}
    <p>Viimeisin: <b>${fi(state.weights.at(-1)?.kg)} kg</b></p>
    <label for="w">Tämän aamun paino (kg)</label><input id="w" inputmode="decimal">
    <div class="row"><button data-act="add-weight">Tallenna paino</button></div></div>
  <div class="card"><h2>Vyötärö</h2>${chart(state.waists.map((x) => x.cm), 'Vyötärön kehitys')}
    ${state.waists.length ? `<p>Viimeisin: <b>${fi(state.waists.at(-1).cm)} cm</b></p>` : ''}
    <p class="muted">${esc(D.WAIST_HOWTO)} Mittaa 2 viikon välein.</p>
    <label for="cm">Vyötärö (cm)</label><input id="cm" inputmode="decimal">
    <div class="row"><button data-act="add-waist">Tallenna vyötärö</button></div></div>
  <p class="msg" role="alert">${esc(message)}</p>
  <div class="card"><h2>Voima</h2>${ids.length ? ids.map((id) => `<p><b>${esc(EXERCISES[id].name)}</b></p>${chart(state.sessions.flatMap((x) => x.items.filter((i) => i.id === id && i.sets.length).map((i) => Math.max(...i.sets.map((z) => z.kg)))), EXERCISES[id].name)}`).join('') : '<p class="muted">Tulee näkyviin ensimmäisen treenin jälkeen.</p>'}</div>
  <div class="card"><h2>Treenit</h2>${state.sessions.length ? `<table>${state.sessions.toReversed().slice(0, 10).map((x) => `<tr><td>${esc(x.date)} · treeni ${esc(x.type)}</td><td>${esc(x.durationMin)} min</td></tr>`).join('')}</table>` : '<p class="muted">Ei vielä treenejä.</p>'}</div>`;
}

/* ---------- Asetukset ---------- */
function settingsView() {
  const p = state.profile;
  const check = (key, label) => `<label class="check"><input type="checkbox" data-flag="${key}" ${p[key] ? 'checked' : ''}> ${label}</label>`;
  return `<h1>Asetukset</h1>
  <div class="card"><h2>Profiili ja sali</h2>
    ${check('statin', 'Käytän kolesterolilääkettä')}${check('thyroxine', 'Käytän tyroksiinia')}${check('ulnar', 'Kädessä on oireita')}${check('trapbar', 'Salilla on trap bar')}</div>
  <div class="card"><h2>Varmuuskopio</h2>
    <p class="muted">Viimeksi: ${esc(state.lastBackup ?? 'ei koskaan')}. Tiedosto sisältää terveystietojasi, joten säilytä se itselläsi.</p>
    <div class="row"><button data-act="export">Vie tiedosto</button></div>
    <label for="import">Palauta tiedostosta (korvaa nykyiset tiedot)</label><input type="file" id="import" accept="application/json,.json">
    <p class="msg" role="alert">${esc(message)}</p></div>
  <div class="card"><h2>Asennus iPhoneen</h2><p>Avaa sivu Safarissa → Jaa → Lisää Koti-valikkoon. Käytä sen jälkeen aina kuvaketta.</p></div>
  <div class="card"><h2>Lähteet</h2>${D.SOURCES.map(([n, u]) => `<p><a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a></p>`).join('')}
    <p class="muted">Liikevalinnat, vaihtoliikkeet, ateriaehdotukset ja turvasäännöt ovat tekoälyn laatimia ehdotuksia, eivät lääketieteellinen arvio.</p></div>
  <div class="card"><div class="row"><button class="quiet" data-act="wipe">Poista kaikki tiedot</button></div></div>`;
}

async function exportBackup() {
  state.lastBackup = today();
  const file = new File([JSON.stringify(state)], `treeni-varmuuskopio-${today()}.json`, { type: 'application/json' });
  try {
    if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
      await navigator.share({ files: [file] });
    } else {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(file);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    message = 'Varmuuskopio viety.';
    persist();
  } catch {
    state = await load();
    message = 'Vienti keskeytyi.';
  }
  render();
}

async function importBackup(file) {
  try {
    const data = JSON.parse(await file.text());
    if (!L.validBackup(data)) throw new Error('bad');
    if (!confirm('Korvataanko nykyiset tiedot varmuuskopiolla?')) return;
    state = { ...fresh(data.profile), ...data };
    if (state.current && !(Array.isArray(state.current.items) && state.current.items.every((i) => EXERCISES[i.id]))) state.current = null;
    await save(state);
    message = 'Tiedot palautettu.';
  } catch {
    message = 'Tiedosto ei ole kelvollinen varmuuskopio. Mitään ei muutettu.';
  }
  render();
}

/* ---------- Yhteiset ---------- */
const VIEWS = { today: todayView, workout: workoutView, food: foodView, track: trackView, settings: settingsView };

function render() {
  if (!state) {
    tabs.hidden = true;
    view.innerHTML = onboarding();
    return;
  }
  tabs.hidden = false;
  tabs.innerHTML = TABS.map(([id, name]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}" aria-current="${id === tab ? 'page' : 'false'}">${name}</button>`).join('');
  view.innerHTML = VIEWS[tab]();
  tick();
  syncWakeLock();
}

function tick() {
  const c = state?.current;
  if (!c) return;
  const elapsed = document.getElementById('elapsed');
  if (elapsed) {
    const s = Math.floor((Date.now() - c.startedAt) / 1000);
    elapsed.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  }
  const rest = document.getElementById('rest');
  if (!rest || !c.restEndsAt) return;
  const left = L.remaining(c.restEndsAt, Date.now());
  rest.textContent = left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Seuraava sarja!';
  if (!left && !c.restSignalled) {
    c.restSignalled = true;
    persist();
    beep();
  }
}

function beep() {
  if (!audio || audio.state !== 'running') return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  gain.gain.value = 0.2;
  osc.frequency.value = 880;
  osc.connect(gain).connect(audio.destination);
  osc.start();
  osc.stop(audio.currentTime + 0.4);
}

async function syncWakeLock() {
  const want = state?.current && tab === 'workout' && document.visibilityState === 'visible';
  try {
    if (want && (!wakeLock || wakeLock.released)) wakeLock = await navigator.wakeLock?.request('screen');
    else if (!want && wakeLock) { await wakeLock.release(); wakeLock = null; }
  } catch { wakeLock = null; }
}

const num = (id) => L.parseNum(document.getElementById(id)?.value);

const ACTIONS = {
  start: startWorkout,
  go: (el) => { state.current.index = Number(el.dataset.i); },
  set: (el) => {
    const c = state.current;
    const set = c.items[c.index].sets[Number(el.dataset.i)];
    set.done = !set.done;
    if (set.done) {
      c.restEndsAt = Date.now() + Number(el.dataset.rest) * 1000;
      c.restSignalled = false;
      try { audio ??= new AudioContext(); audio.resume(); } catch { audio = null; }
    }
  },
  'rest-add': () => { const c = state.current; c.restEndsAt = Math.max(Date.now(), c.restEndsAt) + 30000; c.restSignalled = false; },
  'rest-stop': () => { state.current.restEndsAt = null; },
  swap: () => {
    const c = state.current;
    const item = c.items[c.index];
    const slot = EXERCISES[item.slot];
    const next = item.id === slot.id ? slot.alt : slot;
    c.items[c.index] = { ...makeItem(next, L.planFor(state.sessions.length)), slot: item.slot, pain: item.pain };
  },
  pain: () => { const i = state.current.items[state.current.index]; i.pain = !i.pain; },
  skip: () => { const i = state.current.items[state.current.index]; i.skipped = !i.skipped; },
  finish: finishWorkout,
  cancel: () => { if (confirm('Hylätäänkö tämä treeni?')) { state.current = null; tab = 'today'; } },
  adjust: (el) => {
    const delta = Number(el.dataset.delta);
    state.kcalAdjust = targets().kcal + delta - L.targets({ ...state.profile, age: new Date().getFullYear() - state.profile.birthYear }).kcal;
    state.lastAdjust = today();
  },
  protein: (el) => { state.proteinLog.g = el.dataset.g === 'reset' ? 0 : state.proteinLog.g + Number(el.dataset.g); },
  'add-food': () => {
    const food = [...D.PRESETS, ...state.foods][Number(document.getElementById('food').value)];
    const grams = num('grams');
    if (!food || !grams || grams > 3000) { message = 'Anna määrä grammoina.'; return; }
    state.proteinLog.g += Math.round((food.per100 * grams) / 100);
  },
  'save-food': () => {
    const name = document.getElementById('fname').value.trim();
    const per100 = num('fper');
    if (!name || !per100 || per100 > 100) { message = 'Anna nimi ja proteiini (0–100 g).'; return; }
    state.foods.push({ name: name.slice(0, 60), per100 });
  },
  'add-weight': () => {
    const kg = num('w');
    if (!(kg >= 40 && kg <= 250)) { message = 'Anna paino kiloina, esim. 94,6.'; return; }
    state.weights = L.upsertByDate(state.weights, { date: today(), kg });
  },
  'add-waist': () => {
    const cm = num('cm');
    if (!(cm >= 50 && cm <= 200)) { message = 'Anna vyötärö sentteinä.'; return; }
    state.waists = L.upsertByDate(state.waists, { date: today(), cm });
  },
  export: exportBackup,
  wipe: async () => {
    if (!confirm('Poistetaanko kaikki tiedot tästä laitteesta? Tätä ei voi perua.')) return;
    state = null;
    await save(null);
  },
};

const SELF_RENDERING = new Set(['start', 'finish', 'export', 'wipe']);

document.addEventListener('click', async (event) => {
  const el = event.target.closest('button');
  if (!el) return;
  if (el.dataset.tab) {
    tab = el.dataset.tab;
    message = '';
    render();
    scrollTo(0, 0);
    return;
  }
  const act = ACTIONS[el.dataset.act];
  if (!act) return;
  message = '';
  if (SELF_RENDERING.has(el.dataset.act)) {
    await act(el);
    if (el.dataset.act === 'wipe') render();
    if (['start', 'finish'].includes(el.dataset.act)) scrollTo(0, 0);
    return;
  }
  act(el);
  persist();
  render();
  if (el.dataset.act === 'go') scrollTo(0, 0);
});

document.addEventListener('input', (event) => {
  const el = event.target;
  if (!el.dataset.field || !state?.current) return;
  const set = state.current.items[state.current.index].sets[Number(el.dataset.set)];
  set[el.dataset.field] = el.value.trim().replace(',', '.');
  persist();
});

document.addEventListener('change', (event) => {
  const el = event.target;
  if (el.id === 'import' && el.files[0]) importBackup(el.files[0]);
  // Ensimmäinen paino täyttää myös seuraavat tyhjät sarjat.
  if (el.dataset.field === 'kg' && state?.current) {
    const sets = state.current.items[state.current.index].sets;
    sets.forEach((set, i) => {
      if (i <= Number(el.dataset.set) || set.done || set.kg !== '') return;
      set.kg = el.value.trim().replace(',', '.');
      const input = view.querySelector(`input[data-field="kg"][data-set="${i}"]`);
      if (input) input.value = el.value;
    });
    persist();
  }
  if (el.dataset.flag) { state.profile[el.dataset.flag] = el.checked; persist(); }
});

document.addEventListener('submit', (event) => {
  event.preventDefault();
  if (event.target.id === 'onboard') submitOnboarding(event.target);
});

document.addEventListener('visibilitychange', () => { tick(); syncWakeLock(); });
setInterval(tick, 500);

try {
  state = await load();
} catch {
  message = 'Tallennustilaa ei voitu avata. Älä käytä yksityistä selausta.';
}
render();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
