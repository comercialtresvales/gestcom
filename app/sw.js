/* GestCom PWA — service worker
   Cache leve do app-shell para abrir offline.
   Os DADOS ficam em localStorage (gestcom_cache), não aqui.

   v2.5 (app) — trocar o nome do CACHE a cada publicação força os celulares
   a baixarem a versão nova. A página (index.html) agora é "rede primeiro":
   com internet abre sempre a versão publicada; sem internet usa a do cache. */
const CACHE = 'gestcom-v2.5';
const SHELL = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL).catch(()=>{})));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;            // PUT/POST (gravação) nunca passam pelo cache
  const url = new URL(req.url);

  // Firebase e CDNs: sempre rede (dados frescos), sem cache
  if (url.hostname.includes('firebaseio.com') ||
      url.hostname.includes('cloudflare') ||
      url.hostname.includes('googleapis') ||
      url.hostname.includes('gstatic')) {
    return; // deixa o browser tratar
  }

  // Página do app: rede primeiro (pega a versão nova na hora), cache se estiver offline
  const ehPagina = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  if (ehPagina) {
    e.respondWith(
      fetch(req).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(()=>{});
        }
        return res;
      }).catch(() => caches.match(req).then(c => c || caches.match('./index.html')))
    );
    return;
  }

  // Ícones / manifest: cache-first com atualização em segundo plano
  e.respondWith(
    caches.match(req).then(cached => {
      const net = fetch(req).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(req, copy)).catch(()=>{});
        }
        return res;
      }).catch(() => cached);
      return cached || net;
    })
  );
});
