// StudyStarx service worker: the app page is fetched fresh (up to 0.6s);
// if the network is very slow the saved copy opens and the fresh one is saved for next time;
// the last good copy is used only when the device is offline. API calls are never cached.
const CACHE = 'studyflow-v164';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png', '/three-r128.min.js', '/gltf-loader-r128.js',
  '/fonts/inter-latin-400-normal.woff2', '/fonts/inter-latin-500-normal.woff2', '/fonts/inter-latin-600-normal.woff2', '/fonts/inter-latin-700-normal.woff2', '/fonts/inter-latin-800-normal.woff2',
  '/intro-chime2.mp3', '/intro-bg-p2.jpg', '/intro-p6.mp4', '/intro-bg-l2.jpg', '/fonts/nunito-latin-700-normal.woff2', '/fonts/nunito-latin-800-normal.woff2', '/fonts/nunito-latin-900-normal.woff2'];
// files worth keeping for offline use (scripts, fonts, pictures, 3D models, question banks)
const ASSET = /\.(js|css|woff2?|png|jpe?g|webp|svg|glb|json|mp4|webm|mp3)$/i;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(u).catch(() => {})))));
  self.skipWaiting();
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  // Only the app itself ('/') is saved and served offline. Other pages (the app's sign-in page, the welcome
  // screens inside the app) always come from the network and are never saved over the app.
  if (req.mode === 'navigate' && url.pathname !== '/' && url.pathname !== '/index.html') return;
  const nav = req.mode === 'navigate';
  if (!nav && !ASSET.test(url.pathname) && !SHELL.includes(url.pathname)) return;
  if (nav) {
    // Online: wait for the newest page (up to 0.6 s) so the app opens once, on the
    // newest version, with no reload. Offline or very slow: open the last saved copy.
    const net = fetch(req);
    let old = null; // the saved page, if that is what opened
    e.waitUntil(net.then(async res => {
      if (!(res.ok && res.type === 'basic')) return;
      const c = await caches.open(CACHE), fresh = res.clone();
      await c.put('/', res.clone());
      // The saved copy opened because the network was slow: if the website has changed since, tell the page.
      if (old) {
        const [a, b] = await Promise.all([old.text(), fresh.text()]);
        if (a !== b) { const cl = await self.clients.get(e.resultingClientId || e.clientId); if (cl) cl.postMessage({ type: 'sf-new-version' }); }
      }
    }).catch(() => {}));
    e.respondWith(new Promise(resolve => {
      let done = false;
      const saved = () => caches.match('/').then(r => { if (!done) { done = true; resolve(r || new Response('Offline', { status: 504 })); } });
      const t = setTimeout(() => caches.match('/').then(r => { if (r && !done) { done = true; old = r.clone(); resolve(r); } }), 600);
      net.then(r => { if (!done) { done = true; clearTimeout(t); resolve(r.clone()); } }).catch(() => { clearTimeout(t); saved(); });
    }));
    return;
  }
  // pictures, fonts and scripts: open the saved copy instantly, refresh it quietly in the background
  e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
    // the opening video and sound never change under the same name: a saved copy is used as it is
    if (hit && /\.(mp4|webm|mp3)$/i.test(url.pathname)) return hit;
    const net = fetch(req).then(res => { if (res.ok && res.type === 'basic') { c.put(req, res.clone()).then(() => { if (url.pathname.startsWith('/js/')) trimJs(c); }).catch(() => {}); } return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => c.match(req, { ignoreSearch: true }).then(r => r || new Response('', { status: 504, statusText: 'Offline' })));
  })));
});

// app code files have a fingerprint in their name; keep only the newest 40 so old versions don't pile up
function trimJs(c) { c.keys().then(ks => { const js = ks.filter(k => new URL(k.url).pathname.startsWith('/js/')); if (js.length > 40) js.slice(0, js.length - 40).forEach(k => c.delete(k)); }).catch(() => {}); }

// Reminders sent by the server: shown even when StudyStarx is closed.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Time to study', { body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', tag: d.tag || 'sf', data: { go: d.go || '' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = String((e.notification.data || {}).go || '').replace(/[^a-z]/g, '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { if (go) c.postMessage({ type: 'sf-go', go }); return c.focus(); } }
    return self.clients.openWindow(go ? '/?go=' + go : '/');
  }));
});
