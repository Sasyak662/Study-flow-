// Quizzes and flashcards made from the topics a student picks. Each set is made once for a course (board + class + subject)
// and the same topics, checked, and kept for every other student who picks the same ones. A student never gets a set twice:
// the app sends the ids it already has, and only then a new set is made (up to 6 sets are kept for each pick).
const crypto = require('crypto');
const S = require('./_store.js');
const canon = require('./_canon.js');
const KEEP = 6, clip = (v, n) => String(v == null ? '' : v).replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const nk = v => clip(v, 200).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}+#]+/gu, ' ').trim();
const LV = { easy: 'DIFFICULTY: BASIC. Simple recall and the key facts and definitions; clear, friendly wording; obvious-but-plausible wrong options.', medium: 'DIFFICULTY: MEDIUM. A mix of recall and understanding, with some application questions.', hard: 'DIFFICULTY: HARD. Mostly application, multi-step reasoning and tricky cases; close distractors based on common mistakes; include harder numericals where the topic allows.' };
const QUIZ = `You are an educational quiz writer for a fast multiple-choice quiz game. Return ONLY valid JSON, no Markdown: {"questions":[{"question":"...","options":["A","B","C","D"],"correctIndex":0,"explanation":"one short sentence","seconds":30}]}. Questions must be accurate, specific, distinct, at most 120 characters; options at most 60 characters; exactly four options with one correct answer; vary the position of the correct answer. Stay inside the chapters given and inside this board and class. Share the questions fairly between the chapters. If a chapter is about calculations, use short numerical problems with worked numbers in the options and correct units. Wrong options should be common mistakes. Never use LaTeX; use plain symbols like ×, ÷, √, ², °, Δ, log. For each question set "seconds" to the time a typical student needs: 15–25 for quick recall, 40–75 for a calculation, up to 120 for a long problem.`;
const CARDS = `You write accurate study flashcards. Return ONLY valid JSON, no Markdown: {"cards":[{"front":"...","back":"..."}]}. The front is a term or a short question, at most 70 characters. The back is the answer in simple words, at most 170 characters, ready for an exam. Stay inside the chapters given and inside this board and class, and share the cards fairly between the chapters. No duplicates. Never use LaTeX; use plain symbols like ×, ÷, √, ², °.`;
// what the student picked, cleaned. null when there is nothing to make
function read(b, cards) {
  const p = b && b.pick; if (!p || typeof p !== 'object') return null;
  const board = clip(p.board, 60), grade = clip(p.grade, 30), subject = clip(p.subject, 60), any = clip(p.any, 100), seenT = new Set();
  const topics = (Array.isArray(p.topics) ? p.topics : []).slice(0, 30).map(t => ({ t: clip(t && t.t, 70), c: (Array.isArray(t && t.c) ? t.c : []).slice(0, 14).map(c => clip(c, 70)).filter(Boolean) })).filter(t => t.t && !seenT.has(nk(t.t)) && seenT.add(nk(t.t)));
  if (!nk(any) && !topics.length) return null;
  const diff = LV[p.diff] ? p.diff : 'medium', max = cards ? 30 : 20, n = Math.max(5, Math.min(max, parseInt(p.count, 10) || 10));
  const cb = canon.board(board, grade), cg = canon.grade(grade);
  const what = topics.length ? topics.map(t => nk(t.t) + ':' + t.c.map(nk).sort().join(',')).sort().join(';') : 'any:' + nk(any);
  const key = 'sf:mk1:' + crypto.createHash('sha1').update([cards ? 'c' : 'q', nk(cb), nk(cg), topics.length ? nk(subject) : '', what, cards ? '' : diff].join('|')).digest('hex');
  const list = topics.length ? topics.map(t => '- ' + t.t + (t.c.length ? ': ' + t.c.join('; ') : ' (every chapter in it)')).join('\n') : '';
  const about = topics.length ? 'the chapters listed below' : any;
  const lv = [cg || grade, cb || board].filter(Boolean).join(' ') || 'Grade 10';
  const user = (cards ? 'Make exactly ' + n + ' flashcards about: ' : 'Make exactly ' + n + ' multiple-choice questions about: ') + about + (subject && topics.length ? ' (subject: ' + subject.replace(/[()]/g, ' ') + ')' : '') + '. Student level: ' + lv.replace(/\./g, '') + '. ' + (cards ? '' : LV[diff]) + (list ? '\nTopics and chapters:\n' + list : '\nIf this is not a school topic (a sport, a film, a hobby), make a fun and correct quiz about it, suitable for a school student. Only use facts you are sure of.');
  const have = (Array.isArray(p.have) ? p.have : []).map(x => String(x).slice(0, 16)).slice(0, 60);
  return { cards, key, n, user, have, system: cards ? CARDS : QUIZ, title: clip(topics.length === 1 ? (topics[0].c.length === 1 ? topics[0].c[0] : topics[0].t) : topics.length ? subject + ': ' + topics.length + ' topics' : any, 60) };
}
// a set this student has not had yet
async function find(m) {
  const l = await S.cmd('LRANGE', m.key, 0, KEEP - 1).catch(() => null) || [];
  for (const r of l) { let o = null; try { o = JSON.parse(r); } catch (e) {} if (o && o.id && !m.have.includes(o.id) && Array.isArray(o.list) && o.list.length >= m.n) return { id: o.id, list: o.list.slice(0, m.n), shared: true }; }
  return null;
}
function clean(o, cards) {
  const seen = new Set(), l = (o && (cards ? o.cards : o.questions)) || [];
  return (Array.isArray(l) ? l : []).map(q => {
    if (!q) return null;
    if (cards) { const f = clip(q.front || q.term, 120), b = clip(q.back || q.definition, 260); return f && b && !seen.has(nk(f)) && seen.add(nk(f)) ? { front: f, back: b } : null; }
    const text = clip(q.question || q.text, 240), op = (Array.isArray(q.options) ? q.options : []).map(x => clip(x, 120)).slice(0, 4), c = Number(q.correctIndex);
    if (!text || op.length !== 4 || op.some(x => !x) || new Set(op.map(nk2)).size !== 4 || !(c >= 0 && c < 4) || seen.has(nk(text))) return null;
    seen.add(nk(text)); return { question: text, options: op, correctIndex: c, explanation: clip(q.explanation, 240), seconds: Math.max(15, Math.min(150, Number(q.seconds) || 25)) };
  }).filter(Boolean);
}
const nk2 = v => String(v).trim().toLowerCase();
async function keep(m, list) {
  const id = crypto.randomBytes(5).toString('hex');
  if (list.length >= Math.min(m.n, 5)) try { const n = Number(await S.cmd('RPUSH', m.key, JSON.stringify({ id, at: Date.now(), list }))) || 0; if (n > KEEP) await S.cmd('LTRIM', m.key, n - KEEP, -1); await S.cmd('EXPIRE', m.key, 31536000); S.cmd('INCR', 'sf:mk:made').catch(() => {}); } catch (e) { console.error('make save failed', e.message); }
  return id;
}
module.exports = { read, find, clean, keep };
