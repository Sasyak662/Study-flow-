// "This is wrong": a student reports a quiz question or a lesson. The AI answers the question again WITHOUT being told which
// answer is marked right. Only when two answers agree that the question is wrong is it changed, for every student.
const crypto = require('crypto');
const S = require('./_store.js');
const { poolKey, MODEL, FREE_MODEL, backupModel } = require('./ai.js');
const lessonOf = require('./_lesson.js');
const ask = require('./_ask.js');
const { scriptOf, chapterKey, wrongFor } = require('./_starter.js');
const clip = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const same = x => String(x || '').toLowerCase().replace(/[\s.,;:!?'"“”‘’।]+/g, '');
const sha = x => crypto.createHash('sha1').update(x).digest('hex').slice(0, 24);
const YEAR = 31536000;
async function reporters(id, who) { const k = 'sf:wr:who:' + id; await S.cmd('SADD', k, sha(who)); await S.cmd('EXPIRE', k, 15552000); return Number(await S.cmd('SCARD', k)) || 1; }
// kept for the owner to read in Settings
const note = (b, q, a, res) => S.cmd('LPUSH', 'sf:aireports', JSON.stringify({ t: Date.now(), why: clip(b.why, 20), note: clip(b.note, 400).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]') + ' [' + res + ']', q: clip(q, 800), a: clip(a, 3000), level: clip(b.lv || b.grade, 60), curriculum: clip(b.syllabus, 60) })).then(() => S.cmd('LTRIM', 'sf:aireports', 0, 499)).catch(() => {});

async function vote(model, b, q) {
  const o = await ask(model, 'Subject: ' + clip(b.sub, 60) + '\nStudent: ' + clip(b.lv, 80) + '\nA school quiz question with four options. Work it out yourself first, carefully. Then say which options are really correct.\n\nQuestion: ' + q.q + '\n' + q.options.map((x, i) => i + ') ' + x).join('\n') +
    '\n\nReply ONLY JSON: {"work":"your short working","correct":[every option number that is correct, [] if none],"why":"one short, simple sentence for the student that proves the right answer, in the language of the question"}', { max: 3000 });
  if (!o || !Array.isArray(o.correct)) return null;
  const c = [...new Set(o.correct.map(Number))].filter(x => x >= 0 && x < 4);
  return { v: c.length === 1 ? String(c[0]) : 'bad', why: clip(o.why, 300) };
}
// the saved sets this question can be in: the first quizzes of the subject, and the StudyQuest list
async function change(b, q, fix) {
  const h = poolKey(b.lv, b.sub), sc = scriptOf(b.sub), id = same(q.q); let n = 0;
  for (let i = 0; i < 4; i++) for (const p of (sc ? ['sf:pk2:', 'sf:pk1:'] : ['sf:pk1:']).map(x => x + h.slice(6)).concat(b.ch ? chapterKey(h.slice(6), clip(b.ch, 80)) : [])) {
    const k = p + ':q' + i, set = await S.getJSON(k).catch(() => null); if (!set || !Array.isArray(set.questions)) continue;
    const at = set.questions.findIndex(x => same(x.q) === id); if (at < 0) continue;
    const x = set.questions[at], c = fix ? x.options.findIndex(o => same(o) === same(fix.answer)) : -1;
    if (c >= 0) { x.correct = c; x.why = fix.why; } else set.questions.splice(at, 1);
    if (set.questions.length < 5) await S.cmd('DEL', k); else await S.cmd('SET', k, JSON.stringify(set), 'EX', YEAR); n++;
  }
  for (const r of (await S.cmd('LRANGE', h, 0, 399).catch(() => [])) || []) {
    let x; try { x = JSON.parse(r); } catch (e) { continue; } if (same(x.q) !== id) continue;
    const c = fix ? x.options.findIndex(o => same(o) === same(fix.answer)) : -1;
    await S.cmd('LREM', h, 0, r); if (c >= 0) { x.correct = c; x.why = fix.why; await S.cmd('RPUSH', h, JSON.stringify(x)); } n++;
  }
  // students who already have this quiz on their phone get the change too (the app asks for this list)
  const fk = 'sf:qfix:' + h.slice(6), L = (await S.getJSON(fk).catch(() => null)) || [];
  L.push({ q: q.q, answer: fix ? fix.answer : null, why: fix ? fix.why : '' }); await S.cmd('SET', fk, JSON.stringify(L.slice(-150)), 'EX', YEAR);
  return n;
}
async function question(b, who) {
  const q = { q: clip(b.q, 300), options: (Array.isArray(b.options) ? b.options : []).map(x => clip(x, 160)) }, marked = q.options.findIndex(x => same(x) === same(b.answer));
  if (!q.q || q.options.length !== 4 || marked < 0 || !b.lv || !b.sub) return { s: 400, error: 'This question cannot be checked.' };
  const id = sha(poolKey(b.lv, b.sub) + same(q.q) + same(b.answer)), n = await reporters(id, who), done = await S.getJSON('sf:wr:v:' + id).catch(() => null);
  if (done) { if (!(done.verdict === 'unsure' && n >= 3)) return done; }
  let out;
  if (done || b.why === 'syllabus') { // not sure, or not in the syllabus: it goes when three different students say so
    out = n >= 3 ? { verdict: 'removed' } : { verdict: 'noted' };
    if (n >= 3) await change(b, q, null);
  } else {
    const votes = []; let win = null;
    for (const m of [MODEL, FREE_MODEL, backupModel()]) {
      const v = await vote(m, b, q); if (!v) continue;
      votes.push(v); if (v.v === String(marked)) v.ok = 1;
      win = votes.find(x => votes.filter(y => y.v === x.v).length >= 2) || (votes.length === 1 && v.ok ? v : null);
      if (win) break;
    }
    if (!votes.length) return { s: 503, error: 'The checker is busy. Your report was sent. We will look at it.' };
    if (!win) out = { verdict: 'unsure' };
    else if (win.v === String(marked)) out = { verdict: 'ok', answer: q.options[marked], reason: win.why };
    else if (win.v === 'bad') { await change(b, q, null); out = { verdict: 'removed' }; }
    else { const fix = { answer: q.options[+win.v], why: win.why }; await change(b, q, fix); out = { verdict: 'fixed', answer: fix.answer, reason: fix.why }; }
  }
  if (out.verdict !== 'noted') await S.cmd('SET', 'sf:wr:v:' + id, JSON.stringify(out), 'EX', 15552000);
  note(b, q.q, q.options.join(' / ') + ' | marked: ' + b.answer, out.verdict);
  return out;
}
async function lesson(b, who) {
  const P = lessonOf(b); if (!P) return { s: 400, error: 'Open a lesson first.' };
  const raw = await S.cmd('GET', P.key) || (P.oldKey && await S.cmd('GET', P.oldKey)), L = raw && P.fix(raw);
  if (!L) return { s: 404, error: 'This lesson is not saved any more. Open the chapter again to get a new one.' };
  const said = clip(b.note, 300), id = sha('2' + P.key + sha(JSON.stringify(L)) + (said ? same(said) : '')), old = await S.getJSON('sf:wr:v:' + id).catch(() => null);
  await reporters(sha(P.key), who);
  if (old) return old.verdict === 'fixed' ? Object.assign({ lesson: JSON.stringify(L) }, old) : old;
  const course = 'Course: ' + P.grd + ' ' + P.sylb + '\nSubject: ' + P.subj + '\nChapter: ' + P.chap, txt = JSON.stringify(L);
  const look = m => ask(m, course + '\nLesson (JSON):\n' + txt + (said ? '\n\nA student says this is wrong (they may be mistaken): "' + said + '"' : '') + '\n\nRead it like a strict subject expert, sentence by sentence (big, every step, every example, every key word, every quick-check answer; a = option number, starting at 0). List every REAL mistake: a false fact, the wrong technical word, a wrong calculation, a wrong quick-check answer. A simple explanation that is true is not a mistake. Reply ONLY JSON: {"mistakes":[{"says":"exact words from the lesson","why":"why it is wrong","right":"the correct words"}]}. Use [] when there is none.', { max: 8000, think: 'medium', ms: 26000 });
  // the first look can miss something, so a second, stronger model reads it too when nothing was found
  let found = await look(MODEL);
  if (!found || !Array.isArray(found.mistakes) || !found.mistakes.length) { const f2 = await look(backupModel()); if (f2 && Array.isArray(f2.mistakes)) found = f2; }
  if (!found || !Array.isArray(found.mistakes)) return { s: 503, error: 'The checker is busy. Your report was sent. We will look at it.' };
  let list = found.mistakes.filter(m => m && m.says && m.right).slice(0, 6), out = { verdict: 'ok' };
  if (list.length) {
    const c = await ask(FREE_MODEL, course + '\nSomeone says these sentences in a school lesson are wrong. Judge each one yourself.\n' + list.map((m, i) => i + ') Lesson says: "' + clip(m.says, 300) + '". Should be: "' + clip(m.right, 300) + '"').join('\n') + '\n\nReply ONLY JSON: {"real":[numbers where the lesson really is wrong AND the new words are right]}', { max: 2500 });
    list = c && Array.isArray(c.real) ? list.filter((m, i) => c.real.map(Number).includes(i)) : [];
    out = list.length ? null : { verdict: 'unsure' };
  }
  if (!out) {
    const t = await ask(MODEL, course + '\nLesson (JSON):\n' + txt + '\n\nCorrect ONLY these mistakes, change nothing else, keep the same JSON shape and language:\n' + list.map(m => '- "' + clip(m.says, 300) + '" -> "' + clip(m.right, 300) + '"').join('\n') + '\n\nReply ONLY the full corrected JSON.', { max: 12000, raw: true, think: 'minimal' });
    const good = t && P.fix(t);
    if (!good) out = { verdict: 'unsure' };
    else {
      await S.cmd('SET', P.key, JSON.stringify(good), 'EX', YEAR); await S.cmd('SET', 'sf:lfix:' + P.key, String(Date.now()), 'EX', YEAR);
      out = { verdict: 'fixed', reason: clip(list[0].right, 200) };
      await S.cmd('SET', 'sf:wr:v:' + id, JSON.stringify(out), 'EX', 15552000); note(b, P.subj + ': ' + P.chap, JSON.stringify(list), 'fixed');
      return Object.assign({ lesson: JSON.stringify(good) }, out);
    }
  }
  await S.cmd('SET', 'sf:wr:v:' + id, JSON.stringify(out), 'EX', out.verdict === 'ok' ? 2592000 : 86400); note(b, P.subj + ': ' + P.chap, said, out.verdict);
  return out;
}
module.exports = async function wrong(b, who, email) {
  if (b.action === 'fixes') { // changes since this quiz or lesson was saved on the phone
    if (b.chapter) { const P = lessonOf(b), t = P && Number(await S.cmd('GET', 'sf:lfix:' + P.key)); if (!t || t <= Number(b.at)) return {}; const raw = await S.cmd('GET', P.key), L = raw && P.fix(raw); return L ? { lesson: JSON.stringify(L) } : {}; }
    return b.lv && b.sub ? { fixes: ((await S.getJSON('sf:qfix:' + poolKey(b.lv, b.sub).slice(6)).catch(() => null)) || []).concat(wrongFor(b.sub, true).map(q => ({ q, answer: null, why: '' }))) } : {};
  }
  const rk = 'sf:wr:day:' + who + ':' + S.today(), n = Number(await S.cmd('INCR', rk)) || 0; if (n === 1) await S.cmd('EXPIRE', rk, 172800);
  if (n > (email ? 15 : 100)) return { s: 429, error: 'You have sent a lot of reports today. Thank you! You can send more tomorrow.' };
  return b.kind === 'lesson' ? lesson(b, who) : question(b, who);
};
