// Service worker: keeps the app working without signal.
// Bump VERSION with every release so phones pick up the new files.
const VERSION = 'pb-v0.17.0';
const SHELL = [
  './',
  './index.html',
  './app.css',
  './app.js',
  './features.js',
  './slice.js',
  './guide.js',
  './manifest.webmanifest',
  './data/plan-steps.json',
  './data/feedback-seed.json',
  './data/slice-worksheets.json',
  './data/class-projects.json',
  './data/categories.json',
  './data/category-workflows.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png'
];

self.addEventListener('install', (event) => {
  // cache: 'reload' skips the browser's own cache, so a new version never picks up old files.
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(SHELL.map((u) => new Request(u, {cache: 'reload'})))));
  // Wait for the person to tap "Update" before taking over.
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
  if (event.data === 'version' && event.source) event.source.postMessage({version: VERSION});
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Pages: app shell from cache, so the app opens offline.
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('./index.html').then((hit) => hit || fetch(req)));
    return;
  }
  event.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
