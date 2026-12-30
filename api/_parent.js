// Students under 18 need a parent's yes before anything they write or photograph goes to the AI.
// The parent gets an email with a private link, opens /parent.html and presses Allow or Do not allow. The same link takes it back later.
const crypto = require('crypto');
const S = require('./_store.js');
const VERSION = '2027-01'; // the agreement students and parents say yes to. Change it when the privacy page changes in an important way: everybody is asked again
const YEAR = 31536000, KEY = k => 'sf:parent:' + k;
const mask = e => String(e || '').replace(/^(.)(.*)(@.*)$/, (m, a, b, c) => a + '•'.repeat(Math.min(6, Math.max(2, b.length))) + c);
const name = (v, n) => String(v == null ? '' : v).replace(/[^\p{L}\p{M} .'’-]/gu, '').replace(/\.(?=\S)/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); // no dots inside words, so a name can never become a web link in the email
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const view = u => { const c = u && u.consent; return c && c.agreed ? { adult: !!c.adult, version: c.version, at: c.at, ...(c.adult ? {} : { parent: mask(c.parentEmail), parentOk: c.parentOk || null, parentNo: c.parentNo || null, sent: c.sentAt || null }) } : null; };
// null = this student may use the AI with their own words and photos; otherwise the answer to send back
function gate(email, u) {
  if (email && S.isLifetime(email)) return null;
  if (!email || !u) return { signin: true, error: 'Log in first to use the AI.' };
  const c = u.consent;
  if (!c || !c.agreed || c.version !== VERSION) return { agree: true, error: 'Please answer the short “Before you continue” question first. Then the AI works.' };
  if (c.adult || c.parentOk) return null;
  return { parent: true, error: c.parentNo ? 'Your parent or guardian has not allowed the AI. Everything else in StudyStarX still works.' : 'Your parent or guardian needs to say yes first. We sent them a short email, so you’re nearly there. Everything else in StudyStarX works now.' };
}
const count = async (k, max, ttl) => { const n = Number(await S.cmd('INCR', k)) || 0; if (n === 1) await S.cmd('EXPIRE', k, ttl); return n <= max; };
// Sends (or sends again) the email. Returns { ok } or { error }.
async function send(email, u, host, mail) {
  const c = u.consent, day = S.today();
  if (c.parentNo) return { error: 'They chose “Do not allow”. If they change their mind, they can open the link in our email again.' };
  if (!await count('sf:parentn:' + email + ':' + day, 4, 172800)) return { error: 'You have sent this email a few times today. Try again tomorrow.' };
  if (!await count('sf:parentto:' + crypto.createHash('sha1').update(c.parentEmail).digest('hex') + ':' + day, 6, 172800)) return { error: 'We already sent a few emails to that address today. Ask them to check spam too.' };
  if (!c.k) c.k = crypto.randomBytes(24).toString('hex');
  await S.cmd('SET', KEY(c.k), email, 'EX', YEAR * 2);
  const link = 'https://' + host + '/parent.html?k=' + c.k, kid = esc(c.childName || 'Your child'), hi = esc(c.parentName || '');
  const html = '<p>Hello' + (hi ? ' ' + hi : '') + ',</p><p><b>' + kid + '</b> is using StudyStarX, a study app for school, and would like to use its AI helper. Because they are under 18, we need one quick answer from you.</p>' +
    '<p><a href="' + link + '" style="display:inline-block;background:#1d4ed8;color:#ffffff;text-decoration:none;font-weight:700;padding:14px 26px;border-radius:12px">Read and choose</a></p>' +
    '<p>It takes about a minute. The AI helper marks answers from photos, and makes quizzes, lessons and flashcards. It is a computer program, not a person.</p>' +
    '<p>It stays off until you press Allow. You can change your mind later with the same link, so please keep this email.</p><p>Do not know this child? Press “Do not allow” on that page, or ignore this email.</p><p>Thank you,<br>StudyStarX</p>';
  if (mail.isTest(c.parentEmail) && mail.isTest(email)) return { ok: true, testLink: link };
  try { await mail.sendMail(c.parentEmail, (c.childName || 'Your child') + ' needs one quick answer from you on StudyStarX', html); return { ok: true }; }
  catch (e) { console.error('parent mail', e && e.message); return { error: e && e.full ? 'We have sent all the emails we can today. Press “Send again” tomorrow.' : 'We could not send that email. Check the address and try again.' }; }
}
// The student's (or grown-up's) answer to "How old are you?"
async function agree(email, u, body, host, mail) {
  const c = body || {}, old = u.consent || {}, now = Date.now(), version = String(c.version || '').slice(0, 20) || '2026-11';
  // someone who said "under 18" cannot change that alone by answering again
  if (old.agreed && old.version === VERSION && version !== VERSION) return { ok: true, consent: view(u) }; // an old answer from another device never replaces the new one
  const adult = !!c.adult && !(old.agreed && old.adult === false && old.version === VERSION);
  if (adult) { u.consent = { adult: true, agreed: true, version, at: Number(c.at) || now, savedAt: now }; await S.setJSON(S.userKey(email), u); return { ok: true, consent: view(u) }; }
  if (c.adult) return { ok: true, consent: view(u) };
  const pe = String(c.parentEmail || '').trim().toLowerCase().slice(0, 254);
  if (!mail.validEmail(pe)) return { error: 'Type your parent or guardian’s email.' };
  if (pe === email) return { error: 'This is your own email. Type your parent or guardian’s email.' };
  const same = old.agreed && old.adult === false && old.parentEmail === pe && old.version === version;
  if (same) { if (old.sentAt) return { ok: true, consent: view(u) }; }
  else if (old.k) await S.cmd('DEL', KEY(old.k)); // the old link stops working
  u.consent = { adult: false, agreed: true, version, at: Number(c.at) || now, savedAt: now, parentName: name(c.parentName, 60), parentEmail: pe, childName: name(c.childName, 30), k: same ? old.k : undefined };
  const r = version === VERSION ? await send(email, u, host, mail) : { ok: true };
  if (r.ok && version === VERSION) u.consent.sentAt = now;
  await S.setJSON(S.userKey(email), u);
  return { ok: true, consent: view(u), ...(r.error ? { mailError: r.error } : {}), ...(r.testLink ? { testLink: r.testLink } : {}) };
}
async function again(email, u, host, mail) {
  if (!u.consent || u.consent.adult !== false) return { error: 'Nothing to send.' };
  if (u.consent.parentOk) return { ok: true, consent: view(u) };
  const r = await send(email, u, host, mail); if (r.ok) { u.consent.sentAt = Date.now(); await S.setJSON(S.userKey(email), u); }
  return { ...r, consent: view(u) };
}
// The parent's page. No login: the long private link is the key.
async function page(body) {
  const k = String(body.k || ''); if (!/^[a-f0-9]{48}$/.test(k)) return { error: 'This link is not complete. Open it from the email again.' };
  const email = await S.cmd('GET', KEY(k)), u = email ? await S.getJSON(S.userKey(email)) : null;
  if (!u || !u.consent || u.consent.k !== k) return { error: 'This link no longer works. The account was deleted, or a newer email was sent.' };
  const c = u.consent;
  if (body.say === 'yes' || body.say === 'no') {
    c.parentOk = body.say === 'yes' ? Date.now() : null; c.parentNo = body.say === 'no' ? Date.now() : null;
    c.log = (c.log || []).concat({ t: Date.now(), say: body.say, v: c.version }).slice(-10); // kept to show who agreed and when
    await S.setJSON(S.userKey(email), u); await S.cmd('EXPIRE', KEY(k), YEAR * 2);
  }
  return { child: c.childName || '', account: mask(email), ok: c.parentOk || null, no: c.parentNo || null };
}
module.exports = { VERSION, gate, view, agree, again, page, KEY };
