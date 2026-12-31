// StudyStarX service worker: the app page is fetched fresh (up to 0.6s);
// if the network is very slow the saved copy opens and the fresh one is saved for next time;
// the last good copy is used only when the device is offline. API calls are never cached.
const CACHE = 'studyflow-v232';
const SHELL = ['/', '/index.html', '/manifest.webmanifest', '/focus.html', '/icon-192.png', '/icon-512.png', '/three-r128.min.js', '/gltf-loader-r128.js',
  '/fonts/inter-latin-400-normal.woff2', '/fonts/inter-latin-500-normal.woff2', '/fonts/inter-latin-600-normal.woff2', '/fonts/inter-latin-700-normal.woff2', '/fonts/inter-latin-800-normal.woff2',
  '/intro-chime2.mp3', '/intro-bg-p2.jpg', '/intro-p8.mp4', '/intro-l8.mp4', '/intro-bg-l2.jpg', '/fonts/nunito-latin-700-normal.woff2', '/fonts/nunito-latin-800-normal.woff2', '/fonts/nunito-latin-900-normal.woff2'];
// files worth keeping for offline use (scripts, fonts, pictures, 3D models, question banks)
const ASSET = /\.(js|css|woff2?|png|jpe?g|webp|svg|glb|json|mp4|webm|mp3)$/i;
self.addEventListener('install', e => {
  // The new version takes over only when ALL its code and style files are saved. If one can't be downloaded,
  // the install stops, the version already on this device keeps working, and the browser tries again later.
  e.waitUntil((async () => {
    const c = await caches.open(CACHE);
    const page = await get('/', { cache: 'no-store' });
    const html = await page.clone().text();
    const files = [...new Set(html.match(/\/js\/[0-9a-f]{12}\.(?:js|css|html)/g) || [])];
    let i = 0;
    await Promise.all(Array.from({ length: 8 }, async () => {
      while (i < files.length) { const u = files[i++]; if (await c.match(u)) continue; const old = await caches.match(u); await c.put(u, old || await get(u)); }
    }));
    await c.put('/', page);
    await Promise.all(SHELL.slice(2).map(u => c.add(u).catch(() => {})));
    await self.skipWaiting();
  })());
});
// download with up to 4 tries, so a short Wi-Fi drop never leaves a file missing
async function get(u, opt) {
  for (let n = 0; ; n++) {
    try { const r = await fetch(u, n ? Object.assign({}, opt, { cache: 'reload' }) : opt); if (r.ok) return r; if (r.status < 500 && r.status !== 429 && r.status !== 408) throw Object.assign(new Error('HTTP ' + r.status), { stop: true }); throw new Error('HTTP ' + r.status); }
    catch (e) { if (e.stop || n >= 3) throw e; await new Promise(k => setTimeout(k, [300, 900, 2000][n])); }
  }
}
const CODE = /^\/js\/[0-9a-f]{12}\./; // the name changes whenever the content changes, so a saved copy is always right
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api/')) return;
  // Only the app itself ('/') is saved and served offline. Other pages (the app's sign-in page, the welcome
  // screens inside the app) always come from the network and are never saved over the app.
  // The Focus Lock screen opens without internet too: the newest one when online, the saved one when not.
  if (url.pathname === '/focus.html') {
    e.respondWith(fetch(req).then(res => { if (res.ok && res.type === 'basic') { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put('/focus.html', copy)).catch(() => {})); } return res; }).catch(() => caches.match('/focus.html').then(r => r || new Response('Offline', { status: 504 }))));
    return;
  }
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
      const t = setTimeout(() => caches.match('/').then(r => { if (r && !done) { done = true; old = r.clone(); resolve(r); } }), url.search || req.referrer.startsWith(location.origin) || /StudyFlowAndroid/.test(navigator.userAgent) ? 600 : 3000); // the website itself needs the internet: a new visit waits longer for the newest page
      net.then(r => { if (!done) { done = true; clearTimeout(t); resolve(r.clone()); } }).catch(() => { clearTimeout(t); saved(); });
    }));
    return;
  }
  // app code: the saved copy is used as it is, with no download; otherwise fetch it (several tries) and save it
  if (CODE.test(url.pathname)) {
    e.respondWith(caches.match(url.pathname).then(hit => hit || get(url.pathname).then(res => { const copy = res.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(url.pathname, copy)).catch(() => {})); return res; })).catch(() => fetch(req)));
    return;
  }
  // pictures and fonts: open the saved copy instantly, refresh it quietly in the background
  e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => {
    // the opening video and sound never change under the same name: a saved copy is used as it is
    if (hit && /\.(mp4|webm|mp3)$/i.test(url.pathname)) return hit;
    const net = fetch(req).then(res => { if (res.ok && res.type === 'basic') { c.put(req, res.clone()).catch(() => {}); } return res; });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net.catch(() => c.match(req, { ignoreSearch: true }).then(r => r || new Response('', { status: 504, statusText: 'Offline' })));
  })));
});

// Reminders sent by the server: shown even when StudyStarX is closed.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) {}
  e.waitUntil(self.registration.showNotification(d.title || 'Time to study', { body: d.body || '', icon: '/icon-192.png', badge: '/icon-192.png', tag: d.tag || 'sf', data: { go: d.go || '' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const go = String((e.notification.data || {}).go || '').replace(/[^a-z]/g, '');
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { if (go) c.postMessage({ type: 'sf-go', go }); return c.focus(); } }
    return self.clients.openWindow(go ? '/?go=' + go : '/?open=1');
  }));
});
