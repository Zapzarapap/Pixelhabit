'use strict';
/* ==========================================================
   Pixel Habits – alles lokal im Browser (localStorage)
   ========================================================== */

const APP_VERSION = '1.4.0'; // muss zu VERSION in sw.js passen
const LS_KEY = 'pixelhabits.v1';
const COLORS = ['#4caf6d', '#3f8fd8', '#e8913a', '#d75f93', '#8a6bd8', '#2fa79c', '#d6ad2b', '#7c8798'];
const DAYS = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const MONTHS = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmtNum = n => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 1 });

/* ---------- Pixel-Icons ---------- */
function pix(rows, cls = 'px') {
  const h = rows.length, w = rows[0].length;
  let r = '';
  rows.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== '.') r += `<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`; }));
  return `<svg class="${cls}" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">${r}</svg>`;
}
const ICON = {
  check: pix(['.......', '......#', '.....##', '#...##.', '##.##..', '.###...', '..#....']),
  miss: pix(['#...#', '.#.#.', '..#..', '.#.#.', '#...#']),
  left: pix(['..#', '.##', '###', '.##', '..#']),
  right: pix(['#..', '##.', '###', '##.', '#..']),
  up: pix(['..#..', '.###.', '#####', '..#..', '..#..']),
  down: pix(['..#..', '..#..', '#####', '.###.', '..#..']),
  edit: pix(['....##', '...#.#', '..#.#.', '.#.#..', '##.#..', '###...']),
  tup: pix(['..#..', '.###.', '#####']),
  tdown: pix(['#####', '.###.', '..#..']),
  tflat: pix(['#####', '#####']),
  pause: pix(['##.##', '##.##', '##.##', '##.##', '##.##']),
  heart: pix(['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....']),
};

/* ---------- Datum ---------- */
const pad = n => String(n).padStart(2, '0');
const key = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parse = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const mondayOf = d => addDays(d, -((d.getDay() + 6) % 7));
const todayKey = () => key(new Date());
const thisMonday = () => key(mondayOf(new Date()));
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 864e5 + 1) / 7);
}
const fmtDay = d => `${d.getDate()}. ${MONTHS[d.getMonth()]}`;
const fmtDate = k => { const d = parse(k); return `${DAYS[(d.getDay() + 6) % 7]}, ${fmtDay(d)} ${d.getFullYear()}`; };
function fmtRange(mon) {
  const sun = addDays(mon, 6);
  return mon.getMonth() === sun.getMonth()
    ? `${mon.getDate()}.–${sun.getDate()}. ${MONTHS[sun.getMonth()]} ${sun.getFullYear()}`
    : `${fmtDay(mon)} – ${fmtDay(sun)} ${sun.getFullYear()}`;
}

/* ---------- Speicher ---------- */
function normalize(d) {
  d = d && typeof d === 'object' ? d : {};
  const okKey = k => /^\d{4}-\d{2}-\d{2}$/.test(k);
  return {
    v: 1,
    habits: (Array.isArray(d.habits) ? d.habits : []).filter(h => h && h.id).map(h => ({
      id: String(h.id), name: String(h.name || 'Habit'),
      target: Math.min(7, Math.max(1, parseInt(h.target, 10) || 7)),
      color: h.color || COLORS[0], created: okKey(h.created) ? h.created : todayKey(),
      pauses: (Array.isArray(h.pauses) ? h.pauses : []).filter(p => p && okKey(p.from))
        .map(p => ({ from: p.from, to: okKey(p.to) ? p.to : null })),
    })),
    done: d.done && typeof d.done === 'object' ? d.done : {},
    counters: (Array.isArray(d.counters) ? d.counters : []).filter(c => c && c.id).map(c => ({
      id: String(c.id), name: String(c.name || 'Zähler'), color: c.color || COLORS[1],
      view: ['today', 'week', 'total'].includes(c.view) ? c.view : 'today',
      created: okKey(c.created) ? c.created : todayKey(),
    })),
    counts: d.counts && typeof d.counts === 'object' ? d.counts : {},
    challenges: (Array.isArray(d.challenges) ? d.challenges : []).filter(c => c && c.id && okKey(c.start)).map(c => ({
      id: String(c.id), name: String(c.name || 'Challenge'), start: c.start,
      days: Math.min(365, Math.max(1, parseInt(c.days, 10) || 7)),
      goals: (Array.isArray(c.goals) ? c.goals : []).filter(g => g && g.id).map(g => ({
        id: String(g.id), name: String(g.name || 'Ziel'), target: Number(g.target) > 0 ? Number(g.target) : 1,
        unit: String(g.unit || ''), habit: g.habit ? String(g.habit) : null,
      })),
    })),
    cvals: d.cvals && typeof d.cvals === 'object' ? d.cvals : {},
    ui: d.ui && typeof d.ui === 'object' ? d.ui : {},
  };
}
function load() {
  try { const raw = localStorage.getItem(LS_KEY); if (raw) return normalize(JSON.parse(raw)); } catch (e) { /* leer starten */ }
  return normalize({});
}
function save() {
  try { localStorage.setItem(LS_KEY, JSON.stringify(S)); }
  catch (e) { toast('Speichern fehlgeschlagen!'); }
}

let S = load();
const ui = {
  page: ['tracker', 'counter', 'challenges', 'stats'].includes(S.ui.page) ? S.ui.page : 'tracker',
  sel: S.ui.sel || 'overview',
  week: thisMonday(),
  span: ['4w', '3m', '1y', 'all'].includes(S.ui.span) ? S.ui.span : '3m',
  centerStrip: true, stripScroll: null, slide: null, swipedAt: 0,
};
function persistUi() { S.ui = { page: ui.page, sel: ui.sel, span: ui.span }; save(); }

/* ---------- Habit-Logik ---------- */
const isDone = (h, k) => !!(S.done[h.id] && S.done[h.id][k]);
const freqLabel = t => t >= 7 ? 'täglich' : `${t}× / Woche`;
const isPaused = (h, k) => (h.pauses || []).some(p => k >= p.from && (!p.to || k <= p.to));
const openPause = h => (h.pauses || []).find(p => !p.to);
const pausedNow = h => isPaused(h, todayKey());
/** Zählt die Woche für Quoten/Übersichten mit? (nicht vor Anlage, nicht komplett pausiert) */
const rated = e => e.state !== 'none' && e.state !== 'paused';
function toggleDone(h, k) {
  const m = S.done[h.id] || (S.done[h.id] = {});
  if (m[k]) delete m[k];
  else { m[k] = 1; if (k < h.created) h.created = k; } // Nachtragen vor Anlage erlaubt
  save();
}

/** Bewertet eine Woche: ok | fail | open | future | paused | none */
function weekEval(h, mon) {
  const today = todayKey();
  const days = Array.from({ length: 7 }, (_, i) => key(addDays(mon, i)));
  const active = days.filter(k => k >= h.created);
  if (!active.length) return { state: 'none', done: 0, target: 0, missing: 0 };
  const live = active.filter(k => !isPaused(h, k));
  const done = days.filter(k => isDone(h, k)).length;
  if (!live.length) return { state: 'paused', done, target: 0, missing: 0 };
  // Angebrochene Wochen (Anlage oder Pause) zählen anteilig, z. B. 4×/Woche bei 3 aktiven Tagen → 2
  const target = Math.min(h.target, Math.ceil(h.target * live.length / 7));
  let state;
  if (done >= target) state = 'ok';
  else if (days[6] < today) state = 'fail';
  else if (days[0] > today) state = 'future';
  else {
    const left = days.filter(k => k >= today && k >= h.created && !isPaused(h, k) && !isDone(h, k)).length;
    state = done + left < target ? 'fail' : 'open'; // nicht mehr schaffbar = verfehlt
  }
  return { state, done, target, missing: Math.max(0, target - done) };
}

function habitStats(h) {
  const ws = [];
  const end = parse(thisMonday());
  for (let m = mondayOf(parse(h.created)); m <= end; m = addDays(m, 7)) ws.push(weekEval(h, m));
  const closed = ws.filter(e => e.state === 'ok' || e.state === 'fail');
  const ok = closed.filter(e => e.state === 'ok').length;
  let cur = 0;
  for (let i = ws.length - 1; i >= 0; i--) {
    if ((i === ws.length - 1 && ws[i].state === 'open') || ws[i].state === 'paused') continue; // Pause unterbricht die Serie nicht
    if (ws[i].state === 'ok') cur++; else break;
  }
  let best = 0, run = 0;
  for (const e of ws) { if (e.state === 'ok') best = Math.max(best, ++run); else if (e.state === 'fail') run = 0; }
  const keys = Object.keys(S.done[h.id] || {});
  const wd = [0, 0, 0, 0, 0, 0, 0];
  keys.forEach(k => wd[(parse(k).getDay() + 6) % 7]++);
  return { rate: closed.length ? ok / closed.length : null, ok, closedN: closed.length, cur, best, total: keys.length, wd };
}

/* ---------- Zähler-Logik ---------- */
const cnt = (c, k) => (S.counts[c.id] && S.counts[c.id][k]) || 0;
function bump(c, d) {
  const m = S.counts[c.id] || (S.counts[c.id] = {});
  const k = todayKey();
  const v = (m[k] || 0) + d;
  if (v <= 0) delete m[k]; else m[k] = v;
  save();
}
function counterTotals(c) {
  const m = S.counts[c.id] || {};
  const today = todayKey(), mon = thisMonday();
  let total = 0, week = 0, max = 0, maxDay = null;
  for (const [k, v] of Object.entries(m)) {
    total += v;
    if (k >= mon && k <= today) week += v;
    if (v > max) { max = v; maxDay = k; }
  }
  return { total, week, today: m[today] || 0, max, maxDay };
}

/* ==========================================================
   Rendering
   ========================================================== */
function render() {
  const strip = $('#strip');
  if (strip) ui.stripScroll = strip.scrollLeft;
  $$('.tab').forEach(b => b.classList.toggle('active', b.dataset.page === ui.page));
  const app = $('#app');
  app.innerHTML = ui.page === 'tracker' ? renderTracker() : ui.page === 'counter' ? renderCounters()
    : ui.page === 'challenges' ? renderChallenges() : renderStats();
  afterRender();
}

function afterRender() {
  const strip = $('#strip');
  if (strip) {
    const sel = $('.wchip.sel', strip);
    if ((ui.centerStrip || ui.stripScroll == null) && sel) strip.scrollLeft = sel.offsetLeft - strip.clientWidth / 2 + sel.offsetWidth / 2;
    else strip.scrollLeft = ui.stripScroll;
    ui.centerStrip = false;
  }
  if (ui.slide) { const g = $('#hgrid'); if (g) g.classList.add(ui.slide); ui.slide = null; }
  $$('.hscroll').forEach(x => { x.scrollLeft = x.scrollWidth; });
}

/* ---------- Seite 1: Tracker ---------- */
function renderTracker() {
  if (!S.habits.length) {
    return `<section class="panel empty"><div class="art">${ICON.heart}</div>
      <h2>Noch keine Habits</h2>
      <p>Leg dein erstes Habit an – täglich oder z. B. 3× pro Woche.</p>
      <div class="row center"><button class="btn primary" data-act="add-habit">+ Erstes Habit</button>
      <button class="btn" data-act="demo">Beispieldaten laden</button></div></section>`;
  }
  const mon = parse(ui.week), today = todayKey(), isCur = ui.week === thisMonday();
  const keys = Array.from({ length: 7 }, (_, i) => key(addDays(mon, i)));
  const evs = S.habits.map(h => weekEval(h, mon));
  const rel = evs.filter(rated);
  const okN = rel.filter(e => e.state === 'ok').length;
  const failN = rel.filter(e => e.state === 'fail').length;
  const pauseN = evs.filter(e => e.state === 'paused').length;
  const pct = rel.length ? Math.round(okN / rel.length * 100) : 0;

  let grid = `<div class="hc corner"><b>${okN}/${rel.length}</b><span>erfüllt</span></div>`;
  grid += keys.map((k, i) => `<div class="hc dayh ${k === today ? 'is-today' : ''}"><span>${DAYS[i]}</span><b>${parse(k).getDate()}</b></div>`).join('');

  S.habits.forEach((h, hi) => {
    const e = evs[hi], st = e.state;
    const badge = st === 'none' ? '–'
      : st === 'paused' ? 'Pause'
      : st === 'ok' ? `${ICON.check} ${e.done}/${e.target}`
      : st === 'fail' ? `${e.done}/${e.target} <em>−${e.missing}</em>`
      : `${e.done}/${e.target}`;
    const pNow = pausedNow(h);
    grid += `<button class="hc hname st-${st} ${pNow ? 'is-paused' : ''}" data-act="edit-habit" data-id="${h.id}" style="--c:${h.color}" title="${esc(h.name)} bearbeiten">
        <span class="nm">${esc(h.name)}</span>
        <span class="meta"><span class="freq">${pNow ? `${ICON.pause} pausiert` : freqLabel(h.target)}</span><span class="badge b-${st}">${badge}</span></span></button>`;
    grid += keys.map(k => {
      const done = isDone(h, k), fut = k > today;
      let cls = '';
      if (done) cls = 'done';
      else if (fut) cls = isPaused(h, k) ? 'future paused' : 'future';
      else if (k < h.created) cls = 'pre';
      else if (isPaused(h, k)) cls = 'paused';
      else if (h.target >= 7 && k < today) cls = 'missed';          // tägliches Habit verpasst
      else if (st === 'fail' && k < today) cls = 'missed-soft';      // Wochenziel verfehlt
      const icon = done ? ICON.check : cls === 'missed' ? ICON.miss : '';
      return `<button class="hc cell ${cls} ${k === today ? 'is-today' : ''}" data-act="toggle" data-id="${h.id}" data-day="${k}"
        style="--c:${h.color}" ${fut ? 'disabled' : ''} aria-pressed="${done}" aria-label="${esc(h.name)}, ${fmtDate(k)}">${icon}</button>`;
    }).join('');
  });

  return `
  <section class="weekbar">
    <button class="btn sq" data-act="prev" aria-label="Vorherige Woche">${ICON.left}</button>
    <div class="weekinfo">
      <div class="kw">KW ${isoWeek(mon)}${isCur ? ' <span class="now">AKTUELL</span>' : ''}</div>
      <div class="range">${fmtRange(mon)}</div>
    </div>
    <button class="btn sq" data-act="next" aria-label="Nächste Woche">${ICON.right}</button>
  </section>
  <div class="strip" id="strip">${renderStrip()}</div>
  <section class="panel">
    <div class="weeksum">
      <div class="meter"><i style="width:${pct}%"></i></div>
      <span>${okN} von ${rel.length} erfüllt${failN ? ` · <b class="miss-t">${failN} verfehlt</b>` : ''}${pauseN ? ` · ${pauseN} pausiert` : ''}</span>
      ${isCur ? '' : '<button class="btn small" data-act="today">Zur aktuellen Woche</button>'}
    </div>
    <div class="hgrid" id="hgrid">${grid}</div>
    <button class="btn add" data-act="add-habit">+ Habit hinzufügen</button>
  </section>
  <div class="legend">
    <span><i class="cell done" style="--c:var(--accent)">${ICON.check}</i>erledigt</span>
    <span><i class="cell missed">${ICON.miss}</i>verpasst (täglich)</span>
    <span><i class="cell missed-soft"></i>Wochenziel verfehlt</span>
    <span><i class="cell paused"></i>pausiert</span>
    <span><i class="cell is-today"></i>heute</span>
  </div>
  <p class="hint">Wischen oder ← → wechselt die Woche · Habit-Namen antippen zum Bearbeiten · vergangene Tage lassen sich nachtragen.</p>`;
}

function renderStrip() {
  const cm = parse(thisMonday());
  let start = addDays(cm, -7 * 25);
  const earliest = S.habits.reduce((a, h) => (h.created < a ? h.created : a), key(start));
  start = mondayOf(parse(earliest));
  if (daysBetween(key(start), key(cm)) > 7 * 156) start = addDays(cm, -7 * 156);
  const end = addDays(cm, 7 * 4);
  let out = '', prevMonth = -1;
  for (let m = start; m <= end; m = addDays(m, 7)) {
    const k = key(m);
    const evs = S.habits.map(h => weekEval(h, m)).filter(e => rated(e) && e.state !== 'future');
    const ok = evs.filter(e => e.state === 'ok').length;
    const fail = evs.some(e => e.state === 'fail');
    const p = evs.length ? ok / evs.length * 100 : 0;
    const mo = addDays(m, 3).getMonth();
    const label = mo !== prevMonth ? MONTHS[mo] : '';
    prevMonth = mo;
    const cls = [k === ui.week && 'sel', k === key(cm) && 'cur', m > cm && 'fut', evs.length && ok === evs.length && 'all', fail && 'hasfail'].filter(Boolean).join(' ');
    out += `<button class="wchip ${cls}" data-act="goto" data-week="${k}" title="KW ${isoWeek(m)} · ${fmtRange(m)}"><em>${label}</em><span>${isoWeek(m)}</span><i><b style="height:${p}%"></b></i></button>`;
  }
  return out;
}

/* ---------- Seite 2: Zähler ---------- */
function renderCounters() {
  const cards = S.counters.map(c => {
    const t = counterTotals(c);
    const v = c.view === 'total' ? t.total : c.view === 'week' ? t.week : t.today;
    const lbl = c.view === 'total' ? 'gesamt' : c.view === 'week' ? 'diese Woche' : 'heute';
    const sub = [c.view !== 'today' && `heute ${t.today}`, c.view !== 'week' && `Woche ${t.week}`, c.view !== 'total' && `gesamt ${t.total}`].filter(Boolean).join(' · ');
    return `<div class="ccard" data-cid="${c.id}" style="--c:${c.color}">
      <button class="cbump" data-act="bump" data-id="${c.id}" aria-label="${esc(c.name)} plus eins">
        <span class="cname">${esc(c.name)}</span><span class="cnum">${fmtNum(v)}</span><span class="clbl">${lbl}</span>
      </button>
      <div class="cfoot"><span class="csub">${sub}</span>
        <span class="cbtns"><button class="btn tiny" data-act="unbump" data-id="${c.id}" aria-label="minus eins">−1</button>
        <button class="btn tiny" data-act="edit-counter" data-id="${c.id}" aria-label="${esc(c.name)} bearbeiten">${ICON.edit}</button></span>
      </div></div>`;
  }).join('');
  const intro = S.counters.length ? '' : `<section class="panel empty"><div class="art">${ICON.heart}</div><h2>Noch keine Zähler</h2>
    <p>Zähler sind für alles, was du einfach nur hochzählen willst – Gläser Wasser, Kaffee, Klimmzug-Sätze …</p></section>`;
  return `${intro}<section class="cgrid">${cards}<button class="addcard" data-act="add-counter"><span>+</span>Zähler hinzufügen</button></section>`;
}

/* ---------- Seite 3: Statistik ---------- */
const SPANS = [['4w', '4 Wo.'], ['3m', '3 Mon.'], ['1y', '12 Mon.'], ['all', 'Gesamt']];
const SPAN_TXT = { '4w': '4 Wochen', '3m': '3 Monate', '1y': '12 Monate', all: 'Gesamt' };
const SPAN_PREV = { '4w': 'den 4 Wochen davor', '3m': 'den 3 Monaten davor', '1y': 'den 12 Monaten davor' };
const minK = (a, b) => (a < b ? a : b), maxK = (a, b) => (a > b ? a : b);

const tile = (v, l, s, tr = '') => `<div class="tile"><div class="tv">${v}${tr}</div><div class="tl">${l}</div>${s ? `<div class="ts">${s}</div>` : ''}</div>`;
const chip = (sel, name, color) => `<button class="chip ${ui.sel === sel ? 'on' : ''}" data-act="sel" data-sel="${sel}" style="--c:${color}"><i></i>${esc(name)}</button>`;

/** Trendpfeil. good: true = hoch ist gut, null = neutral */
function trendTag(diff, txt, good = true) {
  if (diff == null || !Number.isFinite(diff)) return '';
  const dir = Math.abs(diff) < 1e-9 ? 'flat' : diff > 0 ? 'up' : 'down';
  const cls = dir === 'flat' || good == null ? 'neu' : (dir === 'up') === good ? 'good' : 'bad';
  return `<span class="trend ${cls}" data-tip="${esc(`ggü. ${SPAN_PREV[ui.span] || 'davor'}`)}">${ICON['t' + dir]}${txt}</span>`;
}
const sign = n => (n > 0 ? '+' : n < 0 ? '−' : '±');
/** Unterschied zweier Quoten (0–1) in Prozentpunkten */
function trendPts(now, prev, good = true) {
  if (now == null || prev == null) return '';
  const d = Math.round((now - prev) * 100);
  return trendTag(d, `${sign(d)}${Math.abs(d)} Pkt.`, good);
}
/** Relative Veränderung in % */
function trendRel(now, prev, good = true) {
  if (now == null || prev == null || !prev) return '';
  const d = Math.round((now / prev - 1) * 100);
  return trendTag(d, `${sign(d)}${Math.abs(d)} %`, good);
}

function earliestKey() {
  let e = todayKey();
  S.habits.forEach(h => { e = minK(e, h.created); });
  S.counters.forEach(c => { e = minK(e, c.created); });
  S.challenges.forEach(c => { e = minK(e, c.start); });
  return e;
}
/** Gewählter Zeitraum: n Wochen bis inkl. der aktuellen Woche, plus gleich langer Zeitraum davor */
function period() {
  const cm = parse(thisMonday());
  const weeks = ui.span === '4w' ? 4 : ui.span === '3m' ? 13 : ui.span === '1y' ? 52
    : Math.max(4, Math.floor(daysBetween(key(mondayOf(parse(earliestKey()))), key(cm)) / 7) + 1);
  const from = key(addDays(cm, -7 * (weeks - 1)));
  return {
    from, to: todayKey(), weeks, monthly: weeks > 13,
    prevFrom: ui.span === 'all' ? null : key(addDays(parse(from), -7 * weeks)),
    prevTo: key(addDays(parse(from), -1)),
  };
}
/** Balken-Gruppen für den Zeitraum: Tage, Wochen oder Monate */
function buckets(P, daily = false) {
  const out = [], today = todayKey();
  if (daily) {
    for (let d = parse(P.from); key(d) <= today; d = addDays(d, 1)) {
      const k = key(d);
      out.push({ from: k, to: k, label: `${d.getDate()}.${d.getMonth() + 1}.`, tip: fmtDate(k), cur: k === today });
    }
  } else if (!P.monthly) {
    for (let m = parse(P.from); key(m) <= today; m = addDays(m, 7)) {
      const k = key(m);
      out.push({ from: k, to: key(addDays(m, 6)), label: 'KW' + isoWeek(m), tip: `KW ${isoWeek(m)}`, cur: k === thisMonday() });
    }
  } else {
    const f = parse(P.from);
    for (let d = new Date(f.getFullYear(), f.getMonth(), 1); key(d) <= today; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      const e = new Date(d.getFullYear(), d.getMonth() + 1, 0);
      out.push({
        from: maxK(key(d), P.from), to: key(e), cur: key(e) >= today,
        label: MONTHS[d.getMonth()] + (d.getMonth() === 0 ? ` ’${String(d.getFullYear()).slice(2)}` : ''),
        tip: `${MONTHS[d.getMonth()]} ${d.getFullYear()}`,
      });
    }
  }
  return out;
}
/** Montage (Wochenstarts) im Bereich a..b, höchstens bis zur aktuellen Woche */
function mondaysIn(a, b) {
  const out = [], cm = thisMonday();
  for (let m = mondayOf(parse(a)); key(m) <= minK(b, cm); m = addDays(m, 7)) if (key(m) >= a) out.push(key(m));
  return out;
}
/** Anzahl Tage im Bereich a..b, an denen etwas gezählt werden kann (ab from, bis heute) */
function daysIn(a, b, from) {
  const s = maxK(a, from), e = minK(b, todayKey());
  return s > e ? 0 : daysBetween(s, e) + 1;
}
/** Wochen-Auswertung eines Habits im Bereich (Wochen nach ihrem Montag zugeordnet) */
function habitRange(h, a, b) {
  let ok = 0, closed = 0, done = 0, target = 0, open = false;
  for (const m of mondaysIn(a, b)) {
    const e = weekEval(h, parse(m));
    if (!rated(e)) continue;
    if (e.state === 'ok') ok++;
    if (e.state === 'ok' || e.state === 'fail') closed++;
    if (e.state === 'open') open = true;
    done += e.done; target += e.target;
  }
  return { ok, closed, rate: closed ? ok / closed : null, done, target, open };
}
/** Erledigte Tage pro aktivem (nicht pausiertem) Tag im Bereich */
function habitDaily(h, a, b) {
  let act = 0, done = 0;
  const s = maxK(a, h.created), e = minK(b, todayKey());
  for (let d = parse(s); key(d) <= e; d = addDays(d, 1)) {
    const k = key(d);
    if (isDone(h, k)) done++;
    if (!isPaused(h, k)) act++;
  }
  return { done, act, perDay: act ? done / act : null };
}

function renderStats() {
  const chips = [`<button class="chip ${ui.sel === 'overview' ? 'on' : ''}" data-act="sel" data-sel="overview">Übersicht</button>`];
  if (S.habits.length) chips.push('<span class="grp">Habits</span>', ...S.habits.map(h => chip('h:' + h.id, h.name, h.color)));
  if (S.counters.length) chips.push('<span class="grp">Zähler</span>', ...S.counters.map(c => chip('c:' + c.id, c.name, c.color)));
  const chs = S.challenges.slice().sort((a, b) => (a.start > b.start ? -1 : 1));
  if (chs.length) chips.push('<span class="grp">Challenges</span>', ...chs.map(c => chip('ch:' + c.id, c.name, 'var(--accent)')));
  let body = null, spanned = true;
  if (ui.sel.startsWith('h:')) { const h = S.habits.find(x => x.id === ui.sel.slice(2)); if (h) body = statsHabit(h); }
  else if (ui.sel.startsWith('c:')) { const c = S.counters.find(x => x.id === ui.sel.slice(2)); if (c) body = statsCounter(c); }
  else if (ui.sel.startsWith('ch:')) { const c = S.challenges.find(x => x.id === ui.sel.slice(3)); if (c) { body = statsChallenge(c); spanned = false; } }
  if (!body) { ui.sel = 'overview'; body = statsOverview(); chips[0] = chips[0].replace('class="chip "', 'class="chip on"'); }
  const nothing = !S.habits.length && !S.counters.length && !S.challenges.length;
  const spanRow = spanned && !nothing ? `<div class="spanrow"><span class="ts">Zeitraum</span><div class="seg">${SPANS.map(([v, l]) =>
    `<button type="button" data-act="span" data-v="${v}" class="${ui.span === v ? 'on' : ''}">${l}</button>`).join('')}</div>
    ${ui.span !== 'all' ? `<span class="ts">Pfeile: Vergleich mit ${SPAN_PREV[ui.span]}</span>` : ''}</div>` : '';
  return `<section class="selrow">${chips.join('')}</section>${spanRow}${body}`;
}

function niceMax(m) {
  if (m <= 5) return Math.max(1, Math.ceil(m));
  const p = 10 ** Math.floor(Math.log10(m)), f = m / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
const xEvery = n => (n <= 8 ? 1 : n <= 14 ? 2 : Math.ceil(n / 7));

/** Einfaches Balkendiagramm. items: [{label, value, target?, cls?, tip}] */
function barChart({ items, max, color, unit = '' }) {
  const m = max ?? niceMax(Math.max(1, ...items.map(i => Math.max(i.value, i.target || 0))));
  const ticks = Number.isInteger(m / 2) ? [0, m / 2, m] : [0, m];
  const n = items.length, every = xEvery(n);
  const cols = items.map(it => {
    const h = it.value / m * 100;
    const gapCls = it.cls === 'fail' ? 'g-fail' : it.cls === 'open' ? 'g-open' : '';
    const gap = gapCls && it.target > it.value ? (it.target - it.value) / m * 100 : 0;
    return `<div class="col" data-tip="${esc(it.tip)}"><div class="stack">${gap ? `<div class="gap ${gapCls}" style="height:${gap}%"></div>` : ''}<div class="bar ${it.cls || ''}" style="height:${h}%"></div></div></div>`;
  }).join('');
  return `<div class="chart" style="--c:${color}">
    <div class="yax">${ticks.map(t => `<span style="bottom:${t / m * 100}%">${fmtNum(t)}${unit}</span>`).join('')}</div>
    <div class="plot">${ticks.slice(1).map(t => `<i class="gl" style="bottom:${t / m * 100}%"></i>`).join('')}<div class="cols ${n > 30 ? 'dense' : ''}">${cols}</div></div>
    <div class="xax">${items.map((it, i) => `<span>${(n - 1 - i) % every === 0 ? esc(it.label) : ''}</span>`).join('')}</div>
  </div>`;
}

/** Kumulierte Linie (Ist) gegen gleichmäßiges Tempo (Soll) – für Challenge-Ziele */
function lineChart({ days, vals, dayNo, target, color, unit }) {
  const N = days.length;
  const cums = [];
  vals.reduce((s, v, i) => (cums[i] = s + v), 0);
  const done = dayNo ? cums[dayNo - 1] : 0;
  const top = Math.max(target, done) * 1.1 || 1;
  const y = v => (100 - v / top * 100).toFixed(2);
  const ist = ['0,100', ...cums.slice(0, dayNo).map((c, i) => `${i + 1},${y(c)}`)].join(' ');
  const every = xEvery(N);
  const cols = days.map((k, i) => {
    const soll = target * (i + 1) / N;
    const tip = i >= dayNo ? `${fmtDate(k)} · noch offen · Soll ${amt(Math.round(soll * 10) / 10, unit)}`
      : `${fmtDate(k)} · +${amt(vals[i], unit)} · gesamt ${amt(cums[i], unit)} · Soll ${amt(Math.round(soll * 10) / 10, unit)}`;
    return `<div class="col" data-tip="${esc(tip)}"></div>`;
  }).join('');
  return `<div class="chart line" style="--c:${color}">
    <div class="yax"><span style="bottom:0%">0</span><span style="bottom:${target / top * 100}%">${fmtNum(target)}</span></div>
    <div class="plot"><i class="gl goal" style="bottom:${target / top * 100}%"></i>
      <svg class="lsvg" viewBox="0 0 ${N} 100" preserveAspectRatio="none" aria-hidden="true">
        <line x1="0" y1="100" x2="${N}" y2="${y(target)}" class="soll" vector-effect="non-scaling-stroke"/>
        ${dayNo ? `<polygon points="${ist} ${dayNo},100" class="area"/><polyline points="${ist}" class="ist" vector-effect="non-scaling-stroke"/>` : ''}
      </svg>
      ${dayNo ? `<i class="ldot" style="left:${dayNo / N * 100}%;bottom:${done / top * 100}%"></i>` : ''}
      <div class="cols">${cols}</div></div>
    <div class="xax">${days.map((k, i) => { const d = parse(k); return `<span>${(N - 1 - i) % every === 0 ? (N <= 7 ? DAYS[(d.getDay() + 6) % 7] : `${d.getDate()}.${d.getMonth() + 1}.`) : ''}</span>`; }).join('')}</div>
  </div>`;
}

/** Kalender-Heatmap der letzten nWeeks Wochen. cellOf(k) -> {lvl 0-4, cls, tip} */
function heatmap({ nWeeks, color, cellOf, legend }) {
  const cm = parse(thisMonday()), today = todayKey();
  const start = addDays(cm, -7 * (nWeeks - 1));
  let months = '', cells = '', prev = -1;
  for (let w = 0; w < nWeeks; w++) {
    const m = addDays(start, 7 * w), mo = m.getMonth();
    months += `<span>${mo !== prev ? MONTHS[mo] : ''}</span>`;
    prev = mo;
    for (let d = 0; d < 7; d++) {
      const k = key(addDays(m, d));
      if (k > today) { cells += '<i class="hx fut"></i>'; continue; }
      const c = cellOf(k);
      cells += `<i class="hx l${c.lvl} ${c.cls || ''}" data-tip="${esc(c.tip)}"></i>`;
    }
  }
  return `<div class="heat" style="--c:${color}">
    <div class="hdays"><span></span><span>Mo</span><span></span><span>Mi</span><span></span><span>Fr</span><span></span><span>So</span></div>
    <div class="hscroll"><div class="hmonths">${months}</div><div class="hcells">${cells}</div></div></div>
    ${legend ? `<div class="hlegend" style="--c:${color}"><span>${legend[0]}</span><i class="hx l0"></i><i class="hx l1"></i><i class="hx l2"></i><i class="hx l3"></i><i class="hx l4"></i><span>${legend[1]}</span></div>` : ''}`;
}

function challengeSummary(c) {
  const today = todayKey(), end = chEnd(c), N = c.days;
  const started = c.start <= today, over = end < today;
  const dayNo = over ? N : started ? daysBetween(c.start, today) + 1 : 0;
  let sum = 0, reached = 0;
  c.goals.forEach(g => { const d = goalDone(c, g); sum += Math.min(1, d / g.target); if (d >= g.target) reached++; });
  return { N, dayNo, started, over, end, reached, pct: c.goals.length ? Math.round(sum / c.goals.length * 100) : 0 };
}

function statsOverview() {
  if (!S.habits.length && !S.counters.length && !S.challenges.length) {
    return `<section class="panel empty"><div class="art">${ICON.heart}</div><h2>Noch nichts auszuwerten</h2>
      <p>Leg Habits, Zähler oder Challenges an – hier erscheinen dann deine Statistiken.</p></section>`;
  }
  const P = period(), cm = parse(thisMonday()), today = todayKey();
  let html = '';
  if (S.habits.length) {
    const agg = (a, b) => S.habits.reduce((s, h) => {
      const r = habitRange(h, a, b), d = habitDaily(h, a, b);
      s.ok += r.ok; s.closed += r.closed; s.done += d.done; s.act += d.act; return s;
    }, { ok: 0, closed: 0, done: 0, act: 0 });
    const cur = agg(P.from, P.to), prev = P.prevFrom ? agg(P.prevFrom, P.prevTo) : null;
    const rate = cur.closed ? cur.ok / cur.closed : null, prate = prev && prev.closed ? prev.ok / prev.closed : null;
    const items = buckets(P).map(bk => {
      let ok = 0, n = 0;
      for (const h of S.habits) for (const m of mondaysIn(bk.from, bk.to)) {
        const e = weekEval(h, parse(m));
        if (rated(e)) { n++; if (e.state === 'ok') ok++; }
      }
      const pct = n ? Math.round(ok / n * 100) : 0;
      return { label: bk.label, value: pct, cls: bk.cur ? 'cur' : '', tip: `${bk.tip}: ${ok} von ${n} ${P.monthly ? 'Habit-Wochen' : 'Habits'} erfüllt (${pct} %)${bk.cur ? ' · läuft noch' : ''}` };
    });
    const nowEv = S.habits.map(h => weekEval(h, cm)).filter(rated);
    const stats = S.habits.map(h => ({ h, st: habitStats(h), r: habitRange(h, P.from, P.to), pr: P.prevFrom ? habitRange(h, P.prevFrom, P.prevTo) : null }));
    const best = stats.reduce((a, b) => (b.st.cur > a.st.cur ? b : a), stats[0]);
    const heat = heatmap({
      nWeeks: 52, color: 'var(--accent)', legend: ['wenig', 'alles'], cellOf: k => {
        const act = S.habits.filter(h => h.created <= k && !isPaused(h, k));
        const d = act.filter(h => isDone(h, k)).length, n = act.length;
        return {
          lvl: !n || !d ? 0 : d === n ? 4 : Math.min(3, Math.ceil(d / n * 3)), cls: n ? '' : 'pre',
          tip: n ? `${fmtDate(k)} · ${d} von ${n} Habits erledigt` : `${fmtDate(k)} · keine Habits`,
        };
      },
    });
    html += `<div class="tiles">
      ${tile(rate == null ? '–' : Math.round(rate * 100) + ' %', 'Erfüllungsquote', `${cur.ok} von ${cur.closed} Habit-Wochen`, trendPts(rate, prate))}
      ${tile(cur.done, 'Erledigt', cur.act ? `im Schnitt ${fmtNum(cur.done / cur.act * 7)} pro Habit & Woche` : '', trendRel(cur.act ? cur.done / cur.act : null, prev && prev.act ? prev.done / prev.act : null))}
      ${tile(`${nowEv.filter(e => e.state === 'ok').length}/${nowEv.length}`, 'Diese Woche', 'Habits erfüllt')}
      ${tile(best.st.cur, 'Beste Serie', best.st.cur ? esc(best.h.name) : 'Wochen am Stück')}
    </div>
    <section class="panel"><div class="card-h"><h3>Anteil erfüllter Habits pro ${P.monthly ? 'Monat' : 'Woche'}</h3><span class="ts">${SPAN_TXT[ui.span]}</span></div>
      ${barChart({ items, max: 100, color: 'var(--accent)', unit: ' %' })}</section>
    <section class="panel"><div class="card-h"><h3>Jahresübersicht</h3><span class="ts">Anteil erledigter Habits pro Tag</span></div>${heat}</section>
    <section class="panel"><div class="card-h"><h3>Habits</h3><span class="ts">Zeile antippen für Details</span></div>
      <div class="tblwrap"><table class="tbl"><thead><tr><th>Habit</th><th>Ziel</th><th class="num">Quote</th><th>Trend</th><th class="num">Serie</th><th>Letzte 8 Wochen</th></tr></thead><tbody>
      ${stats.map(({ h, st, r, pr }) => {
        const mini = Array.from({ length: 8 }, (_, i) => `<i class="${weekEval(h, addDays(cm, -7 * (7 - i))).state}"></i>`).join('');
        return `<tr data-act="sel" data-sel="h:${h.id}"><td><span class="namecell" style="--c:${h.color}"><i></i>${esc(h.name)}</span></td>
          <td>${pausedNow(h) ? `${ICON.pause} pausiert` : freqLabel(h.target)}</td><td class="num">${r.rate == null ? '–' : Math.round(r.rate * 100) + ' %'}</td>
          <td>${trendPts(r.rate, pr && pr.rate)}</td><td class="num">${st.cur}</td><td><span class="mini">${mini}</span></td></tr>`;
      }).join('')}</tbody></table></div></section>`;
  }
  if (S.counters.length) {
    html += `<section class="panel"><div class="card-h"><h3>Zähler</h3><span class="ts">${SPAN_TXT[ui.span]}</span></div>
      <div class="tblwrap"><table class="tbl"><thead><tr><th>Zähler</th><th class="num">Heute</th><th class="num">pro Tag</th><th>Trend</th><th class="num">Summe</th></tr></thead><tbody>
      ${S.counters.map(c => {
        const s = counterSum(c, P.from, P.to), dn = daysIn(P.from, P.to, c.created);
        const ps = P.prevFrom ? counterSum(c, P.prevFrom, P.prevTo) : 0, pd = P.prevFrom ? daysIn(P.prevFrom, P.prevTo, c.created) : 0;
        return `<tr data-act="sel" data-sel="c:${c.id}"><td><span class="namecell" style="--c:${c.color}"><i></i>${esc(c.name)}</span></td>
        <td class="num">${fmtNum(cnt(c, today))}</td><td class="num">${dn ? fmtNum(s / dn) : '–'}</td>
        <td>${trendRel(dn ? s / dn : null, pd ? ps / pd : null, null)}</td><td class="num">${fmtNum(s)}</td></tr>`;
      }).join('')}
      </tbody></table></div></section>`;
  }
  if (S.challenges.length) {
    const chs = S.challenges.slice().sort((a, b) => (a.start > b.start ? -1 : 1));
    html += `<section class="panel"><div class="card-h"><h3>Challenges</h3><span class="ts">Zeile antippen für Details</span></div>
      <div class="tblwrap"><table class="tbl"><thead><tr><th>Challenge</th><th>Zeitraum</th><th>Stand</th><th class="num">Ziele</th><th class="num">Fortschritt</th></tr></thead><tbody>
      ${chs.map(c => {
        const s = challengeSummary(c);
        const st = s.over ? (s.reached === c.goals.length ? `<b class="ok-t">${ICON.check} geschafft</b>` : 'beendet') : s.started ? `Tag ${s.dayNo}/${s.N}` : 'geplant';
        return `<tr data-act="sel" data-sel="ch:${c.id}"><td><span class="namecell" style="--c:var(--accent)"><i></i>${esc(c.name)}</span></td>
          <td>${fmtDay(parse(c.start))} – ${fmtDay(parse(s.end))}</td><td>${st}</td>
          <td class="num">${s.reached}/${c.goals.length}</td><td class="num">${s.pct} %</td></tr>`;
      }).join('')}</tbody></table></div></section>`;
  }
  return html;
}

function statsHabit(h) {
  const st = habitStats(h), P = period(), today = todayKey();
  const r = habitRange(h, P.from, P.to), pr = P.prevFrom ? habitRange(h, P.prevFrom, P.prevTo) : null;
  const d = habitDaily(h, P.from, P.to), pd = P.prevFrom ? habitDaily(h, P.prevFrom, P.prevTo) : null;
  const txt = { ok: 'erfüllt', fail: 'verfehlt', open: 'läuft noch', none: 'noch nicht angelegt', future: '', paused: 'pausiert' };
  const items = buckets(P).map(bk => {
    if (!P.monthly) {
      const ev = weekEval(h, parse(bk.from));
      return {
        label: bk.label, value: ev.done, target: ev.target, cls: ev.state,
        tip: ev.state === 'none' || ev.state === 'paused' ? `${bk.tip} · ${txt[ev.state]}` : `${bk.tip} · ${ev.done}/${ev.target} · ${txt[ev.state]}${ev.state === 'fail' ? ` (−${ev.missing})` : ''}`,
      };
    }
    const m = habitRange(h, bk.from, bk.to);
    const cls = !m.target ? '' : m.done >= m.target ? 'ok' : m.open ? 'open' : 'fail';
    return {
      label: bk.label, value: m.done, target: m.target, cls,
      tip: m.target ? `${bk.tip} · ${m.done}× erledigt · Ziel ${m.target}× · ${m.ok} von ${m.closed} Wochen erfüllt` : `${bk.tip} · –`,
    };
  });
  const wd = [0, 0, 0, 0, 0, 0, 0];
  Object.keys(S.done[h.id] || {}).filter(k => k >= P.from && k <= P.to).forEach(k => wd[(parse(k).getDay() + 6) % 7]++);
  const wdItems = wd.map((v, i) => ({ label: DAYS[i], value: v, tip: `${DAYS[i]}: ${v}× erledigt` }));
  const heat = heatmap({
    nWeeks: 52, color: h.color, cellOf: k => {
      const dn = isDone(h, k), p = isPaused(h, k), miss = !dn && !p && h.target >= 7 && k < today && k >= h.created;
      return {
        lvl: dn ? 4 : 0, cls: miss ? 'miss' : k < h.created ? 'pre' : p && !dn ? 'paused' : '',
        tip: `${fmtDate(k)} · ${dn ? 'erledigt' : miss ? 'verpasst' : p ? 'pausiert' : '–'}`,
      };
    },
  });
  return `<div class="tiles">
      ${tile(r.rate == null ? '–' : Math.round(r.rate * 100) + ' %', 'Erfüllungsquote', `${r.ok} von ${r.closed} Wochen`, trendPts(r.rate, pr && pr.rate))}
      ${tile(d.done, 'Erledigt', pausedNow(h) ? 'aktuell pausiert' : 'Ziel: ' + freqLabel(h.target), trendRel(d.perDay, pd && pd.perDay))}
      ${tile(st.cur, 'Aktuelle Serie', st.cur === 1 ? 'Woche erfüllt' : 'Wochen in Folge erfüllt')}
      ${tile(st.best, 'Rekord-Serie', 'Wochen am Stück')}
    </div>
    <section class="panel"><div class="card-h"><h3>Verlauf pro ${P.monthly ? 'Monat' : 'Woche'}</h3><span class="ts">${SPAN_TXT[ui.span]}</span></div>
      ${barChart({ items, max: P.monthly ? undefined : 7, color: h.color })}
      <div class="clegend"><span><i class="lb" style="background:${h.color}"></i>erledigt</span><span><i class="lb g-fail"></i>fehlt zum Ziel</span><span><i class="lb g-open"></i>noch offen</span></div>
    </section>
    <section class="panel"><div class="card-h"><h3>Kalender</h3><span class="ts">letzte 12 Monate</span></div>${heat}</section>
    <section class="panel"><div class="card-h"><h3>Nach Wochentag</h3><span class="ts">wie oft erledigt · ${SPAN_TXT[ui.span]}</span></div>${barChart({ items: wdItems, color: h.color })}</section>`;
}

function counterSum(c, a, b) {
  return Object.entries(S.counts[c.id] || {}).reduce((s, [k, v]) => (k >= a && k <= b ? s + v : s), 0);
}

function statsCounter(c) {
  const t = counterTotals(c), today = todayKey(), m = S.counts[c.id] || {}, P = period();
  const sum = counterSum(c, P.from, P.to), dn = daysIn(P.from, P.to, c.created);
  const psum = P.prevFrom ? counterSum(c, P.prevFrom, P.prevTo) : 0, pdn = P.prevFrom ? daysIn(P.prevFrom, P.prevTo, c.created) : 0;
  const avg = dn ? sum / dn : null, pavg = pdn ? psum / pdn : null;
  const daily = P.weeks <= 4;
  const items = buckets(P, daily).map(bk => {
    const v = counterSum(c, bk.from, bk.to);
    return { label: bk.label, value: v, cls: bk.cur ? 'cur' : '', tip: `${bk.tip}: ${fmtNum(v)}${bk.cur && !daily ? ' · läuft noch' : ''}` };
  });
  const wsum = [0, 0, 0, 0, 0, 0, 0], wcnt = [0, 0, 0, 0, 0, 0, 0];
  for (let d = parse(maxK(P.from, c.created)); key(d) <= today; d = addDays(d, 1)) { const i = (d.getDay() + 6) % 7; wcnt[i]++; wsum[i] += m[key(d)] || 0; }
  const wd = wsum.map((s, i) => { const a = wcnt[i] ? Math.round(s / wcnt[i] * 10) / 10 : 0; return { label: DAYS[i], value: a, tip: `${DAYS[i]}: im Schnitt ${fmtNum(a)} (${wcnt[i]} Tage)` }; });
  const max = Math.max(1, ...Object.values(m));
  const heat = heatmap({
    nWeeks: 52, color: c.color, legend: ['0', fmtNum(max)], cellOf: k => {
      const v = m[k] || 0;
      return { lvl: v ? Math.min(4, Math.ceil(v / max * 4)) : 0, cls: k < c.created ? 'pre' : '', tip: `${fmtDate(k)}: ${fmtNum(v)}` };
    },
  });
  return `<div class="tiles">
      ${tile(fmtNum(t.today), 'Heute')}
      ${tile(fmtNum(sum), 'Summe', SPAN_TXT[ui.span], trendRel(avg, pavg, null))}
      ${tile(avg == null ? '–' : fmtNum(avg), 'Pro Tag', `über ${dn} Tage`, trendRel(avg, pavg, null))}
      ${tile(fmtNum(t.max), 'Rekord-Tag', t.maxDay ? fmtDate(t.maxDay) : '–')}
    </div>
    <section class="panel"><div class="card-h"><h3>Verlauf pro ${daily ? 'Tag' : P.monthly ? 'Monat' : 'Woche'}</h3><span class="ts">${SPAN_TXT[ui.span]}</span></div>
      ${barChart({ items, color: c.color })}</section>
    <section class="panel"><div class="card-h"><h3>Kalender</h3><span class="ts">letzte 12 Monate</span></div>${heat}</section>
    <section class="panel"><div class="card-h"><h3>Nach Wochentag</h3><span class="ts">Durchschnitt pro Tag · ${SPAN_TXT[ui.span]}</span></div>${barChart({ items: wd, color: c.color })}</section>`;
}

function statsChallenge(c) {
  const s = challengeSummary(c), N = c.days;
  const days = Array.from({ length: N }, (_, i) => key(addDays(parse(c.start), i)));
  const manual = c.goals.filter(g => !linkedHabit(g));
  const entryDays = s.dayNo ? days.slice(0, s.dayNo).filter(k => manual.some(g => (S.cvals[g.id] || {})[k] > 0)).length : 0;
  const panels = c.goals.map((g, i) => {
    const h = linkedHabit(g), col = goalColor(g, i);
    const vals = days.map(k => (h ? (isDone(h, k) ? 1 : 0) : (S.cvals[g.id] || {})[k] || 0));
    const done = goalDone(c, g), t = g.target;
    const soll = t * s.dayNo / N, diff = Math.round((done - soll) * 10) / 10;
    const st = done >= t ? `<span class="ok-t">${ICON.check} geschafft</span>`
      : s.over ? `<span class="miss-t">${amt(Math.round((t - done) * 10) / 10, g.unit)} gefehlt</span>`
      : !s.started ? 'noch nicht gestartet'
      : diff >= 0 ? `<span class="ok-t">${sign(diff)}${amt(Math.abs(diff), g.unit)} vor dem Soll</span>`
      : `<span class="miss-t">${amt(Math.abs(diff), g.unit)} hinter dem Soll</span>`;
    const best = vals.slice(0, s.dayNo).reduce((a, v, j) => (v > a.v ? { v, j } : a), { v: 0, j: -1 });
    return `<section class="panel"><div class="card-h"><h3><span class="namecell" style="--c:${col}"><i></i>${esc(g.name)}</span></h3>
        <span class="gval"><b>${fmtNum(done)}</b> / ${amt(t, g.unit)}</span></div>
      ${lineChart({ days, vals, dayNo: s.dayNo, target: t, color: col, unit: g.unit })}
      <div class="gsub"><span>${st}</span><span>${best.j >= 0 && !h ? `bester Tag: ${amt(best.v, g.unit)} (${DAYS[(parse(days[best.j]).getDay() + 6) % 7]})` : h ? 'aus dem Tracker' : ''}</span></div>
    </section>`;
  }).join('');
  const timeTxt = s.over ? 'beendet' : s.started ? `Tag ${s.dayNo} von ${N}` : `startet ${fmtDay(parse(c.start))}`;
  return `<div class="tiles">
      ${tile(s.pct + ' %', 'Fortschritt', 'Schnitt aller Ziele')}
      ${tile(`${s.reached}/${c.goals.length}`, 'Ziele erreicht', s.over ? 'Endstand' : 'bisher')}
      ${tile(s.over ? N : s.started ? N - s.dayNo + 1 : N, s.over ? 'Tage lang' : s.started ? 'Tage übrig' : 'Tage', s.started && !s.over ? `inkl. heute · ${timeTxt}` : timeTxt)}
      ${manual.length ? tile(`${entryDays}/${s.dayNo}`, 'Tage eingetragen', 'mit mind. einem Wert') : ''}
    </div>
    <p class="hint chhint">Linie = deine Summe über die Zeit · gestrichelt = gleichmäßiges Tempo bis zum Ziel</p>
    <div class="two">${panels}</div>`;
}

/* ---------- Seite: Challenges ---------- */
const chEnd = c => key(addDays(parse(c.start), c.days - 1));
const linkedHabit = g => (g.habit && S.habits.find(x => x.id === g.habit)) || null;
const goalColor = (g, i) => { const h = linkedHabit(g); return h ? h.color : COLORS[i % COLORS.length]; };
const amt = (v, u) => `${fmtNum(v)}${u ? ' ' + esc(fmtNum(v) === '1' && u === 'Tage' ? 'Tag' : u) : ''}`;

/** "3,5" · "1:30" · "70.000" · "2 h" → Zahl (leer = 0, ungültig = NaN) */
function parseAmount(s) {
  s = String(s ?? '').replace(/\s/g, '').replace(/h$/i, '');
  if (!s) return 0;
  const m = /^(\d+):(\d{1,2})$/.exec(s);
  let v;
  if (m) v = +m[1] + +m[2] / 60;
  else if (/^\d{1,3}(\.\d{3})+$/.test(s)) v = Number(s.replace(/\./g, ''));
  else v = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s);
  return Math.round(v * 100) / 100;
}

function goalDone(c, g) {
  const end = chEnd(c), h = linkedHabit(g);
  if (h) return Object.keys(S.done[h.id] || {}).filter(k => k >= c.start && k <= end).length;
  return Object.entries(S.cvals[g.id] || {}).reduce((s, [k, v]) => (k >= c.start && k <= end ? s + v : s), 0);
}

function renderChallenges() {
  if (!S.challenges.length) {
    return `<section class="panel empty"><div class="art">${ICON.heart}</div><h2>Noch keine Challenges</h2>
      <p>Eine Challenge hat einen festen Zeitraum und Ziele für die ganze Zeit – z. B. 7 Tage, 14 h Uni, 70.000 Schritte.
      Du trägst am Tagesende ein, was du geschafft hast, und siehst, ob du im Plan bist.</p>
      <div class="row center"><button class="btn primary" data-act="add-challenge">+ Erste Challenge</button></div></section>`;
  }
  const today = todayKey();
  const act = S.challenges.filter(c => chEnd(c) >= today).sort((a, b) => (a.start < b.start ? -1 : 1));
  const past = S.challenges.filter(c => chEnd(c) < today).sort((a, b) => (a.start > b.start ? -1 : 1));
  return `${act.map(challengeCard).join('')}
    <button class="btn add chadd" data-act="add-challenge">+ Challenge erstellen</button>
    <p class="hint">Gefüllter Balken = geschafft · Schraffur und Strich = wo du bei gleichmäßigem Tempo heute Abend sein müsstest.</p>
    ${past.length ? `<h3 class="sec">Abgeschlossen</h3>${past.map(challengeCard).join('')}` : ''}`;
}

function challengeCard(c) {
  const today = todayKey(), end = chEnd(c), N = c.days;
  const started = c.start <= today, over = end < today, live = started && !over;
  const dayNo = over ? N : started ? daysBetween(c.start, today) + 1 : 0;
  const tfrac = over ? 1 : started ? Math.min(1, (Date.now() - parse(c.start)) / (N * 864e5)) : 0;
  const remDays = over ? 0 : started ? N - dayNo + 1 : N;
  let sumPct = 0, reached = 0;
  const rows = c.goals.map((g, i) => {
    const done = goalDone(c, g), t = g.target, p = Math.min(1, done / t);
    sumPct += p;
    if (done >= t) reached++;
    const sollT = t * dayNo / N, sollY = t * Math.max(0, dayNo - 1) / N, rest = Math.max(0, t - done);
    let st, cls = '';
    if (done >= t) { st = `${ICON.check} geschafft`; cls = 'ok'; }
    else if (over) { st = `${amt(rest, g.unit)} gefehlt`; cls = 'fail'; }
    else if (!started) st = `≈ ${amt(t / N, g.unit)} pro Tag`;
    else if (done >= sollT) { st = `im Plan${done - sollT >= 0.05 ? ` (+${amt(done - sollT, g.unit)})` : ''}`; cls = 'ok'; }
    else if (done >= sollY - 1e-9) st = `heute noch ${amt(sollT - done, g.unit)} für den Plan`;
    else { st = `${amt(sollY - done, g.unit)} hinterher`; cls = 'fail'; }
    const perDay = live && rest > 0 ? `noch ${amt(rest / remDays, g.unit)} / Tag` : '';
    const sp = Math.min(100, sollT / t * 100);
    return `<div class="goal" style="--c:${goalColor(g, i)}">
      <div class="gtop"><span class="gname"><i></i><span>${esc(g.name)}</span>${linkedHabit(g) ? '<small class="gsrc">Habit</small>' : ''}</span>
        <span class="gval"><b>${fmtNum(done)}</b> / ${amt(t, g.unit)}</span></div>
      <div class="gbar" data-tip="${esc(`Geschafft ${fmtNum(done)} · Soll bis heute Abend ${fmtNum(Math.round(sollT * 10) / 10)}`)}">
        ${live ? `<i class="soll" style="width:${sp}%"></i>` : ''}<b style="width:${p * 100}%"></b>${live ? `<em style="left:${sp}%"></em>` : ''}
      </div>
      <div class="gsub"><span class="${cls}">${st}</span><span>${perDay}</span></div></div>`;
  }).join('');
  const pct = c.goals.length ? Math.round(sumPct / c.goals.length * 100) : 0;
  const inD = started ? 0 : daysBetween(today, c.start);
  const tlabel = over ? `beendet · ${reached} von ${c.goals.length} Zielen erreicht`
    : !started ? `startet ${inD === 1 ? 'morgen' : `in ${inD} Tagen`}`
    : `Tag ${dayNo} von ${N} · ${remDays === 1 ? 'letzter Tag' : `noch ${remDays} Tage inkl. heute`}`;
  const canEnter = started && c.goals.some(g => !linkedHabit(g));
  return `<section class="panel chcard ${over ? 'over' : ''}">
    <div class="chhead"><div class="chtitle"><h2>${esc(c.name)}</h2>
      <div class="range">${fmtDay(parse(c.start))} – ${fmtDay(parse(end))} ${parse(end).getFullYear()}</div></div>
      <div class="chpct">${pct}<small>%</small></div></div>
    <div class="tline"><span>Zeit</span><span>${tlabel}</span></div>
    <div class="tbar"><b style="width:${tfrac * 100}%"></b></div>
    ${rows}
    <div class="chactions">
      ${canEnter ? `<button class="btn primary" data-act="entry" data-id="${c.id}">+ Tag eintragen</button>` : ''}
      <button class="btn" data-act="edit-challenge" data-id="${c.id}">${ICON.edit} Bearbeiten</button>
    </div></section>`;
}

/* ==========================================================
   Modals
   ========================================================== */
const modal = $('#modal');
function openModal(html, onClick, onSubmit) {
  modal.innerHTML = `<form class="mbody" method="dialog" novalidate>${html}</form>`;
  const f = $('form', modal);
  f.addEventListener('click', e => {
    const b = e.target.closest('[data-m]');
    if (!b) return;
    if (b.dataset.m === 'cancel') { closeModal(); return; }
    onClick && onClick(b.dataset.m, b, f);
  });
  f.addEventListener('submit', e => { e.preventDefault(); if (onSubmit && onSubmit(f) !== false) closeModal(); });
  if (!modal.open) modal.showModal();
  const inp = $('input[type=text]', f);
  if (inp && matchMedia('(pointer:fine)').matches) setTimeout(() => inp.focus(), 30);
}
function closeModal() { if (modal.open) modal.close(); }
modal.addEventListener('click', e => { if (e.target === modal) closeModal(); });

function askConfirm(msg, okLabel, cb) {
  openModal(`<h2>Sicher?</h2><p>${msg}</p>
    <div class="mfoot"><button type="button" class="btn" data-m="cancel">Abbrechen</button><button type="button" class="btn danger" data-m="ok">${okLabel}</button></div>`,
    m => { if (m === 'ok') { closeModal(); cb(); } });
}

const swatches = sel => `<div class="swatches">${COLORS.map(c => `<button type="button" data-m="col" data-v="${c}" class="sw ${c === sel ? 'on' : ''}" style="--c:${c}" aria-label="Farbe ${c}"></button>`).join('')}</div>`;
function selectIn(f, m, b) { $$(`[data-m="${m}"]`, f).forEach(x => x.classList.toggle('on', x === b)); }
function move(arr, item, dir) {
  const i = arr.indexOf(item), j = i + dir;
  if (i < 0 || j < 0 || j >= arr.length) return;
  [arr[i], arr[j]] = [arr[j], arr[i]];
}
const editRow = `<div class="mrow"><button type="button" class="btn small" data-m="up">${ICON.up} Hoch</button>
  <button type="button" class="btn small" data-m="down">${ICON.down} Runter</button>
  <button type="button" class="btn small danger" data-m="del">Löschen</button></div>`;
function pauseBox(h) {
  const p = openPause(h);
  if (p) {
    const planned = p.from > todayKey();
    return `<div class="pausebox on"><span class="pz">${ICON.pause}</span>
      <span class="ptxt"><b>${planned ? 'Pause geplant' : 'Pausiert'}</b><br>${planned ? 'ab' : 'seit'} ${fmtDate(p.from)}</span>
      <button type="button" class="btn small primary" data-m="resume">${planned ? 'Abbrechen' : 'Fortsetzen'}</button></div>`;
  }
  return `<div class="pausebox"><label class="fl"><span>Pausieren ab</span><input type="date" name="pfrom" value="${todayKey()}"></label>
      <button type="button" class="btn small" data-m="pause">${ICON.pause} Pausieren</button></div>
    <p class="hint">Z. B. bei Verletzung oder Krankheit: Pausierte Tage zählen nicht als verpasst, und deine Serie bleibt erhalten.</p>`;
}
const footer = `<div class="mfoot"><button type="button" class="btn" data-m="cancel">Abbrechen</button><button type="submit" class="btn primary">Speichern</button></div>`;

function habitModal(h) {
  const isNew = !h;
  const d = h ? { ...h } : { name: '', target: 7, color: COLORS[S.habits.length % COLORS.length] };
  openModal(`<h2>${isNew ? 'Neues Habit' : 'Habit bearbeiten'}</h2>
    <label class="fl"><span>Name</span><input type="text" name="hname" maxlength="40" placeholder="z. B. Sport, Lesen, Meditation" value="${esc(d.name)}" autocomplete="off"></label>
    <div class="fl"><span>Wie oft pro Woche?</span><div class="seg">${[1, 2, 3, 4, 5, 6, 7].map(n => `<button type="button" data-m="t" data-v="${n}" class="${n === d.target ? 'on' : ''}">${n === 7 ? 'Täglich' : n + '×'}</button>`).join('')}</div></div>
    <div class="fl"><span>Farbe</span>${swatches(d.color)}</div>
    ${isNew ? '' : pauseBox(h) + editRow + '<p class="hint">Änderst du die Häufigkeit, werden auch vergangene Wochen mit dem neuen Ziel ausgewertet.</p>'}
    ${footer}`,
    (m, b, f) => {
      if (m === 'pause') {
        const from = f.elements.pfrom.value || todayKey();
        h.pauses = (h.pauses || []).concat({ from, to: null });
        save(); closeModal(); render();
        toast(from > todayKey() ? `Pause ab ${fmtDay(parse(from))} geplant` : 'Habit pausiert – gute Besserung!');
      }
      else if (m === 'resume') {
        const p = openPause(h), yesterday = key(addDays(new Date(), -1));
        if (p.from > yesterday) h.pauses = h.pauses.filter(x => x !== p); // Pause hat noch nicht begonnen / nur heute
        else p.to = yesterday;                                                // heute zählt wieder
        save(); closeModal(); render(); toast('Weiter geht’s!');
      }
      else if (m === 't') { selectIn(f, m, b); d.target = +b.dataset.v; }
      else if (m === 'col') { selectIn(f, m, b); d.color = b.dataset.v; }
      else if (m === 'up' || m === 'down') { move(S.habits, h, m === 'up' ? -1 : 1); save(); render(); }
      else if (m === 'del') askConfirm(`„${esc(h.name)}“ mit allen Einträgen löschen?`, 'Löschen', () => {
        S.habits = S.habits.filter(x => x !== h); delete S.done[h.id];
        save(); render(); toast('Habit gelöscht');
      });
    },
    f => {
      const name = f.elements.hname.value.trim();
      if (!name) { f.elements.hname.focus(); toast('Bitte einen Namen eingeben'); return false; }
      if (isNew) S.habits.push({ id: uid(), name, target: d.target, color: d.color, created: todayKey() });
      else Object.assign(h, { name, target: d.target, color: d.color });
      save(); render();
    });
}

function counterModal(c) {
  const isNew = !c;
  const d = c ? { ...c } : { name: '', color: COLORS[(S.counters.length + 1) % COLORS.length], view: 'today' };
  openModal(`<h2>${isNew ? 'Neuer Zähler' : 'Zähler bearbeiten'}</h2>
    <label class="fl"><span>Name</span><input type="text" name="cname" maxlength="40" placeholder="z. B. Gläser Wasser" value="${esc(d.name)}" autocomplete="off"></label>
    <div class="fl"><span>Große Zahl zeigt</span><div class="seg">${[['today', 'Heute'], ['week', 'Diese Woche'], ['total', 'Gesamt']].map(([v, l]) => `<button type="button" data-m="view" data-v="${v}" class="${d.view === v ? 'on' : ''}">${l}</button>`).join('')}</div></div>
    <div class="fl"><span>Farbe</span>${swatches(d.color)}</div>
    ${isNew ? '' : editRow}
    ${footer}`,
    (m, b, f) => {
      if (m === 'view') { selectIn(f, m, b); d.view = b.dataset.v; }
      else if (m === 'col') { selectIn(f, m, b); d.color = b.dataset.v; }
      else if (m === 'up' || m === 'down') { move(S.counters, c, m === 'up' ? -1 : 1); save(); render(); }
      else if (m === 'del') askConfirm(`Zähler „${esc(c.name)}“ mit allen Werten löschen?`, 'Löschen', () => {
        S.counters = S.counters.filter(x => x !== c); delete S.counts[c.id];
        save(); render(); toast('Zähler gelöscht');
      });
    },
    f => {
      const name = f.elements.cname.value.trim();
      if (!name) { f.elements.cname.focus(); toast('Bitte einen Namen eingeben'); return false; }
      if (isNew) S.counters.push({ id: uid(), name, color: d.color, view: d.view, created: todayKey() });
      else Object.assign(c, { name, color: d.color, view: d.view });
      save(); render();
    });
}

function challengeModal(c) {
  const isNew = !c;
  const d = c || { name: '', start: todayKey(), days: 7, goals: [] };
  const blank = { id: '', name: '', target: '', unit: '', habit: null };
  const goals = d.goals.length ? d.goals : [blank];
  const opts = sel => `<option value="">manuell</option>${S.habits.map(h => `<option value="${h.id}" ${h.id === sel ? 'selected' : ''}>Habit: ${esc(h.name)}</option>`).join('')}`;
  const row = g => `<div class="grow" data-gid="${g.id}">
      <input type="text" name="gn" class="gn" maxlength="40" placeholder="Ziel, z. B. Uni" value="${esc(g.name)}" autocomplete="off">
      <button type="button" class="btn tiny" data-m="rmgoal" aria-label="Ziel entfernen">${ICON.miss}</button>
      <input type="text" name="gt" inputmode="decimal" placeholder="Menge" value="${g.target === '' ? '' : String(g.target).replace('.', ',')}" autocomplete="off">
      <input type="text" name="gu" maxlength="12" placeholder="Einheit" value="${esc(g.unit)}" autocomplete="off">
      <select name="gh">${opts(g.habit)}</select></div>`;
  openModal(`<h2>${isNew ? 'Neue Challenge' : 'Challenge bearbeiten'}</h2>
    <label class="fl"><span>Name</span><input type="text" name="chn" maxlength="40" placeholder="z. B. Fokus-Woche" value="${esc(d.name)}" autocomplete="off"></label>
    <div class="row2"><label class="fl"><span>Start</span><input type="date" name="chs" value="${d.start}"></label>
      <label class="fl"><span>Dauer in Tagen</span><input type="number" name="chd" min="1" max="365" value="${d.days}"></label></div>
    <div class="fl"><span>Ziele für den ganzen Zeitraum</span><div class="goals">${goals.map(row).join('')}</div>
      <button type="button" class="btn small" data-m="addgoal">+ Ziel</button></div>
    <p class="hint">Einheit frei wählbar (h, Schritte, ×, L …). Mit „Habit“ zählt das Ziel automatisch die erledigten Tage aus dem Tracker – z. B. „Wasser“ mit Menge 7.</p>
    ${isNew ? '' : '<div class="mrow"><button type="button" class="btn small danger" data-m="del">Challenge löschen</button></div>'}
    ${footer}`,
    (m, b, f) => {
      if (m === 'addgoal') {
        $('.goals', f).insertAdjacentHTML('beforeend', row(blank));
        $('.goals .grow:last-child .gn', f).focus();
      } else if (m === 'rmgoal') {
        if ($$('.grow', f).length > 1) b.closest('.grow').remove();
        else $$('input', b.closest('.grow')).forEach(i => { i.value = ''; });
      } else if (m === 'del') askConfirm(`Challenge „${esc(c.name)}“ mit allen Einträgen löschen?`, 'Löschen', () => {
        c.goals.forEach(g => delete S.cvals[g.id]);
        S.challenges = S.challenges.filter(x => x !== c);
        save(); render(); toast('Challenge gelöscht');
      });
    },
    f => {
      const name = f.elements.chn.value.trim();
      if (!name) { f.elements.chn.focus(); toast('Bitte einen Namen eingeben'); return false; }
      const start = f.elements.chs.value || todayKey();
      const days = Math.min(365, Math.max(1, parseInt(f.elements.chd.value, 10) || 7));
      const list = [];
      for (const r of $$('.grow', f)) {
        const gn = $('[name=gn]', r).value.trim();
        if (!gn) continue;
        const t = parseAmount($('[name=gt]', r).value);
        if (!(t > 0)) { $('[name=gt]', r).focus(); toast(`„${gn}“: Menge fehlt`); return false; }
        const habit = $('[name=gh]', r).value || null;
        list.push({ id: r.dataset.gid || uid(), name: gn, target: t, unit: $('[name=gu]', r).value.trim() || (habit ? 'Tage' : ''), habit });
      }
      if (!list.length) { toast('Mindestens ein Ziel eintragen'); return false; }
      if (isNew) S.challenges.push({ id: uid(), name, start, days, goals: list });
      else {
        c.goals.filter(g => !list.some(x => x.id === g.id)).forEach(g => delete S.cvals[g.id]);
        Object.assign(c, { name, start, days, goals: list });
      }
      save(); render();
    });
}

function entryModal(c, day) {
  const today = todayKey(), end = chEnd(c), last = end < today ? end : today;
  day = day || last;
  const days = [];
  for (let d = parse(c.start); key(d) <= last; d = addDays(d, 1)) days.push(key(d));
  const manual = c.goals.filter(g => !linkedHabit(g)), linked = c.goals.filter(g => linkedHabit(g));
  const val = g => { const v = (S.cvals[g.id] || {})[day]; return v ? String(v).replace('.', ',') : ''; };
  openModal(`<h2>Eintragen</h2>
    <div class="fl"><span>Tag</span><div class="dchips">${days.map(k => {
      const d = parse(k);
      return `<button type="button" data-m="day" data-v="${k}" class="dchip ${k === day ? 'on' : ''}">${DAYS[(d.getDay() + 6) % 7]}<b>${d.getDate()}.</b></button>`;
    }).join('')}</div></div>
    ${manual.map((g, i) => `<label class="erow" style="--c:${goalColor(g, c.goals.indexOf(g))}"><span class="en"><b>${esc(g.name)}</b>
        <small>bisher ${amt(goalDone(c, g), g.unit)} von ${amt(g.target, g.unit)}</small></span>
      <input type="text" inputmode="decimal" name="v_${g.id}" value="${val(g)}" placeholder="0" autocomplete="off"><em>${esc(g.unit)}</em></label>`).join('')}
    ${linked.length ? `<p class="hint">Automatisch aus dem Tracker: ${linked.map(g => esc(g.name)).join(', ')}.</p>` : ''}
    <p class="hint">Menge nur für diesen Tag eintragen, nicht die Gesamtsumme. Stunden gehen auch als 1:30.</p>
    ${footer}`,
    (m, b) => { if (m === 'day') entryModal(c, b.dataset.v); },
    f => {
      const vals = {};
      for (const g of manual) {
        const inp = f.elements['v_' + g.id], v = parseAmount(inp.value);
        if (Number.isNaN(v) || v < 0) { inp.focus(); toast(`„${g.name}“: keine gültige Zahl`); return false; }
        vals[g.id] = v;
      }
      for (const [id, v] of Object.entries(vals)) {
        const m = S.cvals[id] || (S.cvals[id] = {});
        if (v > 0) m[day] = v; else delete m[day];
      }
      save(); render(); toast(`${fmtDate(day)} gespeichert`);
    });
  const on = $('.dchip.on', modal);
  if (on) on.parentElement.scrollLeft = on.offsetLeft - on.parentElement.clientWidth / 2;
}

function settingsModal() {
  openModal(`<h2>Daten &amp; Backup</h2>
    <p class="hint">Alles wird nur lokal in diesem Browser gespeichert. Browserdaten löschen = Habits weg – also ab und zu ein Backup ziehen. Über Export/Import kannst du die Daten auch auf ein anderes Gerät mitnehmen.</p>
    <div class="mcol">
      <button type="button" class="btn" data-m="export">${ICON.down} Backup exportieren (.json)</button>
      <button type="button" class="btn" data-m="import">${ICON.up} Backup importieren</button>
      <input type="file" id="importFile" accept="application/json,.json" hidden>
      <button type="button" class="btn danger" data-m="reset">Alle Daten löschen</button>
    </div>
    <p class="hint">${S.habits.length} Habits · ${S.counters.length} Zähler · ${S.challenges.length} Challenges · Version ${APP_VERSION}</p>
    <div class="mfoot"><button type="button" class="btn primary" data-m="cancel">Fertig</button></div>`,
    (m, b, f) => {
      if (m === 'export') exportData();
      else if (m === 'import') { const inp = $('#importFile', f); inp.onchange = () => importFile(inp.files[0]); inp.click(); }
      else if (m === 'reset') askConfirm('Wirklich alle Habits, Zähler und Einträge löschen? Das lässt sich nicht rückgängig machen.', 'Alles löschen', () => {
        S = normalize({}); save(); ui.sel = 'overview'; render(); toast('Alles gelöscht');
      });
    });
}
function exportData() {
  const blob = new Blob([JSON.stringify(S, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `pixelhabits-backup-${todayKey()}.json`;
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  toast('Backup erstellt');
}
function importFile(file) {
  if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    let d;
    try { d = JSON.parse(r.result); if (!d || !Array.isArray(d.habits)) throw new Error(); }
    catch (e) { toast('Keine gültige Backup-Datei'); return; }
    askConfirm(`Backup mit ${d.habits.length} Habits und ${(d.counters || []).length} Zählern laden? Die aktuellen Daten werden ersetzt.`, 'Ersetzen', () => {
      S = normalize(d); save(); ui.week = thisMonday(); ui.centerStrip = true; render(); toast('Backup geladen');
    });
  };
  r.readAsText(file);
}

/* ---------- Beispieldaten ---------- */
function loadDemo() {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = key(addDays(parse(thisMonday()), -7 * 26)), today = todayKey();
  [['Sport', 4, 0, .58], ['Lesen', 7, 1, .82], ['Meditation', 5, 4, .7], ['Kein Handy ab 22 Uhr', 3, 2, .5]].forEach(([name, target, ci, p]) => {
    const h = { id: uid(), name, target, color: COLORS[ci], created: start };
    S.habits.push(h);
    const m = S.done[h.id] = {};
    for (let d = parse(start); key(d) < today; d = addDays(d, 1)) if (rnd() < p) m[key(d)] = 1;
  });
  [['Gläser Wasser', 5, 'today', 6], ['Kaffee', 2, 'today', 3], ['Klimmzug-Sätze', 3, 'week', 5]].forEach(([name, ci, view, mx]) => {
    const c = { id: uid(), name, color: COLORS[ci], view, created: start };
    S.counters.push(c);
    const m = S.counts[c.id] = {};
    for (let d = parse(start); key(d) < today; d = addDays(d, 1)) { const v = Math.floor(rnd() * (mx + 1)); if (v) m[key(d)] = v; }
  });
  const lesen = S.habits.find(h => h.name === 'Lesen');
  const d0 = key(addDays(parse(today), -2)), d1 = key(addDays(parse(today), -1));
  const ch = { id: uid(), name: 'Fokus-Woche', start: d0, days: 7, goals: [
    { id: uid(), name: 'Uni & Bachelorarbeit', target: 14, unit: 'h', habit: null },
    { id: uid(), name: 'Schritte', target: 70000, unit: 'Schritte', habit: null },
    { id: uid(), name: 'Sim', target: 3.5, unit: 'h', habit: null },
    { id: uid(), name: 'Lesen', target: 7, unit: 'Tage', habit: lesen.id },
  ] };
  S.challenges.push(ch);
  S.cvals[ch.goals[0].id] = { [d0]: 2.5, [d1]: 1.5 };
  S.cvals[ch.goals[1].id] = { [d0]: 11200, [d1]: 12400 };
  S.cvals[ch.goals[2].id] = { [d0]: 0.75 };
  save(); ui.centerStrip = true; render(); toast('Beispieldaten geladen');
}

/* ---------- Toast & Tooltip ---------- */
let toastT, toastSticky = false;
/** Kurze Meldung. Mit action ({label, onClick}) bleibt sie stehen, bis man tippt. */
function toast(msg, action) {
  if (toastSticky && !action) return; // Update-Hinweis nicht von normalen Meldungen verdrängen
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('has-action', !!action);
  clearTimeout(toastT);
  toastSticky = !!action;
  if (action) {
    const b = document.createElement('button');
    b.className = 'btn small primary';
    b.textContent = action.label;
    b.addEventListener('click', () => { toastSticky = false; t.hidden = true; action.onClick(); });
    t.append(' ', b);
  } else {
    toastT = setTimeout(() => { t.hidden = true; }, 1900);
  }
  t.hidden = false;
}
function popAt(id, txt) {
  const card = $(`.ccard[data-cid="${id}"]`);
  if (!card) return;
  card.classList.add('pop');
  const f = document.createElement('span');
  f.className = 'floater'; f.textContent = txt;
  card.appendChild(f);
  setTimeout(() => f.remove(), 750);
}
const tip = $('#tip');
function placeTip(x, y) {
  const r = tip.getBoundingClientRect();
  let tx = x + 12, ty = y - r.height - 10;
  if (tx + r.width > innerWidth - 8) tx = x - r.width - 12;
  if (ty < 8) ty = y + 18;
  tip.style.transform = `translate(${Math.max(4, tx)}px, ${ty}px)`;
}
document.addEventListener('pointerover', e => {
  const t = e.target.closest('[data-tip]');
  if (!t || !t.dataset.tip) { tip.hidden = true; return; }
  tip.textContent = t.dataset.tip; tip.hidden = false; placeTip(e.clientX, e.clientY);
});
document.addEventListener('pointermove', e => { if (!tip.hidden) placeTip(e.clientX, e.clientY); });
addEventListener('scroll', () => { tip.hidden = true; }, { passive: true });

/* ==========================================================
   Events
   ========================================================== */
function shiftWeek(dir) {
  ui.week = key(addDays(parse(ui.week), 7 * dir));
  ui.centerStrip = true;
  ui.slide = dir > 0 ? 'slide-l' : 'slide-r';
  render();
}

$('#app').addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b || Date.now() - ui.swipedAt < 400) return;
  const id = b.dataset.id;
  const habit = () => S.habits.find(x => x.id === id);
  const counter = () => S.counters.find(x => x.id === id);
  switch (b.dataset.act) {
    case 'prev': shiftWeek(-1); break;
    case 'next': shiftWeek(1); break;
    case 'today': ui.week = thisMonday(); ui.centerStrip = true; render(); break;
    case 'goto': ui.week = b.dataset.week; render(); break;
    case 'toggle': {
      const h = habit(); if (!h) break;
      toggleDone(h, b.dataset.day); render();
      const cell = $(`.cell[data-id="${id}"][data-day="${b.dataset.day}"]`);
      if (cell) cell.classList.add('pop');
      break;
    }
    case 'add-habit': habitModal(); break;
    case 'edit-habit': habitModal(habit()); break;
    case 'demo': loadDemo(); break;
    case 'add-counter': counterModal(); break;
    case 'edit-counter': counterModal(counter()); break;
    case 'bump': {
      const c = counter(); if (!c) break;
      bump(c, 1); render(); popAt(id, '+1');
      if (navigator.vibrate) navigator.vibrate(8);
      break;
    }
    case 'unbump': {
      const c = counter(); if (!c) break;
      if (cnt(c, todayKey()) <= 0) { toast('Heute noch nichts gezählt'); break; }
      bump(c, -1); render(); popAt(id, '−1');
      break;
    }
    case 'add-challenge': challengeModal(); break;
    case 'edit-challenge': challengeModal(S.challenges.find(x => x.id === id)); break;
    case 'entry': { const c = S.challenges.find(x => x.id === id); if (c) entryModal(c); break; }
    case 'sel': ui.sel = b.dataset.sel; persistUi(); render(); scrollTo({ top: 0 }); break;
    case 'span': ui.span = b.dataset.v; persistUi(); render(); break;
  }
});

$$('.tab').forEach(t => t.addEventListener('click', () => {
  ui.page = t.dataset.page; ui.centerStrip = true;
  persistUi(); render(); scrollTo({ top: 0 });
}));
$('#settingsBtn').addEventListener('click', settingsModal);

document.addEventListener('keydown', e => {
  if (modal.open || ui.page !== 'tracker' || e.target.closest('input')) return;
  if (e.key === 'ArrowLeft') shiftWeek(-1);
  if (e.key === 'ArrowRight') shiftWeek(1);
});

// Wischen auf dem Raster wechselt die Woche
let sx = null, sy = null;
$('#app').addEventListener('touchstart', e => {
  if (ui.page !== 'tracker' || !e.target.closest('#hgrid')) { sx = null; return; }
  sx = e.touches[0].clientX; sy = e.touches[0].clientY;
}, { passive: true });
$('#app').addEventListener('touchend', e => {
  if (sx == null) return;
  const t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
  sx = null;
  if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) { ui.swipedAt = Date.now(); shiftWeek(dx < 0 ? 1 : -1); }
});

// Tageswechsel bei offener App
let lastDay = todayKey();
function checkDay() {
  if (todayKey() === lastDay) return;
  const wasCurrent = ui.week === key(mondayOf(parse(lastDay)));
  lastDay = todayKey();
  if (wasCurrent) { ui.week = thisMonday(); ui.centerStrip = true; }
  render();
}
setInterval(checkDay, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });

// Browser bitten, die Daten nicht automatisch zu löschen
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

/* ---------- Updates (Service Worker, siehe sw.js) ---------- */
let reloading = false;
let wantReload = false; // nur neu laden, wenn der Wechsel angefordert wurde (Start oder „Neu laden“)
function activateUpdate(w) {
  if (!w) return;
  wantReload = true;
  try { sessionStorage.setItem('ph-update-at', String(Date.now())); } catch (e) { /* egal */ }
  w.postMessage({ type: 'SKIP_WAITING' });
}
function offerUpdate(w) {
  toast('Neue Version verfügbar', { label: 'Neu laden', onClick: () => activateUpdate(w) });
}
function watchUpdates(reg) {
  const track = w => w && w.addEventListener('statechange', () => {
    if (w.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(w);
  });
  if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
  track(reg.installing);
  reg.addEventListener('updatefound', () => track(reg.installing));
  // iOS hält die App lange im Speicher: beim Zurückkehren nach Updates sehen (höchstens alle 10 min)
  let last = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || Date.now() - last < 600000) return;
    last = Date.now();
    reg.update().catch(() => {});
  });
}
/**
 * Service Worker registrieren. Wartet beim Start schon eine neue Version, wird sie
 * gleich aktiviert und die Seite neu geladen (Kaltstart, noch nichts angezeigt) –
 * so läuft schon der erste Neustart nach einem Update mit der neuen Version.
 * → true, wenn neu geladen wird (dann nicht weiter starten).
 */
async function registerSW() {
  if (!('serviceWorker' in navigator) || !location.protocol.startsWith('http')) return false;
  let hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) { hadController = true; return; } // erster Besuch: SW übernimmt erstmals, kein Update
    if (reloading) return;
    if (!wantReload) {
      // z. B. in einem anderen Fenster aktiviert: nicht ungefragt neu laden
      toast('Neue Version aktiv', { label: 'Neu laden', onClick: () => location.reload() });
      return;
    }
    reloading = true;
    location.reload();
  });
  if (!navigator.serviceWorker.controller) {
    // Erster Besuch (bzw. ohne aktiven SW): nicht auf die Registrierung warten
    navigator.serviceWorker.register('sw.js').then(watchUpdates).catch(() => {});
    return false;
  }
  let reg;
  try { reg = await navigator.serviceWorker.register('sw.js'); } catch (e) { return false; }
  let recent = 0;
  try { recent = Date.now() - Number(sessionStorage.getItem('ph-update-at') || 0); } catch (e) { /* egal */ }
  if (reg.waiting && navigator.serviceWorker.controller && recent > 15000) {
    // Nachricht wiederholen, bis der SW übernimmt (sie kann beim Kaltstart verloren gehen);
    // reagiert er nicht, nach 2,5 s normal weiter starten.
    const w = reg.waiting;
    const switched = await new Promise(res => {
      const iv = setInterval(() => (reg.waiting === w ? w.postMessage({ type: 'SKIP_WAITING' }) : null), 400);
      const t = setTimeout(() => { clearInterval(iv); wantReload = false; res(false); }, 2500);
      navigator.serviceWorker.addEventListener('controllerchange', () => { clearInterval(iv); clearTimeout(t); res(true); }, { once: true });
      activateUpdate(w);
    });
    if (switched) return true;
  }
  watchUpdates(reg);
  return false;
}

/* ---------- Start ---------- */
$('#brand').innerHTML = `${ICON.heart}<span>PIXEL<b>HABITS</b></span>`;
(async () => {
  if (await registerSW()) return; // lädt gerade mit neuer Version neu
  render();
})();
