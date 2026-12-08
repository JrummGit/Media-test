// Offline cache. Bump VERSION when files change so phones pick up the update.
const VERSION = 'lp-11';
const FILES = [
  './', 'index.html', 'css/app.css', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/apple-touch-icon.png',
  'js/main.js', 'js/state.js', 'js/ui.js', 'js/audio.js', 'js/fx.js', 'js/rewards.js', 'js/catalog.js', 'js/lobby.js',
  'js/shop.js', 'js/family.js', 'js/solitaire.js', 'js/solitaire-rules.js', 'js/slots/engine.js', 'js/slots/machines.js', 'js/slots/view.js', 'js/slots/extras.js', 'js/slots/features.js', 'js/glitz.js', 'js/music.js', 'js/daily-notes.js', 'js/baci.js', 'js/words.js', 'js/words-rules.js', 'js/beauty.js', 'js/beauty-art.js', 'js/blackjack.js', 'js/voice.js', 'js/voice-library.js', 'js/tour.js', 'js/art.js', 'js/art-pictures.js', 'img/baci.jpg', 'img/baci-face.jpg', 'img/kiba.jpg', 'img/kiba-face.jpg', 'img/max.jpg', 'img/max-face.jpg', 'img/puck.jpg', 'img/puck-face.jpg', 'js/missions.js',
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // voice recordings: let the browser fetch them directly (Safari streams audio in pieces)
  if (e.request.headers.has('range') || url.pathname.includes('/voice/')) return;
  // family.json: always try the network first so new messages show up.
  if (url.pathname.endsWith('family.json')) {
    e.respondWith(fetch(e.request).catch(() => caches.match('family.json')));
    return;
  }
  // Everything else: network first, cache as backup (so updates arrive, and it works offline).
  e.respondWith(
    fetch(e.request)
      .then((r) => {
        const copy = r.clone();
        caches.open(VERSION).then((c) => c.put(e.request, copy));
        return r;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then((r) => r || caches.match('index.html'))),
  );
});
