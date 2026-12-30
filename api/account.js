// StudyStarX accounts and cloud sync.
// POST /api/account  { action, ... }
//   signup  {email, password}                -> {token, email, recoveryCode, ...me}
//   login   {email, password}                -> {token, ...me}
//   recover {email, recoveryCode, password}  -> {token, recoveryCode (new), ...me}
//   google  {credential}                     -> {token, name, ...me}   (Sign in with Google; needs GOOGLE_CLIENT_ID)
//   me      (Bearer token)                   -> {email, plan, plusUntil, usage, limit, cloud:{v, updated}}
//   pull    (Bearer token)                   -> {v, updated, blob}
//   push    (Bearer token) {blob, baseV, force} -> {v, updated}   409 {conflict:true, v, updated} if the cloud copy changed
// GET /api/account -> {configured}
// Needs Upstash Redis or Vercel KV env vars (see _store.js).
const crypto = require('crypto');
const S = require('./_store.js');
// A whole school (or a town on one mobile network) can share one internet address, so these are per hour (wrong: per 15 minutes) for hundreds of students.
const NET = { signup: 200, codes: 300, wrong: 150 };
const MAX_BLOB = 3800000; // characters of JSON study data per account (one request can be about 4.5 MB)
const MAX_SAVED = 1600000; // what may be stored after packing
// Big study data is packed (gzip) before it is stored, so students get about three times the space without a bigger database.
const zlib = require('zlib');
const packed = (next, blob, text) => text.length < 300000 ? { ...next, blob } : { ...next, gz: zlib.gzipSync(text, { level: 6 }).toString('base64') };
const unpacked = d => { if (!d || !d.gz) return d; const { gz, ...o } = d; return { ...o, blob: JSON.parse(zlib.gunzipSync(Buffer.from(gz, 'base64')).toString('utf8')) }; };

const scrypt = (pw, salt) => new Promise((ok, no) => crypto.scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }, (e, k) => (e ? no(e) : ok(k.toString('hex')))));
const safeEq = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const newCode = () => crypto.randomBytes(8).toString('hex').toUpperCase().replace(/(.{4})(?=.)/g, '$1-');
// Children without an email sign up with a username. Inside StudyStarX their account is kept under username@user.studystarx.app, an address that nobody can receive mail on.
const NAMES = '@user.studystarx.app', isName = e => e.endsWith(NAMES), shown = e => isName(e) ? e.slice(0, -NAMES.length) : e;
const cleanName = n => { const v = String(n || '').trim().toLowerCase(); return /^[a-z0-9_]{4,20}$/.test(v) && /[a-z]/.test(v) ? v : ''; };
const KEPT = /^(admin|owner|support|help|staff|official|parent|teacher|system|root|moderator)\d*$|studystar/;
const cleanEmail = e => { const v = String(e || '').trim().toLowerCase(); return v.includes('@') ? v : cleanName(v) ? v + NAMES : v; };
const GOOGLE_ID = () => String(process.env.GOOGLE_CLIENT_ID || '').trim();
// Checks a Google sign-in token with Google itself, so nobody can pretend to own an email address.
async function verifyGoogle(cred) {
  const id = GOOGLE_ID();
  if (!id) throw Object.assign(new Error('Sign in with Google is not switched on yet.'), { code: 503 });
  if (!/^[A-Za-z0-9._-]{20,4000}$/.test(cred)) throw Object.assign(new Error('Google sign-in failed. Please try again.'), { code: 400 });
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(cred));
  const p = await r.json().catch(() => ({}));
  const okIss = p.iss === 'accounts.google.com' || p.iss === 'https://accounts.google.com';
  if (!r.ok || p.aud !== id || !okIss || Number(p.exp) * 1000 < Date.now() || String(p.email_verified) !== 'true' || !p.email) throw Object.assign(new Error('Google could not confirm this account. Please try again.'), { code: 401 });
  return { email: cleanEmail(p.email), sub: String(p.sub || ''), name: String(p.given_name || p.name || '').slice(0, 60) };
}
// Email sign-up codes. A 6-digit code is emailed before an account is made, so made-up emails can't sign up.
// Sending uses Resend (RESEND_API_KEY + RESET_FROM) or a Gmail account (GMAIL_USER + GMAIL_APP_PASSWORD), set in Vercel.
// Test addresses ending in @studystarx.test receive no email: their code is shown on screen, for testing new accounts.
const TEST_DOMAIN = '@studystarx.test', TESTING = process.env.VERCEL_ENV !== 'production';
const isTest = e => e.endsWith(TEST_DOMAIN);
const mailOn = () => !!((String(process.env.RESEND_API_KEY || '').trim() && String(process.env.RESET_FROM || '').trim()) || (String(process.env.GMAIL_USER || '').trim() && String(process.env.GMAIL_APP_PASSWORD || '').trim()));
async function sendMail(to, subject, html, plain) {
  const KEY = String(process.env.RESEND_API_KEY || '').trim(), FROM = String(process.env.RESET_FROM || '').trim();
  if (KEY && FROM) {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: FROM, to: [to], subject, html, ...(plain ? { text: plain } : {}) }) });
    if (!r.ok) throw new Error('mail ' + r.status);
    return;
  }
  const user = String(process.env.GMAIL_USER || '').trim(), pass = String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
  if (!user || !pass) throw new Error('mail not set up');
  const nodemailer = require('nodemailer');
  const t = nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
  // A plain-text copy and a complete page: mail with only a scrap of HTML is more likely to be marked as spam.
  const own = /^<!doctype/i.test(html); // a mail with its own full design brings its own plain-text copy
  const text = plain || html.replace(/<\/p>/g, '\n\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim() + '\n\nStudyStarX, the study app';
  const page = own ? html : '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>StudyStarX</title></head><body style="margin:0;padding:24px;font:16px/1.5 Arial,sans-serif;color:#0d1b3d"><p style="font-weight:700;color:#1d4ed8">StudyStarX</p>' + html + '<p style="color:#5b6785;font-size:13px">StudyStarX, the study app. You got this email because this address was typed in StudyStarX.</p></body></html>';
  try { await t.sendMail({ from: 'StudyStarX <' + user + '>', replyTo: user, to, subject, text, html: page }); }
  catch (e) { // Gmail sends about 500 emails a day; after that it refuses until the next day
    if (/sending limit|5\.4\.5|4\.7\.0|too many/i.test(String(e && (e.response || e.message)))) e.full = true;
    throw e;
  }
}
const MAILFULL = 'We have sent all the email codes we can today. Use “Continue with Google”, or try again tomorrow.';
const validEmail = e => /^[^\s@]{1,64}@[^\s@]{1,190}\.[a-z]{2,}$/i.test(e) && e.length <= 254;

const Parent = require('./_parent.js'), Letters = require('./_letters.js'), mailShape = require('./_mailcheck.js'), Bounce = require('./_bounce.js');
const GONE = 'This email doesn’t exist. Check it and type it again.', gone = async e => !isTest(e) && await Bounce.gone(e);
const mailCheck = async e => await mailShape(e) || (await Bounce.dead(e) ? GONE : ''), MAIL = { sendMail, validEmail, isTest, isName, mailCheck, gone, GONE };
const IMG = 'https://studystarx.app/', esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
async function me(email, u) {
  if (u.pend && u.pend.length) { try { await require('./plus.js').settlePending(email, u); } catch (e) { console.error('pending', e && e.message); } }
  try { await S.grantYear(u, email); } catch (e) {}
  const credits = S.configured() ? await S.getCredits(email).catch(() => 0) : 0;
  const usage = Number(await S.cmd('GET', 'sf:usage:' + email + ':' + S.today())) || 0;
  const meta = await S.getJSON('sf:datameta:' + email);
  const plan = S.isPlus(u) ? 'plus' : 'free';
  return { email, ...(isName(email) ? { user: shown(email) } : {}), plan, ...(S.isLifetime(email) ? { owner: true } : {}), plusUntil: u.plusUntil || null, usage, limit: S.planLimit(u, email), yearly: S.isYearly(u, email), credits, cloud: meta || null, consent: Parent.view(u), hasPw: !!u.hash, recovery: u.recEmail ? { email: u.recEmail, ok: !!u.recOk } : null, mail: mailOn() };
}
async function tooManyFails(email, ip) {
  const k = 'sf:fail:' + email + ':' + ip;
  const n = Number(await S.cmd('GET', k)) || 0;
  return n >= 8;
}
async function noteFail(email, ip) {
  const k = 'sf:fail:' + email + ':' + ip;
  await S.cmd('INCR', k); await S.cmd('EXPIRE', k, 900);
  await S.cmd('INCR', 'sf:ipfail:' + ip); await S.cmd('EXPIRE', 'sf:ipfail:' + ip, 900);
}


// Before an account is deleted: take the student out of friends' leagues, and remove the quizzes they shared and their name on feedback.
async function forgetEverywhere(email) {
  const run = async f => { try { await f(); } catch (e) { console.error('delete, one part', e && e.message); } };
  const scan = async pat => { const keys = []; let cur = '0', n = 0; do { const r = await S.cmd('SCAN', cur, 'MATCH', pat, 'COUNT', 1000); cur = String(r && r[0] || '0'); keys.push(...(r && r[1] || [])); n++; } while (cur !== '0' && n < 400); return keys; };
  const glob = email.replace(/[*?\[\]\\^]/g, '\\$&');
  await run(async () => {
    const m = await S.getJSON('lg:me:' + email); if (m && m.code) await S.cmd('DEL', 'lg:code:' + m.code);
    for (const f of (await S.cmd('SMEMBERS', 'lg:fr:' + email)) || []) await S.cmd('SREM', 'lg:fr:' + f, email);
    for (const w of await scan('lg:w:*')) await S.cmd('HDEL', w, email);
  });
  await run(async () => { // quizzes other students can search for
    for (const k of await scan('qz:own:' + glob + ':*')) { if (!k.startsWith('qz:own:' + email + ':')) continue; const id = await S.cmd('GET', k); if (id) { await S.cmd('HDEL', 'qz:idx', id); await S.cmd('DEL', 'qz:' + id, 'qz:rep:' + id); } }
    for (const k of await scan('qz:rep:*')) await S.cmd('SREM', k, email);
  });
  await run(async () => { // quiz links they sent: the signature shows which ones are theirs
    for (const k of (await scan('qs:*')).slice(0, 3000)) { if (k.startsWith('qs:sig:')) continue; const t = await S.cmd('GET', k); if (!t) continue; const sig = 'qs:sig:' + crypto.createHash('sha1').update(email + '|' + String(t).replace(/"at":\d+/, '')).digest('hex').slice(0, 12); if (String(await S.cmd('GET', sig) || '') === k.slice(3)) await S.cmd('DEL', k, sig); }
  });
  await run(async () => { for (const t of (await S.cmd('LRANGE', 'sf:feedback', 0, -1)) || []) { let o = null; try { o = JSON.parse(t); } catch (e) {} if (o && o.from === email) await S.cmd('LREM', 'sf:feedback', 0, t); } });
}

// Owner dashboard numbers. Counts only — no emails are sent back to the app.
async function ownerStats() {
  const now = Date.now(), day = 864e5;
  const days = n => { const o = []; for (let i = 0; i < n; i++) o.push(new Date(now + 5.5 * 3600e3 - i * day).toISOString().slice(0, 10)); return o; };
  const scan = async pat => { const keys = []; let cur = '0', n = 0; do { const r = await S.cmd('SCAN', cur, 'MATCH', pat, 'COUNT', 500); cur = String(r && r[0] || '0'); keys.push(...(r && r[1] || [])); n++; } while (cur !== '0' && n < 400); return keys; };
  const out = { at: now };
  // accounts and Plus
  const users = await scan('sf:user:*'); let plus = 0, newWeek = 0, total = 0;
  for (const k of users) { if (S.isLifetime(k.slice(8))) continue; total++; const u = await S.getJSON(k).catch(() => null); if (!u) continue; if (S.isPlus(u)) plus++; if (u.created && now - u.created < 7 * day) newWeek++; }
  out.accounts = { total, plus, newWeek };
  // signed-in people who used the app (cloud sync)
  const metas = await scan('sf:datameta:*'); let a1 = 0, a7 = 0, a30 = 0;
  for (const k of metas) { if (S.isLifetime(k.slice(12))) continue; const m = await S.getJSON(k).catch(() => null); const t = m && +m.updated || 0; if (now - t < day) a1++; if (now - t < 7 * day) a7++; if (now - t < 30 * day) a30++; }
  out.active = { today: a1, week: a7, month: a30 };
  // devices that opened the app (anonymous) and website visits
  const d7 = days(7), d30 = days(30);
  out.devices = { today: Number(await S.cmd('PFCOUNT', 'sf:dau:' + d7[0])) || 0, week: Number(await S.cmd('PFCOUNT', ...d7.map(d => 'sf:dau:' + d))) || 0 };
  const num = async k => Number(await S.cmd('GET', k)) || 0;
  let v7 = 0, u7 = 0, v30 = 0, u30 = 0; const chart = [];
  for (let i = 0; i < d30.length; i++) { const v = await num('sf:visit:' + d30[i]), uv = await num('sf:uvisit:' + d30[i]); v30 += v; u30 += uv; if (i < 7) { v7 += v; u7 += uv; chart.push({ day: d30[i], visitors: uv, opens: v }); } }
  out.visits = { today: await num('sf:uvisit:' + d7[0]), week: u7, month: u30, opensWeek: v7, opensMonth: v30, chart: chart.reverse() };
  // purchases, straight from Razorpay (books and Plus)
  out.sales = { ok: false };
  const id = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  if (id && secret) {
    try {
      // every page of 100, not only the newest ones (up to 5,000 of each)
      const rz = require('./_pay.js').rz, all = async (path, key) => { const out = [], seen = new Set(); let ok = false; for (let i = 0; i < 50; i++) { const x = await rz(path + '?count=100&skip=' + i * 100).catch(() => null), l = x && x.j && x.j[key]; if (!Array.isArray(l)) break; ok = true; const fresh = l.filter(y => y && !seen.has(y.id)); fresh.forEach(y => { seen.add(y.id); out.push(y); }); if (l.length < 100 || !fresh.length) break; } return { ok, l: out }; };
      const [lk, od] = await Promise.all([all('payment_links', 'payment_links'), all('orders', 'items')]), r = { ok: lk.ok && od.ok };
      // paid in the window inside StudyStarX (orders), and through payment links. A link's own order has no StudyStarX notes, or the same ones, so it is skipped.
      const list = lk.l.filter(x => x.status === 'paid').concat(od.l.filter(x => x.status === 'paid' && x.notes && x.notes.via === 'app'));
      const PRICES = require('./_catalog.js');
      let books = 0, bookOrders = 0, bookMoney = 0, plusSales = 0, plusMoney = 0, week = 0; const recent = [], perBook = {};
      for (const x of list) {
        const notes = x.notes || {}, paid = Number(x.amount_paid || 0) / 100, t = (Number(x.updated_at || x.created_at) || 0) * 1000;
        if (notes.plus) { plusSales++; plusMoney += paid; recent.push({ t, what: 'Plus · ' + notes.plus, amount: paid }); }
        else { const b = Object.values(notes).map(String).filter(v => PRICES[v]); if (!b.length) continue; bookOrders++; books += b.length; bookMoney += paid; b.forEach(v => perBook[v] = (perBook[v] || 0) + 1); recent.push({ t, what: b.length + (b.length === 1 ? ' book' : ' books'), amount: paid }); }
        if (now - t < 7 * day) week++;
      }
      recent.sort((a, b) => b.t - a.t);
      const top = Object.entries(perBook).sort((a, b) => b[1] - a[1]).slice(0, 5);
      out.sales = { ok: r.ok, books, bookOrders, bookMoney, plusSales, plusMoney, week, recent: recent.slice(0, 8), top };
    } catch (e) { out.sales = { ok: false }; }
  }
  // problem reports
  const P = l => (l || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
  const errs = P(await S.cmd('LRANGE', 'sf:errlog', -300, -1)).reverse();
  const fb = P(await S.cmd('LRANGE', 'sf:feedback', -100, -1)).reverse();
  const ai = P(await S.cmd('LRANGE', 'sf:aireports', 0, 99));
  const wk = x => now - (x.t || 0) < 7 * day;
  const groups = {}; errs.filter(wk).forEach(e => { const k = e.msg.slice(0, 120); (groups[k] = groups[k] || { msg: k, n: 0, page: e.page, src: e.src, line: e.line, last: 0 }).n++; groups[k].last = Math.max(groups[k].last, e.t); });
  out.reports = {
    errorsWeek: errs.filter(wk).length, feedbackWeek: fb.filter(wk).length, aiWeek: ai.filter(wk).length,
    topErrors: Object.values(groups).sort((a, b) => b.n - a.n).slice(0, 8),
    feedback: fb.slice(0, 10).map(f => ({ t: f.t, rating: f.rating, text: f.text })),
    ai: ai.slice(0, 8).map(a => ({ t: a.t, why: a.why, note: a.note, q: String(a.q || '').slice(0, 200), a: String(a.a || '').slice(0, 260), level: a.level, curriculum: a.curriculum }))
  };
  // what people use (anonymous feature counts, last 14 days, UTC days as they are stored)
  const use = {}, perDay = [];
  for (let i = 0; i < 14; i++) { const d = new Date(now - i * day).toISOString().slice(0, 10); const h = await S.cmd('HGETALL', 'sf:usage:' + d); const o = {}; if (Array.isArray(h)) { for (let j = 0; j < h.length; j += 2) o[h[j]] = Number(h[j + 1]) || 0; } else if (h && typeof h === 'object') for (const k in h) o[k] = Number(h[k]) || 0; for (const k in o) use[k] = (use[k] || 0) + o[k]; perDay.push({ day: d, opens: o._active || 0, newDevices: o._new_device || 0, coach: o.coach_ask || 0 }); }
  out.usage = use; out.usageDays = perDay.reverse();
  return out;
}

const siteHost = req => /^[a-z0-9.-]+(:\d+)?$/i.test(String(req.headers.host || '')) && /(^|\.)studystarx\.app$|\.vercel\.app$|^(localhost|127\.0\.0\.1)/.test(String(req.headers.host).replace(/:\d+$/, '')) ? req.headers.host : 'studystarx.app';
module.exports = async function handler(req, res) {
  if (req.method === 'GET') return S.send(res, 200, { configured: S.configured(), google: S.configured() ? GOOGLE_ID() : '', emailReset: mailOn(), support: String(process.env.SUPPORT_EMAIL || process.env.GMAIL_USER || '').trim().slice(0, 120) });
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return S.send(res, 405, { error: 'Method not allowed.' }); }
  if (!S.configured()) return S.send(res, 503, { configured: false, error: 'Accounts are not switched on for this website yet.' });
  let body;
  try { body = await S.readBody(req, 4400000); } catch (e) { return S.send(res, e.message === 'TOO_BIG' ? 413 : 400, { error: e.message === 'TOO_BIG' ? 'Your study data is too large to sync.' : 'Invalid request.' }); }
  const action = String(body.action || '');
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();

  try {
    // Android app sign-in: Google sign-in happens in the phone's browser, which asks for a one-time code (valid 5 minutes)
    // and hands it to the app; the app swaps the code for its own session. The code works once only.
    if (action === 'appcode') {
      const email = S.readSession(req);
      if (!email) return S.send(res, 401, { error: 'Sign in first.' });
      const code = crypto.randomBytes(24).toString('hex');
      await S.cmd('SET', 'sf:appcode:' + code, email, 'EX', '300');
      return S.send(res, 200, { code });
    }
    if (action === 'appredeem') {
      const code = String(body.code || '').toLowerCase();
      if (!/^[a-f0-9]{48}$/.test(code)) return S.send(res, 400, { error: 'That sign-in link is not valid.' });
      if (Number(await S.cmd('GET', 'sf:ipfail:' + ip)) >= NET.wrong) return S.send(res, 429, { error: 'Too many attempts from this network. Wait 15 minutes and try again.' });
      const email = await S.cmd('GET', 'sf:appcode:' + code);
      if (!email) { await S.cmd('INCR', 'sf:ipfail:' + ip); await S.cmd('EXPIRE', 'sf:ipfail:' + ip, 900); return S.send(res, 401, { error: 'That sign-in link has expired. Press Continue with Google again.' }); }
      await S.cmd('DEL', 'sf:appcode:' + code);
      const u = await S.getJSON(S.userKey(email));
      if (!u) return S.send(res, 404, { error: 'Account not found.' });
      return S.send(res, 200, { token: S.signSession(email), google: !!u.google, ...(await me(email, u)) });
    }
    if (action === 'google') {
      if (Number(await S.cmd('GET', 'sf:ipfail:' + ip)) >= NET.wrong) return S.send(res, 429, { error: 'Too many attempts from this network. Wait 15 minutes and try again.' });
      let g;
      try { g = await verifyGoogle(String(body.credential || '')); } catch (e) { if (e.code === 401) { await S.cmd('INCR', 'sf:ipfail:' + ip); await S.cmd('EXPIRE', 'sf:ipfail:' + ip, 900); } return S.send(res, e.code || 401, { error: e.message }); }
      if (!validEmail(g.email)) return S.send(res, 400, { error: 'That Google account has no usable email address.' });
      const key = S.userKey(g.email);
      let u = await S.getJSON(key);
      if (!u) {
        const sk = 'sf:signup:' + ip; const sn = Number(await S.cmd('INCR', sk)) || 0; if (sn === 1) await S.cmd('EXPIRE', sk, 3600); if (sn > NET.signup) return S.send(res, 429, { error: 'Too many new accounts from this network. Try again in an hour.' });
        u = { google: g.sub, created: Date.now(), plusUntil: null };
        const ok = await S.cmd('SET', key, JSON.stringify(u), 'NX');
        if (!ok) u = await S.getJSON(key);
      } else if (!u.google) { u.google = g.sub; await S.setJSON(key, u); }
      if (u.google && g.sub && u.google !== g.sub) return S.send(res, 401, { error: 'This email is linked to a different Google account.' });
      return S.send(res, 200, { token: S.signSession(g.email), name: g.name, google: true, ...(await me(g.email, u)) });
    }
    // Anonymous error reports from the app (no email or personal data), so problems can be found and fixed.
    if (action === 'errlog') {
      const rk = 'sf:errrate:' + ip; const rn = Number(await S.cmd('INCR', rk)) || 0; if (rn === 1) await S.cmd('EXPIRE', rk, 3600);
      if (rn > 30) return S.send(res, 200, { ok: true });
      const c = (v, n) => String(v == null ? '' : v).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').slice(0, n);
      const rec = { t: Date.now(), msg: c(body.msg, 300), src: c(body.src, 160), line: Number(body.line) || 0, page: c(body.page, 40), ua: c(body.ua, 160), v: c(body.v, 20) };
      if (!rec.msg) return S.send(res, 200, { ok: true });
      await S.cmd('RPUSH', 'sf:errlog', JSON.stringify(rec)); await S.cmd('LTRIM', 'sf:errlog', -300, -1);
      return S.send(res, 200, { ok: true });
    }
    // A student marks a coach answer as wrong (no email, no name): kept for the owner to check
    // The parent opened the private link from our email
    if (action === 'parent') {
      const pk = 'sf:parentip:' + ip, pn = Number(await S.cmd('INCR', pk)) || 0; if (pn === 1) await S.cmd('EXPIRE', pk, 900);
      if (pn > NET.codes) return S.send(res, 429, { error: 'Too many tries from this network. Wait 15 minutes and try again.' });
      const r = await Parent.page(body, MAIL); return S.send(res, r.error ? 404 : 200, r);
    }
    if (action === 'aireport') {
      const rk = 'sf:airrate:' + ip; const rn = Number(await S.cmd('INCR', rk)) || 0; if (rn === 1) await S.cmd('EXPIRE', rk, 3600);
      if (rn > 20) return S.send(res, 429, { error: 'Too many reports, try later.' });
      const scrub = v => String(v || '').replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').slice(0, 3000);
      const item = { t: Date.now(), why: String(body.why || '').slice(0, 20), note: scrub(body.note).slice(0, 600), q: scrub(body.q).slice(0, 800), a: scrub(body.a), level: String(body.level || '').slice(0, 40), curriculum: String(body.curriculum || '').slice(0, 60), lang: String(body.lang || '').slice(0, 10) };
      await S.cmd('LPUSH', 'sf:aireports', JSON.stringify(item)); await S.cmd('LTRIM', 'sf:aireports', 0, 499);
      return S.send(res, 200, { ok: true });
    }
    // Anonymous visit counter (no id, no personal data): one count per page open, plus one per device per day
    if (action === 'visit') {
      const rk = 'sf:visrate:' + ip; const rn = Number(await S.cmd('INCR', rk)) || 0; if (rn === 1) await S.cmd('EXPIRE', rk, 3600);
      if (rn > 40) return S.send(res, 200, { ok: true });
      const day = S.today();
      await S.cmd('INCR', 'sf:visit:' + day); await S.cmd('EXPIRE', 'sf:visit:' + day, 60 * 60 * 24 * 120);
      if (body.first === true) { await S.cmd('INCR', 'sf:uvisit:' + day); await S.cmd('EXPIRE', 'sf:uvisit:' + day, 60 * 60 * 24 * 120); }
      return S.send(res, 200, { ok: true });
    }
    // Anonymous feature counts (no email, no personal data): which features people use, per day
    if (action === 'track') {
      const rk = 'sf:trkrate:' + ip; const rn = Number(await S.cmd('INCR', rk)) || 0; if (rn === 1) await S.cmd('EXPIRE', rk, 3600);
      if (rn > 60) return S.send(res, 200, { ok: true });
      const day = new Date().toISOString().slice(0, 10), key = 'sf:usage:' + day; let k = 0;
      const c = body.counts && typeof body.counts === 'object' ? body.counts : {};
      for (const name of Object.keys(c).slice(0, 30)) { const n = Math.min(50, Math.max(0, Math.floor(Number(c[name]) || 0))); if (!n || !/^[a-z0-9_]{1,32}$/.test(name)) continue; await S.cmd('HINCRBY', key, name, n); k++; }
      if (body.newUser === true) await S.cmd('HINCRBY', key, '_new_device', 1);
      await S.cmd('HINCRBY', key, '_active', 1);
      const did = String(body.did || ''); if (/^[a-z0-9]{8,32}$/.test(did)) { const dk = 'sf:dau:' + S.today(); await S.cmd('PFADD', dk, did); await S.cmd('EXPIRE', dk, 60 * 60 * 24 * 120); }
      if (k) await S.cmd('EXPIRE', key, 60 * 60 * 24 * 120);
      return S.send(res, 200, { ok: true });
    }
    // In-app feedback ("Help us improve") — saved for the owner to read
    if (action === 'feedback') {
      const rk = 'sf:fbrate:' + ip; const rn = Number(await S.cmd('INCR', rk)) || 0; if (rn === 1) await S.cmd('EXPIRE', rk, 3600);
      if (rn > 10) return S.send(res, 429, { error: 'Thanks! You have sent a lot of feedback this hour — try again later.' });
      const text = String(body.text || '').trim().slice(0, 2000); if (!text) return S.send(res, 400, { error: 'Write a few words first.' });
      const who = S.readSession(req) || '';
      await S.cmd('RPUSH', 'sf:feedback', JSON.stringify({ t: Date.now(), rating: Math.max(1, Math.min(5, Number(body.rating) || 0)), text, stats: String(body.stats || '').slice(0, 120), from: who }));
      await S.cmd('LTRIM', 'sf:feedback', -500, -1);
      return S.send(res, 200, { ok: true });
    }
    // Password reset by email (needs an email sender, see sendMail). It also goes to the confirmed recovery email. Without them, the recovery code is used instead.
    if (action === 'reset_request') {
      const email = cleanEmail(body.email);
      if (!mailOn()) return S.send(res, 501, { error: 'Email reset is not switched on yet. Use your recovery code.', useCode: true });
      if (!validEmail(email)) return S.send(res, 400, { error: 'Enter a valid email address.' });
      if (Number(await S.cmd('GET', 'sf:ipfail:' + ip)) >= NET.wrong) return S.send(res, 429, { error: 'Too many attempts from this network. Wait 15 minutes and try again.' });
      const rk = 'sf:resetrate:' + email; const rn = Number(await S.cmd('INCR', rk)) || 0; if (rn === 1) await S.cmd('EXPIRE', rk, 3600);
      if (rn > 5) return S.send(res, 429, { error: 'Too many codes for this email. Try again in an hour.' });
      const u = await S.getJSON(S.userKey(email));
      // Accounts made with Google have no password yet: they get the code too, and can choose one.
      if (u) {
        const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0'), vs = crypto.randomBytes(8).toString('hex');
        await S.cmd('SET', 'sf:rcode:' + email, JSON.stringify({ s: vs, h: await scrypt(code, vs), n: 0 }), 'EX', 600);
        const L = Letters.reset({ user: esc(shown(email)), code, host: 'studystarx.app', img: IMG }), first = isName(email) ? (u.consent && u.consent.parentEmail ? [u.consent.parentEmail] : []) : [email]; // no email of their own: the parent gets the code
        const text = 'Someone asked for a new password for ' + shown(email) + ' in StudyStarX.\n\nYour code: ' + code + '\n\nType it in StudyStarX to choose a new password. It works for 10 minutes. Do not share it with anyone else: we will never ask you for it.\n\nDid not ask for this? Ignore this email and the password stays the same.';
        const to = [...new Set(first.concat(u.recEmail && u.recOk ? [u.recEmail] : []))]; let test = null;
        for (const x of to) { if (isTest(x)) { if (TESTING) test = code; continue; } try { await sendMail(x, L.subject, L.html, text); } catch (e) { console.error('reset mail', e && e.message); } }
        if (test) return S.send(res, 200, { ok: true, sent: true, testCode: test });
      }
      return S.send(res, 200, { ok: true, sent: true }); // the same answer whether or not the account exists
    }
    if (action === 'reset_finish') {
      const email = cleanEmail(body.email), pw = String(body.password || ''), given = String(body.code || '').replace(/\D/g, ''), rk = 'sf:rcode:' + email;
      if (pw.length < 8 || pw.length > 200) return S.send(res, 400, { error: 'Use a password of at least 8 characters.' });
      if (Number(await S.cmd('GET', 'sf:ipfail:' + ip)) >= NET.wrong) return S.send(res, 429, { error: 'Too many attempts from this network. Wait 15 minutes and try again.' });
      let v = null; try { v = JSON.parse(await S.cmd('GET', rk) || 'null'); } catch (e) {}
      if (!v || given.length !== 6 || !safeEq(await scrypt(given, v.s), v.h)) {
        await S.cmd('INCR', 'sf:ipfail:' + ip); await S.cmd('EXPIRE', 'sf:ipfail:' + ip, 900);
        if (v) { v.n = (v.n || 0) + 1; if (v.n >= 5) await S.cmd('DEL', rk); else await S.cmd('SET', rk, JSON.stringify(v), 'EX', 600); }
        return S.send(res, 400, { error: 'That code is not right, or it has expired. Check the email, or ask for a new one.' });
      }
      await S.cmd('DEL', rk);
      const key = S.userKey(email); const u = await S.getJSON(key);
      if (!u) return S.send(res, 400, { error: 'This account no longer exists.' });
      u.salt = crypto.randomBytes(16).toString('hex'); u.hash = await scrypt(pw, u.salt); u.pwAt = Date.now();
      await S.setJSON(key, u);
      return S.send(res, 200, { token: S.signSession(email), ...(await me(email, u)) });
    }
    // Sign in with a code sent to the email: no password and no Google window needed. Works for every account,
    // also ones made with Google (both prove the same thing: this person owns the email address).
    if (action === 'code_request' || action === 'code_login') {
      const email = cleanEmail(body.email);
      if (isName(email)) return S.send(res, 400, { error: 'That is a username. Log in with your password, or press “I forgot my password”.' });
      if (!validEmail(email)) return S.send(res, 400, { error: 'Enter a valid email address.' });
      if (!isTest(email) && !mailOn()) return S.send(res, 503, { error: 'Codes by email are not switched on yet.' });
      if (Number(await S.cmd('GET', 'sf:ipfail:' + ip)) >= NET.wrong) return S.send(res, 429, { error: 'Too many attempts from this network. Wait 15 minutes and try again.' });
      const lk = 'sf:lcode:' + email;
      if (action === 'code_request') {
        const rk = 'sf:lrate:' + email, rn = Number(await S.cmd('INCR', rk)) || 0; if (rn === 1) await S.cmd('EXPIRE', rk, 3600);
        const nk = 'sf:lrateip:' + ip, nn = Number(await S.cmd('INCR', nk)) || 0; if (nn === 1) await S.cmd('EXPIRE', nk, 3600);
        if (rn > 5) return S.send(res, 429, { error: 'Too many codes for this email. Try again in an hour.' });
        if (nn > NET.codes) return S.send(res, 429, { error: 'Too many codes from this network. Try again in an hour.' });
        const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0'), vs = crypto.randomBytes(8).toString('hex');
        await S.cmd('SET', lk, JSON.stringify({ s: vs, h: await scrypt(code, vs), n: 0 }), 'EX', 600);
        if (isTest(email)) return S.send(res, 200, { needCode: true, testCode: code });
        try { await sendMail(email, 'Your StudyStarX code: ' + code, '<p>Your StudyStarX sign-in code is</p><p style="font-size:28px;font-weight:800;letter-spacing:4px">' + code + '</p><p>It works once, for 10 minutes. Never share it: StudyStarX will not ask you for it. If you did not try to sign in, you can ignore this email.</p>'); }
        catch (e) { console.error('login code mail', e && e.message); await S.cmd('DEL', lk); return S.send(res, 502, { error: e && e.full ? MAILFULL : 'We could not send an email to that address. Check it and try again.' }); }
        return S.send(res, 200, { needCode: true });
      }
      const given = String(body.code || '').replace(/\D/g, '');
      let v = null; try { v = JSON.parse(await S.cmd('GET', lk) || 'null'); } catch (e) {}
      if (!v) return S.send(res, 400, { error: 'That code has expired. Ask for a new one.', codeExpired: true });
      if (given.length !== 6 || !safeEq(await scrypt(given, v.s), v.h)) {
        await S.cmd('INCR', 'sf:ipfail:' + ip); await S.cmd('EXPIRE', 'sf:ipfail:' + ip, 900);
        v.n = (v.n || 0) + 1;
        if (v.n >= 5) { await S.cmd('DEL', lk); return S.send(res, 400, { error: 'Too many wrong codes. Ask for a new one.', codeExpired: true }); }
        await S.cmd('SET', lk, JSON.stringify(v), 'EX', 600);
        return S.send(res, 400, { error: 'That code is not right. Check the email and try again.', badCode: true });
      }
      await S.cmd('DEL', lk);
      const key = S.userKey(email);
      let u = await S.getJSON(key);
      if (!u) {
        const sk = 'sf:signup:' + ip, sn = Number(await S.cmd('INCR', sk)) || 0; if (sn === 1) await S.cmd('EXPIRE', sk, 3600);
        if (sn > NET.signup) return S.send(res, 429, { error: 'Too many new accounts from this network. Try again in an hour.' });
        await S.cmd('SET', key, JSON.stringify({ created: Date.now(), plusUntil: null }), 'NX');
        u = await S.getJSON(key);
      }
      return S.send(res, 200, { token: S.signSession(email), google: !!u.google, ...(await me(email, u)) });
    }
    // Under 18, no email of their own: a username, a password and one parent's email. The parent gets one email and says yes or no.
    if (action === 'name_check' || action === 'name_signup') {
      const n = cleanName(body.username), id = n + NAMES;
      if (!n) return S.send(res, 400, { error: 'Use 4 to 20 letters or numbers.', field: 'name' });
      const nk = 'sf:namerate:' + ip, nn = Number(await S.cmd('INCR', nk)) || 0; if (nn === 1) await S.cmd('EXPIRE', nk, 3600);
      if (nn > NET.codes * 4) return S.send(res, 429, { error: 'Too many tries from this network. Try again in an hour.' });
      const TAKEN = { error: 'That username is taken. Try another one.', field: 'name' };
      if (KEPT.test(n) || await S.cmd('EXISTS', S.userKey(id))) return S.send(res, 409, TAKEN);
      if (action === 'name_check') return S.send(res, 200, { free: true });
      const pw = String(body.password || ''), pe = String(body.parentEmail || '').trim().toLowerCase();
      if (pw.length < 8 || pw.length > 200) return S.send(res, 400, { error: 'Use a password of at least 8 characters.', field: 'pass' });
      if (!validEmail(pe) || isName(pe)) return S.send(res, 400, { error: 'That email doesn’t look right.', field: 'mum' });
      const bad = await mailCheck(pe); if (bad) return S.send(res, 400, { error: bad, field: 'mum' });
      const sk = 'sf:signup:' + ip, sn = Number(await S.cmd('INCR', sk)) || 0; if (sn === 1) await S.cmd('EXPIRE', sk, 3600);
      if (sn > NET.signup) return S.send(res, 429, { error: 'Too many new accounts from this network. Try again in an hour.' });
      const salt = crypto.randomBytes(16).toString('hex'), u = { salt, hash: await scrypt(pw, salt), created: Date.now(), plusUntil: null };
      if (!(await S.cmd('SET', S.userKey(id), JSON.stringify(u), 'NX', 'EX', 90))) return S.send(res, 409, TAKEN); // kept for good only when the parent’s email turns out to be real
      const r = await Parent.agree(id, u, { adult: false, version: Parent.VERSION, at: Date.now(), parentEmail: pe }, siteHost(req), MAIL);
      if (r.error) { await S.cmd('DEL', S.userKey(id)); return S.send(res, 400, { error: r.error, field: 'mum' }); }
      return S.send(res, 200, { token: S.signSession(id), ...(await me(id, u)), ...(r.mailError ? { mailError: r.mailError } : {}), ...(r.testLink ? { testLink: r.testLink } : {}) });
    }
    if (action === 'signup' || action === 'login' || action === 'recover') {
      const email = cleanEmail(body.email), pw = String(body.password || '');
      if (!validEmail(email)) return S.send(res, 400, { error: action === 'login' ? 'Type your username or your email.' : 'Enter a valid email address.' });
      if (action === 'signup' && isName(email)) return S.send(res, 400, { error: 'Type your own email address.' });
      if (pw.length < 8 || pw.length > 200) return S.send(res, 400, { error: 'Use a password of at least 8 characters.' });
      if (await tooManyFails(email, ip)) return S.send(res, 429, { error: 'Too many attempts. Wait 15 minutes and try again.' });
      // Extra protection: limit failed logins from one internet address across all emails, and limit sign-ups.
      if (Number(await S.cmd('GET', 'sf:ipfail:' + ip)) >= NET.wrong) return S.send(res, 429, { error: 'Too many attempts from this network. Wait 15 minutes and try again.' });
      if (action === 'signup' && body.code) { const sk = 'sf:signup:' + ip; const sn = Number(await S.cmd('INCR', sk)) || 0; if (sn === 1) await S.cmd('EXPIRE', sk, 3600); if (sn > NET.signup) return S.send(res, 429, { error: 'Too many new accounts from this network. Try again in an hour.' }); }
      const key = S.userKey(email);
      if (action === 'signup') {
        // step 1: no code yet -> send one; step 2: check it
        const vk = 'sf:vcode:' + email, given = String(body.code || '').replace(/\D/g, '');
        if (!isTest(email) && !mailOn()) return S.send(res, 503, { error: 'Creating an account with email is not switched on yet. Use “Continue with Google”.' });
        if (await S.cmd('EXISTS', key)) return S.send(res, 409, { error: 'An account with this email already exists. Log in instead.' });
        if (!given) {
          const bad = await mailCheck(email); if (bad) return S.send(res, 400, { error: bad });
          const rk = 'sf:vrate:' + email, rn = Number(await S.cmd('INCR', rk)) || 0; if (rn === 1) await S.cmd('EXPIRE', rk, 3600);
          if (rn > 5) return S.send(res, 429, { error: 'Too many codes for this email. Try again in an hour.' });
          const nk = 'sf:lrateip:' + ip, nn = Number(await S.cmd('INCR', nk)) || 0; if (nn === 1) await S.cmd('EXPIRE', nk, 3600);
          if (nn > NET.codes) return S.send(res, 429, { error: 'Too many codes from this network. Try again in an hour.' });
          const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0'), vs = crypto.randomBytes(8).toString('hex');
          await S.cmd('SET', vk, JSON.stringify({ s: vs, h: await scrypt(code, vs), n: 0 }), 'EX', 600);
          if (isTest(email)) return S.send(res, 200, { needCode: true, testCode: code });
          try { await sendMail(email, 'Your StudyStarX code: ' + code, '<p>Your StudyStarX sign-up code is</p><p style="font-size:28px;font-weight:800;letter-spacing:4px">' + code + '</p><p>It works for 10 minutes. If you did not try to make a StudyStarX account, you can ignore this email.</p>'); }
          catch (e) { console.error('code mail', e && e.message); await S.cmd('DEL', vk); return S.send(res, 502, { error: e && e.full ? MAILFULL : 'We could not send an email to that address. Check it and try again.' }); }
          if (await gone(email)) { await S.cmd('DEL', vk); return S.send(res, 400, { error: GONE }); }
          return S.send(res, 200, { needCode: true });
        }
        let v = null; try { v = JSON.parse(await S.cmd('GET', vk) || 'null'); } catch (e) {}
        if (!v) return S.send(res, 400, { error: 'That code has expired. Ask for a new one.', codeExpired: true });
        if (!safeEq(await scrypt(given, v.s), v.h)) {
          v.n = (v.n || 0) + 1;
          if (v.n >= 5) { await S.cmd('DEL', vk); return S.send(res, 400, { error: 'Too many wrong codes. Ask for a new one.', codeExpired: true }); }
          await S.cmd('SET', vk, JSON.stringify(v), 'EX', 600);
          return S.send(res, 400, { error: 'That code is not right. Check the email and try again.', badCode: true });
        }
        await S.cmd('DEL', vk);
        const salt = crypto.randomBytes(16).toString('hex'), code = newCode(), cs = crypto.randomBytes(16).toString('hex');
        const u = { salt, hash: await scrypt(pw, salt), codeSalt: cs, codeHash: await scrypt(code.replace(/-/g, ''), cs), created: Date.now(), plusUntil: null };
        const ok = await S.cmd('SET', key, JSON.stringify(u), 'NX');
        if (!ok) return S.send(res, 409, { error: 'An account with this email already exists. Log in instead.' });
        return S.send(res, 200, { token: S.signSession(email), recoveryCode: code, ...(await me(email, u)) });
      }
      const u = await S.getJSON(key);
      if (action === 'login') {
        if (u && !u.hash) return S.send(res, 401, { error: 'This account has no password. Press “Email me a code”, or “Continue with Google”.' });
        if (!u || !safeEq(await scrypt(pw, u.salt), u.hash)) { await noteFail(email, ip); return S.send(res, 401, { error: 'That username, email or password is not right.' }); }
        return S.send(res, 200, { token: S.signSession(email), ...(await me(email, u)) });
      }
      // recover: the one-time recovery code shown at sign-up resets the password
      const code = String(body.recoveryCode || '').replace(/[^0-9a-f]/gi, '').toUpperCase();
      if (u && !u.codeHash) return S.send(res, 401, { error: 'This account has no password. Press “Email me a code”, or “Continue with Google”.' });
      if (!u || !code || !safeEq(await scrypt(code, u.codeSalt), u.codeHash)) { await noteFail(email, ip); return S.send(res, 401, { error: 'That recovery code does not match this email.' }); }
      const fresh = newCode();
      u.salt = crypto.randomBytes(16).toString('hex'); u.hash = await scrypt(pw, u.salt); u.pwAt = Date.now();
      u.codeSalt = crypto.randomBytes(16).toString('hex'); u.codeHash = await scrypt(fresh.replace(/-/g, ''), u.codeSalt);
      await S.setJSON(key, u);
      return S.send(res, 200, { token: S.signSession(email), recoveryCode: fresh, ...(await me(email, u)) });
    }

    if (action === 'logout') { S.sessCookie(res, ''); return S.send(res, 200, { ok: true }); }
    if (action === 'resume') {
      // Signs this device back in from its cookie when the page lost its saved session.
      const em = S.readSession(req); const uu = em && await S.getJSON(S.userKey(em));
      if (!uu || (uu.pwAt && S.sessionAt(req) < uu.pwAt)) { S.sessCookie(res, ''); return S.send(res, 200, { token: null }); }
      return S.send(res, 200, { token: S.signSession(em), google: !!uu.google, ...(await me(em, uu)) });
    }
    const email = S.readSession(req);
    if (!email) return S.send(res, 401, { error: 'Please log in again.', signedOut: true });
    let u = await S.getJSON(S.userKey(email));
    if (!u) { await new Promise(r => setTimeout(r, 400)); u = await S.getJSON(S.userKey(email)); } // ask twice before saying an account is gone
    if (!u) { console.error('account missing for a valid session', action); return S.send(res, 401, { error: 'This account no longer exists.', signedOut: true }); }
    if (u.pwAt && S.sessionAt(req) < u.pwAt) return S.send(res, 401, { error: 'Your password was changed. Please log in again.', signedOut: true });

    // Record the student's (or parent's) agreement to the Privacy Policy and Terms. Under 18: the parent gets an email to say yes.
    const host = siteHost(req);
    if (action === 'consent') {
      const r = await Parent.agree(email, u, body.consent, host, MAIL);
      return S.send(res, r.error ? 400 : 200, r);
    }
    if (action === 'parent_again') { const r = await Parent.again(email, u, host, MAIL); return S.send(res, r.error ? 400 : 200, r); }
    // Change the password, or set the recovery email. Both need the current password.
    if (action === 'change_password' || action === 'recovery_set' || action === 'recovery_remove') {
      if (!u.hash) return S.send(res, 400, { error: 'You sign in with Google, so this account has no StudyStarX password.' });
      if (await tooManyFails(email, ip)) return S.send(res, 429, { error: 'Too many attempts. Wait 15 minutes and try again.' });
      const cur = String(body.password || '').slice(0, 200);
      if (!cur || !safeEq(await scrypt(cur, u.salt), u.hash)) { await noteFail(email, ip); return S.send(res, 400, { error: 'Your current password is not right.' }); }
      if (action === 'change_password') {
        const nw = String(body.newPassword || '');
        if (nw.length < 8 || nw.length > 200) return S.send(res, 400, { error: 'Use a new password of at least 8 characters.' });
        if (nw === cur) return S.send(res, 400, { error: 'Choose a password that is different from the old one.' });
        u.salt = crypto.randomBytes(16).toString('hex'); u.hash = await scrypt(nw, u.salt); u.pwAt = Date.now();
        await S.setJSON(S.userKey(email), u);
        return S.send(res, 200, { token: S.signSession(email), ...(await me(email, u)) });
      }
      if (action === 'recovery_remove') {
        delete u.recEmail; delete u.recOk; await S.setJSON(S.userKey(email), u); await S.cmd('DEL', 'sf:rcode:' + email);
        return S.send(res, 200, await me(email, u));
      }
      const rec = cleanEmail(body.email);
      if (!validEmail(rec)) return S.send(res, 400, { error: 'Enter a valid email address.' });
      if (rec === email) return S.send(res, 400, { error: 'Use a different email from the one you sign in with.' });
      const bad = await mailCheck(rec); if (bad) return S.send(res, 400, { error: bad });
      u.recEmail = rec; u.recOk = false;
      await S.setJSON(S.userKey(email), u); await S.cmd('DEL', 'sf:rcode:' + email);
      // Saved but not used for resets until the code sent to it is typed in.
      if (!isTest(rec) && !mailOn()) return S.send(res, 200, { waiting: true, ...(await me(email, u)) });
      const rk = 'sf:rrate:' + email, rn = Number(await S.cmd('INCR', rk)) || 0; if (rn === 1) await S.cmd('EXPIRE', rk, 3600);
      if (rn > 5) return S.send(res, 429, { error: 'Too many codes. Try again in an hour.' });
      const code = String(crypto.randomInt(0, 1e6)).padStart(6, '0'), vs = crypto.randomBytes(8).toString('hex');
      await S.cmd('SET', 'sf:rcode:' + email, JSON.stringify({ s: vs, h: await scrypt(code, vs), n: 0, to: rec }), 'EX', 600);
      if (isTest(rec)) return S.send(res, 200, { needCode: true, testCode: code });
      const L = Letters.recovery({ user: esc(shown(email)), code, host: 'studystarx.app', img: IMG });
      try { await sendMail(rec, L.subject, L.html, 'Your code to add this recovery email to the StudyStarX account ' + shown(email) + ': ' + code + '\n\nType it in StudyStarX. It works for 10 minutes. Do not share it with anyone else: we will never ask you for it.\n\nDo not know this account? Ignore this email and nothing is added.'); }
      catch (e) { console.error('recovery mail', e && e.message); return S.send(res, 502, { error: e && e.full ? MAILFULL : 'We could not send an email to that address. Check it and try again.' }); }
      if (await gone(rec)) { delete u.recEmail; delete u.recOk; await S.setJSON(S.userKey(email), u); await S.cmd('DEL', 'sf:rcode:' + email); return S.send(res, 400, { error: GONE }); }
      return S.send(res, 200, { needCode: true });
    }
    if (action === 'recovery_confirm') {
      const rk = 'sf:rcode:' + email, given = String(body.code || '').replace(/\D/g, '');
      let v = null; try { v = JSON.parse(await S.cmd('GET', rk) || 'null'); } catch (e) {}
      if (!v || v.to !== u.recEmail) return S.send(res, 400, { error: 'That code has expired. Ask for a new one.' });
      if (!safeEq(await scrypt(given, v.s), v.h)) {
        v.n = (v.n || 0) + 1;
        if (v.n >= 5) { await S.cmd('DEL', rk); return S.send(res, 400, { error: 'Too many wrong codes. Ask for a new one.' }); }
        await S.cmd('SET', rk, JSON.stringify(v), 'EX', 600);
        return S.send(res, 400, { error: 'That code is not right. Check the email and try again.' });
      }
      u.recOk = true; await S.setJSON(S.userKey(email), u); await S.cmd('DEL', rk);
      return S.send(res, 200, await me(email, u));
    }
    // Delete the account and every bit of study data stored for it
    if (action === 'delete') {
      if (u.hash) { const pw = String(body.password || ''); if (!pw || !safeEq(await scrypt(pw, u.salt), u.hash)) { await noteFail(email, ip); return S.send(res, 401, { error: 'That password is not right.' }); } }
      else if (String(body.confirm || '') !== 'DELETE') return S.send(res, 400, { error: 'Type DELETE to confirm.' });
      if (S.isLifetime(email)) return S.send(res, 403, { error: 'The owner account cannot be deleted here.' });
      await forgetEverywhere(email);
      const keys = [S.userKey(email), 'sf:data:' + email, 'sf:datameta:' + email]; if (u.consent && u.consent.k) keys.push(Parent.KEY(u.consent.k));
      // Only keys where this exact email stands between two colons. "ram@x.com" must never match "sitaram@x.com".
      const own = k => (':' + k + ':').includes(':' + email + ':'), glob = email.replace(/[*?\[\]\\^]/g, '\\$&');
      let cur = '0', n = 0;
      do { const r = await S.cmd('SCAN', cur, 'MATCH', '*' + glob + '*', 'COUNT', 1000); cur = String(r && r[0] || '0'); (r && r[1] || []).forEach(k => { if (own(k) && keys.indexOf(k) < 0) keys.push(k) }); n++ } while (cur !== '0' && n < 400);
      for (let i = 0; i < keys.length; i += 50) await S.cmd('DEL', ...keys.slice(i, i + 50));
      await S.cmd('RPUSH', 'sf:deleted', JSON.stringify({ t: Date.now(), h: crypto.createHash('sha256').update(email).digest('hex').slice(0, 16) }));
      return S.send(res, 200, { ok: true, deleted: true });
    }
    // Owner only: recent error reports, and a full backup of the database
    if (action === 'errors' || action === 'backup' || action === 'usage' || action === 'aireports' || action === 'ownerstats' || action === 'gcredit') {
      if (!S.isLifetime(email)) return S.send(res, 403, { error: 'Owner only.' });
      if (action === 'gcredit') { const o = await require('./_spend.js').owner(email, body.rupees); return S.send(res, o.error ? 400 : 200, o); }
      if (action === 'ownerstats') return S.send(res, 200, await ownerStats());
      if (action === 'aireports') { const l = await S.cmd('LRANGE', 'sf:aireports', 0, 199); return S.send(res, 200, { items: (l || []).map(x => { try { return JSON.parse(x) } catch (e) { return null } }).filter(Boolean) }); }
      if (action === 'usage') { const days = []; for (let i = 0; i < 14; i++) { const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10); const h = await S.cmd('HGETALL', 'sf:usage:' + d); const o = {}; if (Array.isArray(h)) { for (let j = 0; j < h.length; j += 2) o[h[j]] = Number(h[j + 1]) || 0 } else if (h && typeof h === 'object') Object.assign(o, h); days.push({ day: d, counts: o }) } return S.send(res, 200, { days }); }
      if (action === 'errors') { const P = l => (l || []).map(x => { try { return JSON.parse(x) } catch (e) { return null } }).filter(Boolean).reverse(); const l = await S.cmd('LRANGE', 'sf:errlog', -100, -1); const f = await S.cmd('LRANGE', 'sf:feedback', -100, -1); return S.send(res, 200, { errors: P(l), feedback: P(f) }); }
      const out = {}; let cur = '0', n = 0;
      do {
        const r = await S.cmd('SCAN', cur, 'COUNT', 500); cur = String(r && r[0] || '0');
        for (const k of (r && r[1] || [])) {
          if (/^sf:(fail|ipfail|signup|namerate|parentcp|errrate|resetrate|vcode|vrate|rcode|rrate|reset|appcode|fbrate|parentn|parentto|parentip):/.test(k)) continue;
          const ty = String(await S.cmd('TYPE', k));
          if (ty === 'string') out[k] = await S.cmd('GET', k);
          else if (ty === 'hash') out[k] = { hash: await S.cmd('HGETALL', k) };
          else if (ty === 'list') out[k] = { list: await S.cmd('LRANGE', k, 0, -1) };
          else if (ty === 'set') out[k] = { set: await S.cmd('SMEMBERS', k) };
        }
        n++;
      } while (cur !== '0' && n < 400);
      return S.send(res, 200, { app: 'studystarx', at: Date.now(), keys: Object.keys(out).length, data: out });
    }
    if (action === 'me') { await Parent.recheck(email, u, Bounce.late); S.sessCookie(res, S.signSession(email)); return S.send(res, 200, await me(email, u)); }
    if (action === 'pull') {
      const d = unpacked(await S.getJSON('sf:data:' + email));
      return S.send(res, 200, d || { v: 0, updated: null, blob: null });
    }
    if (action === 'push') {
      const blob = body.blob;
      if (!blob || typeof blob !== 'object') return S.send(res, 400, { error: 'Nothing to sync.' });
      const text = JSON.stringify(blob);
      if (text.length > MAX_BLOB) return S.send(res, 413, { error: 'Your study data is too large to sync. Delete some old uploads or quizzes and try again.' });
      const meta = (await S.getJSON('sf:datameta:' + email)) || { v: 0, updated: null };
      if (!body.force && Number(body.baseV || 0) !== meta.v) return S.send(res, 409, { conflict: true, v: meta.v, updated: meta.updated, error: 'Your cloud copy was changed on another device.' });
      const next = { v: meta.v + 1, updated: Date.now() };
      const row = packed(next, blob, text);
      if (row.gz && row.gz.length > MAX_SAVED) return S.send(res, 413, { error: 'Your study data is too large to sync. Delete some old uploads or quizzes and try again.' });
      await S.setJSON('sf:data:' + email, row);
      await S.setJSON('sf:datameta:' + email, next);
      return S.send(res, 200, next);
    }
    return S.send(res, 400, { error: 'Unknown action.' });
  } catch (e) {
    console.error('account error', e);
    return S.send(res, 502, { error: 'The account service is not responding. Please try again.' });
  }
};
module.exports.sendMail = sendMail; // also used by _spend.js
