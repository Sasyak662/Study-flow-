/* StudyStarX for Mac and Windows: its own window around the live app, so it is always up to date.
   Pages get no access to the computer; only the two calls in preload.js exist. */
const { app, BrowserWindow, shell, session, Menu, ipcMain } = require('electron');
const path = require('path'), fs = require('fs');
const SITE = 'https://studystarx.app', HOME = SITE + '/?open=1';
const SMOKE = process.env.SMOKE_SHOT || '';
let win = null, pendingCode = '', askedAt = 0;

app.setName('StudyStarX');
if (process.platform === 'win32') app.setAppUserModelId('app.studystarx.desktop');
if (!SMOKE && app.isPackaged) app.setAsDefaultProtocolClient('studystarx');
if (!app.requestSingleInstanceLock()) app.quit();

const same = u => { try { return new URL(u).origin === SITE; } catch (e) { return false; } };
const pays = u => { try { const h = new URL(u).hostname; return h === 'razorpay.com' || h.endsWith('.razorpay.com'); } catch (e) { return false; } };
const outside = u => { if (/^(https?|mailto|tel|upi):/i.test(u)) shell.openExternal(u).catch(() => {}); };

/* studystarx://auth?code=... comes back from the Google sign-in page in the browser.
   It only counts within 10 minutes of pressing the button here, so a link from elsewhere cannot sign anyone in. */
function deep(u) {
  try {
    const x = new URL(u), code = x.searchParams.get('code') || '';
    if (x.protocol !== 'studystarx:' || x.hostname !== 'auth' || !/^[A-Za-z0-9_-]{6,200}$/.test(code)) return;
    if (Date.now() - askedAt > 6e5) return;
    askedAt = 0; pendingCode = code; give();
  } catch (e) {}
}
function give() {
  if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus();
  if (!pendingCode || !same(win.webContents.getURL())) return;
  const c = pendingCode; pendingCode = '';
  win.webContents.executeJavaScript('window.sfAppAuth&&sfAppAuth(' + JSON.stringify(c) + ')', true).catch(() => {});
}
app.on('open-url', (e, u) => { e.preventDefault(); deep(u); });
app.on('second-instance', (e, argv) => { const u = argv.find(a => /^studystarx:/i.test(a)); if (u) deep(u); else give(); });

const SAVE = () => path.join(app.getPath('userData'), 'window.json');
function size() { try { const s = JSON.parse(fs.readFileSync(SAVE(), 'utf8')); if (s.width > 700 && s.height > 500) return s; } catch (e) {} return { width: 1320, height: 860 }; }

function open() {
  win = new BrowserWindow(Object.assign({}, size(), { minWidth: 920, minHeight: 600, title: 'StudyStarX', backgroundColor: '#0f2a6b', show: false, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true, autoplayPolicy: 'no-user-gesture-required' } }));
  win.once('ready-to-show', () => win.show());
  win.on('close', () => { try { if (!win.isFullScreen() && !win.isMaximized()) fs.writeFileSync(SAVE(), JSON.stringify(win.getBounds())); } catch (e) {} });
  win.on('closed', () => { win = null; });
  const wc = win.webContents;
  wc.on('page-title-updated', e => { e.preventDefault(); win && win.setTitle('StudyStarX'); });
  wc.on('will-navigate', (e, u) => { if (same(u)) { if (new URL(u).pathname === '/welcome') { e.preventDefault(); wc.loadURL(HOME); } return; } e.preventDefault(); outside(u); });
  wc.setWindowOpenHandler(({ url }) => {
    /* the payment window opens the bank's page in a small window of its own */
    if (url === 'about:blank' || pays(url)) return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 760, autoHideMenuBar: true, parent: win, webPreferences: { preload: undefined, sandbox: true, contextIsolation: true, nodeIntegration: false } } };
    outside(url); return { action: 'deny' };
  });
  wc.on('did-fail-load', (e, code, d, u, main) => { if (main && code !== -3) win && win.loadFile(path.join(__dirname, 'offline.html')); });
  wc.on('did-finish-load', () => setTimeout(give, 1500));
  win.loadURL(HOME);
  if (SMOKE) setTimeout(async () => {
    try {
      const info = await wc.executeJavaScript('JSON.stringify({url:location.href,app:!!document.getElementById("page-dashboard"),desk:typeof (window.SFDesktop||{}).googleSignIn,node:typeof require,build:(document.querySelector("meta[name=sf-build]")||{}).content})');
      fs.writeFileSync(SMOKE + '.png', (await wc.capturePage()).toPNG()); fs.writeFileSync(SMOKE + '.json', info); console.log(info); app.exit(0);
    } catch (x) { console.error(x); app.exit(1); }
  }, 30000);
}

ipcMain.on('google', e => { if (!win || e.sender !== win.webContents || !same(e.senderFrame ? e.senderFrame.url : '')) return; askedAt = Date.now(); shell.openExternal(SITE + '/appsignin.html?desktop=1'); });

app.whenReady().then(() => {
  const ses = session.defaultSession, ok = new Set(['notifications', 'media', 'fullscreen', 'pointerLock', 'clipboard-sanitized-write', 'display-capture', 'screen-wake-lock']);
  ses.setUserAgent(ses.getUserAgent().replace(/ (Electron|StudyStarX|studystarx)\/\S+/g, ''));
  ses.setPermissionRequestHandler((wc, p, cb, d) => cb(ok.has(p) && same(d.requestingUrl || wc.getURL())));
  ses.setPermissionCheckHandler((wc, p, o) => ok.has(p) && same(o));
  const mac = process.platform === 'darwin';
  Menu.setApplicationMenu(Menu.buildFromTemplate([...(mac ? [{ role: 'appMenu' }] : []), { role: 'editMenu' },
    { label: 'View', submenu: [{ label: 'Home', accelerator: 'CmdOrCtrl+Shift+H', click: () => win && win.loadURL(HOME) }, { role: 'reload' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] }, { role: 'windowMenu' }]));
  open();
  app.on('activate', () => { if (!win) open(); });
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
