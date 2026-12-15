// Portfolio Builder: slices 3 to 6.
// Slice 3: focus timer, session log, weekly goals.
// Slice 4: Pieces with photos and the ready-to-submit checklist.
// Slice 5: Feedback. Slice 6: Schools, backup and restore.
(() => {
const {el, bar, textBox} = PB;
const D = () => PB.DATA;
const save = () => PB.save();
const render = () => PB.render();
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const nowIso = () => new Date().toISOString();
const fmtDate = (s) => { const t = Date.parse(String(s || '').length === 10 ? s + 'T12:00:00' : s); return isNaN(t) ? '' : new Date(t).toLocaleDateString('en-CA', {month: 'short', day: 'numeric', year: 'numeric'}); };
const fmtMins = (v) => { const m = Math.round(Number(v) || 0); const h = Math.floor(m / 60); const r = m % 60; return h && r ? `${h} h ${r} min` : (h ? `${h} h` : `${r} min`); };
const dayOf = (iso) => String(iso || '').slice(0, 10);
const addDays = (ymdStr, n) => { const x = new Date(ymdStr + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toISOString().slice(0, 10); };

// ================= photos (kept on the phone in IndexedDB) =================
const IDB = {db: null};
function idb() {
  if (IDB.db) return Promise.resolve(IDB.db);
  return new Promise((res, rej) => {
    const r = indexedDB.open('pb-photos', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('photos');
    r.onsuccess = () => { IDB.db = r.result; res(r.result); };
    r.onerror = () => rej(r.error);
  });
}
async function photoPut(id, blob) { const db = await idb(); return new Promise((res, rej) => { const t = db.transaction('photos', 'readwrite'); t.objectStore('photos').put(blob, id); t.oncomplete = res; t.onerror = () => rej(t.error); }); }
async function photoGet(id) { const db = await idb(); return new Promise((res, rej) => { const q = db.transaction('photos').objectStore('photos').get(id); q.onsuccess = () => res(q.result || null); q.onerror = () => rej(q.error); }); }
async function photoDel(id) { const db = await idb(); return new Promise((res) => { const t = db.transaction('photos', 'readwrite'); t.objectStore('photos').delete(id); t.oncomplete = res; t.onerror = res; }); }
async function photoKeys() { const db = await idb(); return new Promise((res) => { const q = db.transaction('photos').objectStore('photos').getAllKeys(); q.onsuccess = () => res(q.result || []); q.onerror = () => res([]); }); }
const URLS = new Map();
async function photoUrl(id) { if (URLS.has(id)) return URLS.get(id); const b = await photoGet(id); if (!b) return null; const u = URL.createObjectURL(b); URLS.set(id, u); return u; }
async function shrink(file) {
  try {
    const bmp = await createImageBitmap(file);
    const s = Math.min(1, 2400 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob((b) => r(b || file), 'image/jpeg', 0.86));
  } catch (e) { return file; }
}
async function savePhotos(input) {
  const ids = [];
  for (const f of Array.from((input && input.files) || [])) {
    if (!String(f.type).startsWith('image/')) continue;
    const id = 'ph_' + uid();
    await photoPut(id, await shrink(f));
    ids.push(id);
  }
  return ids;
}
// Two ways in: the camera, or photos already on the phone.
function photoPicker(label = 'Add photos') {
  const cam = el('input', {type: 'file', accept: 'image/*', capture: 'environment'});
  const lib = el('input', {type: 'file', accept: 'image/*', multiple: true});
  const st = el('span', {class: 'muted'});
  const all = () => Array.from(cam.files || []).concat(Array.from(lib.files || []));
  const show = () => { const n = all().length; st.textContent = n ? n + (n === 1 ? ' photo ready' : ' photos ready') : ''; };
  cam.addEventListener('change', show); lib.addEventListener('change', show);
  const node = el('div', {class: 'photo-pick'}, el('p', {class: 'kicker', text: label}),
    el('div', {class: 'row'}, el('label', {class: 'btn photo-btn'}, '📷 Take photo', cam), el('label', {class: 'btn photo-btn alt'}, '🖼 From gallery', lib), st));
  return {node, input: {get files() { return all(); }}, reset: () => { cam.value = ''; lib.value = ''; st.textContent = ''; }};
}
function thumbs(ids, onRemove) {
  const g = el('div', {class: 'thumbs'});
  (ids || []).forEach((id, i) => {
    const im = el('img', {alt: 'Photo', loading: 'lazy'});
    photoUrl(id).then((u) => { if (u) im.src = u; });
    const a = el('button', {type: 'button', class: 'thumb', 'aria-label': 'Open photo', onclick: () => viewPhoto(ids, i)}, im);
    if (!onRemove) { g.append(a); return; }
    const rm = el('button', {type: 'button', class: 'link small'}, 'Remove');
    const yes = el('button', {type: 'button', class: 'link small danger', hidden: true}, 'Yes, remove');
    rm.onclick = () => { rm.hidden = true; yes.hidden = false; };
    yes.onclick = () => onRemove(i);
    g.append(el('div', {class: 'thumb-wrap'}, a, rm, yes));
  });
  return g;
}
// Full-screen viewer: swipe or tap the arrows to move, Close to leave.
function viewPhoto(ids, i, caps) {
  const d = document.getElementById('viewer');
  const img = d.querySelector('img');
  let k = i;
  const go = () => { photoUrl(ids[k]).then((u) => { img.src = u || ''; }); d.querySelector('.viewer-count').textContent = (k + 1) + ' of ' + ids.length + (caps && caps[k] ? ' · ' + caps[k] : ''); };
  const step = (n) => { k = (k + n + ids.length) % ids.length; go(); };
  d.querySelector('.v-prev').onclick = () => step(-1);
  d.querySelector('.v-next').onclick = () => step(1);
  d.querySelector('.v-close').onclick = () => d.close();
  let x0 = null;
  img.ontouchstart = (e) => { x0 = e.touches[0].clientX; };
  img.ontouchend = (e) => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1); };
  d.onkeydown = (e) => { if (e.key === 'ArrowLeft') step(-1); if (e.key === 'ArrowRight') step(1); };
  go(); if (!d.open) d.showModal();
}

// ================= slice 3: timer, sessions, goals =================
let tick = null;
function startTimer(min) {
  const n = PB.nextStep();
  D().timer = {start: Date.now(), end: Date.now() + min * 60000, minutes: min, title: n ? n.s.task : 'Drawing session', step: n ? n.s.id : ''};
  save(); render();
}
function finishTimer(fullTime) {
  const t = D().timer; if (!t) return;
  const mins = Math.round(fullTime ? t.minutes : (Date.now() - t.start) / 60000);
  D().timer = null;
  if (mins >= 5) {
    D().sessions.push({id: uid(), date: PB.today(), minutes: mins, text: 'Focus session: ' + t.title, step: t.step, kind: 'focus', created_at: nowIso()});
    flash('Focus session done. ' + mins + ' minutes logged.');
    if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
  } else flash('Timer stopped. Under 5 minutes, so nothing was logged.');
  save(); render();
}
function checkTimer() { const t = D().timer; if (t && Date.now() >= t.end) finishTimer(true); }
function timerText() { const t = D().timer; if (!t) return ''; const left = Math.max(0, t.end - Date.now()); return Math.floor(left / 60000) + ':' + String(Math.floor((left % 60000) / 1000)).padStart(2, '0'); }
function flash(msg) { const f = document.getElementById('flash'); f.textContent = msg; f.hidden = false; clearTimeout(flash.t); flash.t = setTimeout(() => { f.hidden = true; }, 5000); }

function weekStats(w0) {
  const w1 = addDays(w0, 7);
  const inW = (d) => d && d >= w0 && d < w1;
  const ses = D().sessions.filter((s) => inW(s.date)).concat(D().entries.filter((e) => e.kind === 'Progress' && inW(e.date)));
  const steps = Object.values(D().steps).filter((s) => s.status === 'Done' && inW(dayOf(s.updated_at))).length;
  const pieces = D().pieces.filter((p) => inW(dayOf(p.finished_at))).length;
  return {sessions: ses.length, hours: Math.round(ses.reduce((a, s) => a + (Number(s.minutes) || 0), 0) / 6) / 10, steps, pieces};
}
const GOAL_LABEL = {sessions: 'Sessions', hours: 'Hours drawn', steps: 'Plan steps', pieces: 'Pieces finished'};
function goalsMet(st) { const g = D().goals; const keys = Object.keys(GOAL_LABEL).filter((k) => Number(g[k]) > 0); return keys.length > 0 && keys.every((k) => st[k] >= Number(g[k])); }
function streak() {
  let n = 0; let w = addDays(PB.weekId(), -7);
  for (let i = 0; i < 104 && goalsMet(weekStats(w)); i++) { n++; w = addDays(w, -7); }
  if (goalsMet(weekStats(PB.weekId()))) n++;
  return n;
}

function logForm(onDone, opts = {}) {
  const f = el('form', {class: 'form'});
  const date = el('input', {type: 'date', value: PB.today(), required: true});
  const hrs = el('input', {type: 'number', min: '0', max: '24', step: '1', value: '0', inputmode: 'numeric'});
  const mins = el('input', {type: 'number', min: '0', max: '59', step: '5', value: '30', inputmode: 'numeric'});
  const text = el('textarea', {rows: '2', required: true, placeholder: 'What you did'});
  const stage = el('select', {}, ['Thumbnails', 'Rough', 'Refining', 'Changes after feedback', 'Final'].map((s) => el('option', {value: s, text: s})));
  const pieceSel = el('select', {}, el('option', {value: '', text: 'No piece'}), D().pieces.map((p) => el('option', {value: p.id, text: p.title})));
  if (opts.piece) pieceSel.value = opts.piece;
  const ph = photoPicker('Add progress photos');
  f.append(
    el('div', {class: 'grid2'}, el('label', {}, 'Date', date), el('label', {}, 'Hours', hrs), el('label', {}, 'Minutes', mins)),
    el('label', {}, 'What you did', text),
    opts.piece ? el('label', {}, 'Stage (Final marks the piece done)', stage) : el('label', {}, 'Piece (optional)', pieceSel),
    ph.node,
    el('div', {class: 'row'}, el('button', {type: 'submit', class: 'btn primary'}, 'Save session'), el('button', {type: 'button', class: 'btn', onclick: onDone}, 'Cancel'))
  );
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const m = Math.max(0, Math.round((Number(hrs.value) || 0) * 60 + (Number(mins.value) || 0)));
    const photos = await savePhotos(ph.input);
    const pid = opts.piece || pieceSel.value;
    if (pid) {
      D().entries.push({id: uid(), piece: pid, kind: 'Progress', stage: opts.piece ? stage.value : 'Session', date: date.value || PB.today(), minutes: m, text: text.value, photos, created_at: nowIso()});
      markFinished(pid);
    } else D().sessions.push({id: uid(), date: date.value || PB.today(), minutes: m, text: text.value, photos, kind: 'manual', created_at: nowIso()});
    save(); onDone();
  });
  return f;
}

let logOpen = false;
(window.PB_TODAY = window.PB_TODAY || []).push((box) => {
  checkTimer();
  const t = D().timer;
  const card = el('div', {class: 'card'}, el('h2', {text: 'Focus timer'}));
  if (t) {
    card.append(el('p', {class: 'timer', id: 'timer-left', text: timerText()}), el('p', {class: 'muted', text: t.title}),
      el('button', {type: 'button', class: 'btn', onclick: () => finishTimer(false)}, 'Stop and log'));
  } else {
    card.append(el('p', {class: 'muted', text: 'Pick a length. When it ends, the session is logged for you.'}),
      el('div', {class: 'timers'}, [15, 25, 45].map((m) => el('button', {type: 'button', class: 'btn timer-btn', onclick: () => startTimer(m)}, el('b', {text: String(m)}), 'min'))));
  }
  card.append(logOpen ? logForm(() => { logOpen = false; render(); }) : el('button', {type: 'button', class: 'link', onclick: () => { logOpen = true; render(); }}, '+ Log a session by hand'));
  box.append(card);

  const st = weekStats(PB.weekId()); const g = D().goals;
  const goals = el('div', {class: 'card'}, el('h2', {text: "This week's goals"}), el('p', {class: 'muted', text: 'Streak: ' + streak() + (streak() === 1 ? ' week' : ' weeks') + ' with every goal met.'}));
  const grid = el('div', {class: 'goals'});
  Object.keys(GOAL_LABEL).filter((k) => Number(g[k]) > 0).forEach((k) => {
    const met = st[k] >= Number(g[k]);
    grid.append(el('div', {class: 'goal' + (met ? ' met' : '')}, el('p', {class: 'kicker', text: GOAL_LABEL[k]}), el('p', {class: 'goal-num', text: st[k] + ' / ' + g[k]}), bar(Math.min(st[k], g[k]), g[k]), el('p', {class: 'muted', text: met ? 'Goal reached ✓' : ''})));
  });
  goals.append(grid, el('p', {class: 'muted', text: 'Change the goals in Settings (⚙).'}));
  box.append(goals);

  const recent = D().sessions.concat(D().entries.filter((e) => e.kind === 'Progress')).sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.created_at).localeCompare(String(a.created_at))).slice(0, 3);
  if (recent.length) {
    const r = el('div', {class: 'card'}, el('h2', {text: 'Recent sessions'}));
    recent.forEach((s) => r.append(el('div', {class: 'entry'}, el('p', {class: 'muted', text: [fmtDate(s.date), fmtMins(s.minutes), s.piece ? (pieceById(s.piece) || {}).title : ''].filter(Boolean).join(' · ')}), el('p', {text: s.text || ''}), s.photos && s.photos.length ? thumbs(s.photos) : null)));
    box.append(r);
  }
});
setInterval(() => { if (!D().timer) return; if (Date.now() >= D().timer.end) finishTimer(true); else { const e = document.getElementById('timer-left'); if (e) e.textContent = timerText(); } }, 1000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkTimer(); });

// ================= slice 4: pieces =================
const CATS = [['Figure and gesture (from life)', 6], ['Observational sketches of people', 4], ['Buildings, interiors, landscapes', 4], ['Animals', 3], ['Original character designs', 5], ['Illustration and storytelling', 4], ['Experimental or mixed media', 3], ['Animation', 0], ['Other practice', 0]];
const pieceById = (id) => D().pieces.find((p) => p.id === id);
const entriesOf = (id, kind) => D().entries.filter((e) => e.piece === id && (!kind || e.kind === kind)).sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.created_at).localeCompare(String(a.created_at)));
function pieceDone(p) { return (p.final_photos || []).length > 0 || entriesOf(p.id, 'Progress').some((e) => e.stage === 'Final'); }
function pieceStatus(p) { if (pieceDone(p)) return 'Done'; return entriesOf(p.id).length || (p.steps || []).length || p.statement || p.size ? 'In progress' : 'Not started'; }
function markFinished(pid) { const p = pieceById(pid); if (p && pieceDone(p) && !p.finished_at) p.finished_at = nowIso(); if (p && !pieceDone(p)) p.finished_at = ''; }
function coverOf(p) {
  if ((p.final_photos || []).length) return p.final_photos[0];
  for (const e of entriesOf(p.id, 'Progress')) if ((e.photos || []).length) return e.photos[0];
  for (const e of entriesOf(p.id)) if ((e.photos || []).length) return e.photos[0];
  return (p.photos || [])[0] || null;
}
function readiness(p) {
  const items = []; const add = (label, ok, note) => items.push({label, ok: !!ok, note: note || ''});
  const orig = String(p.original || '');
  add('Title', String(p.title || '').trim());
  add('Medium', String(p.medium || '').trim());
  add('Date made', p.made);
  add('Made in the last two years (Emily Carr asks for recent work)', p.made && p.made >= '2026-01-31');
  add('Size', String(p.size || '').trim());
  add('Final photo or scan', (p.final_photos || []).length);
  add('Artist statement', String(p.statement || '').trim());
  add('Originality stated', orig && !orig.startsWith('Fan art'), orig.startsWith('Fan art') ? 'marked as fan art or a copy, so keep it out of submissions' : '');
  if (orig === 'My own work using reference material') add('Reference credit', String(p.reference_credit || '').trim());
  add('AI use stated', p.ai_use);
  if (p.ai_use === 'AI used') add('AI details', String(p.ai_detail || '').trim());
  add('Process shown (a session with a photo)', entriesOf(p.id, 'Progress').some((e) => (e.photos || []).length));
  return items;
}
let pieceView = null; let pieceCat = ''; let pieceForm = null; let entryForm = null;
function input(type, value, extra = {}) { const i = el('input', Object.assign({type}, extra)); i.value = value || ''; return i; }
function select(options, value) { const s = el('select', {}, options.map((o) => Array.isArray(o) ? el('option', {value: o[0], text: o[1]}) : el('option', {value: o, text: o}))); s.value = value || ''; return s; }

function pieceDetailsForm(p, onDone) {
  const f = el('form', {class: 'form'});
  const title = input('text', p && p.title, {required: true, maxlength: '120'});
  const cat = select(CATS.map((c) => c[0]), (p && p.category) || pieceCat || CATS[0][0]);
  const medium = input('text', p && p.medium, {placeholder: 'Pencil, ink, digital, gouache'});
  const method = select(['From life', 'From photo reference', 'From imagination', 'Mixed'], (p && p.method) || 'From life');
  const made = input('date', (p && p.made) || PB.today());
  const notes = el('textarea', {rows: '2', placeholder: 'What it is, what you tried'}); notes.value = (p && p.notes) || '';
  const ph = photoPicker('Photo of the piece');
  const have = p ? (p.photos || []) : [];
  f.append(el('label', {}, 'Title', title), ph.node);
  if (have.length) f.append(thumbs(have, (i) => { const id = have.splice(i, 1)[0]; photoDel(id); save(); render(); }));
  const wfHint = el('p', {class: 'muted small'});
  const showHint = () => { const w = window.PBG && window.PBG.WF && window.PBG.WF.workflows[cat.value]; const st = w ? Object.values(w.stages).flat().length : 0; wfHint.textContent = (p && (p.class_project || p.workflow === 'rubric')) ? '' : (w ? 'This category has its own ' + st + ' guide steps across Concept, Plan, Make and Final. You can skip any of them.' : ''); };
  cat.addEventListener('change', showHint); showHint();
  f.append(el('label', {}, 'Category', cat), wfHint, el('div', {class: 'grid2'}, el('label', {}, 'Medium', medium), el('label', {}, 'How it was drawn', method), el('label', {}, 'Date made', made)), el('label', {}, 'Notes', notes));
  const del = p ? el('button', {type: 'button', class: 'btn danger'}, 'Delete piece') : null;
  const sure = p ? el('button', {type: 'button', class: 'btn danger', hidden: true}, 'Delete for good') : null;
  if (p) { del.onclick = () => { del.hidden = true; sure.hidden = false; }; sure.onclick = () => { (p.photos || []).concat(p.final_photos || []).forEach(photoDel); entriesOf(p.id).forEach((e) => (e.photos || []).forEach(photoDel)); D().pieces = D().pieces.filter((x) => x.id !== p.id); D().entries = D().entries.filter((e) => e.piece !== p.id); D().points.forEach((pt) => { if (pt.piece === p.id) pt.piece = ''; }); pieceView = null; save(); onDone(); }; }
  f.append(el('div', {class: 'row'}, el('button', {type: 'submit', class: 'btn primary'}, 'Save'), el('button', {type: 'button', class: 'btn', onclick: onDone}, 'Cancel'), del, sure));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const added = await savePhotos(ph.input);
    const data = {title: title.value.trim(), category: cat.value, medium: medium.value.trim(), method: method.value, made: made.value, notes: notes.value, updated_at: nowIso()};
    if (p) Object.assign(p, data, {photos: (p.photos || []).concat(added)}); else { const np = Object.assign({id: uid(), created_at: nowIso(), workflow: 'category', steps: [], final_photos: [], schools: [], photos: added}, data); D().pieces.push(np); pieceView = np.id; }
    save(); onDone();
  });
  return f;
}

// Category guide: what it is, what schools ask, and the Portfolio Day points that apply.
let CATINFO = null;
fetch('data/categories.json').then((r) => r.json()).then((j) => { CATINFO = j; render(); }).catch(() => {});
function catInfo(cat, target, list) {
  if (!CATINFO) return null;
  const c = CATINFO.categories[cat]; if (!c) return null;
  const card = el('div', {class: 'card cat-info'}, el('h2', {text: 'About this category'}), el('p', {text: c.what}),
    el('p', {class: 'muted', text: target ? 'Target: ' + target + ' finished pieces out of the 29.' : 'No set target; these don\'t count toward the 29.'}));
  if (c.schools) card.append(el('p', {class: 'kicker', text: 'What schools ask'}), el('p', {text: c.schools}), el('p', {class: 'muted small', text: 'From the school pages, checked December 4, 2026. Recheck when applications open in fall 2027.'}));
  const items = c.fb.concat(CATINFO.always || []).map((id) => D().summary.find((x) => x.id === id)).filter(Boolean);
  if (items.length) {
    card.append(el('p', {class: 'kicker', text: 'What reviewers said (Portfolio Day)'}));
    items.forEach((it) => {
      const g = (GROUPS.find((x) => x[0] === it.group) || [])[1] || '';
      const tick = (GROUPS.find((x) => x[0] === it.group) || [])[2];
      const srcs = (it.sources || []).map((id) => D().feedback.find((f) => f.id === id)).filter(Boolean).map((f) => String(f.school || f.source).split(/[,(]/)[0].trim());
      const row = el('div', {class: 'point' + (it.done && tick === 'Done' ? ' done' : '')}, el('p', {class: 'muted small', text: g + (srcs.length ? ' · ' + srcs.join(', ') : '')}), el('p', {class: 'point-text', text: it.text}));
      if (tick) { const cb = el('input', {type: 'checkbox'}); cb.checked = !!it.done; cb.addEventListener('change', () => { it.done = cb.checked; it.done_at = cb.checked ? nowIso() : ''; save(); render(); }); row.append(el('label', {class: 'check'}, cb, tick)); }
      card.append(row);
    });
  }
  const ids = list.map((x) => x.id);
  const tagged = D().points.filter((pt) => ids.includes(pt.piece));
  if (tagged.length) { card.append(el('p', {class: 'kicker', text: 'Comments tagged to pieces here'})); tagged.forEach((pt) => card.append(pointNode(pt, true))); }
  return card;
}

function renderPieces() {
  const box = document.getElementById('pieces-body'); if (!box) return;
  box.replaceChildren();
  const p = pieceView && pieceById(pieceView);
  if (p) return renderPiece(box, p);
  if (pieceForm === 'new') { box.append(el('div', {class: 'card'}, el('h2', {text: 'New piece'}), pieceDetailsForm(null, () => { pieceForm = null; render(); }))); return; }
  const all = D().pieces; const done = all.filter(pieceDone).length;
  box.append(el('div', {class: 'card'}, el('h2', {text: done + ' of 29 portfolio pieces done'}), bar(Math.min(done, 29), 29),
    el('button', {type: 'button', class: 'btn primary', onclick: () => { pieceForm = 'new'; render(); }}, '+ Add a piece')));
  const sortList = (l) => l.sort((a, b) => String(a.made || a.created_at).localeCompare(String(b.made || b.created_at)));
  const inCat = (cat) => all.filter((x) => (CATS.some((c) => c[0] === x.category) ? x.category : 'Other practice') === cat);
  const pieceTile = (x) => {
    const im = el('div', {class: 'cover'}); const c = coverOf(x);
    if (c) photoUrl(c).then((u) => { if (u) im.append(el('img', {src: u, alt: x.title})); }); else im.textContent = 'No photo yet';
    return el('button', {type: 'button', class: 'piece-card', onclick: () => { pieceView = x.id; render(); window.scrollTo(0, 0); }}, im, el('b', {text: x.title || 'Untitled'}), el('span', {class: 'status s-' + pieceStatus(x).replace(' ', '-').toLowerCase(), text: pieceStatus(x)}));
  };
  if (pieceCat) {
    // One category's gallery
    const target = (CATS.find((c) => c[0] === pieceCat) || [0, 0])[1];
    const list = sortList(inCat(pieceCat)); const nd = list.filter(pieceDone).length;
    box.replaceChildren();
    box.append(el('button', {type: 'button', class: 'btn', onclick: () => { pieceCat = ''; render(); window.scrollTo(0, 0); }}, '← All categories'));
    const g = el('div', {class: 'card'}, el('div', {class: 'cat-head'}, el('h2', {text: pieceCat}), el('span', {class: 'tag', text: target ? nd + ' / ' + target : String(list.length)})));
    if (target) g.append(bar(Math.min(nd, target), target));
    g.append(el('button', {type: 'button', class: 'btn primary', onclick: () => { pieceForm = 'new'; render(); }}, '+ Add a piece here'));
    if (!list.length) g.append(el('p', {class: 'muted', text: 'No pieces here yet.'}));
    const grid = el('div', {class: 'gallery'}); list.forEach((x) => grid.append(pieceTile(x)));
    g.append(grid); box.append(g);
    const info = catInfo(pieceCat, target, list); if (info) box.append(info);
    return;
  }
  CATS.forEach(([cat, target]) => {
    const list = sortList(inCat(cat)); const nd = list.filter(pieceDone).length;
    const strip = el('div', {class: 'cat-strip'});
    list.slice(0, 4).forEach((x) => { const c = coverOf(x); const t = el('span', {class: 'mini'}); if (c) photoUrl(c).then((u) => { if (u) t.append(el('img', {src: u, alt: ''})); }); strip.append(t); });
    box.append(el('button', {type: 'button', class: 'card cat-card', onclick: () => { pieceCat = cat; render(); window.scrollTo(0, 0); }},
      el('div', {class: 'cat-head'}, el('h2', {text: cat}), el('span', {class: 'tag', text: target ? nd + ' / ' + target : String(list.length)})),
      target ? bar(Math.min(nd, target), target) : null,
      list.length ? strip : null,
      el('p', {class: 'muted', text: list.length ? list.length + (list.length === 1 ? ' piece' : ' pieces') + ' · tap to open' : 'None yet · tap to open'})));
  });
}

function renderPiece(box, p) {
  box.append(el('button', {type: 'button', class: 'btn', onclick: () => { pieceView = null; pieceForm = null; entryForm = null; entryEdit = null; pieceCat = (CATS.some((c) => c[0] === p.category) ? p.category : 'Other practice'); render(); window.scrollTo(0, 0); }}, '← ' + (CATS.some((c) => c[0] === p.category) ? p.category : 'Other practice')));
  if (pieceForm === 'edit') { box.append(el('div', {class: 'card'}, el('h2', {text: 'Edit details'}), pieceDetailsForm(p, () => { pieceForm = null; render(); }))); return; }
  const head = el('div', {class: 'card'});
  const c = coverOf(p); const im = el('div', {class: 'cover big'});
  if (c) photoUrl(c).then((u) => { if (u) im.append(el('img', {src: u, alt: p.title})); }); else im.textContent = 'No photo yet. It shows here once you log a session with a photo or add the final photo.';
  head.append(im, el('h2', {text: p.title || 'Untitled'}), el('p', {class: 'muted', text: [p.category, p.medium, p.method, fmtDate(p.made)].filter(Boolean).join(' · ')}), el('span', {class: 'status s-' + pieceStatus(p).replace(' ', '-').toLowerCase(), text: pieceStatus(p)}));
  if (p.notes) head.append(el('p', {text: p.notes}));
  head.append(el('button', {type: 'button', class: 'link', onclick: () => { pieceForm = 'edit'; render(); }}, 'Edit details or add photos'));
  box.append(head);

  const gal = allImages(p);
  const gc = el('div', {class: 'card'}, el('h2', {text: 'Gallery (' + gal.length + ')'}), el('p', {class: 'muted', text: gal.length ? 'Every draft and upload on this piece. Tap one to see it full screen.' : 'Photos you add anywhere on this piece show here.'}));
  if (gal.length) { const ids = gal.map((x) => x.id); const caps = gal.map((x) => x.cap); const g = el('div', {class: 'thumbs'}); gal.forEach((x, i) => { const im = el('img', {alt: x.cap, loading: 'lazy'}); photoUrl(x.id).then((u) => { if (u) im.src = u; }); g.append(el('button', {type: 'button', class: 'thumb', 'aria-label': 'Open ' + x.cap, onclick: () => viewPhoto(ids, i, caps)}, im)); }); gc.append(g); }
  box.append(gc);
  const banner = window.PBG && window.PBG.classBanner(p); if (banner) box.append(banner);

  // Concept: artist research and personal connection (the rubric's guide steps)
  const concept = el('div', {class: 'card'}, el('h2', {text: '1. Concept'}), el('p', {class: 'muted', text: (window.PBG && window.PBG.intro(p, 'concept')) || 'Research an artist and connect their themes to your own life.'}));
  if (window.PBG) { const sw = window.PBG.switchNode(p); if (sw) concept.append(sw); concept.append(...window.PBG.section(p, 'concept')); }
  const older = entriesOf(p.id, 'Idea').concat(entriesOf(p.id, 'Inspiration'));
  if (older.length) { concept.append(el('p', {class: 'kicker', text: 'Earlier ideas and inspiration'})); older.forEach((e) => concept.append(entryNode(e))); }
  stageNotes(concept, p, 'concept');
  box.append(concept);

  // Plan: steps
  const steps = p.steps || (p.steps = []);
  const pl = el('div', {class: 'card'}, el('h2', {text: '2. Plan'}), el('p', {class: 'muted', text: (window.PBG && window.PBG.intro(p, 'plan')) || 'Brainstorm, gather references, draw thumbnails, and note what you take from the artist.'}));
  if (window.PBG) pl.append(...window.PBG.section(p, 'plan'));
  pl.append(el('p', {class: 'kicker', text: 'Your own steps'}), el('p', {class: 'muted', text: steps.length ? steps.filter((s) => s.done).length + ' of ' + steps.length + ' steps done' : 'Break the piece into small steps.'}));
  steps.forEach((s, i) => {
    const cb = el('input', {type: 'checkbox'}); cb.checked = !!s.done;
    cb.addEventListener('change', () => { s.done = cb.checked; save(); render(); });
    pl.append(el('div', {class: 'step' + (s.done ? ' done' : '')}, el('label', {}, cb, el('span', {text: s.text})), el('div', {class: 'step-meta'}, el('button', {type: 'button', class: 'link small', onclick: () => { steps.splice(i, 1); save(); render(); }}, 'Remove'))));
  });
  if (!steps.length) pl.append(el('button', {type: 'button', class: 'btn small', onclick: () => { ['Gather references and inspiration', 'Thumbnails: try three to six ideas', 'Pick one idea and do a rough', 'Refine: proportions, values and details', 'Finish the final piece', 'Photograph or scan it and log it here'].forEach((t) => steps.push({text: t, done: false})); save(); render(); }}, 'Add starter steps'));
  const sf = el('form', {class: 'inline'}); const si = el('input', {type: 'text', maxlength: '160', placeholder: 'Add a step', 'aria-label': 'New step'});
  sf.append(si, el('button', {type: 'submit', class: 'btn small'}, 'Add'));
  sf.addEventListener('submit', (e) => { e.preventDefault(); if (!si.value.trim()) return; steps.push({text: si.value.trim(), done: false}); save(); render(); });
  pl.append(sf); stageNotes(pl, p, 'plan'); box.append(pl);

  // Make: sessions
  const prog = entriesOf(p.id, 'Progress');
  const mk = el('div', {class: 'card'}, el('h2', {text: '3. Make'}), el('p', {class: 'muted', text: prog.length ? 'Time on this piece: ' + fmtMins(prog.reduce((a, e) => a + (Number(e.minutes) || 0), 0)) + ' over ' + prog.length + (prog.length === 1 ? ' session.' : ' sessions.') : 'Log each session with a photo of where it stands.'}));
  if (window.PBG) { const it = window.PBG.intro(p, 'make'); if (it) mk.append(el('p', {class: 'muted', text: it})); mk.append(...window.PBG.section(p, 'make')); }
  mk.append(entryForm === 'Progress' ? logForm(() => { entryForm = null; render(); }, {piece: p.id}) : el('button', {type: 'button', class: 'btn primary', onclick: () => { entryForm = 'Progress'; render(); }}, '+ Log a session'));
  prog.forEach((e) => mk.append(entryNode(e)));
  stageNotes(mk, p, 'make');
  box.append(mk);

  // Final
  const fcard = finalCard(p); stageNotes(fcard, p, 'final'); box.append(fcard);
  if (window.PBG) { const fc = el('div', {class: 'card'}, el('h2', {text: 'Check the artwork against the brief'}), ...window.PBG.section(p, 'final')); box.append(fc); const sc = window.PBG.selfCheck(p); if (sc) box.append(sc); }

  // Ready to submit
  const items = readiness(p); const miss = items.filter((x) => !x.ok).length;
  const rd = el('div', {class: 'card'}, el('h2', {text: miss ? 'Ready to submit? ' + miss + ' to finish' : 'Ready to submit ✓'}), el('p', {class: 'muted', text: 'Checked against what the schools asked for in the last cycle. Recheck when applications open in fall 2027.'}));
  const ul = el('ul', {class: 'checklist'});
  items.forEach((x) => ul.append(el('li', {class: x.ok ? 'ok' : 'miss'}, el('span', {text: x.ok ? '✓' : '○'}), el('span', {text: x.label + (x.note ? ': ' + x.note : '')}))));
  rd.append(ul); box.append(rd);

  const fb = D().points.filter((pt) => pt.piece === p.id);
  if (fb.length) { const fc = el('div', {class: 'card'}, el('h2', {text: 'Feedback on this piece'})); fb.forEach((pt) => fc.append(pointNode(pt, true))); box.append(fc); }
}

const STAGE_NAMES = {concept: 'Concept', plan: 'Plan', make: 'Make', final: 'Final'};
let entryEdit = null; let noteAdd = null;
function allImages(p) {
  const out = []; const add = (ids, cap) => (ids || []).forEach((id) => out.push({id, cap}));
  add(p.photos, 'Photo of the piece');
  const gd = p.guide || {}; const T = window.PBG && window.PBG.T;
  const stepTitle = (sid) => (window.PBG && window.PBG.stepTitle(sid)) || 'Guide step';
  Object.entries(gd.photos || {}).forEach(([sid, ids]) => add(ids, 'Guide: ' + stepTitle(sid)));
  entriesOf(p.id).slice().reverse().forEach((e) => add(e.photos, [e.kind === 'Note' ? STAGE_NAMES[e.stage] + ' note' : (e.kind === 'Progress' ? 'Make: ' + (e.stage || 'Session') : e.kind), fmtDate(e.date)].filter(Boolean).join(' · ')));
  add(p.final_photos, 'Final photo');
  return out;
}
function stageNotes(card, p, stage) {
  const notes = entriesOf(p.id, 'Note').filter((e) => e.stage === stage);
  if (notes.length) { card.append(el('p', {class: 'kicker', text: 'Notes and photos'})); notes.forEach((e) => card.append(entryNode(e))); }
  if (noteAdd === p.id + ':' + stage) card.append(noteForm(p.id, stage, null));
  else card.append(el('button', {type: 'button', class: 'link', onclick: () => { noteAdd = p.id + ':' + stage; entryEdit = null; render(); }}, '+ Add a note or photo'));
}
function noteForm(pid, stage, e) {
  const f = el('form', {class: 'form'});
  const t = el('textarea', {rows: '3', placeholder: 'Your note'}); t.value = e ? (e.text || '') : '';
  const keep = e ? (e.photos || []).slice() : [];
  const removed = [];
  const box = el('div');
  const drawKeep = () => box.replaceChildren(thumbs(keep, (i) => { removed.push(keep.splice(i, 1)[0]); drawKeep(); }));
  drawKeep();
  const ph = photoPicker('Add photos');
  let stageSel = null; let mins = null;
  if (e && e.kind === 'Progress') {
    stageSel = select(['Thumbnails', 'Rough', 'Refining', 'Changes after feedback', 'Final'], e.stage || 'Rough');
    mins = input('number', String(e.minutes || 0), {min: '0', max: '1440', step: '5', inputmode: 'numeric'});
  }
  f.append(t);
  if (stageSel) f.append(el('div', {class: 'grid2'}, el('label', {}, 'Stage', stageSel), el('label', {}, 'Minutes', mins)));
  f.append(box, ph.node, el('div', {class: 'row'}, el('button', {type: 'submit', class: 'btn primary'}, 'Save'), el('button', {type: 'button', class: 'btn', onclick: () => { noteAdd = null; entryEdit = null; render(); }}, 'Cancel')));
  f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const added = await savePhotos(ph.input);
    if (e) {
      Object.assign(e, {text: t.value, photos: keep.concat(added), updated_at: nowIso()});
      if (stageSel) { e.stage = stageSel.value; e.minutes = Math.max(0, Number(mins.value) || 0); }
      removed.forEach(photoDel); markFinished(pid);
    } else {
      if (!t.value.trim() && !added.length) return;
      D().entries.push({id: uid(), piece: pid, kind: 'Note', stage, text: t.value, photos: added, date: PB.today(), created_at: nowIso()});
    }
    noteAdd = null; entryEdit = null; save(); render();
  });
  return f;
}
function entryNode(e) {
  if (entryEdit === e.id) return el('div', {class: 'entry'}, el('p', {class: 'kicker', text: 'Edit'}), noteForm(e.piece, e.stage, e));
  const label = e.kind === 'Note' ? 'Note' : (e.kind === 'Progress' ? e.stage : e.kind);
  const n = el('div', {class: 'entry'}, el('p', {class: 'muted', text: [fmtDate(e.date), label, Number(e.minutes) > 0 ? fmtMins(e.minutes) : '', e.updated_at ? 'edited' : ''].filter(Boolean).join(' · ')}));
  if (e.text) n.append(el('p', {text: e.text}));
  if ((e.photos || []).length) n.append(thumbs(e.photos));
  const edit = e.piece ? el('button', {type: 'button', class: 'link small', onclick: () => { entryEdit = e.id; noteAdd = null; render(); }}, 'Edit') : null;
  const del = el('button', {type: 'button', class: 'link small'}, 'Delete');
  const sure = el('button', {type: 'button', class: 'link small danger', hidden: true}, 'Yes, delete it and its photos');
  const keep = el('button', {type: 'button', class: 'link small', hidden: true}, 'Keep it');
  del.onclick = () => { del.hidden = true; sure.hidden = false; keep.hidden = false; };
  keep.onclick = () => { del.hidden = false; sure.hidden = true; keep.hidden = true; };
  sure.onclick = () => { D().entries = D().entries.filter((x) => x.id !== e.id); (e.photos || []).forEach(photoDel); if (e.piece) markFinished(e.piece); save(); render(); };
  n.append(el('div', {class: 'row'}, edit, del, sure, keep));
  return n;
}
function simpleEntryForm(pid, kind) {
  const f = el('form', {class: 'form'});
  const t = el('textarea', {rows: '2', placeholder: kind === 'Idea' ? 'Words, thumbnails, questions, what to try next' : 'What you like about it (optional)'});
  const ph = photoPicker(kind === 'Idea' ? 'Add sketch photos' : 'Add photos');
  f.append(t, ph.node, el('div', {class: 'row'}, el('button', {type: 'submit', class: 'btn primary'}, 'Save'), el('button', {type: 'button', class: 'btn', onclick: () => { entryForm = null; render(); }}, 'Cancel')));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const photos = await savePhotos(ph.input);
    if (!t.value.trim() && !photos.length) return;
    D().entries.push({id: uid(), piece: pid, kind, text: t.value, photos, date: PB.today(), created_at: nowIso()});
    entryForm = null; save(); render();
  });
  return f;
}
function finalCard(p) {
  const f = el('form', {class: 'form'});
  const ph = photoPicker('Add final photo');
  const size = input('text', p.size, {placeholder: 'e.g. 9 x 12 in, or 1920 x 1080 px'});
  const orig = select(['', 'All my own original work', 'My own work using reference material', 'Fan art or a copy (practice only, not for submission)'], p.original);
  orig.options[0].text = 'Choose one';
  const ref = el('textarea', {rows: '2', placeholder: 'What you used, and how and why you used it'}); ref.value = p.reference_credit || '';
  const ai = select(['', 'No AI used', 'AI used'], p.ai_use); ai.options[0].text = 'Choose one';
  const aid = el('textarea', {rows: '2', placeholder: 'Tool, date, prompt, and how it was used'}); aid.value = p.ai_detail || '';
  const stmt = el('textarea', {rows: '4', maxlength: '1200', placeholder: 'Your artist statement'}); stmt.value = p.statement || '';
  const wc = el('p', {class: 'muted'}); const count = () => { const v = stmt.value.trim(); wc.textContent = (v ? v.split(/\s+/).length : 0) + ' words (aim for 250 to 500)'; }; count();
  stmt.addEventListener('input', count);
  const schools = el('div', {class: 'chips'});
  ['Emily Carr', 'Capilano'].forEach((s) => { const cb = el('input', {type: 'checkbox', value: s}); cb.checked = (p.schools || []).includes(s); schools.append(el('label', {class: 'check'}, cb, s)); });
  f.append(thumbs(p.final_photos || [], (i) => { const id = p.final_photos.splice(i, 1)[0]; photoDel(id); markFinished(p.id); save(); render(); }), el('p', {class: 'muted', text: 'Shoot it flat, in daylight, no flash.'}), ph.node,
    el('label', {}, 'Size', size), el('label', {}, 'Originality', orig), el('label', {}, 'Reference credit (Emily Carr asks you to explain any referenced material)', ref),
    el('label', {}, 'AI use', ai), el('label', {}, 'AI details', aid), el('label', {}, 'Artist statement', stmt), window.PBG ? window.PBG.statementHelp() : null, wc, el('p', {class: 'kicker', text: 'Picked for'}), schools,
    el('button', {type: 'submit', class: 'btn primary'}, 'Save final details'));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const added = await savePhotos(ph.input);
    Object.assign(p, {final_photos: (p.final_photos || []).concat(added), size: size.value.trim(), original: orig.value, reference_credit: ref.value, ai_use: ai.value, ai_detail: aid.value, statement: stmt.value, schools: Array.from(schools.querySelectorAll('input:checked')).map((c) => c.value), updated_at: nowIso()});
    markFinished(p.id); save(); flash('Final details saved.'); render();
  });
  return el('div', {class: 'card'}, el('h2', {text: '4. Final'}), f);
}

// ================= slice 5: feedback =================
const GROUPS = [['strength', "What you're doing well", null], ['improve', 'What to improve', 'Done'], ['focus', 'What to work on next', 'Done'], ['practice', 'Exercises and practice', 'Tried']];
let fbForm = false; let noteFor = null; let sumAdd = null; const fbOpen = new Set();
function notesOf(id) { return D().notes.filter((n) => n.on === id).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at))); }
function notesNode(id) {
  const ns = notesOf(id); const box = el('div');
  if (ns.length) { const ul = el('ul', {class: 'notes'}); ns.forEach((n) => ul.append(el('li', {}, el('b', {text: (n.who || 'Note') + ': '}), n.text, ' ', el('button', {type: 'button', class: 'link small', onclick: () => { D().notes = D().notes.filter((x) => x.id !== n.id); save(); render(); }}, 'remove')))); box.append(ul); }
  if (noteFor === id) {
    const f = el('form', {class: 'form'}); const who = input('text', 'Jayden', {list: 'who-list', maxlength: '40'}); const t = el('textarea', {rows: '2', required: true, placeholder: 'e.g. tried this on the hands'});
    f.append(el('div', {class: 'grid2'}, el('label', {}, 'Who', who)), t, el('div', {class: 'row'}, el('button', {type: 'submit', class: 'btn small primary'}, 'Add note'), el('button', {type: 'button', class: 'btn small', onclick: () => { noteFor = null; render(); }}, 'Cancel')));
    f.addEventListener('submit', (e) => { e.preventDefault(); D().notes.push({id: uid(), on: id, who: who.value.trim(), text: t.value, created_at: nowIso()}); noteFor = null; save(); render(); });
    box.append(f);
  } else box.append(el('button', {type: 'button', class: 'link small', onclick: () => { noteFor = id; render(); }}, 'Add note'));
  return box;
}
function pointNode(pt, onPiece) {
  const cb = el('input', {type: 'checkbox'}); cb.checked = !!pt.addressed;
  cb.addEventListener('change', () => { pt.addressed = cb.checked; save(); render(); });
  const n = el('div', {class: 'point' + (pt.addressed ? ' done' : '')}, el('p', {class: 'point-text', text: pt.text}), el('label', {class: 'check'}, cb, 'Worked on'));
  if (!onPiece) {
    const sel = select([['', 'Not tagged']].concat(D().pieces.map((p) => [p.id, p.title])), pt.piece || '');
    sel.addEventListener('change', () => { pt.piece = sel.value; save(); render(); });
    n.append(el('label', {class: 'tagsel'}, 'Piece', sel));
  } else { const fb = D().feedback.find((f) => f.id === pt.feedback); if (fb) n.prepend(el('p', {class: 'muted', text: [fb.school || fb.source, fmtDate(fb.date)].filter(Boolean).join(' · ')})); }
  n.append(notesNode(pt.id));
  return n;
}
function mappedIds() { if (!CATINFO) return null; return new Set(Object.values(CATINFO.categories).flatMap((c) => c.fb).concat(CATINFO.always || [])); }
function renderFeedback() {
  const box = document.getElementById('reviews-body'); if (!box) return;
  box.replaceChildren();
  const mapped = mappedIds();
  box.append(el('div', {class: 'card'}, el('h2', {text: 'Reviews'}), el('p', {class: 'muted', text: 'The points that apply to a category show on that category\'s page in Pieces. General points and the full reviews are here.'})));
  GROUPS.forEach(([g, label, tickWord]) => {
    const items = D().summary.filter((s) => s.group === g && !(mapped && mapped.has(s.id)));
    if (!items.length && sumAdd !== g) return;
    const c = el('div', {class: 'card sum-' + g}, el('h2', {text: label}));
    if (!items.length) c.append(el('p', {class: 'muted', text: 'Nothing here yet.'}));
    items.forEach((s) => {
      const row = el('div', {class: 'point' + (s.done && tickWord === 'Done' ? ' done' : '')}, el('p', {class: 'point-text', text: s.text}));
      const srcs = (s.sources || []).map((id) => D().feedback.find((f) => f.id === id)).filter(Boolean).map((f) => String(f.school || f.source).split(/[,(]/)[0].trim());
      if (srcs.length) row.append(el('p', {class: 'muted small', text: 'From: ' + srcs.join(', ')}));
      if (tickWord) { const cb = el('input', {type: 'checkbox'}); cb.checked = !!s.done; cb.addEventListener('change', () => { s.done = cb.checked; s.done_at = cb.checked ? nowIso() : ''; save(); render(); }); row.append(el('label', {class: 'check'}, cb, tickWord + (s.done && s.done_at && g === 'practice' ? ' (' + fmtDate(s.done_at) + ')' : ''))); }
      const rm = el('button', {type: 'button', class: 'link small'}, 'Remove'); const sure = el('button', {type: 'button', class: 'link small danger', hidden: true}, 'Remove for good');
      rm.onclick = () => { rm.hidden = true; sure.hidden = false; }; sure.onclick = () => { D().summary = D().summary.filter((x) => x.id !== s.id); save(); render(); };
      row.append(notesNode(s.id), el('div', {class: 'row'}, rm, sure));
      c.append(row);
    });
    if (sumAdd === g) {
      const f = el('form', {class: 'inline'}); const t = el('input', {type: 'text', maxlength: '400', placeholder: 'Add a point', required: true});
      f.append(t, el('button', {type: 'submit', class: 'btn small'}, 'Add'));
      f.addEventListener('submit', (e) => { e.preventDefault(); D().summary.push({id: uid(), group: g, text: t.value.trim(), done: false, created_at: nowIso()}); sumAdd = null; save(); render(); });
      c.append(f);
    }
    box.append(c);
  });
  const add = el('select', {class: 'select', 'aria-label': 'Add a general point'}, el('option', {value: '', text: '+ Add a general point to…'}), GROUPS.map(([g, label]) => el('option', {value: g, text: label})));
  add.addEventListener('change', () => { if (add.value) { sumAdd = add.value; render(); } });
  if (!sumAdd) box.append(add);

  const rv = el('div', {class: 'card'}, el('h2', {text: 'Review sessions'}), el('p', {class: 'muted', text: 'Every comment from each review, with notes. Tag a comment to a piece so it shows on that piece.'}));
  if (fbForm) rv.append(feedbackForm()); else rv.append(el('button', {type: 'button', class: 'btn primary', onclick: () => { fbForm = true; render(); }}, '+ Add feedback'));
  if (!D().feedback.length) rv.append(el('p', {class: 'muted', text: 'No reviews yet.'}));
  D().feedback.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).forEach((fb) => {
    const pts = D().points.filter((p) => p.feedback === fb.id).sort((a, b) => (a.order || 0) - (b.order || 0));
    const d = el('details', {class: 'review'}, el('summary', {}, el('b', {text: fb.school || fb.source || 'Feedback'}), el('span', {class: 'muted', text: ' · ' + fmtDate(fb.date) + ' · ' + pts.filter((p) => p.addressed).length + ' of ' + pts.length + ' worked on'})));
    d.open = fbOpen.has(fb.id); d.addEventListener('toggle', () => { if (d.open) fbOpen.add(fb.id); else fbOpen.delete(fb.id); });
    if (fb.reviewer) d.append(el('p', {class: 'muted', text: 'Who: ' + fb.reviewer}));
    if (fb.summary) d.append(el('p', {text: fb.summary}));
    if ((fb.photos || []).length) d.append(thumbs(fb.photos));
    pts.forEach((p) => d.append(pointNode(p, false)));
    const del = el('button', {type: 'button', class: 'link small'}, 'Delete review'); const sure = el('button', {type: 'button', class: 'link small danger', hidden: true}, 'Delete review and its comments for good');
    del.onclick = () => { del.hidden = true; sure.hidden = false; };
    sure.onclick = () => { const ids = pts.map((p) => p.id); D().feedback = D().feedback.filter((x) => x.id !== fb.id); D().points = D().points.filter((p) => p.feedback !== fb.id); D().notes = D().notes.filter((n) => !ids.includes(n.on)); save(); render(); };
    d.append(el('div', {class: 'row'}, del, sure));
    rv.append(d);
  });
  box.append(rv);
}
function feedbackForm() {
  const f = el('form', {class: 'form'});
  const date = input('date', PB.today(), {required: true});
  const source = select(['Portfolio review', 'Teacher', 'Class critique', 'Course or workshop', 'Other'], 'Portfolio review');
  const school = input('text', '', {placeholder: 'e.g. Emily Carr, Art 12', maxlength: '120'});
  const who = input('text', '', {placeholder: 'Name and role', maxlength: '120'});
  const pts = el('textarea', {rows: '4', required: true, placeholder: 'One comment per line'});
  const piece = select([['', 'No piece']].concat(D().pieces.map((p) => [p.id, p.title])), '');
  const ph = photoPicker('Add photos of notes');
  f.append(el('div', {class: 'grid2'}, el('label', {}, 'Date', date), el('label', {}, 'Source', source)), el('label', {}, 'School or class', school), el('label', {}, 'Who gave it', who), el('label', {}, 'Key points (one per line)', pts), el('label', {}, 'Tag all points to a piece (optional)', piece), ph.node,
    el('div', {class: 'row'}, el('button', {type: 'submit', class: 'btn primary'}, 'Add feedback'), el('button', {type: 'button', class: 'btn', onclick: () => { fbForm = false; render(); }}, 'Cancel')));
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const lines = pts.value.split('\n').map((x) => x.replace(/^[-*•]\s*/, '').trim()).filter(Boolean);
    if (!lines.length) return;
    const photos = await savePhotos(ph.input);
    const id = uid();
    D().feedback.push({id, date: date.value, source: source.value, school: school.value.trim(), reviewer: who.value.trim(), photos, created_at: nowIso()});
    lines.forEach((t, i) => D().points.push({id: uid(), feedback: id, order: i + 1, text: t, piece: piece.value, addressed: false, created_at: nowIso()}));
    fbForm = false; fbOpen.add(id); save(); render();
  });
  return f;
}

// ================= app feedback (Feedback tab) =================
const FB_KINDS = ['What works', "What doesn't work", 'A change or new idea', 'A question'];
function renderAppFeedback() {
  const box = document.getElementById('feedback-body'); if (!box) return;
  box.replaceChildren();
  const list = D().appNotes || (D().appNotes = []);
  const kind = select(FB_KINDS, FB_KINDS[0]);
  const t = el('textarea', {class: 'ans', rows: '5', placeholder: 'What works, what doesn\'t, what you\'d change, or a question'});
  const msg = el('p', {class: 'muted small'});
  const send = el('button', {type: 'button', class: 'btn primary'}, 'Send feedback');
  send.onclick = async () => {
    const text = t.value.trim(); if (!text) { msg.textContent = 'Write something first.'; return; }
    const body = 'Portfolio Builder feedback (' + kind.value + ')\n\n' + text + '\n\nApp version ' + (document.getElementById('app-version') || {}).textContent;
    const note = {id: uid(), kind: kind.value, text, created_at: nowIso(), sent: false};
    list.unshift(note); save();
    try {
      if (navigator.share) { await navigator.share({title: 'Portfolio Builder feedback', text: body}); note.sent = true; save(); flash('Feedback sent.'); render(); return; }
    } catch (e) { if (e && e.name === 'AbortError') { msg.textContent = 'Not sent. It is saved below, so you can send it later.'; render(); return; } }
    try { await navigator.clipboard.writeText(body); msg.textContent = 'Copied. Paste it into a text or email.'; } catch (e) { msg.textContent = 'Your phone could not open the share menu. It is saved below.'; }
    render();
  };
  box.append(el('div', {class: 'card'}, el('h2', {text: 'App feedback'}),
    el('p', {class: 'muted', text: 'Share what works and what doesn\'t, what you\'d change or add, or ask a question. Send feedback opens your phone\'s share menu, so you can pick text or email.'}),
    el('label', {class: 'form-inline'}, 'What is it about?', kind), t, el('div', {class: 'row'}, send), msg));
  if (list.length) {
    const c = el('div', {class: 'card'}, el('h2', {text: 'Your feedback'}));
    list.forEach((n) => {
      const again = el('button', {type: 'button', class: 'link small', onclick: async () => {
        try { if (navigator.share) { await navigator.share({title: 'Portfolio Builder feedback', text: 'Portfolio Builder feedback (' + n.kind + ')\n\n' + n.text}); n.sent = true; save(); render(); } } catch (e) { /* cancelled */ }
      }}, n.sent ? 'Send again' : 'Send');
      const del = el('button', {type: 'button', class: 'link small'}, 'Delete'); const yes = el('button', {type: 'button', class: 'link small danger', hidden: true}, 'Yes, delete');
      del.onclick = () => { del.hidden = true; yes.hidden = false; }; yes.onclick = () => { D().appNotes = list.filter((x) => x.id !== n.id); save(); render(); };
      c.append(el('div', {class: 'entry'}, el('p', {class: 'muted', text: [fmtDate(n.created_at), n.kind, n.sent ? 'sent' : 'not sent yet'].join(' · ')}), el('p', {text: n.text}), el('div', {class: 'row'}, again, del, yes)));
    });
    box.append(c);
  }
}

// ================= slice 6: schools =================
// Sources: Emily Carr dates from Emily Carr's admissions application-info page, checked December 4, 2026,
// as recorded in the Build Plan doc. Capilano details from the Build Plan doc; deadline not verified.
const SCHOOLS = [
  {name: 'Emily Carr', min: 10, max: 20,
    dates: [['2027-10-01', 'Applications open'], ['2028-01-15', 'Application and documents due'], ['2028-01-31', 'Portfolio due (ECU Admissions Portal)']],
    asks: ['10 to 20 images plus process pages', 'At least three mediums across the portfolio', 'One of three studio assignments', 'Reflection, about 250 words', 'Program choice, up to 75 words', 'Apply through EducationPlannerBC'],
    source: 'Dates and requirements for Fall 2028 entry, from Emily Carr\'s admissions page, checked December 4, 2026. Recheck when applications open.'},
  {name: 'Capilano', min: 15, max: 24,
    dates: [],
    asks: ['15 to 24 images, with life drawing first', 'Upload through SlideRoom', 'Deadline to confirm (older cycles were around March)'],
    source: 'From the Build Plan doc. The deadline is not verified for the 2028 cycle. Check Capilano\'s own site in fall 2027.'}
];
const FINISHED_TARGET = ['2027-09-30', 'Portfolio finished (plan target)'];
function daysTo(d) { return Math.ceil((Date.parse(d + 'T00:00:00') - Date.parse(PB.today() + 'T00:00:00')) / 864e5); }
function renderSchools() {
  const box = document.getElementById('schools-body'); if (!box) return;
  box.replaceChildren();
  const fd = daysTo(FINISHED_TARGET[0]);
  box.append(el('div', {class: 'card'}, el('h2', {text: FINISHED_TARGET[1]}), el('p', {class: 'big-num', text: String(Math.max(0, fd))}), el('p', {class: 'muted', text: (fd >= 0 ? 'days left, ' : 'days ago, ') + fmtDate(FINISHED_TARGET[0])})));
  SCHOOLS.forEach((s) => {
    const picked = D().pieces.filter((p) => (p.schools || []).includes(s.name));
    const ready = picked.filter((p) => readiness(p).every((x) => x.ok)).length;
    const c = el('div', {class: 'card'}, el('h2', {text: s.name}));
    if (s.dates.length) {
      const dl = el('div', {class: 'dates'});
      s.dates.forEach(([d, label]) => { const n = daysTo(d); dl.append(el('div', {class: 'date'}, el('b', {text: String(Math.max(0, n))}), el('span', {text: (n >= 0 ? 'days to ' : 'passed: ') + label.toLowerCase()}), el('span', {class: 'muted', text: fmtDate(d)}))); });
      c.append(dl);
    } else c.append(el('p', {class: 'muted', text: 'No confirmed dates yet.'}));
    c.append(el('p', {class: 'kicker', text: 'Pieces picked'}), el('p', {text: picked.length + ' picked (asks for ' + s.min + ' to ' + s.max + '), ' + ready + ' ready to submit'}), bar(Math.min(picked.length, s.max), s.max));
    if (picked.length < s.min) c.append(el('p', {class: 'muted', text: (s.min - picked.length) + ' more to reach the minimum. Pick pieces in each piece\'s Final section.'}));
    c.append(el('p', {class: 'kicker', text: 'What they ask for'}));
    const ticks = D().schoolTicks[s.name] || (D().schoolTicks[s.name] = {});
    s.asks.forEach((a) => { const cb = el('input', {type: 'checkbox'}); cb.checked = !!ticks[a]; cb.addEventListener('change', () => { ticks[a] = cb.checked; save(); render(); }); c.append(el('label', {class: 'check row-check' + (ticks[a] ? ' done' : '')}, cb, el('span', {text: a}))); });
    c.append(el('p', {class: 'muted small', text: s.source}));
    box.append(c);
  });
}

// ================= settings: goals, backup, restore =================
function blobToDataUrl(b) { return new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(b); }); }
async function makeBackup() {
  const photos = {};
  for (const id of await photoKeys()) { const b = await photoGet(id); if (b) photos[id] = await blobToDataUrl(b); }
  const payload = {app: 'portfolio-builder', format: 1, exported_at: nowIso(), data: D(), photos};
  const name = 'portfolio-backup-' + PB.today() + '.json';
  const file = new File([JSON.stringify(payload)], name, {type: 'application/json'});
  D().last_backup = nowIso(); save();
  if (navigator.canShare && navigator.canShare({files: [file]})) {
    try { await navigator.share({files: [file], title: name}); flash('Backup ready. Save it to Google Drive.'); render(); return; } catch (e) { if (e && e.name === 'AbortError') { render(); return; } }
  }
  const a = el('a', {href: URL.createObjectURL(file), download: name}); document.body.append(a); a.click(); a.remove();
  flash('Backup saved to Downloads.'); render();
}
let restoreFile = null;
async function readBackup(file) {
  const j = JSON.parse(await file.text());
  if (j.app !== 'portfolio-builder' || !j.data) throw new Error('not a backup');
  return j;
}
async function applyBackup(j) {
  for (const [id, url] of Object.entries(j.photos || {})) { const b = await fetch(url).then((r) => r.blob()); await photoPut(id, b); }
  URLS.clear();
  PB.DATA = j.data; save(); flash('Backup restored.'); render();
}
function countsOf(d) { return `${(d.pieces || []).length} pieces, ${(d.sessions || []).length + (d.entries || []).filter((e) => e.kind === 'Progress').length} sessions, ${(d.feedback || []).length} reviews, ${Object.values(d.steps || {}).filter((s) => s.status === 'Done').length} plan steps done`; }
function renderSettings() {
  const box = document.getElementById('settings-body'); if (!box) return;
  box.replaceChildren();
  const g = D().goals;
  const gf = el('form', {class: 'form'});
  const fields = {}; Object.entries(GOAL_LABEL).forEach(([k, l]) => { fields[k] = input('number', String(g[k] ?? 0), {min: '0', max: k === 'hours' ? '60' : '21', step: k === 'hours' ? '0.5' : '1', inputmode: 'decimal'}); });
  gf.append(el('p', {class: 'muted', text: 'Weeks run Monday to Sunday. Set a goal to 0 to turn it off.'}), el('div', {class: 'grid2'}, Object.entries(GOAL_LABEL).map(([k, l]) => el('label', {}, l, fields[k]))), el('button', {type: 'submit', class: 'btn primary'}, 'Save goals'));
  gf.addEventListener('submit', (e) => { e.preventDefault(); Object.keys(GOAL_LABEL).forEach((k) => { g[k] = Math.max(0, Number(fields[k].value) || 0); }); save(); flash('Goals saved.'); render(); });
  box.append(el('div', {class: 'card'}, el('h2', {text: 'Weekly goals'}), gf));

  const bk = el('div', {class: 'card'}, el('h2', {text: 'Backup'}), el('p', {text: 'Everything in the app is kept on this phone. Save a backup to Google Drive once a week, so nothing is lost if the phone is.'}),
    el('p', {class: 'muted', text: D().last_backup ? 'Last backup: ' + fmtDate(D().last_backup) : 'No backup made yet.'}),
    el('p', {class: 'muted', text: 'This phone holds: ' + countsOf(D()) + '.'}),
    el('button', {type: 'button', class: 'btn primary', onclick: () => makeBackup().catch(() => flash('The backup could not be made.'))}, 'Make a backup'));
  box.append(bk);

  const rs = el('div', {class: 'card'}, el('h2', {text: 'Restore from a backup'}), el('p', {class: 'muted', text: 'Restoring replaces everything on this phone with the backup.'}));
  const inp = el('input', {type: 'file', accept: 'application/json,.json'});
  const msg = el('p');
  const go = el('button', {type: 'button', class: 'btn danger', hidden: true}, 'Replace with this backup');
  inp.addEventListener('change', async () => {
    go.hidden = true; restoreFile = null;
    if (!inp.files[0]) return;
    try { restoreFile = await readBackup(inp.files[0]); msg.textContent = 'Backup from ' + fmtDate(restoreFile.exported_at) + ': ' + countsOf(restoreFile.data) + '.'; go.hidden = false; }
    catch (e) { msg.textContent = 'That file is not a Portfolio Builder backup.'; }
  });
  go.onclick = () => { if (restoreFile) applyBackup(restoreFile).catch(() => flash('The backup could not be restored.')); };
  rs.append(el('label', {class: 'btn photo-btn'}, 'Choose backup file', inp), msg, go);
  box.append(rs);

  if (navigator.storage && navigator.storage.estimate) navigator.storage.estimate().then((e) => { box.append(el('p', {class: 'muted small', text: 'Space used on this phone: about ' + Math.round((e.usage || 0) / 1e6) + ' MB.'})); });
}

// Weekly backup nudge on the Sunday check-in day
(window.PB_TODAY = window.PB_TODAY || []).push((box) => {
  const last = D().last_backup ? dayOf(D().last_backup) : '';
  if (!last || last < addDays(PB.today(), -7)) box.append(el('p', {class: 'nudge'}, 'No backup this week. ', el('button', {type: 'button', class: 'link', onclick: () => PB.show('settings')}, 'Make one in Settings')));
});

(window.PB_RENDER = window.PB_RENDER || []).push(renderPieces, renderSchools, renderFeedback, renderAppFeedback, renderSettings);
window.PBP = {thumbs, photoPicker, savePhotos, photoDel};
window.PBX = {openPiece: (id) => { pieceView = id; pieceForm = null; PB.show('pieces'); render(); window.scrollTo(0, 0); }, newPiece: (d) => { const np = Object.assign({id: uid(), created_at: nowIso(), workflow: 'category', steps: [], final_photos: [], schools: [], photos: [], method: 'From imagination', made: PB.today(), medium: ''}, d); D().pieces.push(np); save(); return np.id; }, readiness, pieceDone, weekStats, streak, finishTimer, startTimer, makeBackup, readBackup, applyBackup, photoKeys, SCHOOLS};
// One-time load of the set-up Portfolio Day feedback (Thomas's yes, December 13, 2026).
async function seedFeedback() {
  const seeds = D().seeds || (D().seeds = {});
  if (seeds.feedback) return;
  try {
    const j = await fetch('data/feedback-seed.json').then((r) => r.json());
    const has = (list, id) => list.some((x) => x.id === id);
    j.feedback.forEach((f) => { if (!has(D().feedback, f.id)) D().feedback.push(f); });
    j.points.forEach((p) => { if (!has(D().points, p.id)) D().points.push(p); });
    j.summary.forEach((x) => { if (!has(D().summary, x.id)) D().summary.push(x); });
    seeds.feedback = nowIso(); save(); render();
  } catch (e) { /* offline on first run: try again next time */ }
}
setTimeout(seedFeedback, 500);
if (PB.PLAN.steps.length) render();
})();
