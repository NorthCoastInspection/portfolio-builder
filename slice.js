// Portfolio Builder: project slice worksheets (in Plan).
(() => {
const {el, bar} = PB;
const D = () => PB.DATA;
const save = () => PB.save();
const render = () => PB.render();
let WS = [];
let open = null;
const STATUSES = ['Not started', 'In progress', 'Done'];
const fmtMins = (v) => { const m = Math.round(Number(v) || 0); const h = Math.floor(m / 60); const r = m % 60; return h && r ? `${h} h ${r} min` : (h ? `${h} h` : `${r} min`); };
function rec(id) { const all = D().ws || (D().ws = {}); return all[id] || (all[id] = {status: 'Not started', steps: {}, answers: {}, photos: {}, done: {}}); }
function touch(id) { const r = rec(id); if (r.status === 'Not started') r.status = 'In progress'; r.updated_at = new Date().toISOString(); }
const stepsDone = (w) => w.steps.filter((s) => rec(w.id).steps[s.id]).length;

function listCard() {
  const c = el('div', {class: 'card'}, el('h2', {text: 'Project slice'}), el('p', {class: 'muted', text: 'One original character, taken through every stage a studio would use, ending in about 10 seconds of animation. Each part has a guided worksheet.'}));
  const done = WS.filter((w) => rec(w.id).status === 'Done').length;
  c.append(el('p', {text: done + ' of ' + WS.length + ' parts done'}), bar(done, WS.length));
  let stage = '';
  WS.forEach((w) => {
    if (w.stage !== stage) { stage = w.stage; c.append(el('p', {class: 'kicker', text: stage})); }
    const r = rec(w.id); const nd = stepsDone(w);
    c.append(el('button', {type: 'button', class: 'ws-row' + (r.status === 'Done' ? ' done' : ''), onclick: () => { open = w.id; render(); window.scrollTo(0, 0); }},
      el('span', {class: 'ws-num', text: String(w.order)}),
      el('span', {class: 'ws-main'}, el('b', {text: w.part}), el('span', {class: 'muted', text: w.when + ' · ' + nd + ' of ' + w.steps.length + ' steps'})),
      el('span', {class: 'status s-' + r.status.replace(' ', '-').toLowerCase(), text: r.status})));
  });
  return c;
}

function sheet(w) {
  const r = rec(w.id); const box = el('div', {class: 'stack'});
  const i = WS.findIndex((x) => x.id === w.id);
  const nav = el('div', {class: 'row'}, el('button', {type: 'button', class: 'btn', onclick: () => { open = null; render(); }}, '← Plan'),
    i > 0 ? el('button', {type: 'button', class: 'btn small', onclick: () => { open = WS[i - 1].id; render(); window.scrollTo(0, 0); }}, 'Previous') : null,
    i < WS.length - 1 ? el('button', {type: 'button', class: 'btn small', onclick: () => { open = WS[i + 1].id; render(); window.scrollTo(0, 0); }}, 'Next') : null);
  box.append(nav);
  const st = el('select', {class: 'select', 'aria-label': 'Part status'}, STATUSES.map((s) => el('option', {value: s, text: s}))); st.value = r.status;
  st.addEventListener('change', () => { r.status = st.value; save(); render(); });
  const nd = stepsDone(w);
  box.append(el('div', {class: 'card'}, el('p', {class: 'kicker', text: 'Project slice · ' + w.stage + ' · ' + w.when}), el('h2', {text: w.order + '. ' + w.part}),
    el('p', {class: 'lead', text: w.goal}), el('p', {class: 'muted', text: w.why}), el('p', {class: 'muted', text: 'Time: ' + w.time}),
    el('p', {text: nd + ' of ' + w.steps.length + ' steps done'}), bar(nd, w.steps.length),
    el('label', {class: 'form-inline'}, 'Part status', st),
    nd === w.steps.length && r.status !== 'Done' ? el('p', {class: 'muted', text: 'Every step is done. Set the part to Done when you are happy with it.'}) : null));

  w.steps.forEach((s, k) => {
    const done = !!r.steps[s.id];
    const cb = el('input', {type: 'checkbox'}); cb.checked = done;
    cb.addEventListener('change', () => { r.steps[s.id] = cb.checked; touch(w.id); save(); render(); });
    const c = el('div', {class: 'card ws-step' + (done ? ' goal-done' : '')},
      el('div', {class: 'cat-head'}, el('h2', {text: 'Step ' + (k + 1) + ': ' + s.title}), el('label', {class: 'check'}, cb, done ? 'Done ✓' : 'Done')),
      el('p', {class: 'muted', text: 'About ' + fmtMins(s.min)}), el('p', {text: s.prompt}));
    if (s.kind === 'photo') {
      const ids = r.photos[s.id] || [];
      c.append(window.PBP.thumbs(ids, (n) => { const gone = ids.splice(n, 1)[0]; window.PBP.photoDel(gone); save(); render(); }));
      const ph = window.PBP.photoPicker('Add photos');
      const sv = el('button', {type: 'button', class: 'btn small'}, 'Save photos');
      sv.onclick = async () => { const added = await window.PBP.savePhotos(ph.input); if (!added.length) return; r.photos[s.id] = ids.concat(added); touch(w.id); save(); render(); };
      c.append(ph.node, sv);
    }
    if (s.kind === 'text' || s.kind === 'photo') {
      const t = el('textarea', {class: 'ans', rows: s.kind === 'text' ? '3' : '2', placeholder: s.kind === 'text' ? 'Write here' : 'Notes (optional)'});
      t.value = r.answers[s.id] || '';
      t.addEventListener('change', () => { r.answers[s.id] = t.value; if (t.value.trim()) touch(w.id); save(); });
      c.append(t);
    }
    box.append(c);
  });

  const dn = el('div', {class: 'card'}, el('h2', {text: 'Done when'}));
  w.done.forEach((d, k) => { const cb = el('input', {type: 'checkbox'}); cb.checked = !!r.done[k]; cb.addEventListener('change', () => { r.done[k] = cb.checked; save(); render(); }); dn.append(el('label', {class: 'check row-check' + (r.done[k] ? ' done' : '')}, cb, el('span', {text: d}))); });
  box.append(dn);
  const tp = el('div', {class: 'card'}, el('h2', {text: 'Tips'})); const ul = el('ul', {class: 'tips'}); w.tips.forEach((t) => ul.append(el('li', {text: t}))); tp.append(ul); box.append(tp);
  box.append(el('div', {class: 'row'}, el('button', {type: 'button', class: 'btn', onclick: () => { open = null; render(); }}, '← Plan'), i < WS.length - 1 ? el('button', {type: 'button', class: 'btn primary', onclick: () => { open = WS[i + 1].id; render(); window.scrollTo(0, 0); }}, 'Next worksheet') : null));
  return box;
}

function renderSlice() {
  const box = document.getElementById('slice-body'); const plan = document.getElementById('plan-body');
  if (!box || !WS.length) return;
  box.replaceChildren();
  const w = open && WS.find((x) => x.id === open);
  plan.hidden = !!w || (window.PBC && document.getElementById('projects-body') && document.getElementById('projects-body').dataset.open === '1');
  box.append(w ? sheet(w) : listCard());
}
(window.PB_RENDER = window.PB_RENDER || []).push(renderSlice);
fetch('data/slice-worksheets.json').then((r) => r.json()).then((j) => { WS = j.worksheets.sort((a, b) => a.order - b.order); renderSlice(); }).catch(() => {});
window.PBS = {get WS() { return WS; }, rec, isOpen: () => !!open, openSheet: (id) => { open = id; render(); }};
})();
