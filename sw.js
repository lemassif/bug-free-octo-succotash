/* Retro Arcade service worker — caches the whole arcade for offline play. */
const CACHE = 'arcade-v100';
const ASSETS = [
  './',
  './index.html',
  './cubert.html',
  './miner.html',
  './ferrow-light.html',
  './golf.html',
  './golf3d.js',
  './golf-players.js',
  './golf/boulder.bin',
  './golf/boulder.json',
  './golf/brows2.webp',
  './golf/hairTail.webp',
  './golf/lashes2.webp',
  './golf/motion.bin',
  './golf/motion.json',
  './golf/pip.bin',
  './golf/pip.json',
  './golf/shoe-m.webp',
  './golf/shoe-n.webp',
  './golf/skin-e.jpg',
  './golf/wear-m.webp',
  './golf/wear-n.webp',
  './golf/zippy.bin',
  './golf/zippy.json',
  './three.module.min.js',
  './giraffe.html',
  './decathlon.html',
  './decathlon-engine.js',
  './decathlon3d.js',
  './winter.html',
  './winter-engine.js',
  './winter3d.js',
  './winter-rider.js',
  './winter/folds.webp',
  './winter/rider.bin',
  './winter/rider.json',
  './winter/skin.jpg',
  './grandprix.html',
  './grandprix.js',
  './barrel.html',
  './barrel3d.js',
  './vector.html',
  './vector3d.js',
  './shield.html',
  './shield3d.js',
  './tennis.html',
  './tennis3d.js',
  './fidget.html',
  './comet.html',
  './comet.js',
  './ping.html',
  './ping.js',
  './ping-engine.js',
  './bridge.html',
  './bridge.js',
  './bridge-engine.js',
  './fists.html',
  './fists3d.js',
  './fists-body.json',
  './fists-body.bin',
  './dash.html',
  './dash3d.js',
  './chancecraft.html',
  './chancecraft.js',
  './soccer.html',
  './soccer3d.js',
  './soccer-players.js',
  './soccer-crowd.js',
  './soccer/beard.webp',
  './soccer/body.bin',
  './soccer/body.json',
  './soccer/boot-m.webp',
  './soccer/boot-n.webp',
  './soccer/brows.webp',
  './soccer/eye-blue.webp',
  './soccer/eye-brown.webp',
  './soccer/eye-darkbrown.webp',
  './soccer/eye-green.webp',
  './soccer/crowd.webp',
  './soccer/crowd-m.webp',
  './soccer/grass.webp',
  './soccer/hairCrop.webp',
  './soccer/hairMessy.webp',
  './soccer/hairSlick.webp',
  './soccer/hairSwept.webp',
  './soccer/lashes.webp',
  './soccer/motion.bin',
  './soccer/motion.json',
  './soccer/scalp.bin',
  './soccer/shirt-n.webp',
  './soccer/shirt-s.webp',
  './soccer/shorts-n.webp',
  './soccer/shorts-s.webp',
  './soccer/skin-a.jpg',
  './soccer/skin-b.jpg',
  './soccer/skin-c.jpg',
  './soccer/skin-d.jpg',
  './soccer/skin-n.webp',
  './logic.html',
  './logic-engine.js',
  './casino.html',
  './casino.css',
  './casino-core.js',
  './craps.html',
  './craps-engine.js',
  './blackjack.html',
  './blackjack-engine.js',
  './roulette.html',
  './roulette-engine.js',
  './paigow.html',
  './holdem.html',
  './poker-engine.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './icon-180.png'
];
/* Chance Academy lives under ./chance/ and ships its own service
   worker, which caches the curriculum with a narrower scope. This
   one only pre-caches its entry point so the menu link works
   offline; opening it once installs the rest. */
ASSETS.push('./chance/', './chance/index.html', './chance/app.css');

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      // Only clear our own old versions. Chance Academy keeps its
      // curriculum in a 'chance-academy-*' cache under ./chance/ —
      // deleting that here would knock the learning app offline.
      .then((keys) => Promise.all(
        keys.filter((k) => k.startsWith('arcade-') && k !== CACHE).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// Network-first: always show the newest version when online (asking the server whether
// each file changed), and fall back to the saved copy when offline or the network is slow.
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fromCache = async () => (await cache.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? cache.match('./index.html') : undefined) || Response.error();
    try {
      const resp = await Promise.race([
        fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' })),
        new Promise((_, reject) => setTimeout(() => reject(new Error('slow network')), 4000))
      ]);
      if (resp && resp.ok && resp.type === 'basic') cache.put(req, resp.clone()).catch(() => {});
      return resp;
    } catch (err) {
      return (await fromCache()) || Response.error();
    }
  })());
});
