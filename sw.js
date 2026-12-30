const CACHE = 'casio-fx991cw-v4';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './assets/icon.svg',
  './assets/calculator.webp',
  './assets/calculator-pressed.webp',
  './assets/calculator-compact.webp',
  './assets/calculator-compact-pressed.webp',
  './assets/calculator-wide.webp',
  './assets/calculator-wide-pressed.webp',
  './js/constants.js',
  './js/audio.js',
  './js/math-core.js',
  './js/ast.js',
  './js/apps.js',
  './js/app.js'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
});
