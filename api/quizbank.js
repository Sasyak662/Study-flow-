// Shared quiz bank for Quiz Studio.
//  - When a Plus student makes an AI quiz, it is saved here under its topic, subject, difficulty and level.
//  - When anyone asks for the same topic again, they get that saved quiz straight away (no AI needed).
//  - Every request is counted, so the owner can see which subjects and topics students ask for.
const crypto = require('crypto');
const { configured, cmd, getJSON, readSession, userKey, isPlus, isLifetime, send, readBody } = require('./_store');
const { gfetch } = require('./_gemini.js');
const { count: countSpend } = require('./_spend.js');
const canon = require('./_canon.js');

const LEVELS = ['basic', 'medium', 'hard'];
const clip = (s, n) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim().slice(0, n);
// "Photosynthesis!" / "photosynthesis " / "PHOTOSYNTHESIS" all count as the same topic
const norm = s => clip(s, 120).toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '')
  .replace(/[^\p{L}\p{M}\p{N}+# ]+/gu, ' ').replace(/\b(the|a|an|of|and|in|on|for|about|quiz|questions?)\b/g, ' ')
  .replace(/\s+/g, ' ').trim().replace(/(\w{4,})s\b/g, '$1');
const diffOf = d => (LEVELS.includes(String(d).toLowerCase()) ? String(d).toLowerCase() : 'medium');
const keyFor = (topic, subject, diff, level) => 'qb:q:' + crypto.createHash('sha1').update([norm(topic), norm(subject), diffOf(diff), norm(level)].join('|')).digest('hex');

function cleanQuiz(q) {
  const qs = (Array.isArray(q && q.questions) ? q.questions : []).slice(0, 20).map(x => {
    const options = (Array.isArray(x.options) ? x.options : []).slice(0, 4).map(o => clip(o, 160));
    const correct = Number(x.correct);
    return { text: clip(x.text, 400), options, correct, explain: clip(x.explain, 400), time: Math.max(5, Math.min(120, Number(x.time) || 20)) };
  }).filter(x => x.text && x.options.length === 4 && x.options.every(Boolean) && Number.isInteger(x.correct) && x.correct >= 0 && x.correct < 4);
  return qs;
}
async function count(subject, topic, diff) {
  const sub = clip(subject, 60) || 'No subject';
  const top = clip(topic, 80).toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  try {
    await Promise.all([
      cmd('HINCRBY', 'qb:stat:subjects', sub, 1),
      cmd('HINCRBY', 'qb:stat:topics', sub + ' | ' + top, 1),
      cmd('HINCRBY', 'qb:stat:diff', diffOf(diff), 1)
    ]);
  } catch (e) {}
}
const top = (flat, n) => { const o = []; for (let i = 0; i < (flat || []).length; i += 2) o.push({ name: flat[i], n: Number(flat[i + 1]) || 0 }); return o.sort((a, b) => b.n - a.n).slice(0, n); };


/* ===== Quiz party ===== */
const QT = 20000, RT = 5000, LEAD = 4000; // question time, reveal time, countdown before the first question
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const rid = n => Array.from(crypto.randomBytes(n), x => ALPH[x % ALPH.length]).join('');
const cleanName = n => clip(n, 18).replace(/[<>]/g, '') || 'Player';
async function room(code) { return code ? await getJSON('qp:' + code) : null; }
function phaseOf(r, now) {
  if (!r.startAt) return { phase: 'lobby', q: -1 };
  if (now < r.startAt) return { phase: 'countdown', q: -1, endsAt: r.startAt };
  const slot = QT + RT, i = Math.floor((now - r.startAt) / slot);
  if (i >= r.questions.length) return { phase: 'done', q: r.questions.length };
  const t0 = r.startAt + i * slot;
  return now < t0 + QT ? { phase: 'question', q: i, endsAt: t0 + QT, startedAt: t0 } : { phase: 'reveal', q: i, endsAt: t0 + slot };
}
async function players(code) {
  const ids = (await cmd('SMEMBERS', 'qp:' + code + ':ps')) || [];
  if (!ids.length) return [];
  const vals = await cmd('MGET', ...ids.map(x => 'qp:' + code + ':p:' + x));
  return ids.map((id, k) => { try { const v = JSON.parse(vals[k]); v.id = id; return v; } catch (e) { return null; } }).filter(Boolean);
}
async function party(req, res, b) {
  return send(res, 410, { error: 'Play with friends has been turned off.' });
  const now = Date.now(), act = b.action, code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x';
  if (act === 'party_create') {
    const rk = 'qp:rate:' + ip; const n = Number(await cmd('INCR', rk)) || 0; if (n === 1) await cmd('EXPIRE', rk, 3600);
    if (n > 20) return send(res, 429, { error: 'Too many games made from this network. Try again later.' });
    const questions = cleanQuiz(b.quiz);
    if (questions.length < 2) return send(res, 400, { error: 'Pick a quiz with at least 2 questions.' });
    let c = ''; for (let t = 0; t < 6; t++) { c = rid(5); if (!(await cmd('EXISTS', 'qp:' + c))) break; }
    const hostKey = crypto.randomBytes(12).toString('hex'), pid = rid(8);
    await cmd('SET', 'qp:' + c, JSON.stringify({ title: clip(b.quiz && b.quiz.title, 80) || 'Quiz', questions, hostKey, host: pid, created: now, startAt: 0 }), 'EX', 7200);
    await cmd('SET', 'qp:' + c + ':p:' + pid, JSON.stringify({ name: cleanName(b.name), score: 0, ans: {}, host: true }), 'EX', 7200);
    await cmd('SADD', 'qp:' + c + ':ps', pid); await cmd('EXPIRE', 'qp:' + c + ':ps', 7200);
    cmd('INCR', 'qp:stat:games').catch(() => {});
    return send(res, 200, { code: c, hostKey, pid, now });
  }
  const r = await room(code);
  if (!r) return send(res, 404, { error: 'No game with that code. Check the code and try again.' });
  const ph = phaseOf(r, now);
  if (act === 'party_join') {
    if (ph.phase !== 'lobby') return send(res, 409, { error: 'This game has already started.' });
    const ps = (await cmd('SMEMBERS', 'qp:' + code + ':ps')) || [];
    if (ps.length >= 40) return send(res, 409, { error: 'This game is full (40 players).' });
    const pid = rid(8);
    await cmd('SET', 'qp:' + code + ':p:' + pid, JSON.stringify({ name: cleanName(b.name), score: 0, ans: {} }), 'EX', 7200);
    await cmd('SADD', 'qp:' + code + ':ps', pid);
    return send(res, 200, { code, pid, title: r.title, count: r.questions.length, now });
  }
  if (act === 'party_start') {
    if (String(b.hostKey || '') !== r.hostKey) return send(res, 403, { error: 'Only the host can start.' });
    if (ph.phase !== 'lobby') return send(res, 200, { ok: true });
    r.startAt = now + LEAD; await cmd('SET', 'qp:' + code, JSON.stringify(r), 'EX', 7200);
    return send(res, 200, { ok: true, startAt: r.startAt, now });
  }
  const pid = String(b.pid || '').replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (act === 'party_answer') {
    if (ph.phase !== 'question' || Number(b.q) !== ph.q) return send(res, 409, { error: 'Too late for that question.' });
    const key = 'qp:' + code + ':p:' + pid; const me = await getJSON(key);
    if (!me) return send(res, 404, { error: 'You are not in this game.' });
    if (me.ans[ph.q] != null) return send(res, 200, { ok: true, already: true });
    const ch = Number(b.choice), qn = r.questions[ph.q], right = ch === qn.correct;
    const pts = right ? Math.round(500 + 500 * Math.max(0, ph.endsAt - now) / QT) : 0;
    me.ans[ph.q] = [ch, pts]; me.score = (me.score || 0) + pts; me.streak = right ? (me.streak || 0) + 1 : 0;
    await cmd('SET', key, JSON.stringify(me), 'EX', 7200);
    return send(res, 200, { ok: true });
  }
  if (act === 'party_state') {
    const ps = await players(code);
    const me = ps.find(p => p.id === pid);
    const board = ps.map(p => ({ id: p.id, name: p.name, score: p.score || 0, host: !!p.host })).sort((x, y) => y.score - x.score);
    const out = { now, phase: ph.phase, q: ph.q, endsAt: ph.endsAt || 0, startedAt: ph.startedAt || 0, title: r.title, count: r.questions.length, players: board.slice(0, 40), total: board.length, isHost: String(b.hostKey || '') === r.hostKey };
    if (ph.phase === 'question' || ph.phase === 'reveal') {
      const qn = r.questions[ph.q];
      out.question = { text: qn.text, options: qn.options };
      out.answered = ps.filter(p => p.ans && p.ans[ph.q] != null).length;
      if (me && me.ans && me.ans[ph.q] != null) out.mine = me.ans[ph.q];
      if (ph.phase === 'reveal') { out.correct = qn.correct; out.explain = qn.explain || ''; out.counts = [0, 1, 2, 3].map(o => ps.filter(p => p.ans && p.ans[ph.q] && p.ans[ph.q][0] === o).length); }
    }
    if (me) { out.me = { score: me.score || 0, rank: board.findIndex(p => p.id === pid) + 1, streak: me.streak || 0 }; }
    return send(res, 200, out);
  }
  return send(res, 400, { error: 'Unknown action.' });
}

/* ===== Exam countdown: chapter list per syllabus + subject =====
   Made by AI once, then shared by every student with the same syllabus, subject and year. */
const chKey = (syl, subject, grade) => 'ch2:' + crypto.createHash('sha1').update([norm(syl), norm(subject), norm(grade)].join('|')).digest('hex');
function cleanChapters(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).map(x => clip(typeof x === 'string' ? x : (x && (x.name || x.title)), 70).replace(/^(chapter|unit|topic)\s*\d+[:.\-–]?\s*/i, '').replace(/^\d+[.)]\s*/, ''))
    .filter(x => x && x.length > 1 && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 30);
}
// Read the student's own syllabus / contents-page photos and list the chapters for each of their subjects.
async function chaptersPhoto(req, res, b) {
  const subjects = (Array.isArray(b.subjects) ? b.subjects : []).map(x => clip(x, 60)).filter(Boolean).slice(0, 12);
  const imgs = (Array.isArray(b.images) ? b.images : []).filter(f => f && /^image\/(jpeg|png|webp|heic|heif)$/.test(String(f.mimeType)) && typeof f.data === 'string').slice(0, 4);
  if (!subjects.length) return send(res, 400, { error: 'Add your subjects first.' });
  if (!imgs.length) return send(res, 400, { error: 'Add a photo of your syllabus.' });
  if (imgs.reduce((n, f) => n + f.data.length, 0) > 3600000) return send(res, 413, { error: 'The photos are too big. Try fewer pages.' });
  const email = readSession(req);
  { const stop = require('./_parent.js').gate(email, email ? await getJSON(userKey(email)) : null); if (stop) return send(res, stop.signin ? 401 : 403, stop); } // a photo goes to the AI: under 18 needs a parent's yes
  const ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || 'unknown').split(',')[0].trim();
  const day = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const rk = 'chp:rate:' + (email || 'ip:' + ip) + ':' + day;
  const n = Number(await cmd('INCR', rk)) || 0; if (n === 1) await cmd('EXPIRE', rk, 90000);
  if (n > 15 && !(email && isLifetime(email))) return send(res, 429, { error: 'You have read a lot of photos today. Type the chapters instead, or try again tomorrow.' });
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return send(res, 503, { error: 'Photo reading is not set up. Type the chapters instead.' });
  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const fallback = (process.env.GEMINI_MODEL_FREE || 'gemini-3.1-flash-lite').trim();
  const prompt = 'These photos show a student\'s syllabus, exam timetable, or textbook contents page. Read every page.\n' +
    'The student\'s subjects are: ' + subjects.join(' | ') + '\n' +
    'For each of these subjects, list the main topics (the big units / chapter headings) shown in the photos for that subject, in the order shown. Do not list the small sub-points under a topic. Match a heading to a subject even if it is written differently (for example Maths = Mathematics, EVM = Environmental Management). ' +
    'Copy the chapter names as written (short, 2 to 8 words), without numbers, page numbers or descriptions. Only include chapters you can actually read in the photos; never guess or add chapters that are not shown. ' +
    'If the photos show no chapters for a subject, give it an empty list. If the photos are not a syllabus or contents page at all, set "notSyllabus" to true.\n' +
    'Reply with ONLY JSON: {"notSyllabus":false,"subjects":{"<subject exactly as given>":["chapter", "..."]}}';
  const parts = [{ text: prompt }].concat(imgs.map(f => ({ inline_data: { mime_type: f.mimeType, data: f.data } })));
  async function ask(m, ms) {
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await gfetch(m, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, signal: ctrl.signal,
        body: JSON.stringify({ contents: [{ role: 'user', parts }], generationConfig: { temperature: 0.1, maxOutputTokens: 3000, responseMimeType: 'application/json' } })
      }, { wait: ms > 25000 ? 12000 : 5000, reserve: 2 });
      const j = await r.json().catch(() => ({})); await countSpend(m, j);
      const text = ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(x => x.text || '').join('');
      const mm = text.match(/\{[\s\S]*\}/); const o = JSON.parse(mm ? mm[0] : text);
      return o && typeof o === 'object' ? o : null;
    } catch (e) { return null; } finally { clearTimeout(timer); }
  }
  let o = await ask(model, 45000);
  if (!o) o = await ask(fallback, 20000);
  if (!o) { cmd('DECR', rk).catch(() => {}); return send(res, 502, { error: 'Could not read the photo. Try a clearer photo, or type the chapters.' }); }
  const got = o.subjects && typeof o.subjects === 'object' ? o.subjects : {};
  const out = {}; let total = 0;
  subjects.forEach(sub => { const k = Object.keys(got).find(x => x.toLowerCase() === sub.toLowerCase()) || sub; out[sub] = cleanChapters(got[k]); total += out[sub].length; });
  cmd('INCR', 'chp:count').catch(() => {});
  return send(res, 200, { subjects: out, notSyllabus: !!o.notSyllabus && !total });
}
/* ===== Chapters inside each topic =====
   Students only add their big topics (typed or read from a syllabus photo). StudyStarX works out the chapters inside
   each topic once, saves them per board + year + subject + topic, and every other student with the same topic gets
   them straight away (no AI used). */
const tcKey = (syl, subject, grade, topic) => 'tc1:' + crypto.createHash('sha1').update([norm(syl), norm(subject), norm(grade), norm(topic)].join('|')).digest('hex');
function cleanParts(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).map(x => clip(typeof x === 'string' ? x : (x && (x.name || x.title)), 60).replace(/^\d+[.)]\s*/, ''))
    .filter(x => x && x.length > 1 && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())).slice(0, 12);
}
async function topicChapters(req, res, b) {
  const subject = clip(b.subject, 60), rawSyl = clip(b.syllabus, 60), rawGrade = clip(b.grade, 40), syl = canon.board(rawSyl, rawGrade), grade = canon.grade(rawGrade);
  const topics = []; (Array.isArray(b.topics) ? b.topics : []).forEach(t => { t = clip(t, 70); if (norm(t) && !topics.some(x => norm(x) === norm(t))) topics.push(t); });
  if (!norm(subject) || !topics.length) return send(res, 400, { error: 'Add a subject and its topics.' });
  const list = topics.slice(0, 30), keys = list.map(t => tcKey(syl, subject, grade, t));
  const both = await cmd('MGET', ...keys, ...list.map(t => tcKey(rawSyl, subject, rawGrade.slice(0, 30), t))).catch(() => null), got = both && list.map((t, i) => both[i] || both[i + list.length]);
  const out = {}, missing = [];
  list.forEach((t, i) => { let v = null; try { v = got && got[i] ? JSON.parse(got[i]) : null; } catch (e) {} if (v && Array.isArray(v.chapters) && v.chapters.length) out[t] = v.chapters; else missing.push(t); });
  const shared = list.length - missing.length;
  if (shared) cmd('INCRBY', 'tc:hits', shared).catch(() => {});
  if (!missing.length) return send(res, 200, { chapters: out, shared });
  // Not saved yet: work them out once. Limits stop anyone from using this as a free AI.
  const email = readSession(req);
  const ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || 'unknown').split(',')[0].trim();
  const day = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const rk = 'tc:rate:' + (email || 'ip:' + ip) + ':' + day;
  const n = Number(await cmd('INCR', rk)) || 0; if (n === 1) await cmd('EXPIRE', rk, 90000);
  if (n > 40 && !(email && isLifetime(email))) return send(res, 200, { chapters: out, shared, later: true });
  const gk = 'tc:made:' + day, g = Number(await cmd('INCR', gk)) || 0; if (g === 1) await cmd('EXPIRE', gk, 90000);
  if (g > Number(process.env.CHAPTERS_DAILY_CAP || 3000)) return send(res, 200, { chapters: out, shared, later: true });
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return send(res, 200, { chapters: out, shared, later: true });
  const ask1 = missing.slice(0, 20);
  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const fallback = (process.env.GEMINI_MODEL_FREE || 'gemini-3.1-flash-lite').trim();
  const prompt = 'A school student listed the topics of their syllabus. For each topic, list the chapters (the smaller parts) it is made of, as they are usually taught for this exam, in teaching order.\n' +
    'Exam board / syllabus: ' + (syl || 'not given') + '\nYear / class: ' + (grade || 'not given') + '\nSubject: ' + subject + '\n' +
    'Topics:\n' + ask1.map(t => '- ' + t).join('\n') + '\n\n' +
    'Rules: 3 to 10 chapters per topic. Short names only (2 to 6 words), like a textbook contents page. No numbers, no descriptions. Only chapters that really belong in that topic for this subject and level. ' +
    'If a topic is not a real part of this subject, give it an empty list.\n' +
    'Reply with ONLY JSON: {"topics":{"<topic exactly as given>":["chapter","..."]}}';
  async function ask(m, ms) {
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await gfetch(m, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, signal: ctrl.signal,
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.2, maxOutputTokens: 4000, responseMimeType: 'application/json' } })
      }, { wait: ms > 25000 ? 12000 : 5000, reserve: 2 });
      const j = await r.json().catch(() => ({})); await countSpend(m, j);
      const text = ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(x => x.text || '').join('');
      const mm = text.match(/\{[\s\S]*\}/); const o = JSON.parse(mm ? mm[0] : text);
      return o && o.topics && typeof o.topics === 'object' ? o.topics : null;
    } catch (e) { return null; } finally { clearTimeout(timer); }
  }
  let t = await ask(model, 30000);
  if (!t) t = await ask(fallback, 15000);
  if (!t) { cmd('DECR', rk).catch(() => {}); return send(res, 200, { chapters: out, shared, later: true }); }
  const names = Object.keys(t);
  let made = 0;
  await Promise.all(ask1.map(tp => {
    const k = names.find(x => norm(x) === norm(tp)) || tp;
    const parts = cleanParts(t[k]);
    if (!parts.length) return null;
    out[tp] = parts; made++;
    return cmd('SET', tcKey(syl, subject, grade, tp), JSON.stringify({ subject, syllabus: syl, grade, topic: tp, chapters: parts, at: Date.now() })).catch(() => {});
  }));
  if (made) cmd('INCRBY', 'tc:count', made).catch(() => {});
  return send(res, 200, { chapters: out, shared, made, later: missing.length > ask1.length });
}
async function chapters(req, res, b) {
  const subject = clip(b.subject, 60), rawSyl = clip(b.syllabus, 60), rawGrade = clip(b.grade, 40), syl = canon.board(rawSyl, rawGrade), grade = canon.grade(rawGrade);
  if (!norm(subject)) return send(res, 400, { error: 'Pick a subject.' });
  const key = chKey(syl, subject, grade);
  if (syl && grade && !/night-job/.test(String(req.headers['x-forwarded-for']))) cmd('ZINCRBY', 'sf:chpop', 1, JSON.stringify([syl, grade, subject])).catch(() => {}); // which subjects are used most (no student is stored)
  let saved = await getJSON(key);
  if (!saved) { saved = await getJSON(chKey(rawSyl, subject, rawGrade.slice(0, 30))); if (saved) cmd('SET', key, JSON.stringify(saved)).catch(() => {}); } // lists saved before class names were made the same
  if (saved && Array.isArray(saved.chapters) && saved.chapters.length >= 3) { cmd('INCR', 'ch:hits').catch(() => {}); return send(res, 200, { chapters: saved.chapters, shared: true }); }
  // Not saved yet: make it once. Limits stop anyone from using this as a free AI.
  const email = readSession(req);
  const ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || 'unknown').split(',')[0].trim();
  const day = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  const rk = 'ch:rate:' + (email || 'ip:' + ip) + ':' + day;
  const n = Number(await cmd('INCR', rk)) || 0; if (n === 1) await cmd('EXPIRE', rk, 90000);
  if (n > 30) return send(res, 429, { error: 'You have asked for a lot of chapter lists today. Add the chapters yourself, or try again tomorrow.' });
  const gk = 'ch:made:' + day, g = Number(await cmd('INCR', gk)) || 0; if (g === 1) await cmd('EXPIRE', gk, 90000);
  if (g > Number(process.env.CHAPTERS_DAILY_CAP || 3000)) return send(res, 429, { error: 'Chapter lists are busy right now. Add the chapters yourself, or try again later.' });
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return send(res, 503, { error: 'Chapter lists are not set up.' });
  // Look the chapters up on the web (Google Search) like the quiz syllabus check, with the main model, so the
  // list matches the official, current syllabus instead of a guess. Saved once and shared, so this runs rarely.
  const model = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
  const fallback = (process.env.GEMINI_MODEL_FREE || 'gemini-3.1-flash-lite').trim();
  const prompt = 'Find the OFFICIAL, CURRENT (latest edition) syllabus for exactly this exam and list its chapters (main syllabus topics) in the usual teaching order.\n' +
    'Exam board / syllabus: ' + (syl || 'not given') + '\nYear / class: ' + (grade || 'not given') + '\nSubject: ' + subject + '\n\n' +
    'First work out the full subject name: subject names are often short forms (for example EVM or EVS = Environmental Management or Environmental Studies, GP = Global Perspectives, ICT = Information and Communication Technology); pick the one this board really offers for this year. ' +
    'Use web search to check the board\'s official syllabus document (or the official textbook contents for this class) and copy its chapter / topic names. Only include chapters that are really in this subject for this year of this board. ' +
    'Rules: 6 to 25 chapters. Short names only (2 to 6 words), like a textbook contents page. No numbers, no descriptions. ' +
    'If the subject is not a real school subject, reply []. Reply with ONLY a JSON array of strings.';
  async function ask(m, search, ms) {
    const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const payload = { contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { temperature: 0.1, maxOutputTokens: 2000 } };
      if (search) payload.tools = [{ google_search: {} }]; else payload.generationConfig.responseMimeType = 'application/json';
      const r = await gfetch(m, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, signal: ctrl.signal, body: JSON.stringify(payload)
      }, { wait: ms > 25000 ? 12000 : 5000, reserve: 2 });
      const j = await r.json().catch(() => ({})); await countSpend(m, j);
      const text = ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).map(x => x.text || '').join('');
      let list = []; try { const mm = text.match(/\[[\s\S]*\]/); list = cleanChapters(JSON.parse(mm ? mm[0] : text)); } catch (e) {}
      if (!r.ok || list.length < 3) cmd('LPUSH', 'sf:aierr', new Date().toISOString().slice(0, 16) + ' chapters ' + subject + ' ' + m + ' HTTP ' + r.status + ' ' + String((j.error && j.error.message) || 'unreadable').slice(0, 90)).then(() => cmd('LTRIM', 'sf:aierr', 0, 19)).catch(() => {});
      return { ok: r.ok, list };
    } catch (e) { return { ok: false, list: [] }; } finally { clearTimeout(timer); }
  }
  try {
    const T0 = Date.now(), left = () => 56000 - (Date.now() - T0);
    let got = await ask(model, true, 28000);
    if (got.list.length < 3) got = await ask(fallback, true, Math.min(14000, left() - 13000));
    // web search answers sometimes can't be read: last try from the AI's own knowledge, as plain JSON
    if (got.list.length < 3 && left() > 6000) got = await ask(fallback, false, left() - 1500);
    const list = got.list;
    if (list.length < 3) { cmd('DECR', rk).catch(() => {}); return send(res, 502, { error: 'Could not get the chapter list. Try again, or add the chapters yourself.' }); }
    await cmd('SET', key, JSON.stringify({ subject, syllabus: syl, grade, chapters: list, at: Date.now() }));
    cmd('INCR', 'ch:count').catch(() => {});
    return send(res, 200, { chapters: list, shared: false, searched: true });
  } catch (e) {
    cmd('DECR', rk).catch(() => {});
    return send(res, 502, { error: 'Could not get the chapter list. Try again, or add the chapters yourself.' });
  }
}

/* ===== Quizzes students made, that anyone can find =====
   A student picks "Let everyone find it" on one of their quizzes. It is kept under qz:<id> and listed in qz:idx
   (id -> short card), so the Quiz Studio search can find it by title or subject. 3 reports hide it. */
const BAD = /\b(f+u+c+k\w*|sh[i1]t\b|sh[i1]tty|b[i1]tch\w*|bastards?\b|c+u+n+t\b|d[i1]ck\b|pussy\b|porn\w*|nudes?\b|n[i1]gg\w*|f[a@]gg?ots?\b|sluts?\b|whores?\b|kys\b|kill yourself|chutiya\w*|madarchod\w*|b[eh]+e?n ?chod\w*|gaand\b|randi\b|bsdk\b)/i;
function cleanPub(q) {
  return (Array.isArray(q && q.questions) ? q.questions : []).slice(0, 40).map(x => {
    const options = (Array.isArray(x.options) ? x.options : []).slice(0, 4).map(o => clip(o, 160));
    const correct = Number(x.correct);
    const out = { text: clip(x.text, 400), options, correct, explain: clip(x.explain, 400), time: Math.max(5, Math.min(120, Number(x.time) || 20)) };
    if (x.type === 'tf') out.type = 'tf';
    return out;
  }).filter(x => x.text && x.options.length >= 2 && x.options.every(Boolean) && Number.isInteger(x.correct) && x.correct >= 0 && x.correct < x.options.length);
}
async function pub(req, res, b) {
  const email = readSession(req);
  const ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || 'unknown').split(',')[0].trim();
  if (b.action === 'pub_search') {
    const words = norm(b.q || '').split(' ').filter(w => w.length > 1).slice(0, 6);
    const all = await cmd('HGETALL', 'qz:idx').catch(() => null) || [];
    const list = [];
    for (let i = 0; i + 1 < all.length; i += 2) { try { const c = JSON.parse(all[i + 1]); c.id = all[i]; list.push(c); } catch (e) {} }
    const hit = list.filter(c => { const h = norm((c.t || '') + ' ' + (c.s || '')); return !words.length || words.every(w => h.includes(w)); });
    hit.sort((a, b2) => (b2.p || 0) - (a.p || 0) || (b2.at || 0) - (a.at || 0));
    return send(res, 200, { quizzes: hit.slice(0, 40).map(c => ({ id: c.id, title: c.t, subject: c.s, count: c.n, by: c.b, plays: c.p || 0 })), total: list.length });
  }
  if (b.action === 'pub_get') {
    const id = String(b.id || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
    const q = id ? await getJSON('qz:' + id) : null;
    if (!q || q.hidden) return send(res, 404, { error: 'This quiz is no longer available.' });
    const c = await cmd('HGET', 'qz:idx', id).catch(() => null);
    if (c) { try { const o = JSON.parse(c); o.p = (o.p || 0) + 1; cmd('HSET', 'qz:idx', id, JSON.stringify(o)).catch(() => {}); } catch (e) {} }
    return send(res, 200, { quiz: { id, title: q.title, subject: q.subject, by: q.by, questions: q.questions } });
  }
  if (b.action === 'pub_report') {
    const id = String(b.id || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 12);
    if (!id) return send(res, 400, { error: 'Which quiz?' });
    const who = email || 'ip:' + ip;
    const added = await cmd('SADD', 'qz:rep:' + id, who).catch(() => 0);
    const n = Number(await cmd('SCARD', 'qz:rep:' + id).catch(() => 0)) || 0;
    if (n >= 3) { await cmd('HDEL', 'qz:idx', id).catch(() => {}); const q = await getJSON('qz:' + id); if (q) { q.hidden = true; await cmd('SET', 'qz:' + id, JSON.stringify(q)).catch(() => {}); } }
    return send(res, 200, { ok: true, counted: !!Number(added) });
  }
  if (!email) return send(res, 401, { error: 'Sign in to let other students find your quiz.' });
  const ownKey = 'qz:own:' + email + ':' + clip(b.localId, 40);
  if (b.action === 'pub_del') {
    const id = await cmd('GET', ownKey).catch(() => null);
    if (id) { await cmd('HDEL', 'qz:idx', id).catch(() => {}); await cmd('DEL', 'qz:' + id, ownKey).catch(() => {}); }
    return send(res, 200, { ok: true });
  }
  if (b.action === 'pub_put') {
    const title = clip(b.quiz && b.quiz.title, 80), subject = clip(b.quiz && b.quiz.subject, 40), by = clip(b.by, 24).split(' ')[0];
    const questions = cleanPub(b.quiz);
    if (!title || /^untitled quiz$/i.test(title)) return send(res, 400, { error: 'Give your quiz a name first.' });
    if (questions.length < 3) return send(res, 400, { error: 'Add at least 3 finished questions first.' });
    const allText = [title, subject, by].concat(questions.map(q => q.text + ' ' + q.options.join(' ') + ' ' + (q.explain || ''))).join(' ');
    if (BAD.test(allText)) return send(res, 400, { error: 'This quiz has words that aren’t allowed, so other students can’t see it.' });
    const day = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
    const rk = 'qz:rate:' + email + ':' + day;
    const n = Number(await cmd('INCR', rk)) || 0; if (n === 1) await cmd('EXPIRE', rk, 90000);
    if (n > 30 && !isLifetime(email)) return send(res, 429, { error: 'You have published a lot today. Try again tomorrow.' });
    let id = await cmd('GET', ownKey).catch(() => null);
    if (!id) {
      const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
      for (let k = 0; k < 6 && !id; k++) { let t = ''; for (let j = 0; j < 7; j++) t += ABC[crypto.randomInt(ABC.length)]; if (!(await cmd('EXISTS', 'qz:' + t))) id = t; }
      if (!id) return send(res, 500, { error: 'Try again.' });
    }
    const old = await cmd('HGET', 'qz:idx', id).catch(() => null); let plays = 0; try { plays = old ? JSON.parse(old).p || 0 : 0; } catch (e) {}
    await cmd('SET', 'qz:' + id, JSON.stringify({ title, subject, by, questions, owner: crypto.createHash('sha1').update(email).digest('hex').slice(0, 16), at: Date.now() }));
    await cmd('HSET', 'qz:idx', id, JSON.stringify({ t: title, s: subject, n: questions.length, b: by, at: Date.now(), p: plays }));
    await cmd('SET', ownKey, id);
    return send(res, 200, { id });
  }
  return send(res, 400, { error: 'Unknown action.' });
}

async function handler(req, res) {
  if (!configured()) return send(res, 503, { error: 'Quiz bank is not set up.' });
  try {
    if (req.method === 'GET') {
      // Owner-only: what students are asking for
      const email = readSession(req);
      if (!email || !isLifetime(email)) return send(res, 403, { error: 'Owner only.' });
      const [s, t, d, total, cr, hits, made, asks] = await Promise.all([cmd('HGETALL', 'qb:stat:subjects'), cmd('HGETALL', 'qb:stat:topics'), cmd('HGETALL', 'qb:stat:diff'), cmd('GET', 'qb:count'), cmd('HGETALL', 'qb:stat:created'), cmd('GET', 'qb:hits'), cmd('GET', 'qb:made'), cmd('GET', 'qb:asks')]);
      return send(res, 200, { subjects: top(s, 30), topics: top(t, 50), difficulty: top(d, 3), created: top(cr, 30), saved: Number(total) || 0, hits: Number(hits) || 0, made: Number(made) || 0, asks: Number(asks) || 0 });
    }
    if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
    const b = await readBody(req, 4200000);
    // ---------- Quiz party: play a quiz live with friends (room code, no AI used) ----------
    if (String(b.action || '').startsWith('party_')) return party(req, res, b);
    if (b.action === 'audit') { const o = await require('./_audit.js')(b); return send(res, o.s || 200, o); } // TEMPORARY, test version only
    if (b.action === 'chapters') return chapters(req, res, b);
    if (b.action === 'chapters_photo') return chaptersPhoto(req, res, b);
    if (b.action === 'topic_chapters') return topicChapters(req, res, b);
    // ---------- "This is wrong": a student reports a question or a lesson (see _wrong.js) ----------
    if (b.action === 'wrong' || b.action === 'fixes') {
      const email = readSession(req), ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || 'unknown').split(',')[0].trim();
      const o = await require('./_wrong.js')(b, email || 'ip:' + ip, email);
      return send(res, o.s || 200, o);
    }
    if (String(b.action || '').startsWith('pub_')) return pub(req, res, b);
    // ---------- Share a quiz: a short link anyone can open and play (kept 6 months) ----------
    if (b.action === 'share_put') {
      const email = readSession(req);
      if (!email) return send(res, 401, { error: 'Sign in to share quizzes.' });
      const questions = cleanQuiz(b.quiz);
      if (questions.length < 3) return send(res, 400, { error: 'This quiz is too short to share.' });
      const body = JSON.stringify({ title: clip(b.quiz && b.quiz.title, 120) || 'Quiz', subject: clip(b.quiz && b.quiz.subject, 60), by: clip(b.by, 40), questions, at: Date.now() });
      const sig = crypto.createHash('sha1').update(email + '|' + body.replace(/"at":\d+/, '')).digest('hex').slice(0, 12);
      const known = await cmd('GET', 'qs:sig:' + sig);
      if (known) { cmd('EXPIRE', 'qs:' + known, 15552000).catch(() => {}); return send(res, 200, { id: known }); }
      const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
      let id = '';
      for (let t = 0; t < 5; t++) {
        id = Array.from(crypto.randomBytes(6), x => ABC[x % ABC.length]).join('');
        const ok = await cmd('SET', 'qs:' + id, body, 'EX', 15552000, 'NX');
        if (ok) break; id = '';
      }
      if (!id) return send(res, 500, { error: 'Could not make a link. Try again.' });
      cmd('SET', 'qs:sig:' + sig, id, 'EX', 15552000).catch(() => {});
      return send(res, 200, { id });
    }
    if (b.action === 'share_get') {
      const id = String(b.id || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
      const q = id ? await getJSON('qs:' + id) : null;
      if (!q) return send(res, 404, { error: 'This quiz link has expired or is wrong.' });
      return send(res, 200, { quiz: q });
    }
    const topic = clip(b.topic, 120), subject = clip(b.subject, 60), diff = diffOf(b.difficulty), level = clip(b.level, 40);
    if (!norm(topic)) return send(res, 400, { error: 'Type a topic.' });
    const key = keyFor(topic, subject, diff, level);

    if (b.action === 'get') {
      count(subject, topic, diff);
      cmd('INCR', 'qb:asks').catch(() => {});
      const want = Math.max(1, Math.min(20, Number(b.count) || 10));
      const saved = await getJSON(key);
      if (!saved || !Array.isArray(saved.questions) || saved.questions.length < want) return send(res, 200, { hit: false });
      // Free users get ONE AI quiz per account (a saved quiz counts as their try too); Plus is unlimited.
      if (b.trial !== false) {
        const email = readSession(req);
        const u = email ? await getJSON(userKey(email)) : null;
        if (!(isPlus(u) || (email && isLifetime(email)))) {
          const ip = String(req.headers['x-forwarded-for'] || (req.socket && req.socket.remoteAddress) || 'unknown').split(',')[0].trim();
          const first = await cmd('SET', 'sf:aiq1:' + (u ? email : 'ip:' + ip), String(Date.now()), 'NX');
          if (!first) return send(res, 200, { hit: false, used: true });
        }
      }
      cmd('HINCRBY', key + ':m', 'served', 1).catch(() => {});
      cmd('INCR', 'qb:hits').catch(() => {});
      return send(res, 200, { hit: true, quiz: { title: saved.title, topic: saved.topic, subject: saved.subject, difficulty: saved.difficulty, questions: saved.questions.slice(0, want) } });
    }

    if (b.action === 'put') {
      // Only signed-in Plus students' AI quizzes are saved to the shared bank
      const email = readSession(req);
      if (!email) return send(res, 401, { error: 'Sign in first.' });
      const u = await getJSON(userKey(email));
      if (!isPlus(u) && !isLifetime(email)) return send(res, 403, { error: 'Plus only.' });
      const questions = cleanQuiz(b.quiz);
      if (questions.length < 3) return send(res, 400, { error: 'Not enough good questions.' });
      const label = (subject || 'No subject') + ' | ' + topic.toLowerCase().replace(/[^\p{L}\p{N} ]+/gu, ' ').replace(/\s+/g, ' ').trim();
      cmd('INCR', 'qb:made').catch(() => {});
      cmd('HINCRBY', 'qb:stat:created', label, 1).catch(() => {});
      const old = await getJSON(key);
      if (old && Array.isArray(old.questions) && old.questions.length >= questions.length) return send(res, 200, { saved: false, reason: 'already saved' });
      const rec = { title: clip(b.quiz && b.quiz.title, 80) || topic, topic, subject, difficulty: diff, level, questions, at: Date.now() };
      await cmd('SET', key, JSON.stringify(rec));
      if (!old) await cmd('INCR', 'qb:count');
      return send(res, 200, { saved: true });
    }
    return send(res, 400, { error: 'Unknown action.' });
  } catch (e) {
    return send(res, 500, { error: 'Quiz bank error.' });
  }
};
module.exports = Object.assign(handler, { chapters, topicChapters });
