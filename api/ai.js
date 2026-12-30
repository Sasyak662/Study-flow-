// StudyStarX — secure Gemini proxy (Vercel Serverless Function, Node 18+)
// The API key lives ONLY in the GEMINI_API_KEY environment variable and is never sent to the browser.
//
// Request  (POST /api/ai, JSON): { system, messages:[{role,content}], user, temperature, search, codeExecution,
//                                  json (ask for a JSON reply), maxTokens, files:[{mimeType,data(base64)}] }
// Response (200, JSON):          { text, sources:[{title,uri}], usedSearch }
// Error    (4xx/5xx, JSON):      { error }

const S = require('./_store.js');
const { DOUBT, starter, secondLook, fullName, items, loose, scriptOf, foreign, langName } = require('./_starter.js');
const ask = require('./_ask.js');
const lessonOf0 = require('./_lesson.js');
const { gfetch, readSse } = require('./_gemini.js');
const Parent = require('./_parent.js'), luna = require('./_luna.js');
// work that goes on after the student already has the answer
const later = f => { const p = f().catch(() => {}); try { globalThis[Symbol.for('@vercel/request-context')].get().waitUntil(p); } catch (e) {} };
const MODEL = (process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim();
// Free users use Gemini 3.1 Flash-Lite (fast, about 30% cheaper); Plus members and credit users get the smarter Gemini 3.5 Flash-Lite.
const MARK_PROMPT = "You are a senior school examiner. A student sends photos of an exam question and their handwritten answer. Mark it exactly as the exam board would.\nSteps: 1) Read the question and the student's answer from the photos (transcribe handwriting carefully). 2) Find the marks available (usually shown like [6] or (4 marks)); if none is shown and none is given, choose the most likely total for this question type. 3) Mark against the board's marking points and command word (State = brief, Describe = what, Explain = why/how with reasons, Evaluate/Discuss = balanced judgement with a conclusion). Positive marking, no half marks, credit any correct wording and correct working (error carried forward). Only expect content from this level's syllabus.\nBe honest: this is an AI estimate, not an official mark. If the photos are not an exam question with a student's answer, or are too blurry to read, set \"readable\" to false and explain in \"problem\".\nWrite in plain text (no LaTeX, no markdown). Write powers as x^2 and use symbols such as ×, ÷, √, ≤, °.\nReturn ONLY JSON: {\"readable\":true,\"problem\":\"\",\"subject\":\"subject\",\"topic\":\"short topic\",\"question\":\"the question in one or two short sentences\",\"answer\":\"the student's answer as text (short)\",\"total\":integer,\"awarded\":integer,\"low\":integer,\"high\":integer,\"earned\":[\"each marking point the student got, short\"],\"lost\":[\"each marking point the student missed or got wrong, short and specific\"],\"improve\":[\"2-4 specific things to do next time\"],\"modelAnswer\":\"a full-mark answer, as a strong student would write it in the exam time\",\"tip\":\"one examiner tip for this command word\"}\nRules: low ≤ awarded ≤ high ≤ total; awarded equals the number of earned marking points for point-based questions.";
const PREDICT_PROMPT = "You are a senior examiner for the exam board named by the student. Make a PREDICTED PRACTICE PAPER: realistic practice based on patterns, never a claim to know the real questions.\nStep 1 - read the attachments: if past papers or school tests are attached, read every question in every attachment. For each topic, count in how many of the attached papers it really appears, and note the usual command words and mark sizes. Count only what you actually see. Never invent counts. If an attachment is not an exam paper or test, ignore it and say so in \"warning\". If nothing usable is attached, set basedOn to \"syllabus\" and use the syllabus chapters and this board's usual paper style instead.\nStep 2 - write the paper: exactly the number of questions asked for, in this board's real style, wording and mark sizes, for this year/class only. Give most questions to the topics that repeat most often, include one or two important syllabus topics that have NOT appeared in the attached papers (examiners rotate topics), and include the student's weak topics where they fit. Mix short and longer questions. Each question must stand alone: no diagrams, graphs or images (describe any data in words or a small text table). For each question give a short mark scheme of marking points that add up to its marks.\nEASY TO READ (very important, students complained that maths questions were hard to understand):\n- Short, clear sentences. First what is given, then what to find. Never hide the question inside a long story, and never use harder words than the textbook of that class.\n- Use parts (a), (b), (c) only when a real exam question of this board has parts. NEVER split a question into the steps of its own solution, because that gives the answer away. Put each part on its own new line with its marks at the end like [2].\n- Put a long equation, or a list of given values, on its own line.\n- Plain text only (no LaTeX, no markdown, no $ signs). Write powers as x² or x³ (use ^ only when there is no small letter for it), roots as √(x + 1), fractions as 3/4 or (x + 1)/(x - 2), mixed numbers as 2 1/3, and use ×, ÷, ≤, ≥, °, π, θ, α, β. Never write maths in words: write A ∪ B, A ∩ B, a limit as lim[x→0] (sin x)/(x), ∫ (x³ - 1)/(x²) dx, a definite integral as ∫[0 to π/2] sin x dx, a matrix as [2, 1; 7, 4] with ; between rows, and 2A + B, not \"2 times the matrix\".\n- Give data as a table, one row on each line with | between the cells, for example: Class | 0-10 | 10-20 and on the next line Frequency | 5 | 8.\n- Say the unit for every number that has one, and the unit or accuracy wanted in the answer.\nSOLVE EVERY QUESTION YOURSELF before you write it. The numbers must work out, every value needed must be given, and the last mark-scheme point must state the final answer.\nLANGUAGE SUBJECTS (Hindi, Tamil, Telugu, Kannada, Malayalam, Marathi, Bengali, Gujarati, Punjabi, Urdu, Sanskrit and so on): write the questions, the mark scheme, the topic and the reason fully in that language and in its own letters, never in English letters. Test reading (write the short passage inside the question), grammar and writing. Do not quote lines from a textbook poem or story unless you are certain of them.\nReturn ONLY JSON: {\"basedOn\":\"papers\" or \"syllabus\",\"papersRead\":integer,\"warning\":\"\",\"topics\":[{\"name\":\"topic\",\"seen\":integer,\"of\":integer,\"style\":\"how it is usually asked, short\"}],\"minutes\":integer,\"questions\":[{\"topic\":\"topic\",\"marks\":integer,\"q\":\"the question\",\"ms\":[\"marking point\"],\"why\":\"one short reason it is likely, e.g. In 3 of 3 papers, or Not asked yet in your papers\"}],\"advice\":\"one or two sentences on what to revise first\"}\nRules: topics only lists topics found in the attached papers (empty when basedOn is syllabus), sorted by seen, highest first; seen ≤ of = papersRead.";
// Predicted papers: a question with a letter from another alphabet is left out, then a second AI solves every question,
// repairs the ones that are wrong or hard to understand, and drops the ones it cannot repair.
async function checkPaper(po, body, want, used, left) {
  const sc = scriptOf(String(body.subject || '')), txt = q => [q.q].concat(q.ms || []).join(' ');
  const NOTE = /\b(note:|teacher|this question|original question|corrected|should be changed)|గమనిక|మార్చాలి|குறிப்பு:|மாற்ற வேண்டும்|नोट:|टिप्पणी:/i, mixed = /[\u0900-\u0d7f][a-z\u0250-\u02af]|[a-z\u0250-\u02af][\u0900-\u0d7f]/i;
  let qs = po.questions.filter(q => q && q.q && Array.isArray(q.ms) && q.ms.length);
  const clean = sc ? qs.filter(q => !foreign(txt(q), sc) && !mixed.test(txt(q))) : qs; if (clean.length >= 5) qs = clean;
  if (left() > 13000 && qs.length) {
    const model = used.startsWith(MODEL) ? FREE_MODEL : MODEL;
    const j = await ask(model, 'Subject: ' + body.subject + '\nClass: ' + (body.grade || '') + ' ' + (body.syllabus || '') + '\n\n' + qs.map((q, i) => 'QUESTION ' + (i + 1) + ' [' + q.marks + ' marks]\n' + q.q + '\nMark scheme: ' + q.ms.join(' ; ')).join('\n\n'), {
      system: 'You check a practice exam paper before a student sees it. Solve every question yourself. A question is BAD if: its mark scheme has a wrong answer, a needed value is missing, the numbers do not work out, it needs a picture that is not there, it is not for this class, or a student of this class would not understand what to do. In a language subject also check spelling, letters and grammar rules, and keep that language and its own letters. For each bad question write it again correctly and simply (plain text, x², √(x), (a)/(b), ∫, matrices as [2, 1; 7, 4], tables with |), with a mark scheme that adds up to the same marks; if you cannot repair it with certainty, use "drop":true. The student reads your text, so never write a note, a comment or an explanation of what was wrong. Do not list a question that is already right. Return ONLY JSON: {"bad":[{"n":1,"drop":false,"q":"corrected question","ms":["corrected marking point"]}]}. Return {"bad":[]} when all are right.',
      ms: Math.min(24000, left() - 4000), wait: 1500, max: 8000, think: 'medium', plus: true });
    const bad = j && Array.isArray(j.bad) ? j.bad : null;
    if (bad) {
      const by = {}; bad.forEach(b => { if (b) by[Number(b.n)] = b; });
      const next = qs.map((q, i) => { const b = by[i + 1]; if (!b) return q; const ms = (Array.isArray(b.ms) ? b.ms : []).map(String).filter(Boolean); const v = !b.drop && typeof b.q === 'string' && b.q.trim().length > 8 && ms.length ? Object.assign({}, q, { q: b.q, ms }) : null; return v && !(sc && foreign(txt(v), sc)) && !NOTE.test(txt(v)) ? v : null; }).filter(Boolean);
      if (next.length >= 5) qs = next;
      po.checked = 1;
    }
  }
  return Object.assign(po, { questions: qs.slice(0, want) });
}
const FREE_MARKS = Number(process.env.FREE_MARKS_DAILY || 1);
const FREE_MODEL = (process.env.GEMINI_MODEL_FREE || 'gemini-3.1-flash-lite').trim();
// Exam papers (a Plus feature) use the stronger Flash model for better questions.
const PAPER_MODEL = (process.env.GEMINI_PAPER_MODEL || 'gemini-3.6-flash').trim();
// Most money the free students' AI may cost in one month: Rs 10,000 until one month after the app opens in the stores, then Rs 20,000.
// LAUNCH_DAY is the day the app went live in the App Store and Play Store (like '2027-03-05'). Empty = not in the stores yet. Plus has no money cap.
const LAUNCH_DAY = '';
function freeMonthlyInr(now, day = LAUNCH_DAY) {
  if (Number(process.env.AI_FREE_MONTHLY_INR)) return Number(process.env.AI_FREE_MONTHLY_INR);
  if (!day) return 10000;
  const end = new Date(day + 'T00:00:00+05:30'); end.setMonth(end.getMonth() + 1);
  return (now || Date.now()) < +end ? 10000 : 20000;
}
const PAPER_DAILY = Number(process.env.PAPER_DAILY || 20); // full papers a Plus member can make per day
const ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const MAX_TOTAL_CHARS = 60000;   // total characters accepted per request
const MAX_MESSAGES = 20;         // history turns kept
const TIMEOUT_MS = 55000;
const MAX_FILE_BYTES = 3200000;  // total base64 characters of attached files (Vercel caps a request at about 4.5 MB)
const FILE_TYPES = /^(application\/pdf|image\/(png|jpe?g|webp|heic|heif)|text\/plain)$/;

// Best-effort per-IP rate limit (resets on cold start; use Upstash/Redis for a hard limit).
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX = Number(process.env.AI_RATE_LIMIT_PER_MIN || 20);
const hits = new Map();

function rateLimited(ip, max) {
  const now = Date.now();
  const arr = (hits.get(ip) || []).filter(t => now - t < RATE_WINDOW_MS);
  arr.push(now);
  hits.set(ip, arr);
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > RATE_WINDOW_MS) hits.delete(k);
  return arr.length > (max || RATE_MAX);
}

// Give back a marking / credit taken for this request (AI failed, or the photo could not be read).
function refundUse(res) {
  // lesson diagrams: the credit is used even if drawing fails (owner's rule)
  if (res.__noRefund) return;
  try {
    if (res.__ck) { const k = res.__ck, n = res.__cu || 1; res.__ck = null; S.cmd('INCRBY', k, n).catch(() => {}); }
    if (res.__mk) { const k = res.__mk; res.__mk = null; S.cmd('DECR', k).catch(() => {}); }
    if (res.__qk) { const k = res.__qk; res.__qk = null; S.cmd('DEL', k).catch(() => {}); }
    // a failed AI answer does not count toward today's AI uses
    if (res.__uk) { const k = res.__uk, n = res.__uu || 1; res.__uk = null; S.cmd('DECRBY', k, n).catch(() => {}); }
  } catch (e) {}
}
const { priceOf, spent } = require('./_spend.js');
function send(res, status, body) {
  // If an AI credit was taken for this request but the AI failed, give the credit back.
  if (status >= 400) refundUse(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;          // Vercel pre-parses JSON
  if (typeof req.body === 'string') return JSON.parse(req.body);
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 4400000) throw new Error('Request too large.');
    chunks.push(c);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

function buildContents(messages, user) {
  const turns = [];
  for (const m of Array.isArray(messages) ? messages.slice(-MAX_MESSAGES) : []) {
    const text = String(m && m.content || '').trim();
    if (!text) continue;
    turns.push({ role: m.role === 'assistant' ? 'model' : 'user', text });
  }
  const last = String(user || '').trim();
  if (last) turns.push({ role: 'user', text: last });

  // Gemini wants the conversation to start with a user turn; merge consecutive same-role turns.
  while (turns.length && turns[0].role !== 'user') turns.shift();
  const merged = [];
  for (const t of turns) {
    const prev = merged[merged.length - 1];
    if (prev && prev.role === t.role) prev.parts[0].text += '\n\n' + t.text;
    else merged.push({ role: t.role, parts: [{ text: t.text }] });
  }
  return merged;
}

// Shared StudyQuest question pools: one pool per course + subject, so the AI writes each question once for everyone.
const POOL_MAX = 400;
// Additional Maths, Maths AA / AI, Further Maths and so on are their own subjects, and so is ICT (not Computer Science).
const SUBJ = [[/^(maths?|mathematics)$|^(core|extended) math/, 'mathematics'], [/^(english( language)?|eng)$/, 'english'], [/^(computer( science| studies| applications)?|computers|computing|cs)$/, 'computer science'], [/^(ict|information and communications? technology)$/, 'ict'],
  [/^(social (studies|science)|sst|s\.s\.t)$/, 'social studies'], [/^(evs|environmental (studies|science)( \(evs\))?)$/, 'evs'], [/^(accounts?|accountancy|accounting)$/, 'accountancy'], [/^(business( studies)?|bst)$/, 'business studies'],
  [/^(bio|biology)$/, 'biology'], [/^(chem|chemistry)$/, 'chemistry'], [/^(phy|physics)$/, 'physics'], [/^(eco|economics)$/, 'economics'], [/^(geo|geography)$/, 'geography'], [/^(hist|history)$/, 'history'], [/^(gen(eral)? science|science)$/, 'science']];
function subjCanon(x) { x = String(x || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 60); for (const [re, v] of SUBJ) if (re.test(x)) return v; return x; }
function poolKey(lv, sub) {
  let s = subjCanon(fullName(String(sub || '').trim(), String(lv || '')));
  // saved again from the start: for these courses the old sets mixed two subjects (Maths with Additional Maths, Computer Science with ICT)
  if (/cambridge|igcse|\bib\b|a level/i.test(lv) && (s === 'mathematics' || s === 'computer science')) s += ' 2';
  const t = String(lv || '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 80) + '|' + s;
  return 'sf:qp:' + require('crypto').createHash('sha1').update(t).digest('hex').slice(0, 24);
}
// junk an AI sometimes leaves behind: "6.1ot", LaTeX, US coins in an Indian/Cambridge course
const UNITS = /^(j|kj|mj|w|kw|mw|kwh|v|mv|kv|a|ma|n|kn|nm|pa|kpa|mpa|hz|khz|mhz|ghz|c|k|f|ohms?|t|mol|moles?|dm|um|nm|bits?|bytes?|kb|mb|gb|tb|kbps|mbps|bpm|db|eur|usd|rs|ha|sq|cc|cal|kcal|atm|bar|amu|ev|joules?|watts?|volts?|amps?|amperes?|newtons?|pascals?|hertz|coulombs?|weeks?|months?|centur(?:y|ies)|bc|bce|ad|ce|s|es|i|r|p|d|e|g|h|m|z|km|cm|mm|m|km|g|kg|mg|l|ml|s|h|hr|hrs|min|mins|am|pm|st|nd|rd|th|x|y|n|grams?|metres?|meters?|litres?|liters?|kilograms?|hours?|minutes?|seconds?|days?|years?)$/i;
function badQ(text, opts) {
  const all = text + ' ' + opts.join(' ');
  if (/\\(frac|sqrt|times|div|cdot|left|right)|\$[^$\d][^$]*\$/.test(all)) return true;
  if (/\b(nickels?|dimes?|pennies)\b/i.test(all) || /\$\s?\d/.test(all)) return true;
  return opts.some(o => { const m = /^[\d.,]+\s?([a-z]+)$/i.exec(o.trim()); return !!(m && !UNITS.test(m[1])); });
}
function poolItem(q) {
  if (!q || typeof q !== 'object') return null;
  const text = String(q.q || q.question || q.text || '').trim();
  const opts = Array.isArray(q.options) ? q.options.map(o => String(o || '').trim()) : [];
  const c = Number(q.correct != null ? q.correct : q.correctIndex);
  if (!text || opts.length !== 4 || opts.some(o => !o) || !(c >= 0 && c < 4)) return null;
  if (badQ(text, opts) || DOUBT.test(String(q.why || q.explanation || ''))) return null;
  return { q: text.slice(0, 300), options: opts.map(o => o.slice(0, 160)), correct: c, why: String(q.why || q.explanation || '').slice(0, 300), topic: String(q.topic || '').slice(0, 60), pic: String(q.pic || '').slice(0, 80) };
}
async function poolGet(req, res) {
  const u = new URL(req.url, 'http://x');
  const lv = u.searchParams.get('lv'), sub = u.searchParams.get('s');
  if (!lv || !sub || !S.configured()) return send(res, 200, { qs: [], total: 0 });
  const from = Math.max(0, Math.min(POOL_MAX, Number(u.searchParams.get('from')) || 0)), n = Math.max(1, Math.min(30, Number(u.searchParams.get('n')) || 25));
  try {
    const k = poolKey(lv, sub);
    const [rows, total] = await Promise.all([S.cmd('LRANGE', k, from, from + n - 1), S.cmd('LLEN', k)]);
    const qs = (rows || []).map(r => { try { return JSON.parse(r) } catch (e) { return null } }).filter(q => q && !badQ(String(q.q || ''), Array.isArray(q.options) ? q.options.map(String) : []));
    return send(res, 200, { qs, total: Number(total) || 0 });
  } catch (e) { return send(res, 200, { qs: [], total: 0 }); }
}

// Backup model when the main one fails. Google retired Gemini 2.5 Flash for new projects (it now answers 404),
// so an old setting is replaced by the current Flash model (3.5 Flash was replaced by 3.6 Flash).
function backupModel() { const m = (process.env.GEMINI_FALLBACK_MODEL || '').trim(); return !m || /gemini-(1|2)\./.test(m) ? 'gemini-3.6-flash' : m; }
async function handler(req, res) {
  const T0 = Date.now(), left = () => 57000 - (Date.now() - T0);
  // the owner account (StudyStarX's own) has unlimited AI use: no daily caps anywhere
  let OWNER = false; try { const oe = S.readSession(req); OWNER = !!(oe && S.isLifetime(oe)); } catch (e) {}
  let key = process.env.GEMINI_API_KEY;

  // Handy health check: open /api/ai in a browser to see if the key is configured (never reveals it).
  if (req.method === 'GET' && /[?&]pool=1/.test(req.url || '')) return poolGet(req, res);
  // /api/ai?ping=1 : checks that Google's AI actually answers (status codes only, never the key). Max 6 checks an hour.
  if (req.method === 'GET' && /[?&]ping=1/.test(req.url || '')) {
    try { const n = Number(await S.cmd('INCR', 'sf:aiping')) || 0; if (n === 1) await S.cmd('EXPIRE', 'sf:aiping', 3600); if (n > 6) return send(res, 429, { error: 'Too many checks. Try in an hour.' }); } catch (e) {}
    const one = async (m, k) => { if (!k) return 'no key'; const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 9000);
      try { const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': k }, body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: 'Say OK' }] }], generationConfig: { maxOutputTokens: 5 } }) });
        const j = await r.json().catch(() => ({})); return r.status + (r.ok ? '' : ' ' + String(j?.error?.status || '') + ' ' + String(j?.error?.message || '').slice(0, 120)); } catch (e) { return 'error ' + (e.name === 'AbortError' ? 'timeout' : e.message).slice(0, 80); } finally { clearTimeout(t); } };
    const plusKey = (process.env.GEMINI_API_KEY_PLUS || '').trim();
    const FB = backupModel();
    const [a1, a2, a3, a4] = await Promise.all([one(MODEL, key), one(FREE_MODEL, key), plusKey ? one(MODEL, plusKey) : Promise.resolve('not set'), one(FB, key)]);
    let recent = []; try { recent = await S.cmd('LRANGE', 'sf:aierr', 0, 9) || []; } catch (e) {}
    return send(res, 200, { luna: await require('./_luna.js').ping(), main: MODEL + ': ' + a1, free: FREE_MODEL + ': ' + a2, plus: a3, backup: FB + ': ' + a4, recentErrors: recent });
  }
  if (req.method === 'GET') return send(res, 200, { ok: true, configured: Boolean(key), model: MODEL });
  if (req.method !== 'POST') { res.setHeader('Allow', 'GET, POST'); return send(res, 405, { error: 'Method not allowed.' }); }

  if (!key) return send(res, 500, { error: 'The AI service is not set up on the server yet.' });

  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();

  let body;
  try { body = await readBody(req); } catch (e) { return send(res, 400, { error: 'Invalid JSON request.' }); }
  // StudyQuest question-bank top-ups have their own small daily allowance, so they never use up AI Coach questions.
  const quest = body && body.purpose === 'quest';
  // First quizzes and flashcards for any subject: made once per course, saved for everyone (see _starter.js).
  if (body && body.purpose === 'starter') return starter(req, res, body, { send, ip, poolKey, models: [[MODEL, key], [FREE_MODEL, key]].concat((process.env.GEMINI_API_KEY_PLUS || '').trim() ? [[MODEL, process.env.GEMINI_API_KEY_PLUS.trim()]] : [], [[FREE_MODEL, key]]), prices: priceOf, budget: freeMonthlyInr() * 100 });
  // The first-day starter pack (quizzes, flashcards, StudyQuest questions) sends many small requests at once;
  // those have their own daily cap below, so the per-minute limit does not block a new student's setup.
  // Counted per student. Not signed in: per connection, much higher, because a whole class or phone network shares one.
  // The syllabus look-ups made while the first quizzes are prepared are not counted (they have their own daily cap).
  let me1 = null; try { me1 = S.readSession(req); } catch (e) {}
  const fastHit = body && body.purpose === 'syllabus' ? false : rateLimited(me1 || ip, me1 ? RATE_MAX : RATE_MAX * 6);
  if (fastHit && !(body && body.first === true && (body.purpose === 'quest' || body.purpose === 'setup'))) return send(res, 429, { error: 'You are asking questions very fast. Please wait a minute and try again.' });
  // The starter pack made right after the survey (10 quizzes + flashcards) also has its own allowance.
  const setup = body && body.purpose === 'setup';
  // Under 18: a parent must say yes before the student's own words, photos or files go to the AI. Shared lessons, chapter lists and the
  // ready-made first quizzes only use the course (board, class, subject), so they work straight away.
  if (S.configured() && !(body && ['syllabus', 'lesson', 'lessonviz', 'concepts', 'quest', 'setup'].includes(body.purpose))) {
    let stop = null; try { stop = Parent.gate(me1, me1 ? await S.getJSON(S.userKey(me1)) : null); } catch (e) { stop = { error: 'The AI is busy right now. Please try again.' }; }
    if (stop) return send(res, stop.signin ? 401 : 403, stop);
  }
  // Exam Paper Maker (Plus only): a fixed kind of system prompt, no files, search or code.
  const paper = body && body.purpose === 'paper';
  // "Mark my answer": photos of a question + handwritten answer. The server writes the prompt itself, so this can't be used as a free chat.
  const mark = body && body.purpose === 'mark';
  // A brand-new AI quiz (Quiz Builder / Daily quiz) does about as much work as a marking.
  const aiquiz = body && body.purpose === 'aiquiz';
  if (mark) {
    const fl = Array.isArray(body.files) ? body.files : [];
    if (!fl.length || fl.length > 3 || fl.some(f => !/^image\//.test(String(f && f.mimeType || '')))) return send(res, 400, { error: 'Add 1 to 3 photos of the question and your answer.' });
    const clip = (v, n) => String(v || '').replace(/[\r\n]+/g, ' ').trim().slice(0, n);
    const tm = Math.max(0, Math.min(60, parseInt(body.total, 10) || 0));
    body.system = MARK_PROMPT;
    body.user = 'Mark this answer.\nSubject: ' + (clip(body.subject, 60) || 'read it from the photo') + '\nExam/level: ' + (clip(body.board, 80) || 'most likely board for this question') + '\nMarks available: ' + (tm ? tm : 'read it from the photo') + (clip(body.note, 300) ? '\nStudent note: ' + clip(body.note, 300) : '');
    body.json = true; body.maxTokens = 4000; body.search = false; body.codeExecution = false; body.messages = []; body.temperature = 0.2; body.files = fl;
  }
  if (paper) {
    if (!String(body.system || '').startsWith('You are a senior board examiner') || (Array.isArray(body.files) && body.files.length) || (Array.isArray(body.messages) && body.messages.length)) return send(res, 400, { error: 'Invalid request.' });
    body.search = false; body.codeExecution = false; body.maxTokens = Math.min(Number(body.maxTokens) || 12000, 16000);
    if (String(body.user || '').length > 12000) return send(res, 400, { error: 'Invalid request.' });
  }
  // Exams page extras (Plus only; bought credits alone do not unlock them):
  //  - "predict": a predicted practice paper, from the student's uploaded past papers / school tests (or the syllabus chapters).
  //  - "concepts": key points for each chapter in Rescue mode. Saved per chapter and shared, so a chapter is only ever made once.
  const predict = body && body.purpose === 'predict';
  const concepts = body && body.purpose === 'concepts';
  let kcMiss = null, kcHave = null;
  if (predict || concepts) {
    const cl = (v, n) => String(v || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    const subj = langName(cl(body.subject, 60)) || cl(body.subject, 60), sylb = cl(body.syllabus, 60), grd = cl(body.grade, 30);
    if (!subj) return send(res, 400, { error: 'Pick a subject.' });
    if (!S.configured()) return send(res, 503, { error: 'This needs the StudyStarX server. Try again later.' });
    const em = S.readSession(req);
    const uu = em ? await S.getJSON(S.userKey(em)) : null;
    if (!(S.isPlus(uu) || (em && S.isLifetime(em)))) return send(res, 403, { plus: true, error: predict ? 'Predicted papers are part of StudyStarX Plus.' : 'Key concepts are part of StudyStarX Plus.' });
    if (concepts) {
      const chs = (Array.isArray(body.chapters) ? body.chapters : []).map(x => cl(x, 70)).filter(Boolean).slice(0, 8);
      if (!chs.length) return send(res, 400, { error: 'No chapters to explain.' });
      const kn = x => String(x || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}+# ]+/gu, ' ').replace(/\s+/g, ' ').trim();
      const keyOf = ch => 'sf:kc:' + require('crypto').createHash('sha1').update([kn(sylb), kn(subj), kn(grd), kn(ch)].join('|')).digest('hex');
      const vals = await S.cmd('MGET', ...chs.map(keyOf)) || [];
      kcHave = []; kcMiss = [];
      chs.forEach((ch, i) => { let v = null; try { v = vals[i] ? JSON.parse(vals[i]) : null; } catch (e) {} if (v && Array.isArray(v.points) && v.points.length) kcHave.push(Object.assign(v, { name: ch })); else kcMiss.push(ch); });
      if (!kcMiss.length) return send(res, 200, { text: JSON.stringify({ chapters: kcHave }), cached: true, units: 0 });
      kcMiss.keyOf = keyOf;
      body.system = 'You are an experienced ' + (sylb || 'school') + ' teacher helping a student revise the night before an exam. For each chapter, give only what matters most for marks in THIS syllabus and year: 3 to 5 key points (short, exact, exam-ready: definitions, facts, formulas or steps), and the most common mistake students make. Only include content that is in this syllabus. Write plain text (no LaTeX, no markdown). Return ONLY JSON: {"chapters":[{"name":"chapter name exactly as given","points":["..."],"mistake":"..."}]}';
      body.user = 'Syllabus: ' + (sylb || 'not given') + '\nYear/class: ' + (grd || 'not given') + '\nSubject: ' + subj + '\nChapters:\n' + kcMiss.map(c => '- ' + c).join('\n');
      body.json = true; body.maxTokens = 3000; body.temperature = 0.2;
      body.files = [];
    } else {
      const fl = Array.isArray(body.files) ? body.files : [];
      if (fl.length > 4 || fl.some(f => !/^(image\/|application\/pdf)/.test(String(f && f.mimeType || '')))) return send(res, 400, { error: 'Add up to 4 past papers or tests as photos or PDFs.' });
      const nq = Math.max(6, Math.min(16, parseInt(body.count, 10) || 10));
      const chs = (Array.isArray(body.chapters) ? body.chapters : []).map(x => cl(x, 70)).filter(Boolean).slice(0, 30);
      const weak = (Array.isArray(body.weak) ? body.weak : []).map(x => cl(x, 70)).filter(Boolean).slice(0, 5);
      body.system = PREDICT_PROMPT;
      body.user = 'Exam board / syllabus: ' + (sylb || 'not given') + '\nYear/class: ' + (grd || 'not given') + '\nSubject: ' + subj + (cl(body.paper, 40) ? '\nPaper: ' + cl(body.paper, 40) : '') +
        '\nNumber of questions: ' + (nq + 1) + '\nSyllabus chapters: ' + (chs.join('; ') || 'not given') + (weak.length ? '\nThe student is weak at: ' + weak.join('; ') : '') +
        '\nPast papers / tests attached: ' + fl.length + (fl.length ? '' : ' (none: base the paper on the syllabus chapters and say so)');
      body.json = true; body.maxTokens = 12000; body.temperature = 0.3; body.files = fl;
    }
    body.search = false; body.codeExecution = false; body.messages = [];
  }
  // "I'm completely lost": a start-from-zero lesson for one chapter. Made ONCE per syllabus + year + subject + chapter
  // and shared with every student, so after the first student it costs nothing.
  const lesson = body && body.purpose === 'lesson';
  let lessonFix = null;
  let lessonKey = null;
  if (lesson) {
    if (!S.configured()) return send(res, 503, { error: 'Lessons need the StudyStarX server. Try again later.' });
    const P = lessonOf0(body); if (!P) return send(res, 400, { error: 'Pick a subject and a chapter.' });
    lessonKey = P.key; lessonFix = P.fix; const oldKey = P.oldKey;
    try {
      let hit = await S.cmd('GET', lessonKey);
      if (!hit && oldKey && oldKey !== lessonKey) { hit = await S.cmd('GET', oldKey); if (hit && lessonFix(hit)) S.cmd('SET', lessonKey, hit, 'EX', 31536000).catch(() => {}); }
      const good = hit && lessonFix(hit); hit = good ? JSON.stringify(good) : null; // a saved lesson with a mistake in it is made again
      if (hit) { S.cmd('INCR', 'sf:lesson:hits').catch(() => {}); return send(res, 200, { text: hit, cached: true, units: 0 }); }
      // counted per student; a school or a phone network shares one connection, so that has a much higher limit
      const le = S.readSession(req), lk = 'sf:lsnu:' + (le || ip) + ':' + S.today(), ln = Number(await S.cmd('INCR', lk)) || 0;
      if (ln === 1) await S.cmd('EXPIRE', lk, 172800);
      if (ln > (le ? Number(process.env.LESSONS_NEW_DAILY || 10) : 100) && !OWNER) return send(res, 429, { limit: true, error: 'You have opened a lot of new lessons today. Lessons other students already opened still work. Try a new one tomorrow.' });
    } catch (e) { console.error('lesson cache failed', e.message); }
    body.system = P.system; body.user = P.user;
    body.json = true; body.maxTokens = 12000; body.temperature = 0.3; body.files = []; body.messages = []; body.search = false; body.codeExecution = false;
  }
  // "I'm lost" diagrams: animated flow diagrams for the lesson steps that are easier to SEE. Made once per course +
  // chapter and saved, but every student who opens them uses 1 AI credit (charged below, even when saved).
  const viz = body && body.purpose === 'lessonviz';
  let vizKey = null, vizHit = null;
  if (viz) {
    res.__noRefund = true;
    const cl = (v, n) => String(v || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
    const subj = langName(cl(body.subject, 60)) || cl(body.subject, 60), sylb = cl(body.syllabus, 60), grd = cl(body.grade, 30), chap = cl(body.chapter, 80);
    const steps = (Array.isArray(body.steps) ? body.steps : []).slice(0, 8).map(x => ({ h: cl(x && x.h, 90), t: cl(x && x.t, 500) })).filter(x => x.h);
    if (!subj || !chap || !steps.length) return send(res, 400, { error: 'Open a lesson first.' });
    if (!S.configured()) return send(res, 503, { error: 'Diagrams need the StudyStarX server. Try again later.' });
    const kn = x => String(x || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}+# ]+/gu, ' ').replace(/\s+/g, ' ').trim();
    vizKey = 'sf:lviz2:' + require('crypto').createHash('sha1').update([kn(sylb), kn(subj), kn(grd), kn(chap), steps.map(x => kn(x.h)).join('/')].join('|')).digest('hex');
    try { vizHit = await S.cmd('GET', vizKey); } catch (e) {}
    // a student pays once per chapter's diagrams: after that, opening them again (any device) is free
    try {
      const payer = S.readSession(req) || ('ip:' + ip);
      res.__vizPaid = 'sf:lvizpaid:' + payer;
      if (vizHit && Number(await S.cmd('SISMEMBER', res.__vizPaid, vizKey))) return send(res, 200, { text: vizHit, cached: true, units: 0, paid: true });
    } catch (e) {}
    // the app only asks whether this student already has them: never charged, never draws
    if (body.peek) return send(res, 200, { none: true });
    body.system = 'You make simple animated diagrams that help a confused school student SEE one step of a lesson. For each step, decide if a diagram really helps. If a step is only a definition or a fact, give null for it.\nPick the ONE kind that fits the step best:\n' +
      '- "venn": sets, Venn diagrams, set notation, union, intersection, complement, subsets, belongs to, probability with events or overlapping groups. {"type":"venn","title":"...","universal":"what E is","scenes":[{"say":"...","sets":[{"id":"A","label":"short"}],"items":[{"label":"short","in":["A"]}],"shade":["A"]}]} with 1 to 3 sets (ids A, B, C), 0 to 10 real items ("in": [] means inside E but outside every set). shade = regions to colour; a region is the ids it is inside joined in order: "A" = only A, "AB" = A and B, "ABC" = all three, "0" = outside every set. Union of A and B = ["A","AB","B"]; intersection = ["AB"]; complement of A = ["B","0"].\n' +
      '- "cycle": things that go round and repeat: water cycle, carbon or nitrogen cycle, life cycles, the business or trade cycle, the heart beat. {"type":"cycle","title":"...","scenes":[{"say":"...","center":"short name of the cycle","nodes":[{"label":"at most 3 words"}]}]} with 3 to 6 nodes in order.\n' +
      '- "timeline": events in time order: history, the stages of a life or a project. {"type":"timeline","title":"...","scenes":[{"say":"...","events":[{"when":"date or stage","label":"at most 3 words"}]}]} with 2 to 6 events.\n' +
      '- "numberline": inequalities, number values, negative numbers, ranges, rounding. {"type":"numberline","title":"...","scenes":[{"say":"...","min":-5,"max":5,"points":[{"value":2,"label":"x = 2"}],"range":{"from":1,"to":null,"fromIn":true,"toIn":false,"label":"x ≥ 1"}}]}; from or to null means it carries on forever; fromIn/toIn true = the end is included (filled dot).\n' +
      '- "bars": comparing amounts: statistics, survey results, costs, populations, profit. {"type":"bars","title":"...","scenes":[{"say":"...","unit":"₹ or % or kg","bars":[{"label":"short","value":12}]}]} with 2 to 6 bars and real numbers.\n' +
      '- "compare": two things side by side: plant vs animal cell, needs vs wants, sole trader vs partnership, weather vs climate. {"type":"compare","title":"...","scenes":[{"say":"...","left":{"title":"short","points":["at most 4 words"]},"right":{"title":"short","points":["..."]},"both":["what they share"]}]} with 2 to 4 points each, both can be [].\n' +
      '- "flow": processes, cause and effect, input to output, the steps of a method, a worked example. {"type":"flow","title":"...","scenes":[{"say":"...","nodes":[{"id":"a","label":"at most 4 words","kind":"value|step|result|idea"}],"links":[["a","b","at most 2 words"]]}]} with 2 to 5 nodes in reading order.\n' +
      'Return ONLY JSON: {"steps":[null or a diagram, one entry per step, in the same order]}. 1 to 3 scenes per diagram, each "say" one short simple sentence, titles short. Very short labels. Use real numbers and real examples. Every fact must be correct for this syllabus and year.';
    body.user = 'Exam board / syllabus: ' + (sylb || 'not given') + '\nYear/class: ' + (grd || 'not given') + '\nSubject: ' + subj + '\nChapter: ' + chap + '\n\nLesson steps:\n' + steps.map((x, i) => (i + 1) + '. ' + x.h + ': ' + x.t).join('\n');
    body.json = true; body.maxTokens = 8000; body.temperature = 0.3; body.files = []; body.messages = []; body.search = false; body.codeExecution = false;
  }
  // These two allowances are only for StudyStarX's own quiz builders: no web search, files or code, a fixed kind of system prompt, and a smaller answer size.
  if (quest || setup) {
    const want = quest ? 'You write accurate multiple-choice quiz questions' : 'You write accurate, syllabus-aligned study material';
    if (!String(body.system || '').startsWith(want) || (Array.isArray(body.files) && body.files.length) || (Array.isArray(body.messages) && body.messages.length)) return send(res, 400, { error: 'Invalid request.' });
    body.search = false; body.codeExecution = false; body.maxTokens = Math.min(Number(body.maxTokens) || 8192, quest ? 8192 : 12000);
    if (String(body.user || '').length > 4000) return send(res, 400, { error: 'Invalid request.' });
  }

  // Syllabus outline: the official, latest topic list for one course (syllabus + grade + subject).
  // Made ONCE for everyone (cached for 6 months) and used to keep every quiz inside the syllabus.
  // It does not use the student's daily allowance; it is capped per user and counts towards the monthly budget.
  const syl = body && body.purpose === 'syllabus';
  let sylKey = null;
  if (syl) {
    const lv = String(body.pool && body.pool.lv || '').slice(0, 80), sub = fullName(String(body.pool && body.pool.sub || '').trim().slice(0, 60), lv);
    if (!lv || !sub) return send(res, 400, { error: 'Invalid request.' });
    if (S.configured()) {
      sylKey = 'sf:syl:' + poolKey(lv, sub).slice(6);
      try {
        const hit = await S.cmd('GET', sylKey);
        if (hit) return send(res, 200, { text: hit, cached: true });
        const se = S.readSession(req), uk = 'sf:sylu:' + (se || ip) + ':' + S.today();
        const n = Number(await S.cmd('INCR', uk)) || 0;
        if (n === 1) await S.cmd('EXPIRE', uk, 172800);
        if (n > (se ? 60 : 600) && !OWNER) return send(res, 429, { error: 'Too many new syllabus look-ups today.' });
      } catch (e) { console.error('syllabus cache failed', e.message); }
    }
    body.system = 'You are an expert on school syllabuses worldwide. Give the OFFICIAL, CURRENT (latest edition) syllabus content for exactly this subject, grade and board. Use web search to check the latest official syllabus or curriculum framework (and the textbook chapters used for it). Return ONLY JSON: {"subject":"full subject name (expand abbreviations using the board, e.g. GP in Cambridge Primary = Global Perspectives)","language":"language the questions must be written in (e.g. Hindi for a Hindi language subject, Spanish for Spanish, otherwise English)","topics":["15-30 short topic names actually taught in THIS grade, in teaching order"],"skills":"one sentence on what students do in this subject at this grade","avoid":"topics that belong to other grades and must not be asked"}. Only include topics that are really in this grade of this syllabus.';
    body.user = 'Subject: ' + sub + '\nStudent: ' + lv;
    body.search = true; body.codeExecution = false; body.json = false; body.maxTokens = 3000; body.files = []; body.messages = []; body.temperature = 0.1;
  }

  // Daily AI limits by plan (only when the Redis/KV store is configured; otherwise just the per-minute limit applies).
  let usageKey = null, limit = null, planNow = 'free', who = 'ip:' + ip;
  if (S.configured() && !syl) {
    try {
      const email = S.readSession(req);
      const u = email ? await S.getJSON(S.userKey(email)) : null;
      const plan = (S.isPlus(u) || (email && require('crypto').createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex') === '58e0f93855fc063f8d5d16a7887f9ea9aba7180bb5413ffb2ac8ba78fae1d9f3')) ? 'plus' : 'free';planNow = plan;if (u) who = email;
      if (paper && process.env.PAPERS_ON !== '1') return send(res, 410, { error: 'The exam paper maker has been removed. Ask the coach for practice questions instead.' });
      if (paper && plan !== 'plus') return send(res, 403, { plus: true, error: 'The Exam Paper Maker is part of StudyStarX Plus.' });
      if (paper && body.stage === 'plan') {
        const pk = 'sf:paper:' + who + ':' + S.today();
        const pn = Number(await S.cmd('INCR', pk)) || 0;
        if (pn === 1) await S.cmd('EXPIRE', pk, 172800);
        if (pn > PAPER_DAILY && !OWNER) return send(res, 429, { limit: true, plan, error: 'You have made ' + PAPER_DAILY + ' exam papers today. You can make more tomorrow.' });
      }
      // StudyQuest and starter-pack quizzes count towards the same daily AI allowance as everything else.
      limit = plan === 'plus' ? S.planLimit(u, email) : S.LIMITS.free;
      const owner = !!(email && S.isLifetime(email)), yearly = !owner && plan === 'plus' && S.isYearly(u, email), creditKey = u ? S.creditKey(email) : null;
      if (u) await S.grantYear(u, email);
      usageKey = 'sf:usage:' + (u ? email : 'ip:' + ip) + ':' + S.today();
      // A marking does more work than a short question, so for paying users it uses 2 of their daily AI uses / credits.
      const units = mark ? (plan === 'plus' ? 2 : 0) : aiquiz && plan === 'plus' ? 2 : predict ? ((body.files || []).length ? 5 : 3) : concepts ? 2 : 1;
      const used = Number(await S.cmd('INCRBY', usageKey, units)) || 0;
      if (units > 0) { res.__uk = usageKey; res.__uu = units; }
      if (used === 1) await S.cmd('EXPIRE', usageKey, 172800);
      // The study pack made right after the survey must always be made, even if today's allowance is used up.
      // It still counts toward today's total, and is capped separately so it cannot be misused.
      let firstOk = false;
      if ((setup || quest) && body.first === true) {
        // only ONE starter pack per account (or per internet connection when not signed in), ever:
        // resetting the app or signing up again does not give another free starter pack
        const dk = 'sf:firstday:' + who;
        if (u) await S.cmd('SET', dk, S.today(), 'NX', 'EX', 31536000);
        // not signed in: thousands of students can share one mobile network, so the connection only has a daily cap
        const firstDay = u ? String(await S.cmd('GET', dk) || '') : S.today();
        if (firstDay === S.today()) {
          const fk = 'sf:first:' + who + ':' + S.today();
          const fn = Number(await S.cmd('INCR', fk)) || 0;
          if (fn === 1) await S.cmd('EXPIRE', fk, 172800);
          firstOk = fn <= (u ? 24 : 240);
        }
      }
      // Yearly Plus: no daily limit — every AI question uses one credit from the yearly pack (10,950), plus any extra credits bought.
      // (A very high daily safety cap stops scripts or misuse.) Everyone else: daily allowance first, then extra credits if they bought some.
      const SAFETY = S.LIMITS.safety;
      // AI Quiz Builder for free users: ONE free try per account (or per connection when not signed in), ever.
      if (aiquiz && plan !== 'plus' && !owner) {
        const tk = 'sf:aiq1:' + who;
        const first = await S.cmd('SET', tk, String(Date.now()), 'NX');
        if (!first) return send(res, 403, { plus: true, aiquizUsed: true, plan, error: 'You have used your free AI quiz. Get StudyStarX Plus to make as many AI quizzes as you like.' });
        firstOk = true; res.__qk = tk;
      }
      // Free users get FREE_MARKS markings a day (on the free model); after that, bought credits (2 each) or Plus.
      if (mark && plan !== 'plus' && !owner) {
        const mk = 'sf:mark:' + who + ':' + S.today();
        const mn = Number(await S.cmd('INCR', mk)) || 0;
        if (mn === 1) await S.cmd('EXPIRE', mk, 172800);
        if (mn <= FREE_MARKS) { firstOk = true; res.__mk = mk; }
        else {
          await S.cmd('DECR', mk);
          if (creditKey) { const left = Number(await S.cmd('DECRBY', creditKey, 2)); if (left >= 0) { res.__ck = creditKey; res.__cu = 2; planNow = 'plus'; firstOk = true; } else await S.cmd('INCRBY', creditKey, 2); }
          if (!firstOk) return send(res, 429, { limit: true, mark: true, plan, error: 'You have used today\'s free marking. Get StudyStarX Plus to mark up to 12 answers a day, or come back tomorrow.' });
        }
      }
      if (owner) { /* the owner account has unlimited AI use: no daily cap at all */ }
      else if (yearly && !firstOk) {
        if (used > SAFETY) return send(res, 429, { limit: true, plan, error: 'You have asked ' + SAFETY + ' AI questions today, the most allowed in one day. More tomorrow!' });
        const left = Number(await S.cmd('DECRBY', creditKey, units));
        if (left < 0) { await S.cmd('INCRBY', creditKey, units); return send(res, 429, { limit: true, credits: true, plan, creditsLeft: 0, error: 'You have used all the AI credits in your Yearly plan. Buy more AI credits or renew your plan on the Premium page to keep going.' }); }
        res.__ck = creditKey; res.__cu = units;
      }
      else if (used > limit && !firstOk && creditKey) {
        const cu = Math.max(1, units);
        const left = Number(await S.cmd('DECRBY', creditKey, cu));
        if (left >= 0) { res.__ck = creditKey; res.__cu = cu; planNow = 'plus'; firstOk = true; } else await S.cmd('INCRBY', creditKey, cu);
      }
      if (!owner && !yearly && used > limit && !firstOk) {
        if (setup || quest) return send(res, 429, { limit: true, quest: true, plan, error: 'You have used today\'s AI allowance, so no new quiz questions can be made until tomorrow.' });
        if (false) return send(res, 429, { limit: true, quest: true, plan, error: 'StudyQuest has made enough new questions for today. More tomorrow!' });
        return send(res, 429, { limit: true, plan, error: plan === 'plus'
          ? (mark ? `You have used today's markings. More tomorrow, or buy extra AI credits on the Premium page.` : `You have used all ${limit} of today's AI questions. Your limit resets tomorrow, or buy extra AI credits on the Premium page.`)
          : `Your free AI limit for today is over (${limit} questions). Get StudyStarX Plus or buy AI credits on the Premium page, or come back tomorrow.`, freeLimit: S.LIMITS.free, plusLimit: plan === 'plus' ? limit : S.LIMITS.plus });
      }
    } catch (e) { console.error('usage check failed (allowing request)', e.message); }
  }
  // saved diagrams: the credit is already taken above, so send them straight away
  if (viz && vizHit) { S.cmd('INCR', 'sf:lviz:hits').catch(() => {}); if (res.__vizPaid) { S.cmd('SADD', res.__vizPaid, vizKey).catch(() => {}); S.cmd('EXPIRE', res.__vizPaid, 31536000).catch(() => {}); } return send(res, 200, { text: vizHit, cached: true, units: 1 }); }

  // a quiz on any topic: a language is written in its own letters, and maths in short clear sentences
  const LG = aiquiz ? (/\b(hindi|tamil|telugu|kannada|malayalam|marathi|sanskrit|urdu|gujarati|punjabi|bengali)\b/i.exec(String(body.user || '').slice(0, 400)) || [])[1] || String(body.user || '').slice(0, 400).split(/[^\p{L}\p{M}]+/u).map(w => langName(w)).find(Boolean) || '' : '';
  const system = String(body.system || '') + (aiquiz ? ' In maths, write short clear sentences: first what is given, then what to find. If the topic is written in an Indian language, write the whole quiz in that language and its own letters.' + (LG ? ' This quiz is about ' + LG + ': write every question, option and explanation in ' + LG + ' in its own letters, never in English letters.' : '') : '');
  const contents = buildContents(body.messages, body.user);
  if (!contents.length) return send(res, 400, { error: 'Nothing to answer — the request had no message.' });

  const total = system.length + contents.reduce((n, c) => n + c.parts[0].text.length, 0);
  if (total > MAX_TOTAL_CHARS) return send(res, 413, { error: 'That request is too long. Try a shorter question or fewer pasted notes.' });

  // Optional attachments (photos of answers, PDF pages) go into the last user turn.
  const files = Array.isArray(body.files) ? body.files.slice(0, 4) : [];
  // Daily attachment allowance is checked on the server too (free 3/day, Plus 40/day), so it cannot be bypassed in the browser.
  if (files.length && S.configured()) {
    try {
      const ak = 'sf:att:' + who + ':' + S.today();
      const n = Number(await S.cmd('INCRBY', ak, files.length)) || 0;
      if (n === files.length) await S.cmd('EXPIRE', ak, 172800);
      const cap = planNow === 'plus' ? Number(process.env.AI_PLUS_FILES || 40) : Number(process.env.AI_FREE_FILES || 3);
      if (n > cap && !OWNER) return send(res, 429, { limit: true, plan: planNow, error: planNow === 'plus' ? 'You have attached the most files allowed today. Try again tomorrow.' : 'Free accounts can attach ' + cap + ' files a day. Get StudyStarX Plus to attach up to 40 files a day.' });
    } catch (e) { console.error('attachment check failed', e.message); }
  }
  let fileChars = 0;
  if (files.length && contents[contents.length - 1].role !== 'user') contents.push({ role: 'user', parts: [{ text: 'Use the attached file.' }] });
  for (const f of files) {
    const mimeType = String(f && f.mimeType || '');
    const data = String(f && f.data || '');
    if (!FILE_TYPES.test(mimeType) || !/^[A-Za-z0-9+/=]+$/.test(data)) return send(res, 400, { error: 'Unsupported file. Use a PDF, PNG, JPG or WEBP image.' });
    fileChars += data.length;
    if (fileChars > MAX_FILE_BYTES) return send(res, 413, { error: 'That file is too large. Use a file under about 2 MB, or paste the text instead.' });
    contents[contents.length - 1].parts.push({ inline_data: { mime_type: mimeType, data } });
  }

  // Earlier chat is sent as plain context inside one user message. Newer Gemini models reject
  // replayed "model" turns that were not created in the same session, which broke every follow-up question.
  if (contents.some(c => c.role === 'model')) {
    const textOf = c => c.parts.filter(p => typeof p.text === 'string').map(p => p.text).join('\n');
    let last = contents[contents.length - 1];
    const lastIsUser = last.role === 'user';
    const history = (lastIsUser ? contents.slice(0, -1) : contents).map(c => (c.role === 'model' ? 'Coach' : 'Student') + ': ' + textOf(c)).join('\n\n');
    const extra = lastIsUser ? last.parts.filter(p => typeof p.text !== 'string') : [];
    const ask = lastIsUser ? textOf(last) : 'Continue helping the student.';
    contents.length = 0;
    contents.push({ role: 'user', parts: [{ text: 'Earlier in this conversation (for context only):\n\n' + history + '\n\n---\nThe student\'s new message (reply to this):\n' + ask }].concat(extra) });
  }

  const temperature = Math.max(0, Math.min(1, Number(body.temperature) || 0.3));
  const maxOutputTokens = Math.max(1024, Math.min(32768, Number(body.maxTokens) || 8192));
  const payload = { contents, generationConfig: { temperature, maxOutputTokens } };
  if (body.json && !body.search && !body.codeExecution) payload.generationConfig.responseMimeType = 'application/json';
  // Maths must be readable by school children in a plain app screen (no LaTeX)
  const MATH_RULE = '\n\nMATHS FORMAT (always): write every formula, number and symbol in plain text a school student can read on a phone. Use symbols like x², x³, √, ×, ÷, ±, π, ≤, ≥, ≠, °, ½, ¼, ¾ and fractions written as 3/4 or (x+1)/(x−2). NEVER use LaTeX, $ signs, \\frac, \\sqrt or any backslash commands. In explanations, work through maths step by step on separate short lines, the way a good teacher writes on the board, and say each step in simple words.';
  if (system.trim() && !syl) payload.systemInstruction = { parts: [{ text: system + MATH_RULE }] };
  else if (system.trim()) payload.systemInstruction = { parts: [{ text: system }] };

  // Search wins if both are requested (the two tools are not reliably combinable on one call).
  if (body.search) payload.tools = [{ google_search: {} }];
  else if (body.codeExecution) payload.tools = [{ code_execution: {} }];

  // The Google-search double-check is a Plus extra (it is the most expensive add-on); the one-off syllabus look-up may search
  // Google-search double-check is switched off for everyone (it is the most expensive add-on); only the one-off syllabus look-up may search
  if (!syl) { body.search = false; if (payload.tools && payload.tools[0] && payload.tools[0].google_search) { if (body.codeExecution) payload.tools = [{ code_execution: {} }]; else delete payload.tools; } }
  // Monthly money cap for FREE users (Plus users pay, so they are not stopped). Spend is tracked in paise.
  const BUDGET_PAISE = freeMonthlyInr() * 100;
  const monthKey = 'sf:spend:' + (planNow === 'plus' ? 'plus' : 'free') + ':' + new Date(Date.now() + 19800000).toISOString().slice(0, 7);
  if (S.configured() && planNow !== 'plus') {
    try {
      const spent = Number(await S.cmd('GET', monthKey)) || 0;
      // the last 10% is kept for first quizzes, so a new subject still gets its quizzes at the end of a busy month
      if (spent >= BUDGET_PAISE * 0.9) return send(res, 429, { limit: true, budget: true, plan: 'free', error: 'Free AI has been used up for this month by everyone using StudyStarX. It comes back on the 1st. Get StudyStarX Plus to keep using the AI now. (Coins-without-quizzes games still work!)' });
    } catch (e) { console.error('budget check failed', e.message); }
  }
  // Plus members use their own Gemini key (GEMINI_API_KEY_PLUS, ideally from a separate Google Cloud project),
  // so free users can never use up the quota Plus members rely on. Without it, everyone shares the main key.
  const plusKey = (process.env.GEMINI_API_KEY_PLUS || '').trim();
  if (planNow === 'plus' && plusKey) key = plusKey;
  // Try the main model with light "thinking" (fast), then a fast fallback model if it is slow, busy or unavailable.
  // exam-paper questions are written in many small parallel pieces: the lightest thinking keeps each piece fast
  const quick = (paper && body.stage && body.stage !== 'plan') || lesson || viz || predict;
  const thinkFor = m => /gemini-(3|4)/.test(m) ? { thinkingLevel: planNow === 'plus' && (mark || aiquiz) ? 'medium' : quick ? 'minimal' : 'low' } : /2\.5/.test(m) ? { thinkingBudget: /pro/.test(m) ? 512 : 0 } : null;
  // Google sends every answer in pieces. A stuck model is noticed when no first piece comes (not half a minute later), and an answer that is still being written is never cut off.
  const sse = !viz, IDLE = 10000;
  const firstMs = paper || predict || planNow === 'plus' && (mark || aiquiz) ? 20000 : files.length || payload.tools ? 15000 : 10000; // longest wait for the first piece
  let turnWait = 0; // how long a call may wait for its place in Google's per-minute limit
  async function callModel(model, ms, useThinking, plain, noTools, over) {
    const p = JSON.parse(JSON.stringify(over || payload));
    if (noTools) delete p.tools;
    // the Gemini 3.x models stall or fail in strict JSON mode; they follow the JSON instructions in the prompt instead
    if (plain || /gemini-(3|4)/.test(model)) delete p.generationConfig.responseMimeType;
    const tc = useThinking ? thinkFor(model) : null;
    if (tc) p.generationConfig.thinkingConfig = tc;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), (sse ? Math.max(ms, Math.min(40000, left() - 3000)) : ms) + turnWait);
    let first = null;
    try {
      const r = await gfetch(model, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(p), signal: ctrl.signal
      }, { wait: turnWait, reserve: planNow === 'plus' ? 0 : 2, sse, go: () => { if (sse) first = setTimeout(() => ctrl.abort(), firstMs); } });
      let json;
      if (sse && r.ok) {
        try { json = await readSse(r, () => { clearTimeout(first); first = setTimeout(() => ctrl.abort(), IDLE); }); }
        catch (e) { if (e.name === 'AbortError') throw e; return { r: { ok: false, status: e.status || 502 }, json: { error: { message: e.message } } }; }
      } else json = await r.json().catch(() => ({}));
      if (!r.ok && r.status === 400 && tc && /think/i.test(json?.error?.message || '')) return callModel(model, ms, false, plain, noTools, over);
      // Some models reject (or return nothing for) the strict JSON reply mode: ask again in normal mode;
      // the app already reads JSON out of a normal reply.
      const noText = r.ok && !((json?.candidates?.[0]?.content?.parts || []).some(x => typeof x.text === 'string' && x.text.trim()));
      if (!plain && p.generationConfig.responseMimeType && (!r.ok || noText)) {
        console.error('json mode failed on', model, r.status, (json?.error?.message || (noText ? 'empty reply' : '')).slice(0, 200));
        return callModel(model, ms, useThinking, true, noTools, over);
      }
      // Web search / code tools can be refused by a model (or fail for a while): answer without them instead of failing.
      if (p.tools && (!r.ok && r.status !== 429 || noText)) {
        console.error('tools failed on', model, r.status, (json?.error?.message || 'empty reply').slice(0, 200));
        return callModel(model, ms, useThinking, plain, true, over);
      }
      return { r, json };
    } finally { clearTimeout(timer); clearTimeout(first); }
  }
  const FALLBACK = backupModel();
  // A lesson and an AI quiz are long answers. Both halves are written at the same moment, so students wait about half as long for the same price.
  async function halves(model) {
    const ask2 = async (more, from, to) => {
      const p = JSON.parse(JSON.stringify(payload)), last = p.contents[p.contents.length - 1].parts.find(x => typeof x.text === 'string');
      if (from) last.text = last.text.replace(from, to); last.text += more;
      const o = await callModel(model, 26000, true, false, false, p);
      return { o, text: o.r.ok ? ((o.json?.candidates?.[0]?.content?.parts) || []).map(x => typeof x.text === 'string' && !x.thought ? x.text : '').join('').trim() : '' };
    };
    const use = l => l.reduce((a, x) => { const u = x.o.json?.usageMetadata || {}; for (const k of ['promptTokenCount', 'candidatesTokenCount', 'thoughtsTokenCount']) a[k] = (a[k] || 0) + (Number(u[k]) || 0); return a; }, {});
    const whole = (o, l) => ({ r: { ok: true, status: 200 }, json: { modelVersion: l[0].o.json?.modelVersion, usageMetadata: use(l), candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(o) }] } }] } });
    if (lesson) {
      const l = await Promise.all([ask2('\n\nWrite ONLY this part of the lesson now: {"title":...,"why":...,"big":...,"steps":[...]}. The key words and check questions are written separately.'),
        ask2('\n\nWrite ONLY this part of the lesson now: {"words":[...],"check":[...],"next":...}. The steps are written separately. Ask only about the most basic ideas of this chapter, which every lesson on it explains.')]);
      const a = loose(l[0].text), b = loose(l[1].text); if (!a || !b || !Array.isArray(a.steps) || !Array.isArray(b.check)) return null;
      return whole({ title: a.title, why: a.why, big: a.big, steps: a.steps, words: b.words, check: b.check, next: b.next }, l);
    }
    const m = /Make exactly (\d+)/.exec(String(body.user || '')), n = m ? Number(m[1]) : 0; if (n < 4 || n > 30) return null;
    const lanes = n >= 9 ? ['about what the words, symbols, laws and rules of the topic mean, and which statement is true. No long calculations', 'short problems with ONE step, or one simple fact used in a new example', 'exam-style problems with TWO OR MORE steps, comparisons, and what happens when something changes'] : ['about first ideas, meanings, rules and one-step uses', 'exam-style problems with two or more steps, comparisons, and what happens when something changes'];
    const h = Math.ceil(n / lanes.length), sub = LG || (/subject: ([^)]+)/.exec(body.user) || [])[1] || 'the topic', seen = new Set();
    const l = await Promise.all(lanes.map(async kind => {
      const x = await ask2('\n\nThis is one part of a quiz; the other parts are written separately. In this part, ask ONLY questions of this kind: ' + kind + '. Each question must be about a different part of the topic, with different numbers, and must have a new idea, not the same question in other words. Work every answer out before you write it.', m[0], 'Make exactly ' + Math.min(h + 1, 16));
      const qs = ((loose(x.text) || {}).questions || []).filter(q => q && q.question && Array.isArray(q.options) && q.options.length === 4 && new Set(q.options.map(v => String(v).trim())).size === 4 && q.options[q.correctIndex] != null);
      // the answers are worked out a second time without showing which one was marked; only questions with the same answer stay
      const good = qs.length && left() > 14000 ? await secondLook(qs.map(q => ({ q: String(q.question), options: q.options.map(String), correct: Number(q.correctIndex), all: q })), String((/Student level: ([^.]+)/.exec(body.user) || [])[1] || ''), sub, [model], Math.min(14000, left() - 6000), 0, 'low').catch(() => null) : null;
      x.qs = good ? good.map(g => g.all) : qs; if (good && good.length < qs.length) console.log('ai quiz: second look dropped', qs.length - good.length); return x;
    }));
    // the same question in other words: the same numbers and the same answer, or nearly all the same words
    const nums = q => (String(q.question).match(/\d+(?:\.\d+)?/g) || []).sort().join(','), ans = q => String(q.options[q.correctIndex]).toLowerCase().replace(/about|[^\p{L}\p{M}\p{N}.]+/gu, ''), words = q => new Set(String(q.question).toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(w => w.length > 2));
    const twin = (a, b) => { if (nums(a) && nums(a) === nums(b) && ans(a) === ans(b)) return true; const A = words(a), B = words(b); let c = 0; A.forEach(w => { if (B.has(w)) c++; }); return A.size > 3 && c / Math.min(A.size, B.size) > .8 && nums(a) === nums(b); };
    const pick = []; for (let i = 0; i < 17; i++) for (const x of l) { const q = x.qs[i], id = q && String(q.question).toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, ''); if (q && !seen.has(id) && !pick.some(p => twin(p, q))) { seen.add(id); pick.push(q); } }
    return pick.length >= Math.min(n, 4) ? whole({ questions: pick.slice(0, n) }, l) : null;
  }
  try {
    let out = null, firstErr = null;
    if ((lesson || aiquiz) && await luna.ready()) { try { out = await halves(MODEL); } catch (e) { console.error('halves failed', e.message); } }
    const MAIN = planNow === 'plus' ? MODEL : FREE_MODEL;
    const primary = paper ? PAPER_MODEL : (lesson ? MODEL : MAIN);
    // the free model gets a short time limit: if it is busy, the main model answers straight away
    const note = m => S.cmd('LPUSH', 'sf:aierr', new Date().toISOString().slice(0, 16) + ' ' + (body.purpose || 'chat') + ' ' + m).then(() => S.cmd('LTRIM', 'sf:aierr', 0, 19)).catch(() => {});
    if (!out) try { out = await callModel(primary, paper ? (quick ? 24000 : 30000) : predict ? 38000 : (primary === FREE_MODEL && FREE_MODEL !== MODEL ? 12000 : !body.purpose && !lesson ? 18000 : 26000), true); } catch (e) { firstErr = e; note(primary + ' ' + (e.name === 'AbortError' ? 'took too long' : e.message).slice(0, 100)); }
    if (out && !out.r.ok && !out.r.gated) note(primary + ' HTTP ' + out.r.status + ' ' + String(out.json?.error?.message || '').slice(0, 120));
    // If the stronger exam-paper model fails, the normal model takes over before the backup.
    if (paper && primary !== MODEL && (!out || !out.r.ok)) { try { const o2 = await callModel(MODEL, 22000, true); if (o2.r.ok) { out = o2; firstErr = null; } else if (!out) out = o2; } catch (e) {} }
    const emptyOk = o => o && o.r.ok && !((o.json?.candidates?.[0]?.content?.parts || []).some(p => typeof p.text === 'string' && p.text.trim()));
    // A busy or briefly failing model is tried once more before switching to the backup model, so students rarely see an error.
    if (!paper && MAIN === MODEL && out && (out.r.status >= 500 || emptyOk(out))) { try { const again = await callModel(MAIN, 20000, true); if (again.r.ok && !emptyOk(again)) out = again; } catch (e) {} }
    let retry = !out || emptyOk(out) || out.r.status === 429 || out.r.status === 404 || out.r.status >= 500 || (out.r.status === 400 && !/API key/i.test(out.json?.error?.message || ''));
    // If one of the two quick models is unavailable, the other one answers before the slower backup is used (for Plus too, so Plus never waits on the backup first).
    if (retry && !paper && FREE_MODEL !== MODEL) { try { const o4 = await callModel(MAIN === MODEL ? FREE_MODEL : MODEL, MAIN === MODEL ? 14000 : 24000, true); if (o4.r.ok && !emptyOk(o4)) { out = o4; firstErr = null; retry = false; } else if (!out) out = o4; } catch (e) {} }
    if (retry && FALLBACK && FALLBACK !== MODEL) {
      console.error('Primary model failed', MODEL, firstErr ? firstErr.name : out.r.status, '- trying', FALLBACK);
      try { out = await callModel(FALLBACK, predict ? Math.max(4000, left() - 2000) : 28000, true); } catch (e) { if (!out) throw e; }
    } else if (!out) throw firstErr;
    // if the Plus key is busy or broken, try the main key once so Plus members still get an answer
    if (plusKey && key === plusKey && out && [401, 403, 429].includes(out.r.status)) { key = process.env.GEMINI_API_KEY; try { const o3 = await callModel(MODEL, 24000, true); if (o3.r.ok) out = o3; } catch (e) {} }
    // Every model is at its limit for this minute: wait for the next free place instead of showing an error.
    if ([404, 429].includes(out.r.status) || out.r.status >= 500) for (const m of [...new Set([MODEL, FREE_MODEL])]) {
      const room = left() - 16000; if (room < 1000) break;
      turnWait = m === MODEL && FREE_MODEL !== MODEL ? Math.min(room, 14000) : room;
      try { const o5 = await callModel(m, 14000, true); if (o5.r.ok && !emptyOk(o5)) { out = o5; break; } } catch (e) {}
    }
    const r = out.r, json = out.json;

    if (!r.ok) {
      const msg = json?.error?.message || `AI service returned HTTP ${r.status}`;
      console.error('Gemini error', r.status, msg);
      // keep the last few failures (no student data) so /api/ai?ping=1 can show what went wrong
      try { await S.cmd('LPUSH', 'sf:aierr', new Date().toISOString().slice(0, 16) + ' ' + (body.purpose || 'chat') + ' ' + String(json?.modelVersion || '') + ' HTTP ' + r.status + ' ' + msg.slice(0, 140)); await S.cmd('LTRIM', 'sf:aierr', 0, 19); } catch (e) {}
      if (r.status === 429) return send(res, 429, { error: 'The AI is busy right now (quota reached). Please try again shortly.' });
      if (r.status === 402) return send(res, 503, { error: 'The AI is taking a short break. Please try again later. Your notes, quizzes and saved lessons still work.' }); // the prepaid Google credit has run out
      if (r.status === 400 && /API key/i.test(msg)) return send(res, 502, { error: 'The AI service is not set up correctly on the server yet.' });
      if (r.status === 401 || r.status === 403) return send(res, 502, { error: 'The AI service is not set up correctly on the server yet.' });
      return send(res, 502, { error: 'The AI service had a problem. Please try again.' });
    }

    if (json?.promptFeedback?.blockReason) {
      return send(res, 422, { error: 'That request was blocked by the AI safety filter. Try rephrasing it.' });
    }

    const cand = json?.candidates?.[0];
    const parts = cand?.content?.parts || [];
    let text = parts.map(p => (typeof p.text === 'string' ? p.text : '')).join('').trim();
    const codeRan = parts.some(p => p.codeExecutionResult && /OK/i.test(String(p.codeExecutionResult.outcome || '')));
    if (!text && !viz) return send(res, 502, { error: 'The AI returned an empty answer' + (cand?.finishReason ? ` (${cand.finishReason})` : '') + '.' });

    const gm = cand?.groundingMetadata || {};
    const seen = new Set();
    const sources = [];
    for (const c of gm.groundingChunks || []) {
      const uri = c?.web?.uri;
      if (uri && !seen.has(uri)) { seen.add(uri); sources.push({ title: c.web.title || uri, uri }); }
    }
    const usedSearch = Boolean(body.search) && ((gm.webSearchQueries || []).length > 0 || sources.length > 0);

    // add what this answer cost to this month's total (rough Gemini prices, $1 = Rs 90)
    if (S.configured()) {
      try {
        const um = json?.usageMetadata || {}, mv = String(json?.modelVersion || MODEL);
        const pr = priceOf(mv);
        const usd = (Number(um.promptTokenCount) || 0) * pr[0] / 1e6 + ((Number(um.candidatesTokenCount) || 0) + (Number(um.thoughtsTokenCount) || 0)) * pr[1] / 1e6 + (usedSearch ? 0.014 : 0);
        const paise = Math.max(1, Math.ceil(usd * 90 * 100));
        const tot = Number(await S.cmd('INCRBY', monthKey, paise)) || 0; await spent(paise);
        if (tot === paise) await S.cmd('EXPIRE', monthKey, 3456000);
      } catch (e) { console.error('spend track failed', e.message); }
    }
    // keep the syllabus outline for everyone on this course (6 months)
    if (syl && sylKey) {
      try { const o = loose(text) || {}; if (Array.isArray(o.topics) && o.topics.length >= 3) await S.cmd('SET', sylKey, JSON.stringify(o).slice(0, 6000), 'EX', 15552000); } catch (e) { console.error('syllabus save failed', e.message); }
    }
    // Rescue-mode key concepts: save each new chapter for everyone on this course, and send back the saved ones too.
    if (concepts && kcMiss && kcMiss.length) {
      try {
        const got = items(text, 'chapters').list;
        const out2 = kcHave.slice();
        for (const ch of kcMiss) {
          const g = got.find(x => String(x && x.name || '').toLowerCase().trim() === ch.toLowerCase()) || got[kcMiss.indexOf(ch)];
          const pts = (g && Array.isArray(g.points) ? g.points : []).map(x => String(x || '').slice(0, 300)).filter(Boolean).slice(0, 6);
          if (!pts.length) continue;
          const rec = { points: pts, mistake: String(g.mistake || '').slice(0, 300) };
          await S.cmd('SET', kcMiss.keyOf(ch), JSON.stringify(rec), 'EX', 31536000);
          out2.push(Object.assign({ name: ch }, rec));
        }
        if (out2.length) return send(res, 200, { text: JSON.stringify({ chapters: out2 }) });
      } catch (e) { console.error('concepts save failed', e.message); }
    }
    // Predicted paper: a reply that came back cut off or empty is asked for once more from the backup model
    // (if there is time left); if that also fails the student sees a clear message and the AI use is given back.
    if (predict) {
      const paperOf = t => { try { const a4 = t.indexOf('{'), b4 = t.lastIndexOf('}'); const o = JSON.parse(t.slice(a4, b4 + 1).replace(/,\s*([}\]])/g, '$1')); return Array.isArray(o.questions) && o.questions.filter(q => q && q.q).length >= 3 ? o : null; } catch (e) { return null; } };
      let po = paperOf(text);
      if (!po) {
        console.error('predicted paper unreadable from', String(json?.modelVersion || ''), cand?.finishReason || '', text.length, 'ms left', left());
        if (left() > 16000) { try { const again = await callModel(FALLBACK, left() - 2000, true); const t2 = ((again.json?.candidates?.[0]?.content?.parts) || []).map(x => typeof x.text === 'string' ? x.text : '').join('').trim(); if (again.r.ok) po = paperOf(t2); } catch (e) {} }
      }
      if (!po) return send(res, 502, { error: 'The paper came back incomplete. Try again, or pick 6 questions.' });
      po = await checkPaper(po, body, Math.max(6, Math.min(16, parseInt(body.count, 10) || 10)), String(json?.modelVersion || primary), left);
      return send(res, 200, { text: JSON.stringify(po) });
    }
    // "I'm lost" diagrams: check the shape, keep only drawable ones, save for the next student (1 year)
    if (viz) {
      let vo = null;
      const S12 = (v, n) => String(v == null ? '' : v).slice(0, n);
      const cleanViz = d => {
        if (!d || !Array.isArray(d.scenes) || !d.scenes.length) return null;
        if (d.type === 'venn' || d.scenes.some(sc => Array.isArray(sc.sets))) {
          const scenes = d.scenes.slice(0, 3).map(sc => {
            const sets = (Array.isArray(sc.sets) ? sc.sets : []).slice(0, 3).map((x, k) => ({ id: 'ABC'[k], label: S12(x && x.label, 30), was: S12(x && x.id, 4).toUpperCase() }));
            if (!sets.length) return null;
            const map = {}; sets.forEach(x => { map[x.was || x.id] = x.id; });
            const ids = sets.map(x => x.id).join('');
            const reg = r => { r = String(r || '').toUpperCase().replace(/[^A-C0]/g, ''); if (r === '' || r === '0') return '0'; const set = new Set(r.split('').filter(c => c !== '0').map(c => map[c] || c)); return ids.split('').filter(c => set.has(c)).join('') || '0'; };
            return { say: S12(sc.say, 160), sets: sets.map(x => ({ id: x.id, label: x.label })),
              items: (Array.isArray(sc.items) ? sc.items : []).slice(0, 10).map(it => ({ label: S12(it && it.label, 16), in: (Array.isArray(it && it.in) ? it.in : []).map(c => map[String(c).toUpperCase()] || String(c).toUpperCase()).filter(c => ids.includes(c)) })).filter(it => it.label),
              shade: [...new Set((Array.isArray(sc.shade) ? sc.shade : []).map(reg))].slice(0, 8) };
          }).filter(Boolean);
          return scenes.length ? { type: 'venn', title: S12(d.title, 80), universal: S12(d.universal, 60), scenes } : null;
        }
        const N = v => { const n = Number(v); return isFinite(n) ? n : null; };
        const keep = (type, fn) => { const scenes = d.scenes.slice(0, 3).map(sc => sc && fn(sc)).filter(Boolean); return scenes.length ? { type, title: S12(d.title, 80), scenes } : null; };
        if (d.type === 'cycle') return keep('cycle', sc => { const nodes = (sc.nodes || []).slice(0, 6).map(n => ({ label: S12(n && (n.label || n), 30) })).filter(n => n.label); return nodes.length >= 3 ? { say: S12(sc.say, 160), center: S12(sc.center, 30), nodes } : null; });
        if (d.type === 'timeline') return keep('timeline', sc => { const events = (sc.events || []).slice(0, 6).map(e => ({ when: S12(e && e.when, 20), label: S12(e && e.label, 30) })).filter(e => e.label); return events.length >= 2 ? { say: S12(sc.say, 160), events } : null; });
        if (d.type === 'numberline') return keep('numberline', sc => { const min = N(sc.min), max = N(sc.max); if (min == null || max == null || max <= min || max - min > 1000) return null; const rg = sc.range && typeof sc.range === 'object' ? { from: N(sc.range.from), to: N(sc.range.to), fromIn: !!sc.range.fromIn, toIn: !!sc.range.toIn, label: S12(sc.range.label, 24) } : null; return { say: S12(sc.say, 160), min, max, points: (sc.points || []).slice(0, 6).map(p => ({ value: N(p && p.value), label: S12(p && p.label, 16) })).filter(p => p.value != null && p.value >= min && p.value <= max), range: rg && (rg.from != null || rg.to != null) ? rg : null }; });
        if (d.type === 'bars') return keep('bars', sc => { const bars = (sc.bars || []).slice(0, 6).map(b => ({ label: S12(b && b.label, 16), value: N(b && b.value) })).filter(b => b.label && b.value != null && b.value >= 0); return bars.length >= 2 ? { say: S12(sc.say, 160), unit: S12(sc.unit, 8), bars } : null; });
        if (d.type === 'compare') return keep('compare', sc => { const side = x => ({ title: S12(x && x.title, 24), points: ((x && x.points) || []).slice(0, 4).map(p => S12(p, 32)).filter(Boolean) }); const l = side(sc.left), r = side(sc.right); return l.title && r.title && (l.points.length || r.points.length) ? { say: S12(sc.say, 160), left: l, right: r, both: (sc.both || []).slice(0, 4).map(p => S12(p, 32)).filter(Boolean) } : null; });
        const scenes = d.scenes.slice(0, 3).filter(sc => sc && Array.isArray(sc.nodes) && sc.nodes.length >= 2).map(sc => ({ say: S12(sc.say, 160), nodes: sc.nodes.slice(0, 5).map(n => ({ id: S12(n && n.id, 12), label: S12(n && n.label, 40), kind: S12(n && n.kind || 'step', 8) })), links: (Array.isArray(sc.links) ? sc.links : []).slice(0, 6).map(l => [S12(l && l[0], 12), S12(l && l[1], 12), S12(l && l[2], 20)]) }));
        return scenes.length ? { type: 'flow', title: S12(d.title, 80), scenes } : null;
      };
      const vizOf = t => { try { const a3 = t.indexOf('{'), b3 = t.lastIndexOf('}'); const o = JSON.parse(t.slice(a3, b3 + 1)); return o && Array.isArray(o.steps) ? o : null; } catch (e) { return null; } };
      vo = vizOf(text);
      // answer came back broken: try again with the other models before giving up
      for (const m of [FALLBACK, MODEL]) { if (vo || left() < 12000) break; try { const again = await callModel(m, Math.min(24000, left() - 3000), true); const t2 = ((again.json?.candidates?.[0]?.content?.parts) || []).map(x => typeof x.text === 'string' ? x.text : '').join('').trim(); if (again.r.ok) vo = vizOf(t2); } catch (e) {} }
      if (!vo) return send(res, 502, { error: 'The diagrams could not be drawn this time. Try again.' });
      vo = { v: 2, steps: vo.steps.slice(0, 8).map(cleanViz) };
      text = JSON.stringify(vo);
      if (vizKey) { try { await S.cmd('SET', vizKey, text.slice(0, 30000), 'EX', 31536000); } catch (e) {} }
      if (res.__vizPaid && vizKey) { S.cmd('SADD', res.__vizPaid, vizKey).catch(() => {}); S.cmd('EXPIRE', res.__vizPaid, 31536000).catch(() => {}); }
      return send(res, 200, { text });
    }
    // "I'm lost" lesson: keep it for every student on this course (1 year)
    if (lesson) {
      // A lesson that came back cut off or in the wrong shape is asked for once more from the backup model;
      // if that also fails the student sees a clear message and the AI use is given back.
      const lessonOf = lessonFix;
      let lo = lessonOf(text);
      if (!lo) {
        console.error('lesson unreadable from', String(json?.modelVersion || ''), cand?.finishReason || '', text.length);
        turnWait = 4000;
        for (const m of [FREE_MODEL, FALLBACK, MODEL]) { if (lo || left() < 12000) break; try { const again = await callModel(m, Math.min(22000, left() - 6000), true); const t2 = ((again.json?.candidates?.[0]?.content?.parts) || []).map(x => typeof x.text === 'string' ? x.text : '').join('').trim(); if (again.r.ok) lo = lessonOf(t2); } catch (e) {} }
      }
      if (!lo) return send(res, 502, { error: 'The lesson came back incomplete. Tap the chapter again.' });
      if (lessonKey) { try { await S.cmd('SET', lessonKey, JSON.stringify(lo).slice(0, 20000), 'EX', 31536000); } catch (e) { console.error('lesson save failed', e.message); } }
      return send(res, 200, { text: JSON.stringify(lo) });
    }
    // StudyQuest: add the new questions to the shared pool for this course, so other students get them without another AI request.
    // The student gets the answer straight away; the questions are checked after that, and only right ones are shared.
    if (quest && body.pool && S.configured()) later(async () => {
      try {
        const lv = String(body.pool.lv || ''), subs = (Array.isArray(body.pool.subs) ? body.pool.subs : []).map(String).slice(0, 4);
        let arr = items(text, 'questions').list; // one broken question no longer loses the whole set
        const ask3 = arr.map(q => ({ q, it: poolItem(q) })).filter(x => x.it).map(x => ({ q: String(x.it.q || x.it.text), options: (x.it.options || x.it.o || []).map(String), correct: Number(x.it.correct != null ? x.it.correct : x.it.a), all: x.q }));
        if (ask3.length && ask3.every(x => x.options.length > 1 && x.correct >= 0)) { const good = await secondLook(ask3, lv, subs.join(', '), [MODEL], 25000, 0, 'low').catch(() => null); if (!good) return; arr = good.map(g => g.all); }
        const low = {}; subs.forEach(x => { low[x.toLowerCase().trim()] = x });
        const by = {};
        arr.forEach((q, i) => { const it = poolItem(q); if (!it) return; const sb = subs.length === 1 ? subs[0] : (low[String(q.subject || '').toLowerCase().trim()] || subs[i % subs.length]); if (!sb) return; (by[sb] = by[sb] || []).push(JSON.stringify(it)) });
        for (const sb of Object.keys(by)) {
          const k = poolKey(lv, sb);
          const len = Number(await S.cmd('LLEN', k)) || 0;
          if (len < POOL_MAX) await S.cmd('RPUSH', k, ...by[sb].slice(0, POOL_MAX - len));
        }
      } catch (e) { console.error('pool add failed', e.message); }
    });
    // An unreadable photo doesn't use up the student's marking.
    if (mark && /"readable"\s*:\s*false/.test(text)) refundUse(res);
    return send(res, 200, { text, sources: sources.slice(0, 6), usedSearch, codeRan });
  } catch (e) {
    if (e.name === 'AbortError') return send(res, 504, { error: 'The AI took too long to answer. Please try again.' });
    console.error('AI proxy failure', e);
    return send(res, 502, { error: 'Could not reach the AI service. Please try again.' });
  }
};

module.exports = Object.assign(handler, { poolKey, priceOf, freeMonthlyInr, MODEL, FREE_MODEL, backupModel });
