// Study reminders for browsers and installed web apps: sent by the server, so they arrive when StudyStarX is closed.
// POST /api/push
//   {action:'key'}                         -> {key}              public key the browser needs
//   {action:'save', sub, items:[...]}      -> {ok, next}         replaces this browser's reminders (worked out in the app)
//   {action:'test', sub}                   -> {ok}               sends one reminder straight away
//   {action:'off', sub}                    -> {ok}               forget this browser
//   {action:'run'}  (or GET)               -> {sent}             sends whatever is due. Safe for anyone to call: it only
//                                                                sends reminders already due, once each.
// Timing: each time something changes, arm() books a wake-up (api/pushtick.js) for the minute the next reminder is due,
// using Vercel Queues. Each wake-up sends what is due and books the next one. A daily cron is the safety net.
// The signing keys are made here once and kept in the database, so there is nothing to set up.
const crypto = require('crypto');
const webpush = require('web-push');
const S = require('./_store.js');
const DUE = 'sf:pushdue', KEEP = 45 * 86400, LATE = 3 * 3600e3;
const SITE = () => 'https://' + String(process.env.SITE_HOST || 'study-flow-app-ecru.vercel.app');

let KEYS = null;
async function keys() {
  if (KEYS) return KEYS;
  let k = await S.getJSON('sf:vapid');
  if (!k) { await S.cmd('SET', 'sf:vapid', JSON.stringify(webpush.generateVAPIDKeys()), 'NX'); k = await S.getJSON('sf:vapid'); }
  return (KEYS = k);
}
// Only the browsers' own push services: this server never calls any other address.
const HOSTS = [/^fcm\.googleapis\.com$/, /^android\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)push\.apple\.com$/, /(^|\.)notify\.windows\.com$/];
function cleanSub(s) {
  try {
    const u = new URL(String(s.endpoint));
    if (u.protocol !== 'https:' || u.port || u.username || String(s.endpoint).length > 800 || !HOSTS.some(h => h.test(u.hostname))) return null;
    const p = String(s.keys.p256dh), a = String(s.keys.auth);
    if (!/^[\w-]{80,100}=*$/.test(p) || !/^[\w-]{20,30}=*$/.test(a)) return null;
    return { endpoint: u.href, keys: { p256dh: p, auth: a } };
  } catch (e) { return null; }
}
const idOf = s => crypto.createHash('sha256').update(s.endpoint).digest('hex').slice(0, 32);
function cleanItems(l) {
  const now = Date.now(), seen = {};
  return (Array.isArray(l) ? l : []).slice(0, 80).map(x => x && ({ id: String(x.id || '').slice(0, 40), at: Math.round(+x.at || 0), t: String(x.title || '').slice(0, 100), b: String(x.body || '').slice(0, 260), go: /^[a-z]{1,20}$/.test(x.go || '') ? x.go : '' }))
    .filter(x => x && x.t && x.at > now && x.at < now + 40 * 864e5 && !seen[x.id + x.at] && (seen[x.id + x.at] = 1)).sort((a, b) => a.at - b.at).slice(0, 60);
}
async function send(sub, it) {
  const k = await keys();
  return webpush.sendNotification(sub, JSON.stringify({ title: it.t, body: it.b, tag: it.id, go: it.go || '' }), { TTL: 3 * 3600, topic: 'studystarx', urgency: 'high', timeout: 8000, vapidDetails: { subject: SITE(), publicKey: k.publicKey, privateKey: k.privateKey } });
}
const gone = e => e && (e.statusCode === 404 || e.statusCode === 410);
async function forget(id) { await S.cmd('DEL', 'sf:push:' + id); await S.cmd('ZREM', DUE, id); }

// Books one wake-up for the next reminder anyone is waiting for. The same minute is booked only once.
async function arm() {
  const n = await S.cmd('ZRANGE', DUE, 0, 0, 'WITHSCORES');
  if (!n || n.length < 2) return null;
  const now = Date.now(), minute = Math.ceil(Math.min(Math.max(+n[1], now), now + 6.5 * 864e5) / 6e4);
  const delay = Math.max(0, Math.ceil(minute * 60 - now / 1000)), k = 'sf:pusharm:' + minute;
  if (!(await S.cmd('SET', k, '1', 'NX', 'EX', delay + 120))) return minute * 6e4;
  try { await require('@vercel/queue').send('reminders', { minute }, { delaySeconds: delay, retentionSeconds: Math.min(604800, delay + 7200) }); return minute * 6e4; }
  catch (e) { await S.cmd('DEL', k); console.error('push arm', e && e.name, e && e.message); return null; }
}
async function run() {
  if (!(await S.cmd('SET', 'sf:pushlock', '1', 'NX', 'EX', 50))) return { busy: true, sent: 0 };
  const t0 = Date.now(); let sent = 0, failed = 0;
  try {
    while (Date.now() - t0 < 40e3) {
      const ids = await S.cmd('ZRANGEBYSCORE', DUE, 0, Date.now(), 'LIMIT', 0, 40);
      if (!ids || !ids.length) break;
      await Promise.all(ids.map(async id => {
        const r = await S.getJSON('sf:push:' + id);
        if (!r || !r.sub) return forget(id);
        const now = Date.now(), due = r.items.filter(i => i.at <= now), rest = r.items.filter(i => i.at > now);
        // Written down as sent before sending, so a crash can never send the same reminder twice.
        if (rest.length) { r.items = rest; await S.cmd('SET', 'sf:push:' + id, JSON.stringify(r), 'EX', KEEP); await S.cmd('ZADD', DUE, rest[0].at, id); }
        else await forget(id);
        const it = due.filter(i => now - i.at < LATE).pop(); // only the newest, never a pile of old ones
        if (!it) return;
        // A hard limit whatever the app asks for: at most 6 a day for one browser, and 20 minutes apart.
        const dk = 'sf:pushday:' + id + ':' + Math.floor((now + 5.5 * 3600e3) / 864e5), gk = 'sf:pushgap:' + id;
        if (!(await S.cmd('SET', gk, '1', 'NX', 'EX', 1200))) return;
        const c = Number(await S.cmd('INCR', dk)) || 0; if (c === 1) await S.cmd('EXPIRE', dk, 90000);
        if (c > 6) return;
        try { await send(r.sub, it); sent++; } catch (e) { failed++; if (gone(e)) await forget(id); else console.error('push', e && e.statusCode, e && e.message); }
      }));
    }
  } finally { await S.cmd('DEL', 'sf:pushlock'); }
  return { sent, failed, devices: Number(await S.cmd('ZCARD', DUE)) || 0, next: await arm() };
}

module.exports = async function handler(req, res) {
  if (!S.configured()) return S.send(res, 503, { error: 'Reminders are not switched on for this website yet.' });
  try {
    // 2 at night in India: starts the job that makes popular lessons early (see _warm.js). It can start once a day only.
    if (req.method === 'GET' && /[?&]warm=1/.test(req.url || '')) {
      if (!(await S.cmd('SET', 'sf:warm:on:' + S.today(), '1', 'NX', 'EX', 86400))) return S.send(res, 200, { ok: true, already: true });
      await require('@vercel/queue').send('reminders', { warm: 1 }, { retentionSeconds: 7200 });
      return S.send(res, 200, { ok: true });
    }
    if (req.method === 'GET') return S.send(res, 200, await run());
    if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return S.send(res, 405, { error: 'Method not allowed.' }); }
    let b; try { b = await S.readBody(req, 60000); } catch (e) { return S.send(res, 400, { error: 'Invalid request.' }); }
    b = b || {};
    if (b.action === 'run') return S.send(res, 200, await run());
    if (b.action === 'key') return S.send(res, 200, { key: (await keys()).publicKey });
    const sub = cleanSub(b.sub || {});
    if (!sub) return S.send(res, 400, { error: 'This browser cannot get reminders.' });
    const id = idOf(sub), ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
    if (b.action === 'off') { await forget(id); return S.send(res, 200, { ok: true }); }
    const rk = 'sf:pushrate:' + (b.action === 'test' ? 't:' + id : ip), n = Number(await S.cmd('INCR', rk)) || 0; if (n === 1) await S.cmd('EXPIRE', rk, 3600);
    if (n > (b.action === 'test' ? 10 : 400)) return S.send(res, 429, { error: 'Too many tries. Wait a little and try again.' });
    if (b.action === 'test') {
      try { await send(sub, { id: 'test', t: '🔔 Reminders work!', b: 'This came from StudyStarX itself, so reminders arrive even when the page is closed.', go: 'dashboard' }); return S.send(res, 200, { ok: true }); }
      catch (e) { console.error('push test', e && e.statusCode, e && e.message); if (gone(e)) await forget(id); return S.send(res, 502, { error: 'The reminder could not be sent. Turn reminders off and on again.', gone: gone(e) }); }
    }
    if (b.action === 'save') {
      const items = cleanItems(b.items);
      if (!items.length) { await forget(id); return S.send(res, 200, { ok: true, next: null }); }
      await S.cmd('SET', 'sf:push:' + id, JSON.stringify({ sub, items }), 'EX', KEEP);
      await S.cmd('ZADD', DUE, items[0].at, id);
      await arm();
      return S.send(res, 200, { ok: true, next: items[0].at, count: items.length });
    }
    return S.send(res, 400, { error: 'Unknown action.' });
  } catch (e) { console.error('push error', e && e.message); return S.send(res, 502, { error: 'Reminders are busy. Try again.' }); }
};
module.exports.run = run;
module.exports.arm = arm;
