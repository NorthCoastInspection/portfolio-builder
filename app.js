// Portfolio Builder: slice 1 (installable shell).
const TITLES = {today: 'Today', plan: 'Plan', pieces: 'Pieces', feedback: 'Feedback', schools: 'Schools', settings: 'Settings'};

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
show(location.hash.slice(1) || 'today');

// Offline badge
function netBadge() { document.getElementById('net').hidden = navigator.onLine; }
window.addEventListener('online', netBadge);
window.addEventListener('offline', netBadge);
netBadge();

// Installed or in the browser
const standalone = window.matchMedia('(display-mode: standalone)').matches;
document.getElementById('install-state').textContent = standalone
  ? 'Installed on this phone.'
  : 'Open in Chrome, tap the ⋮ menu, then Add to home screen or Install app.';

// Service worker and the "Update ready" prompt
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const offer = (worker) => {
      if (!worker) return;
      const banner = document.getElementById('update-banner');
      banner.hidden = false;
      document.getElementById('update-btn').onclick = () => worker.postMessage('skip-waiting');
    };
    if (reg.waiting && navigator.serviceWorker.controller) offer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const w = reg.installing;
      if (!w) return;
      w.addEventListener('statechange', () => {
        if (w.state === 'installed' && navigator.serviceWorker.controller) offer(w);
      });
    });
    // Look for a new version when the app comes back to the screen.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update(); });
  });
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloaded) return;
    reloaded = true;
    location.reload();
  });
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data && e.data.version) document.getElementById('app-version').textContent = e.data.version.replace('pb-v', '');
  });
  navigator.serviceWorker.ready.then((r) => r.active && r.active.postMessage('version'));
}
