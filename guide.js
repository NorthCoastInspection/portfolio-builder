// Portfolio Builder: the art teacher's rubric as the guide inside every piece.
// Concept: artist research and personal connection. Plan: brainstorm, references,
// thumbnails, influence analysis. Final: artist statement prompts, brief checks
// and the six-criteria self-check. Any step can be skipped on a piece.
(() => {
const {el, bar} = PB;
const D = () => PB.DATA;
const save = () => PB.save();
const render = () => PB.render();
let T = null; // template from data/class-projects.json
let WF = null; // per-category steps from data/category-workflows.json
const STAGES = {concept: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'b1'], plan: ['c1', 'c2', 'c3', 'c4'], final: ['d2']};
const words = (t) => { const v = String(t || '').trim(); return v ? v.split(/\s+/).length : 0; };
const stepById = (id) => T && T.parts.flatMap((p) => p.steps).find((s) => s.id === id);
const wfOf = (p) => (!p.class_project && p.workflow !== 'rubric' && WF && WF.workflows[p.category]) || null;
function stepsOf(p, stage) {
  const w = wfOf(p);
  if (w) return w.stages[stage] || [];
  if (!T) return [];
  return (STAGES[stage] || []).map(stepById).filter(Boolean);
}
function stepTitle(id) {
  const s = stepById(id) || (WF && Object.values(WF.workflows).flatMap((w) => Object.values(w.stages).flat()).find((x) => x.id === id));
  return s ? s.title : null;
}
function intro(p, stage) { const w = wfOf(p); return w ? w.intro[stage] + ' Skip any step this piece does not need.' : (stage === 'concept' ? 'Research an artist and connect their themes to your own life. Skip any step this piece does not need.' : null); }
function g(p) { const r = p.guide || (p.guide = {}); ['steps', 'answers', 'photos', 'checks', 'self', 'skipped'].forEach((k) => { if (!r[k] || typeof r[k] !== 'object') r[k] = {}; }); return r; }
function done(p, s) { const r = g(p); if (s.kind === 'checks') return s.list.every((_, i) => r.checks[s.id + ':' + i]); return !!r.steps[s.id]; }
function counts(p, stage) {
  const list = (stage ? stepsOf(p, stage) : ['concept', 'plan', 'make', 'final'].flatMap((st) => stepsOf(p, st))).filter((s) => !g(p).skipped[s.id]);
  return {done: list.filter((s) => done(p, s)).length, total: list.length};
}

function stepNode(p, s) {
  const r = g(p);
  const skipped = !!r.skipped[s.id];
  const ok = done(p, s);
  const n = el('div', {class: 'gstep' + (ok ? ' ok' : '') + (skipped ? ' skipped' : '')});
  const head = el('div', {class: 'cat-head'}, el('b', {text: s.title}));
  if (!skipped && (s.kind === 'text' || s.kind === 'photo')) {
    const cb = el('input', {type: 'checkbox'}); cb.checked = !!r.steps[s.id];
    cb.addEventListener('change', () => { r.steps[s.id] = cb.checked; save(); render(); });
    head.append(el('label', {class: 'check'}, cb, ok ? 'Done ✓' : 'Done'));
  }
  n.append(head);
  if (skipped) {
    n.append(el('p', {class: 'muted small', text: 'Skipped for this piece.'}), el('button', {type: 'button', class: 'link small', onclick: () => { delete r.skipped[s.id]; save(); render(); }}, 'Bring it back'));
    return n;
  }
  n.append(el('p', {text: s.prompt}));
  if (s.list && s.kind !== 'checks') { const ul = el('ul', {class: 'tips'}); s.list.forEach((t) => ul.append(el('li', {text: t}))); n.append(ul); }
  if (s.kind === 'checks') s.list.forEach((t, i) => { const cb = el('input', {type: 'checkbox'}); cb.checked = !!r.checks[s.id + ':' + i]; cb.addEventListener('change', () => { r.checks[s.id + ':' + i] = cb.checked; save(); render(); }); n.append(el('label', {class: 'check row-check' + (cb.checked ? ' done' : '')}, cb, el('span', {text: t}))); });
  (s.tips || []).forEach((t) => n.append(el('p', {class: 'muted small', text: t})));
  if (s.kind === 'photo') {
    const ids = r.photos[s.id] || [];
    if (s.min_photos) n.append(el('p', {class: ids.length >= s.min_photos ? 'muted small' : 'nudge-left', text: ids.length + ' of at least ' + s.min_photos + ' added'}));
    n.append(window.PBP.thumbs(ids, (k) => { const gone = ids.splice(k, 1)[0]; window.PBP.photoDel(gone); save(); render(); }));
    const ph = window.PBP.photoPicker('Add photos');
    const sv = el('button', {type: 'button', class: 'btn small'}, 'Save photos');
    sv.onclick = async () => { const added = await window.PBP.savePhotos(ph.input); if (!added.length) return; r.photos[s.id] = ids.concat(added); save(); render(); };
    n.append(ph.node, sv);
  }
  if (s.kind === 'text' || s.kind === 'photo') {
    const t = el('textarea', {class: 'ans', rows: String(s.rows || (s.kind === 'text' ? 3 : 2)), placeholder: s.kind === 'text' ? 'Write here' : 'Notes on each one'});
    t.value = r.answers[s.id] || '';
    const wc = s.words ? el('p', {class: 'muted small'}) : null;
    const count = () => { if (!wc) return; const k = words(t.value); const [lo, hi] = s.words; wc.textContent = k + ' words (aim for ' + lo + ' to ' + hi + ')'; };
    t.addEventListener('input', count); t.addEventListener('change', () => { r.answers[s.id] = t.value; save(); });
    count(); n.append(t); if (wc) n.append(wc);
  }
  n.append(el('button', {type: 'button', class: 'link small', onclick: () => { r.skipped[s.id] = true; save(); render(); }}, 'Skip for this piece'));
  return n;
}

function switchNode(p) {
  if (p.class_project || !WF || !WF.workflows[p.category]) return null;
  const toCat = p.workflow === 'rubric';
  return el('div', {class: 'row'}, el('button', {type: 'button', class: 'link small', onclick: () => { p.workflow = toCat ? 'category' : 'rubric'; save(); render(); }},
    toCat ? 'Use the ' + p.category + ' steps instead' : 'Use the art class project steps instead'),
    el('span', {class: 'muted small', text: ' Answers on both sets are kept.'}));
}
// One-time: pieces made before category steps keep the art class steps.
function keepOldPieces() {
  const seeds = D().seeds || (D().seeds = {});
  if (seeds.workflows) return;
  D().pieces.forEach((p) => { if (!p.workflow) p.workflow = 'rubric'; });
  seeds.workflows = new Date().toISOString(); save();
}

// Steps for one stage of a piece, as nodes to add to that stage's card.
function section(p, stage) {
  const list = stepsOf(p, stage);
  if (!list.length) return [];
  const c = counts(p, stage);
  const out = [el('p', {class: 'muted', text: c.done + ' of ' + c.total + ' guide steps done'}), bar(c.done, c.total)];
  list.forEach((s) => out.push(stepNode(p, s)));
  return out;
}
function statementHelp() {
  const s = stepById('e1'); if (!s) return null;
  const ul = el('ul', {class: 'tips'}); s.list.forEach((t) => ul.append(el('li', {text: t})));
  return el('div', {}, el('p', {class: 'muted small', text: 'The artist statement explains (aim for 250 to 500 words):'}), ul);
}
function selfCheck(p) {
  if (!T) return null;
  const r = g(p);
  const c = el('div', {class: 'card'}, el('h2', {text: 'Self-check against the rubric'}), el('p', {class: 'muted', text: 'Pick where you think this piece sits now. Check again before you hand it in.'}));
  T.rubric.forEach((cr) => {
    const pick = r.self[cr.id];
    const chips = el('div', {class: 'chips'});
    T.levels.forEach((lv, i) => chips.append(el('button', {type: 'button', class: 'chip', 'aria-pressed': pick === i ? 'true' : 'false', onclick: () => { if (pick === i) delete r.self[cr.id]; else r.self[cr.id] = i; save(); render(); }}, lv)));
    c.append(el('div', {class: 'point'}, el('b', {text: cr.name}), chips, el('p', {class: 'muted small', text: pick != null ? T.levels[pick] + ': ' + cr.levels[pick] : 'Not checked yet'})));
  });
  return c;
}
function classBanner(p) {
  if (!T || p.class_project !== T.id) return null;
  const due = el('input', {type: 'date', class: 'select'}); due.value = p.due || '';
  due.addEventListener('change', () => { p.due = due.value; save(); render(); });
  const dn = p.due ? Math.ceil((Date.parse(p.due + 'T00:00:00') - Date.parse(PB.today() + 'T00:00:00')) / 864e5) : null;
  return el('div', {class: 'card class-banner'}, el('p', {class: 'kicker', text: 'Art class project · ' + T.course}), el('h2', {text: T.title}), el('p', {text: T.overview}), el('p', {class: 'muted', text: T.question}),
    el('label', {class: 'form-inline'}, 'Due date (from your teacher)', due),
    dn != null ? el('p', {class: dn < 0 ? 'nudge-left' : 'muted', text: dn >= 0 ? dn + ' days left' : 'The due date has passed'}) : null,
    el('p', {class: 'muted small', text: T.source}));
}

// One-time: turn the class project into Piece 1, carrying over anything entered.
function makePieceOne() {
  if (!T) return;
  const seeds = D().seeds || (D().seeds = {});
  if (seeds.classPiece) return;
  const old = (D().projects || {})[T.id] || null;
  let p = old && old.piece ? D().pieces.find((x) => x.id === old.piece) : null;
  if (!p) p = D().pieces.find((x) => x.class_project === T.id);
  if (!p) {
    const id = window.PBX.newPiece({title: T.title, category: 'Illustration and storytelling', notes: 'Art class project, from the teacher\'s project sheet and rubric.'});
    p = D().pieces.find((x) => x.id === id);
    p.created_at = '2026-12-01T00:00:00.000Z'; // sorts first in its category
  }
  p.class_project = T.id;
  const r = g(p);
  if (old) {
    Object.assign(r.steps, old.steps || {}); Object.assign(r.answers, old.answers || {}); Object.assign(r.checks, old.checks || {});
    for (const [k, v] of Object.entries(old.photos || {})) r.photos[k] = (r.photos[k] || []).concat(v);
    for (const [k, v] of Object.entries(old.self || {})) if (v != null) r.self[k] = v;
    if (old.due && !p.due) p.due = old.due;
    if (old.answers && old.answers.e1 && !p.statement) p.statement = old.answers.e1;
  }
  seeds.classPiece = new Date().toISOString(); save(); render();
}
const pieceOne = () => T && D().pieces.find((x) => x.class_project === T.id);

// Plan shortcut to Piece 1.
function renderShortcut() {
  const box = document.getElementById('projects-body'); if (!box || !T) return;
  box.replaceChildren();
  if (window.PBS && window.PBS.isOpen()) return;
  const p = pieceOne(); if (!p) return;
  const c = counts(p);
  const dn = p.due ? Math.ceil((Date.parse(p.due + 'T00:00:00') - Date.parse(PB.today() + 'T00:00:00')) / 864e5) : null;
  box.append(el('div', {class: 'card'}, el('h2', {text: 'Art class project'}),
    el('button', {type: 'button', class: 'ws-row', onclick: () => window.PBX.openPiece(p.id)},
      el('span', {class: 'ws-num', text: '★'}),
      el('span', {class: 'ws-main'}, el('b', {text: p.title}), el('span', {class: 'muted', text: c.done + ' of ' + c.total + ' guide steps · ' + (dn == null ? 'No due date set' : (dn >= 0 ? 'Due in ' + dn + ' days' : 'Due date passed'))})),
      el('span', {class: 'status' + (window.PBX.pieceDone(p) ? ' s-done' : ' s-in-progress'), text: 'Open'}))));
}
(window.PB_RENDER = window.PB_RENDER || []).push(renderShortcut);
fetch('data/class-projects.json').then((r) => r.json()).then((j) => { T = j.projects[0]; makePieceOne(); render(); }).catch(() => {});
fetch('data/category-workflows.json').then((r) => r.json()).then((j) => { WF = j; keepOldPieces(); render(); }).catch(() => {});
window.PBG = {section, selfCheck, statementHelp, classBanner, counts, intro, switchNode, stepTitle, get WF() { return WF; }, get T() { return T; }, makePieceOne};
})();
