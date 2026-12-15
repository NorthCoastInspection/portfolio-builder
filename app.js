// Portfolio Builder
// Slice 1: installable shell. Slice 2: Plan and Today, kept on the phone.
const TITLES = {today: 'Today', plan: 'Plan', pieces: 'Pieces', feedback: 'Feedback', schools: 'Schools', settings: 'Settings'};
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STORE_KEY = 'pb-data-v1';

// ---------- dates ----------
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const today = () => ymd(new Date());
const thisMonth = () => today().slice(0, 7);
function weekId(d = new Date()) { const x = new Date(d); x.setHours(12, 0, 0, 0); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return ymd(x); }
function weekEndMonth() { const x = new Date(weekId() + 'T12:00:00'); x.setDate(x.getDate() + 6); return ymd(x).slice(0, 7); }
const todayIdx = () => (new Date().getDay() + 6) % 7;
const fmtWeek = (id) => new Date(id + 'T12:00:00').toLocaleDateString('en-CA', {month: 'long', day: 'numeric'});

// ---------- data ----------
let PLAN = {months: [], steps: []};
const EMPTY = () => ({steps: {}, weeks: {}, log: [], sessions: [], goals: {sessions: 3, hours: 4, steps: 1, pieces: 1}, pieces: [], entries: [], feedback: [], points: [], notes: [], summary: [], schoolTicks: {}, timer: null});
let DATA = EMPTY();

function load() { try { const d = JSON.parse(localStorage.getItem(STORE_KEY) || 'null'); if (d) DATA = Object.assign(EMPTY(), d); } catch (e) {} }
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(DATA)); showSaveError(false); }
  catch (e) { showSaveError(true); }
}
function showSaveError(on) { const e = document.getElementById('save-error'); if (e) e.hidden = !on; }

const monthOf = (s) => (DATA.steps[s.id] && DATA.steps[s.id].month) || s.month;
const statusOf = (s) => (DATA.steps[s.id] && DATA.steps[s.id].status) || s.status || 'Not started';
const linkedPiece = (s) => { const id = DATA.steps[s.id] && DATA.steps[s.id].piece_id; return id ? (DATA.pieces || []).find((p) => p.id === id) || null : null; };
const isDone = (s) => statusOf(s) === 'Done' || (s.type === 'piece' && !!linkedPiece(s) && !!(window.PBX && window.PBX.pieceDone(linkedPiece(s))));
function startPiece(s) {
  const pc = linkedPiece(s); if (pc) { window.PBX.openPiece(pc.id); return; }
  const id = window.PBX.newPiece({title: s.piece.title, category: s.piece.category, notes: s.task, plan_step: s.id});
  DATA.steps[s.id] = Object.assign({}, DATA.steps[s.id] || {}, {piece_id: id, status: 'In progress', updated_at: new Date().toISOString()});
  save(); window.PBX.openPiece(id);
}
function stepAction(s, cls = 'btn small') {
  if (s.type === 'piece') { const pc = linkedPiece(s); return el('button', {type: 'button', class: cls + (pc ? '' : ' primary'), onclick: () => startPiece(s)}, pc ? 'Open piece' : 'Start this piece'); }
  if (s.slice && window.PBS) return el('button', {type: 'button', class: cls, onclick: () => { show('plan'); window.PBS.openSheet(s.slice); window.scrollTo(0, 0); }}, 'Open worksheet');
  return null;
}
const monthInfo = (m) => PLAN.months.find((x) => x.month === m) || {month: m, label: m, focus: ''};
const monthLabel = (m) => monthInfo(m).label;
const stepById = (id) => PLAN.steps.find((s) => s.id === id);
const sortSteps = (a, b) => monthOf(a).localeCompare(monthOf(b)) || a.month.localeCompare(b.month) || a.step - b.step;

function setStatus(id, status) {
  const cur = DATA.steps[id] || {};
  DATA.steps[id] = Object.assign({}, cur, {status, updated_at: new Date().toISOString()});
  DATA.log.push({at: new Date().toISOString(), kind: 'step', id, status});
  save(); render();
}
function moveStep(id, month) {
  const cur = DATA.steps[id] || {};
  DATA.steps[id] = Object.assign({}, cur, {month, updated_at: new Date().toISOString()});
  save(); render();
}
function week() { const id = weekId(); if (!DATA.weeks[id]) DATA.weeks[id] = {picks: [], days: [], need: '', well: '', hard: '', change: ''}; return DATA.weeks[id]; }
function saveWeek(patch, rerender = true) { Object.assign(week(), patch, {updated_at: new Date().toISOString()}); save(); if (rerender) render(); }

// Open steps: not done, planned for this week's month or earlier (earlier = carried over).
function openNow() { const end = weekEndMonth(); return PLAN.steps.filter((s) => !isDone(s) && monthOf(s) <= end).sort(sortSteps); }
function nextStep() {
  const picks = week().picks.map(stepById).filter((s) => s && !isDone(s));
  if (picks.length) return {s: picks[0], fromPick: true};
  const o = openNow();
  return o.length ? {s: o[0], fromPick: false} : null;
}

// ---------- DOM helpers ----------
function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v === true) e.setAttribute(k, '');
    else if (v !== false && v != null) e.setAttribute(k, v);
  }
  kids.flat().forEach((c) => c != null && e.append(c));
  return e;
}
function bar(done, total) { const b = el('div', {class: 'bar', role: 'img', 'aria-label': done + ' of ' + total + ' done'}); const f = el('span'); f.style.width = (total ? 100 * done / total : 0) + '%'; b.append(f); return b; }
function textBox(value, placeholder, onSave, rows = 2) {
  const t = el('textarea', {class: 'ans', rows: String(rows), placeholder});
  t.value = value || '';
  t.addEventListener('change', () => onSave(t.value));
  return t;
}

// ---------- Today ----------
let undo = null;
function renderToday() {
  const box = document.getElementById('today-body');
  box.replaceChildren();
  const n = nextStep();
  if (!n) {
    box.append(el('div', {class: 'card'}, el('h2', {text: 'All caught up'}), el('p', {text: 'Every step up to this month is done. Draw anything you like, or pick a step from next month in Plan.'})));
  } else {
    const m = monthOf(n.s);
    const kick = (n.fromPick ? 'Your pick for this week' : 'Next step in the plan') + ' · ' + monthLabel(m) + (m < thisMonth() ? ' · carried over' : '');
    box.append(el('div', {class: 'card quest'},
      el('p', {class: 'kicker', text: kick}),
      el('p', {class: 'quest-step', text: n.s.task}),
      el('div', {class: 'row'}, n.s.type === 'piece' ? stepAction(n.s, 'btn') : el('button', {type: 'button', class: 'btn primary', onclick: () => { undo = {id: n.s.id, was: statusOf(n.s), task: n.s.task}; setStatus(n.s.id, 'Done'); }}, 'Done ✓'), n.s.type === 'piece' ? null : stepAction(n.s, 'btn')),
      n.s.type === 'piece' ? el('p', {class: 'muted small', text: 'This step is a piece. It ticks off when the piece is done.'}) : null
    ));
  }
  (window.PB_TODAY || []).forEach((f) => f(box));
  if (undo) box.append(el('p', {class: 'undo'}, el('span', {text: 'Done ✓ ' + undo.task + ' '}), el('button', {type: 'button', class: 'btn small', onclick: () => { const u = undo; undo = null; setStatus(u.id, u.was); }}, 'Undo')));

  const all = PLAN.steps.length; const done = PLAN.steps.filter(isDone).length;
  const cm = PLAN.steps.filter((s) => monthOf(s) === thisMonth()); const cmd = cm.filter(isDone).length;
  box.append(el('div', {class: 'card'},
    el('h2', {text: 'Progress'}),
    el('p', {text: cm.length ? `${monthLabel(thisMonth())}: ${cmd} of ${cm.length} steps done` : 'No steps planned this month.'}), bar(cmd, cm.length),
    el('p', {class: 'muted', text: `Whole plan: ${done} of ${all} steps done`}), bar(done, all)
  ));

}

// ---------- Plan ----------
let planMonth = null;
function renderPlan() {
  const box = document.getElementById('plan-body');
  box.replaceChildren();
  if (!planMonth) planMonth = PLAN.months.some((m) => m.month === thisMonth()) ? thisMonth() : (PLAN.months[0] || {}).month;
  const w = week();
  const picks = w.picks.filter((id) => stepById(id));
  const togglePick = (id) => {
    if (picks.includes(id)) saveWeek({picks: picks.filter((x) => x !== id)});
    else if (picks.length < 3) saveWeek({picks: picks.concat(id)});
  };

  // One list: the month's steps, with up to 3 starred for this week.
  const monthSel = el('select', {class: 'select', 'aria-label': 'Month'}, PLAN.months.map((m) => el('option', {value: m.month, text: m.label + (m.month === thisMonth() ? ' (this month)' : '')})));
  monthSel.value = planMonth;
  monthSel.addEventListener('change', () => { planMonth = monthSel.value; renderPlan(); });
  const items = PLAN.steps.filter((s) => monthOf(s) === planMonth).sort(sortSteps);
  const carried = planMonth === thisMonth() ? PLAN.steps.filter((s) => !isDone(s) && monthOf(s) < thisMonth()).sort(sortSteps) : [];
  const nd = items.filter(isDone).length;


  const card = el('div', {class: 'card'},
    el('h2', {text: 'Steps'}),
    el('p', {class: 'muted', text: 'Week of ' + fmtWeek(weekId()) + '. Star 1 to 3 steps for this week (' + picks.length + ' of 3 starred).'}),
    el('p', {class: 'kicker', text: 'Month'}), monthSel,
    el('p', {class: 'muted', text: monthInfo(planMonth).focus}),
    el('p', {text: nd + ' of ' + items.length + ' steps done'}), bar(nd, items.length));

  const stepRow = (s) => {
    const starred = picks.includes(s.id);
    const star = el('button', {type: 'button', class: 'star' + (starred ? ' on' : ''), 'aria-pressed': starred ? 'true' : 'false', 'aria-label': starred ? 'Unstar for this week' : 'Star for this week', disabled: !starred && picks.length >= 3, onclick: () => togglePick(s.id)}, starred ? '★' : '☆');
    const mv = el('select', {class: 'move', 'aria-label': 'Move to month'}, PLAN.months.map((m) => el('option', {value: m.month, text: m.label})));
    mv.value = monthOf(s);
    mv.addEventListener('change', () => moveStep(s.id, mv.value));
    const moved = s.month !== monthOf(s) ? el('span', {class: 'tag', text: 'planned for ' + monthLabel(s.month)}) : null;
    let lead;
    if (s.type === 'piece') {
      const pc = linkedPiece(s);
      const st = isDone(s) ? 'Done' : (pc ? 'In progress' : 'Not started');
      lead = el('div', {class: 'piece-step'}, el('span', {class: 'status s-' + st.replace(' ', '-').toLowerCase(), text: st}), el('span', {class: 'pstep-text'}, el('b', {text: s.piece.title}), el('span', {class: 'muted small', text: s.task})));
    } else {
      const cb = el('input', {type: 'checkbox', 'aria-label': 'Done'}); cb.checked = isDone(s);
      cb.addEventListener('change', () => setStatus(s.id, cb.checked ? 'Done' : 'Not started'));
      lead = el('label', {}, cb, el('span', {text: s.task}));
    }
    return el('div', {class: 'step' + (isDone(s) ? ' done' : '') + (starred ? ' starred' : '')},
      el('div', {class: 'step-line'}, lead, star),
      el('div', {class: 'step-meta'}, stepAction(s), starred ? el('span', {class: 'tag week', text: 'This week'}) : null, moved, el('span', {class: 'muted', text: 'Move to'}), mv));
  };
  const section = (title, list, empty) => { card.append(el('p', {class: 'kicker', text: title})); if (!list.length) card.append(el('p', {class: 'muted small', text: empty})); list.forEach((x) => card.append(stepRow(x))); };
  if (carried.length) section('Carried over from earlier months', carried, '');
  section('Pieces to start', items.filter((x) => x.type === 'piece'), 'No new pieces this month. Keep going with the ones under way.');
  section('Other tasks', items.filter((x) => x.type !== 'piece'), 'No other tasks this month.');
  const elsewhere = picks.map(stepById).filter((s) => s && monthOf(s) !== planMonth && !carried.includes(s));
  if (elsewhere.length) { card.append(el('p', {class: 'kicker', text: 'Also starred this week'})); elsewhere.forEach((s) => card.append(stepRow(s))); }
  box.append(card);

  const ci = el('details', {class: 'card'}, el('summary', {}, el('h2', {class: 'inline', text: 'Sunday check-in (2 minutes)'})));
  if (todayIdx() === 6 || w.well || w.hard || w.change) ci.open = true;
  [['well', 'What went well?', 'One thing you are proud of'], ['hard', 'What was hard?', 'No judgement: just name it'], ['change', 'One thing to change next week', 'Small and specific']].forEach(([k, q, ph]) => ci.append(el('p', {class: 'kicker', text: q}), textBox(w[k], ph, (v) => saveWeek({[k]: v}, false))));
  box.append(ci);
}

// ---------- shell ----------
function render() { renderToday(); renderPlan(); (window.PB_RENDER || []).forEach((f) => f()); }

function show(name) {
  if (!TITLES[name]) name = 'today';
  document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.dataset.screen !== name; });
  document.querySelectorAll('.tab').forEach((t) => {
    const on = t.dataset.go === name;
    t.classList.toggle('on', on);
    t.setAttribute('aria-current', on ? 'page' : 'false');
  });
  document.getElementById('screen-title').textContent = TITLES[name];
  if (location.hash.slice(1) !== name) history.replaceState(null, '', '#' + name);
  window.scrollTo(0, 0);
}
document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => show(t.dataset.go)));
document.getElementById('open-settings').addEventListener('click', () => show('settings'));

function netBadge() { document.getElementById('net').hidden = navigator.onLine; }
window.addEventListener('online', netBadge);
window.addEventListener('offline', netBadge);
netBadge();

const standalone = window.matchMedia('(display-mode: standalone)').matches;
document.getElementById('install-state').textContent = standalone
  ? 'Installed on this phone.'
  : 'Open in Chrome, tap the ⋮ menu, then Add to home screen or Install app.';

let lastDay = today();
document.addEventListener('visibilitychange', () => { if (!document.hidden && today() !== lastDay) { lastDay = today(); render(); } });

async function start() {
  load();
  try { PLAN = await fetch('data/plan-steps.json').then((r) => r.json()); } catch (e) { PLAN = {months: [], steps: []}; }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  render();
  show(location.hash.slice(1) || 'today');
}
start();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offer = (worker) => {
      if (!worker) return;
      document.getElementById('update-banner').hidden = false;
      document.getElementById('update-btn').onclick = () => worker.postMessage('skip-waiting');
    };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      if (!w) return;
      w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w); });
    });
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update(); });
  });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded) return; reloaded = true; location.reload(); });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.version) document.getElementById('app-version').textContent = e.data.version.replace('pb-v', '');
  });
  navigator.serviceWorker.ready.then((r) => r.active && r.active.postMessage('version'));
}

window.PB = {startPiece, linkedPiece, el, bar, textBox, save, render, show, today, thisMonth, weekId, weekEndMonth, openNow, nextStep, setStatus, moveStep, isDone, monthOf, EMPTY,
  get DATA() { return DATA; }, set DATA(v) { DATA = Object.assign(EMPTY(), v); }, get PLAN() { return PLAN; }};
