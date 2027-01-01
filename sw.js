/* F2S offline-first service worker. Bump VERSION on every deploy. */
const VERSION = 'f2s-v11';
const SHELL = VERSION + '-shell';
const RUNTIME = 'f2s-runtime'; // not versioned: CDN libraries survive deploys, so offline never loses React/Supabase
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './f2s-deeplink.js'];
// Third-party files the app needs offline
const CDN = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2',
  'https://cdnjs.cloudflare.com/ajax/libs/react/18.2.0/umd/react.production.min.js',
  'https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.2.0/umd/react-dom.production.min.js',
  'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;700&display=swap',
];

// Make sure every CDN file is in the cache (re-tries whatever is missing). Safe to call often.
function warmCdn() {
  return caches.open(RUNTIME).then((c) =>
    Promise.all(CDN.map((u) =>
      c.match(u).then((hit) => hit || fetch(u, { mode: 'no-cors' }).then((r) => c.put(u, r)))
        .catch(() => null)
    ))
  );
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    Promise.all([
      caches.open(SHELL).then((c) => Promise.all(CORE.map((u) => c.add(u).catch(() => null)))),
      warmCdn(),
    ])
  );
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !k.startsWith(VERSION) && k !== RUNTIME).map((k) => caches.delete(k)))
    ).then(() => warmCdn()).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

function isLive(url) {
  // Never cache live data / auth / realtime
  return url.hostname.endsWith('.supabase.co') || url.hostname.endsWith('.supabase.in');
}

// Network first, but give up after `ms` so a weak connection still opens the cached app.
function fetchWithTimeout(req, ms) {
  return new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(req).then((r) => { clearTimeout(t); resolve(r); }, (err) => { clearTimeout(t); reject(err); });
  });
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (isLive(url)) return;
  if (url.protocol !== 'https:' && url.hostname !== 'localhost') return;

  // Page navigations: network first (fresh deploys), cached app shell when offline / slow.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetchWithTimeout(req, 4000)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL).then((c) => c.put('./index.html', copy));
            e.waitUntil(warmCdn()); // online now: top up the offline copy of React/Supabase
          }
          return res;
        })
        .catch(() =>
          caches.match('./index.html').then((r) => r || caches.match('./'))
            .then((r) => r || new Response('Offline', { status: 503 }))
        )
    );
    return;
  }

  // Everything else: cache first, refresh in background.
  e.respondWith(
    caches.match(req).then((cached) => {
      const refresh = fetch(req)
        .then((res) => {
          // 206 (range) responses cannot be cached
          if (res && (res.status === 200 || res.type === 'opaque')) {
            const copy = res.clone();
            caches.open(RUNTIME).then((c) => c.put(req, copy)).catch(() => null);
          }
          return res;
        })
        .catch(() => cached || Response.error());
      return cached || refresh;
    })
  );
});

/* ---------- Push notifications (heads-up capable) ---------- */
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (_) { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(
    self.registration.showNotification(d.title || 'F2S', {
      body: d.body || '',
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: d.tag || 'f2s',
      renotify: true,
      requireInteraction: true,
      silent: false,
      vibrate: [200, 100, 200],
      timestamp: Date.now(),
      data: { url: d.url || './#study' },
    })
  );
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
          if ('navigate' in c) c.navigate(target).catch(() => null);
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});
