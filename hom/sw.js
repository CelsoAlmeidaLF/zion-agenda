/* ZION Agenda (Angular 21) — Service Worker para GitHub Pages / PWA
 * Estratégia:
 *  - Navegação / HTML: network-first com fallback em cache (garante atualização imediata dos hashes do Angular).
 *  - Chunks com hash (main-*.js, chunk-*.js, styles-*.css) e fontes: cache-first da mesma origem.
 *  - Isolamento de origem compartilhada (celsoalmeidalf.github.io): só gerencia caches com PREFIXO próprio.
 */
const PREFIXO = 'zionhom-'; // fixado por tools/preparar-gh-pages.mjs --hom
const VERSION = PREFIXO + 'v0.10.1-rb1-ng21';
const SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icon-maskable.svg',
  './fonts/nunito-sans-latin.woff2',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(PREFIXO) && k !== VERSION)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Navegação HTML: network-first com fallback offline para ./index.html
  if (req.mode === 'navigate' || url.pathname.endsWith('/index.html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put('./index.html', copy));
          }
          return res;
        })
        .catch(() => caches.match('./index.html').then((r) => r || caches.match('./'))),
    );
    return;
  }

  // Assets estáticos e chunks com hash do Angular: cache-first com preenchimento dinâmico
  event.respondWith(
    caches.match(req).then((cached) => {
      if (cached) return cached;
      return fetch(req).then((res) => {
        if (res.ok && res.type === 'basic') {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
        }
        return res;
      });
    }),
  );
});
