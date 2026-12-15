// Portfolio Builder: class projects (in Plan). First one: the art class
// Artist Research & Personal Response Project.
(() => {
const {el, bar} = PB;
const D = () => PB.DATA;
const save = () => PB.save();
const render = () => PB.render();
let PROJECTS = [];
let open = null;
const words = (t) => { const v = String(t || '').trim(); return v ? v.split(/\s+/).length : 0; };
function rec(id) { const all = D().projects || (D().projects = {}); return all[id] || (all[id] = {due: '', steps: {}, answers: {}, photos: {}, checks: {}, self: {}, piece: ''}); }
const allSteps = (p) => p.parts.flatMap((x) => x.steps);
function stepOk(p, s) {
  const r = rec(p.id);
  if (s.kind === 'piece') return !!(r.piece && (D().pieces || []).some((x) => x.id === r.piece) && window.PBX.pieceDone(D().pieces.find((x) => x.id === r.piece)));
  if (s.kind === 'checks') return s.list.every((_, i) => r.checks[s.id + ':' + i]);
  return !!r.steps[s.id];
}
function daysTo(d) { return Math.ceil((Date.parse(d + 'T00:00:00') - Date.parse(PB.today() + 'T00:00:00')) / 864e5); }

function listCard() {
  const c = el('div', {class: 'card'}, el('h2', {text: 'Class projects'}));
  PROJECTS.forEach((p) => {
    const r = rec(p.id); const steps = allSteps(p); const nd = steps.filter((s) => stepOk(p, s)).length;
    const due = r.due ? (daysTo(r.due) >= 0 ? 'Due in ' + daysTo(r.due) + ' days' : 'Due date passed') : 'No due date set';
    c.append(el('button', {type: 'button', class: 'ws-row', onclick: () => { open = p.id; render(); window.scrollTo(0, 0); }},
      el('span', {class: 'ws-num', text: '★'}),
      el('span', {class: 'ws-main'}, el('b', {text: p.title}), el('span', {class: 'muted', text: nd + ' of ' + steps.length + ' steps · ' + due})),
      el('span', {class: 'status' + (nd === steps.length ? ' s-done' : (nd ? ' s-in-progress' : '')), text: nd === steps.length ? 'Done' : (nd ? 'In progress' : 'Not started')})));
  });
  return c;
}

function stepCard(p, s, n) {
  const r = rec(p.id);
  const ok = stepOk(p, s);
  const c = el('div', {class: 'card ws-step' + (ok ? ' goal-done' : '')});
  const head = el('div', {class: 'cat-head'}, el('h2', {text: n + '. ' + s.title}));
  if (s.kind === 'text' || s.kind === 'photo') {
    const cb = el('input', {type: 'checkbox'}); cb.checked = !!r.steps[s.id];
    cb.addEventListener('change', () => { r.steps[s.id] = cb.checked; save(); render(); });
    head.append(el('label', {class: 'check'}, cb, ok ? 'Done ✓' : 'Done'));
  }
  c.append(head, el('p', {text: s.prompt}));
  if (s.list) { const ul = el('ul', {class: 'tips'}); s.list.forEach((t, i) => {
    if (s.kind === 'checks') { const cb = el('input', {type: 'checkbox'}); cb.checked = !!r.checks[s.id + ':' + i]; cb.addEventListener('change', () => { r.checks[s.id + ':' + i] = cb.checked; save(); render(); }); c.append(el('label', {class: 'check row-check' + (cb.checked ? ' done' : '')}, cb, el('span', {text: t}))); }
    else ul.append(el('li', {text: t}));
  }); if (s.kind !== 'checks') c.append(ul); }
  (s.tips || []).forEach((t) => c.append(el('p', {class: 'muted small', text: t})));
  if (s.kind === 'photo') {
    const ids = r.photos[s.id] || [];
    if (s.min_photos) c.append(el('p', {class: ids.length >= s.min_photos ? 'muted' : 'nudge-left', text: ids.length + ' of at least ' + s.min_photos + ' added'}));
    c.append(window.PBP.thumbs(ids, (k) => { const gone = ids.splice(k, 1)[0]; window.PBP.photoDel(gone); save(); render(); }));
    const ph = window.PBP.photoPicker('Add photos');
    const sv = el('button', {type: 'button', class: 'btn small'}, 'Save photos');
    sv.onclick = async () => { const added = await window.PBP.savePhotos(ph.input); if (!added.length) return; r.photos[s.id] = ids.concat(added); save(); render(); };
    c.append(ph.node, sv);
  }
  if (s.kind === 'text' || s.kind === 'photo') {
    const t = el('textarea', {class: 'ans', rows: String(s.rows || (s.kind === 'text' ? 4 : 3)), placeholder: s.kind === 'text' ? 'Write here' : 'Notes on each one'});
    t.value = r.answers[s.id] || '';
    const wc = s.words ? el('p', {class: 'muted small'}) : null;
    const count = () => { if (!wc) return; const n = words(t.value); const [lo, hi] = s.words; wc.textContent = n + ' words (aim for ' + lo + ' to ' + hi + ')' + (n > hi ? ', a little long' : (n && n < lo ? ', keep going' : '')); };
    t.addEventListener('input', count);
    t.addEventListener('change', () => { r.answers[s.id] = t.value; save(); });
    count(); c.append(t); if (wc) c.append(wc);
  }
  if (s.kind === 'piece') {
    const pc = r.piece && (D().pieces || []).find((x) => x.id === r.piece);
    if (pc) {
      c.append(el('p', {}, 'Linked piece: ', el('b', {text: pc.title || 'Untitled'}), ' · ' + (window.PBX.pieceDone(pc) ? 'Done' : 'Not finished yet (add a final photo or a Final session)')));
      c.append(el('div', {class: 'row'}, el('button', {type: 'button', class: 'btn small primary', onclick: () => { window.PBX.openPiece(pc.id); }}, 'Open piece'), el('button', {type: 'button', class: 'link small', onclick: () => { r.piece = ''; save(); render(); }}, 'Unlink')));
    } else {
      const sel = el('select', {class: 'select', 'aria-label': 'Link a piece'}, el('option', {value: '', text: 'Link an existing piece…'}), (D().pieces || []).map((x) => el('option', {value: x.id, text: x.title || 'Untitled'})));
      sel.addEventListener('change', () => { if (sel.value) { r.piece = sel.value; save(); render(); } });
      c.append(el('button', {type: 'button', class: 'btn primary', onclick: () => {
        const id = window.PBX.newPiece({title: 'Artist research final artwork', category: 'Illustration and storytelling', notes: 'Final artwork for the art class Artist Research & Personal Response Project.'});
        r.piece = id; save(); window.PBX.openPiece(id);
      }}, '+ Create the piece'), D().pieces.length ? sel : null);
    }
  }
  return c;
}

function sheet(p) {
  const r = rec(p.id); const box = el('div', {class: 'stack'});
  const steps = allSteps(p); const nd = steps.filter((s) => stepOk(p, s)).length;
  box.append(el('div', {class: 'row'}, el('button', {type: 'button', class: 'btn', onclick: () => { open = null; render(); }}, '← Plan')));
  const due = el('input', {type: 'date', class: 'select'}); due.value = r.due || '';
  due.addEventListener('change', () => { r.due = due.value; save(); render(); });
  const dn = r.due ? daysTo(r.due) : null;
  box.append(el('div', {class: 'card'}, el('p', {class: 'kicker', text: p.course}), el('h2', {text: p.title}), el('p', {class: 'lead', text: p.overview}),
    el('p', {class: 'muted', text: p.question}),
    el('p', {text: nd + ' of ' + steps.length + ' steps done'}), bar(nd, steps.length),
    el('label', {class: 'form-inline'}, 'Due date (from your teacher)', due),
    dn != null ? el('p', {class: dn < 0 ? 'nudge-left' : 'muted', text: dn >= 0 ? dn + ' days left' : 'The due date has passed'}) : null,
    el('p', {class: 'muted small', text: p.source})));
  let n = 0;
  p.parts.forEach((part) => {
    box.append(el('div', {class: 'part-head'}, el('h2', {text: part.title}), el('p', {class: 'muted', text: part.goal})));
    part.steps.forEach((s) => box.append(stepCard(p, s, ++n)));
  });
  const rb = el('div', {class: 'card'}, el('h2', {text: 'Self-check against the rubric'}), el('p', {class: 'muted', text: 'Pick where you think the work sits now. Check again before you hand it in.'}));
  p.rubric.forEach((c) => {
    const pick = r.self[c.id];
    const chips = el('div', {class: 'chips'});
    p.levels.forEach((lv, i) => chips.append(el('button', {type: 'button', class: 'chip', 'aria-pressed': pick === i ? 'true' : 'false', onclick: () => { r.self[c.id] = pick === i ? undefined : i; save(); render(); }}, lv)));
    rb.append(el('div', {class: 'point'}, el('b', {text: c.name}), chips, el('p', {class: 'muted small', text: pick != null ? p.levels[pick] + ': ' + c.levels[pick] : 'Not checked yet'})));
  });
  box.append(rb);
  box.append(el('div', {class: 'row'}, el('button', {type: 'button', class: 'btn', onclick: () => { open = null; render(); }}, '← Plan')));
  return box;
}

function renderProjects() {
  const box = document.getElementById('projects-body'); if (!box || !PROJECTS.length) return;
  box.replaceChildren();
  const p = open && PROJECTS.find((x) => x.id === open);
  box.dataset.open = p ? '1' : '';
  const sl = document.getElementById('slice-body');
  if (p) { document.getElementById('plan-body').hidden = true; if (sl) sl.hidden = true; box.append(sheet(p)); }
  else { if (sl) sl.hidden = false; document.getElementById('plan-body').hidden = !!(window.PBS && window.PBS.isOpen()); if (!(window.PBS && window.PBS.isOpen())) box.append(listCard()); }
}
(window.PB_RENDER = window.PB_RENDER || []).push(renderProjects);
fetch('data/class-projects.json').then((r) => r.json()).then((j) => { PROJECTS = j.projects; render(); }).catch(() => {});
window.PBC = {get PROJECTS() { return PROJECTS; }, rec, stepOk, openProject: (id) => { open = id; render(); }};
})();
