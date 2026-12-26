// Keeps a copy of the game so it still opens with no connection. Network first, and it always asks the site for changes, so edits arrive on the next visit.
// The copy also steps in when the site answers with an error of its own, such as 503 (a hiccup) or 429 (too many visitors).
const CACHE = 'sworm-18';
const FILES = ['./', 'index.html', 'privacy.html', 'app.webmanifest', 'assets/icon-192.png', 'assets/lilita-one.woff2', 'assets/title-font.json', 'assets/arms.bin', 'assets/monkey.bin', 'assets/music.mp3', ...['arms', 'arms_n', 'icons', 'packs', 'monkey', 'monkey_n', 'hair', 'fur', 'skin', 'flesh', 'stains', 'blood', 'fireball', 'leaves', ...['oak', 'pale', 'pine', 'moss', 'litter', 'mud', 'rock', 'cliff', 'boards'].flatMap((f) => [f, f + '_n'])].map((f) => `assets/${f}.webp`), 'vendor/three.module.js', 'vendor/three.core.js', 'vendor/peerjs.min.js',
  ...['geometries/ConvexGeometry', 'geometries/TextGeometry', 'math/ConvexHull', 'loaders/FontLoader', 'utils/BufferGeometryUtils'].map((f) => `vendor/addons/${f}.js`),
  ...['main', 'layout', 'forest', 'surfaces', 'timber', 'foliage', 'stones', 'textures', 'locomotion', 'avatar', 'ape', 'limbs', 'grips', 'input', 'menu', 'game', 'swarm', 'phases', 'owner', 'arsenal', 'armoury', 'arms', 'gadgets', 'jobs', 'gore', 'puffs', 'burrows', 'wormview', 'audio', 'score', 'net', 'nav', 'crowd', 'coop', 'lobby', 'voice', 'wire', 'settings', 'shop', 'packs', 'till', 'waiting', 'cosmetics', 'wardrobe', 'terrain', 'colliders', 'rng'].map((f) => `src/${f}.js`)];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => /^(knucklewood|sworm)-/.test(n) && n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const kept = () => caches.match(e.request, { ignoreSearch: true });
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(async (r) => { if (r.ok) { const c = r.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); } return r.status === 429 || r.status >= 500 ? await kept() || r : r; }).catch(kept));
});
