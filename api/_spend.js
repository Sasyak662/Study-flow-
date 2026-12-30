// What the app has used of the Google AI credit, counted by the app itself (Google gives no way to ask for the balance).
// The owner types the credit Google shows; from then on it is counted down, and an email goes out at 30% and 10% left.
const S = require('./_store.js');
const priceOf = mv => /luna/.test(mv) ? [0.10, 0.50] : /tts/.test(mv) ? [0.50, 10.00] : /3\.1-flash-lite/.test(mv) ? [0.25, 1.50] : /2\.5-flash-lite/.test(mv) ? [0.10, 0.40] : /flash-lite/.test(mv) ? [0.30, 2.50] : /3\.5-flash|3\.6-flash/.test(mv) ? [1.50, 9.00] : [0.30, 2.50];
const TOTAL = 'sf:gspend', CREDIT = 'sf:gcredit';
let cached = null, cachedAt = 0;
async function credit() { if (Date.now() - cachedAt > 60000) { cached = await S.getJSON(CREDIT).catch(() => null); cachedAt = Date.now(); } return cached; }
const view = (c, total) => { if (!c) return { set: false }; const used = Math.max(0, total - c.base), left = Math.max(0, c.start - used); return { set: true, start: c.start / 100, used: used / 100, left: left / 100, pct: Math.round(left / c.start * 100), at: c.at }; };
// adds paise that were just used; never throws, an answer must not fail because of the counting
async function spent(paise) {
  try {
    if (!S.configured() || !(paise > 0)) return;
    const total = Number(await S.cmd('INCRBY', TOTAL, paise)) || 0, c = await credit(); if (!c) return;
    const v = view(c, total), step = v.pct <= 10 ? 10 : v.pct <= 30 ? 30 : 0; if (!step) return;
    if (!(await S.cmd('SET', 'sf:gcredit:sent:' + c.at + ':' + step, '1', 'NX', 'EX', 34560000))) return;
    try {
      await require('./account.js').sendMail(c.email, 'StudyStarX: about ' + v.pct + '% of your Google AI credit is left',
        '<p><b>About ₹' + Math.round(v.left) + ' of ₹' + Math.round(v.start) + ' is left.</b></p><p>When it reaches ₹0, the AI stops for every student, also Plus.</p><p>Add credit at aistudio.google.com, on the Billing page. Then open StudyStarX, Settings, and type the new amount Google shows.</p><p>This is counted by the app, so Google can show a slightly different number.</p>');
    } catch (e) { console.error('credit mail failed', e.message); await S.cmd('DEL', 'sf:gcredit:sent:' + c.at + ':' + step); }
  } catch (e) {}
}
const paiseOf = (model, um) => { const p = priceOf(String(model)); return Math.max(1, Math.ceil(((Number(um.promptTokenCount) || 0) * p[0] + ((Number(um.candidatesTokenCount) || 0) + (Number(um.thoughtsTokenCount) || 0)) * p[1]) / 1e6 * 9000)); };
// for the calls that belong to nobody's monthly share (chapter lists, translations, voice)
async function count(model, j) { const um = j && j.usageMetadata; if (!um) return; const n = paiseOf(j.modelVersion || model, um); await S.cmd('INCRBY', 'sf:spend:other:' + new Date(Date.now() + 19800000).toISOString().slice(0, 7), n).catch(() => {}); await spent(n); }
async function owner(email, rupees) {
  if (rupees != null) { const start = Math.round(Number(rupees) * 100); if (!(start >= 100 && start <= 1e8)) return { error: 'Type the amount in rupees, for example 850.' }; await S.cmd('SET', CREDIT, JSON.stringify({ start, base: Number(await S.cmd('GET', TOTAL)) || 0, at: Date.now(), email })); cachedAt = 0; }
  return view(await S.getJSON(CREDIT).catch(() => null), Number(await S.cmd('GET', TOTAL)) || 0);
}
module.exports = { priceOf, paiseOf, spent, count, owner };
