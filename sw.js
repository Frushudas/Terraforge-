const VERSION = '1.1.0';
const SCOPE = self.registration.scope;
const CACHE_PREFIX = `terraforge:${SCOPE}:`;
const CACHE_NAME = `${CACHE_PREFIX}${VERSION}`;
const INDEX_URL = new URL('index.html', SCOPE).href;
const ASSET_URLS = new Set([
  'index.html',
  'styles.css',
  'manifest.webmanifest',
  'icons/apple-touch-icon.png',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'js/main.js',
  'js/ui.js',
  'js/world.js',
  'js/render.js',
  'js/player.js',
  'js/game.js',
  'js/audio.js',
  'js/save.js',
  'js/town.js',
  'js/industry.js',
  'js/equipment.js',
  'js/research.js',
  'js/power.js',
  'js/infrastructure.js',
].map(path => new URL(path, SCOPE).href));

self.addEventListener('install', event => {
  // A new shell waits for the current game's tabs to close before activating.
  event.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(
    [...ASSET_URLS].map(url => new Request(url, { cache: 'reload' })),
  )));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const atHome = request.mode === 'navigate' && url.href === SCOPE;
  const assetUrl = atHome ? INDEX_URL : url.href;
  if (!ASSET_URLS.has(assetUrl)) return;

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    return (await cache.match(assetUrl)) || fetch(request);
  })());
});
