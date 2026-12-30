// Students under 18 need a parent's yes before anything they write or photograph goes to the AI.
// The parent gets an email with a private link, opens /parent.html and presses Allow or Do not allow. The same link takes it back later.
const crypto = require('crypto');
const S = require('./_store.js');
const VERSION = '2027-01'; // the agreement students and parents say yes to. Change it when the privacy page changes in an important way: everybody is asked again
const YEAR = 31536000, KEY = k => 'sf:parent:' + k;
const mask = e => String(e || '').replace(/^(.)(.*)(@.*)$/, (m, a, b, c) => a + '•'.repeat(Math.min(6, Math.max(2, b.length))) + c);
const name = (v, n) => String(v == null ? '' : v).replace(/[^\p{L}\p{M} .'’-]/gu, '').replace(/\.(?=\S)/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n); // no dots inside words, so a name can never become a web link in the email
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const view = u => { const c = u && u.consent; return c && c.agreed ? { adult: !!c.adult, version: c.version, at: c.at, ...(c.adult ? {} : { parent: mask(c.parentEmail), parentOk: c.parentOk || null, parentNo: c.parentNo || null, sent: c.sentAt || null, gone: !!c.gone }) } : null; };
// null = this student may use the AI with their own words and photos; otherwise the answer to send back
function gate(email, u) {
  if (email && S.isLifetime(email)) return null;
  if (!email || !u) return { signin: true, error: 'Log in first to use the AI.' };
  const c = u.consent;
  if (!c || !c.agreed || c.version !== VERSION) return { agree: true, error: 'Please answer the short “Before you continue” question first. Then the AI works.' };
  if (c.adult || c.parentOk) return null;
  return { parent: true, error: c.gone ? 'Your parent’s email doesn’t exist. Type the right one first, then the AI can start.' : c.parentNo ? 'Your parent or guardian has not allowed the AI. Everything else in StudyStarX still works.' : c.sentAt ? 'Your parent or guardian needs to say yes first. We sent them a short email, so you’re nearly there. Everything else in StudyStarX works now.' : 'Our email to your parent or guardian has not been sent yet. Check their email address and press “Send it again”. Everything else in StudyStarX works now.' };
}
const count = async (k, max, ttl) => { const n = Number(await S.cmd('INCR', k)) || 0; if (n === 1) await S.cmd('EXPIRE', k, ttl); return n <= max; };
const L = require('./_letters.js'), IMG = 'https://studystarx.app/', NAMES = /@user\.studystarx\.app$/;
// how the account is shown to the parent: the username, or the email with its middle hidden
const who = e => NAMES.test(e) ? e.replace(NAMES, '') : mask(e);
const day = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });
// Sends (or sends again) the email. Returns { ok } or { error }.
async function send(email, u, host, mail) {
  const c = u.consent, day = S.today();
  if (c.parentNo) return { error: 'They said no for now. If they change their mind, they can open the link in our email again.' };
  if (!await count('sf:parentn:' + email + ':' + day, 4, 172800)) return { error: 'You have sent this email a few times today. Try again tomorrow.' };
  if (!await count('sf:parentto:' + crypto.createHash('sha1').update(c.parentEmail).digest('hex') + ':' + day, 6, 172800)) return { error: 'We already sent a few emails to that address today. Ask them to check spam too.' };
  if (!c.k) c.k = crypto.randomBytes(24).toString('hex');
  await S.cmd('SET', KEY(c.k), email, 'EX', YEAR * 2);
  const link = 'https://' + host + '/parent.html?k=' + c.k, m = L.parent({ user: esc(who(email)), link, host: 'studystarx.app', img: IMG });
  if (mail.isTest(c.parentEmail) && (mail.isTest(email) || process.env.VERCEL_ENV !== 'production')) return { ok: true, testLink: link };
  try { await mail.sendMail(c.parentEmail, m.subject, m.html, 'This student made a StudyStarX account to study for school: ' + who(email) + '\n\nThey are under 18, so you decide if they can use the AI study helper. It marks their answers, and makes quizzes and lessons.\n\nSee it and choose: ' + link + '\n\nIt takes a minute, and you do not need an account. If you say no, they can still use the rest of the app. Keep this email to change your answer later.\n\nDo not know this student? Ignore this email and the AI helper stays off.\n\nStudyStarX, Hyderabad, India'); if (mail.gone && await mail.gone(c.parentEmail)) { await S.cmd('DEL', KEY(c.k)); return { error: mail.GONE, gone: true }; } return { ok: true }; }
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
  if (!mail.validEmail(pe) || NAMES.test(pe)) return { error: 'Type your parent or guardian’s email.' };
  if (pe === email) return { error: 'This is your own email. Type your parent or guardian’s email.' };
  if (mail.mailCheck && (old.parentEmail !== pe || old.gone)) { const bad = await mail.mailCheck(pe); if (bad) return { error: bad }; }
  const same = old.agreed && old.adult === false && old.parentEmail === pe && old.version === version;
  if (same) { if (old.sentAt) return { ok: true, consent: view(u) }; }
  u.consent = { adult: false, agreed: true, version, at: Number(c.at) || now, savedAt: now, parentName: name(c.parentName, 60), parentEmail: pe, childName: name(c.childName, 30), k: same ? old.k : undefined };
  const r = version === VERSION ? await send(email, u, host, mail) : { ok: true };
  if (r.gone) { u.consent = old.agreed ? old : undefined; return { error: r.error }; } // nothing is saved with an address that does not exist
  if (!same && old.k) await S.cmd('DEL', KEY(old.k)); // the old link stops working
  if (r.ok && version === VERSION) u.consent.sentAt = now;
  await S.setJSON(S.userKey(email), u);
  return { ok: true, consent: view(u), ...(r.error ? { mailError: r.error } : {}), ...(r.testLink ? { testLink: r.testLink } : {}) };
}
async function again(email, u, host, mail) {
  if (!u.consent || u.consent.adult !== false) return { error: 'Nothing to send.' };
  if (u.consent.parentOk) return { ok: true, consent: view(u) };
  const r = await send(email, u, host, mail); if (r.ok) { u.consent.sentAt = Date.now(); u.consent.gone = false; await S.setJSON(S.userKey(email), u); } else if (r.gone) await lost(email, u);
  return { ...r, consent: view(u) };
}
const lost = async (email, u) => { u.consent.gone = true; u.consent.sentAt = null; await S.setJSON(S.userKey(email), u); };
// Some mail sites need longer to tell us that an address does not exist: looked at again while the student waits
async function recheck(email, u, late) {
  const c = u && u.consent; if (!c || c.adult || c.parentOk || c.parentNo || c.gone || !c.sentAt || Date.now() - c.sentAt > 86400000) return;
  if (await late(c.parentEmail)) await lost(email, u);
}
// The parent's page. No login: the long private link is the key.
async function page(body, mail) {
  const k = String(body.k || ''); if (!/^[a-f0-9]{48}$/.test(k)) return { error: 'This link is not complete. Open it from the email again.' };
  const email = await S.cmd('GET', KEY(k)), u = email ? await S.getJSON(S.userKey(email)) : null;
  if (!u || !u.consent || u.consent.k !== k) return { error: 'This link no longer works. The account was deleted, or a newer email was sent.' };
  const c = u.consent;
  if (body.say === 'yes' || body.say === 'no') {
    c.parentOk = body.say === 'yes' ? Date.now() : null; c.parentNo = body.say === 'no' ? Date.now() : null;
    c.log = (c.log || []).concat({ t: Date.now(), say: body.say, v: c.version }).slice(-10); // kept to show who agreed and when
    await S.setJSON(S.userKey(email), u); await S.cmd('EXPIRE', KEY(k), YEAR * 2);
    if (mail && c.parentEmail && !mail.isTest(c.parentEmail) && await count('sf:parentcp:' + email + ':' + S.today(), 4, 172800)) { // a copy of the answer, to change it from later
      const yes = body.say === 'yes', link = 'https://studystarx.app/parent.html?k=' + k, m = L.answered({ yes, user: esc(who(email)), day: day(Date.now()), link, host: 'studystarx.app', img: IMG });
      try { await mail.sendMail(c.parentEmail, m.subject, m.html, 'You said ' + body.say + ' to the AI study helper for ' + who(email) + ' on ' + day(Date.now()) + '.\n\nChanged your mind? ' + link + '\n\nStudyStarX, Hyderabad, India'); } catch (e) { console.error('parent copy', e && e.message); }
    }
  }
  return { account: who(email), ok: c.parentOk || null, no: c.parentNo || null };
}
module.exports = { VERSION, gate, view, agree, again, recheck, page, KEY };
