// Lessons made at night, before anyone asks, for the subjects students use most. So they open straight away in the morning.
// Limits: at most WARM_LESSONS (40) a night, only while less than half of the month's free AI money is used, and only in
// free places of Google's minute, so a student who is studying late always goes first. WARM_LESSONS=0 switches it off.
const S = require('./_store.js');
const lessonOf = require('./_lesson.js');
const ask = require('./_ask.js');
const { MODEL, FREE_MODEL, freeMonthlyInr } = require('./ai.js');
const MAX = Number(process.env.WARM_LESSONS || 40);
// used until enough students have shown which subjects are popular
const START = [['CBSE', 'Grade 10', 'Science'], ['CBSE', 'Grade 10', 'Mathematics'], ['CBSE', 'Grade 10', 'Social Science'], ['CBSE', 'Grade 9', 'Science'], ['CBSE', 'Grade 9', 'Mathematics'], ['CBSE', 'Grade 12', 'Physics'], ['CBSE', 'Grade 12', 'Chemistry'], ['CBSE', 'Grade 11', 'Physics'], ['Cambridge IGCSE', 'Grade 10', 'Physics'], ['Cambridge IGCSE', 'Grade 10', 'Biology']];
const night = () => S.today();
const reply = () => { const r = { headersSent: false, setHeader() {}, writeHead(c) { r.statusCode = c; }, end(x) { try { r.json = JSON.parse(x); } catch (e) { r.json = {}; } } }; return r; };
const REQ = { headers: { 'x-forwarded-for': 'night-job' }, socket: {} };
async function step() {
  if (!S.configured() || !MAX) return { more: false };
  const { chapters, topicChapters } = require('./quizbank.js'), T0 = Date.now(), left = () => 50000 - (Date.now() - T0), ck = 'sf:warm:n:' + night();
  let made = Number(await S.cmd('GET', ck)) || 0; if (made >= MAX) return { more: false, made };
  const spent = Number(await S.cmd('GET', 'sf:spend:free:' + new Date(Date.now() + 19800000).toISOString().slice(0, 7))) || 0;
  if (spent >= freeMonthlyInr() * 100 * 0.5) return { more: false, made, budget: true };
  const pop = ((await S.cmd('ZREVRANGE', 'sf:chpop', 0, 14).catch(() => [])) || []).map(x => { try { return JSON.parse(x); } catch (e) { return null; } }).filter(Boolean);
  const list = pop.concat(START.filter(s => !pop.some(p => p.join('|').toLowerCase() === s.join('|').toLowerCase()))).slice(0, 20), todo = []; let ran = 0;
  for (const [syllabus, grade, subject] of list) {
    if (todo.length >= 6 || left() < 30000) break;
    let r = reply(); await chapters(REQ, r, { syllabus, grade, subject }); const ch = (r.json && r.json.chapters) || []; if (!ch.length) continue;
    for (let i = 0; i < ch.length && todo.length < 6 && left() > 26000; i += 5) {
      const tp = ch.slice(i, i + 5); r = reply(); await topicChapters(REQ, r, { syllabus, grade, subject, topics: tp }); const parts = (r.json && r.json.chapters) || {};
      const L = tp.flatMap(t => (parts[t] || []).slice(0, 3).concat(t)).map(chapter => lessonOf({ syllabus, grade, subject, chapter })).filter(Boolean);
      const have = L.length ? await S.cmd('MGET', ...L.map(x => x.key), ...L.map(x => 'sf:warm:no2:' + x.key)) : [];
      L.forEach((x, k) => { if (!have[k] && !have[k + L.length] && todo.length < 6) todo.push(x); });
    }
  }
  // A try that was not sent (no free place in this minute) or that Google refused is NOT a failed lesson: it is simply next in line.
  // Only an answer that is unusable twice is left alone for three days.
  const work = todo.slice(0, MAX - made), why = {}, no = k => { why[k] = (why[k] || 0) + 1; };
  while (work.length && left() > 16000) {
    const P = work.shift(); let o = null;
    for (const m of [MODEL, FREE_MODEL]) {
      if (left() < 14000) break;
      const q = { system: P.system, raw: true, max: 12000, think: 'minimal', wait: Math.min(30000, left() - 13000), reserve: 6, ms: left() - 1500 }, t = await ask(m, P.user, q); if (t != null) ran++;
      o = t && P.fix(t); if (o) break;
      no(t != null ? 'unusable' : q.fail || 'empty');
      if (t != null) { const bk = 'sf:warm:bad:' + P.key, b = Number(await S.cmd('INCR', bk)) || 1; await S.cmd('EXPIRE', bk, 259200); if (b >= 2) await S.cmd('SET', 'sf:warm:no2:' + P.key, '1', 'EX', 259200); }
    }
    if (o) { await S.cmd('SET', P.key, JSON.stringify(o), 'EX', 31536000); await S.cmd('INCR', ck); made++; }
  }
  await S.cmd('EXPIRE', ck, 172800);
  return { more: made < MAX && todo.length > 0, made, ran, why };
}
module.exports = { step };
