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
  return { parent: true, error: c.parentNo ? 'Your parent or guardian has not allowed the AI. Everything else in StudyStarX still works.' : c.sentAt ? 'Your parent or guardian needs to say yes first. We sent them a short email, so you’re nearly there. Everything else in StudyStarX works now.' : 'Our email to your parent or guardian has not been sent yet. Check their email address and press “Send it again”. Everything else in StudyStarX works now.' };
}
const count = async (k, max, ttl) => { const n = Number(await S.cmd('INCR', k)) || 0; if (n === 1) await S.cmd('EXPIRE', k, ttl); return n <= max; };
// The email itself: the app's blue, its gold star and one button. Tables and inline styles, because Gmail and Outlook drop everything else.
const F = "font-family:Inter,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";
const step = (n, t, on) => '<td width="33%" align="center" valign="top" style="padding:0 4px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td width="34" height="34" align="center" valign="middle" bgcolor="' + (on === 2 ? '#15803d' : on ? '#ffc83d' : '#e4ebfb') + '" style="width:34px;height:34px;border-radius:17px;' + F + 'font-size:15px;font-weight:800;color:' + (on === 2 ? '#ffffff' : on ? '#2e2100' : '#42506f') + '">' + (on === 2 ? '&#10003;' : n) + '</td></tr></table><p style="margin:7px 0 0;' + F + 'font-size:13px;line-height:1.35;font-weight:600;color:#0d1b3d">' + t + '</p></td>';
function letter({ link, kid, hi, star }) {
  const p = (t, x) => '<p style="margin:0 0 14px;' + F + 'font-size:16px;line-height:1.55;color:#42506f;' + (x || '') + '">' + t + '</p>';
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light"><title>StudyStarX</title></head>' +
    '<body style="margin:0;padding:0;background:#eef3ff"><div data-hide style="display:none;max-height:0;overflow:hidden;font-size:1px;color:#eef3ff">One quick answer. It takes about a minute.</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#eef3ff"><tr><td align="center" style="padding:24px 12px 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">' +
    '<tr><td style="padding:0 8px 14px;' + F + 'font-size:20px;font-weight:800;color:#1d4ed8">StudyStarX</td></tr>' +
    '<tr><td bgcolor="#1546d2" style="border-radius:22px 22px 0 0;background:#1546d2;background-image:linear-gradient(140deg,#2f6bff,#1546d2 60%,#0f3496);padding:26px 22px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td valign="middle"><h1 style="margin:0 0 6px;' + F + 'font-size:25px;line-height:1.25;font-weight:800;color:#ffffff">' + kid + ' needs one quick answer from you</h1><p style="margin:0;' + F + 'font-size:15px;line-height:1.5;color:#dfe8ff">It takes about a minute.</p></td><td width="96" align="right" valign="middle" style="padding-left:14px"><img src="' + star + '" width="88" height="88" alt="" style="display:block;border:0"></td></tr></table></td></tr>' +
    '<tr><td bgcolor="#ffffff" style="background:#ffffff;border-radius:0 0 22px 22px;padding:26px 22px 14px">' +
    p('Hello' + (hi ? ' ' + hi : '') + ',', 'color:#0d1b3d;font-weight:700') +
    p('<b style="color:#0d1b3d">' + kid + '</b> is using StudyStarX, a study app for school, and would like to use its AI helper. Because they are under 18, you decide.') +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 22px"><tr>' + step(1, 'Your email', 2) + step(2, 'Your answer', 1) + step(3, 'All done', 0) + '</tr></table>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px"><tr><td align="center" bgcolor="#1d4ed8" style="border-radius:14px"><a href="' + link + '" style="display:block;padding:16px 20px;' + F + 'font-size:17px;font-weight:800;color:#ffffff;text-decoration:none">Read and choose</a></td></tr></table>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px"><tr><td bgcolor="#f5f8ff" style="border-radius:16px;padding:16px 18px"><p style="margin:0 0 6px;' + F + 'font-size:16px;font-weight:800;color:#0d1b3d">What the AI helper does</p><p style="margin:0;' + F + 'font-size:15px;line-height:1.55;color:#42506f">It marks answers from photos, and makes quizzes, lessons and flashcards. It is a computer program, not a person.</p></td></tr></table>' +
    p('It stays off until you press Allow on that page. You can change your mind later with the same link, so please keep this email.') + p('Thank you,<br><b style="color:#0d1b3d">StudyStarX</b>') + '</td></tr>' +
    '<tr><td style="padding:16px 14px 0"><p style="margin:0;' + F + 'font-size:13px;line-height:1.55;color:#5b6785">You got this because ' + kid + ' typed your email in StudyStarX. Do not know this child? Press &ldquo;Do not allow&rdquo; on that page, or ignore this email. We never ask for passwords, codes or payments by email.</p></td></tr></table></td></tr></table></body></html>';
}
// Sends (or sends again) the email. Returns { ok } or { error }.
async function send(email, u, host, mail) {
  const c = u.consent, day = S.today();
  if (c.parentNo) return { error: 'They chose “Do not allow”. If they change their mind, they can open the link in our email again.' };
  if (!await count('sf:parentn:' + email + ':' + day, 4, 172800)) return { error: 'You have sent this email a few times today. Try again tomorrow.' };
  if (!await count('sf:parentto:' + crypto.createHash('sha1').update(c.parentEmail).digest('hex') + ':' + day, 6, 172800)) return { error: 'We already sent a few emails to that address today. Ask them to check spam too.' };
  if (!c.k) c.k = crypto.randomBytes(24).toString('hex');
  await S.cmd('SET', KEY(c.k), email, 'EX', YEAR * 2);
  const link = 'https://' + host + '/parent.html?k=' + c.k, kid = esc(c.childName || 'Your child'), hi = esc(c.parentName || '');
  const html = letter({ link, kid, hi, star: 'https://' + host + '/email-star.png' });
  if (mail.isTest(c.parentEmail) && mail.isTest(email)) return { ok: true, testLink: link };
  try { await mail.sendMail(c.parentEmail, (c.childName || 'Your child') + ' needs one quick answer from you on StudyStarX', html,
    'Hello' + (c.parentName ? ' ' + c.parentName : '') + ',\n\n' + (c.childName || 'Your child') + ' is using StudyStarX, a study app for school, and would like to use its AI helper. Because they are under 18, you decide. It takes about a minute.\n\nRead and choose: ' + link + '\n\nThe AI helper marks answers from photos, and makes quizzes, lessons and flashcards. It is a computer program, not a person. It stays off until you press Allow. You can change your mind later with the same link, so please keep this email.\n\nDo not know this child? Press "Do not allow" on that page, or ignore this email.\n\nThank you,\nStudyStarX'); return { ok: true }; }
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
module.exports = { letter, VERSION, gate, view, agree, again, page, KEY };
