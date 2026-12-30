// Starter quizzes and flashcards for ANY subject. Each one is made once per course + subject, checked, and saved for
// every student, so it never uses a student's daily AI allowance and never depends on who else shares their internet.
const crypto = require('crypto');
const S = require('./_store.js');
const { gfetch } = require('./_gemini.js');
const { spent } = require('./_spend.js');
const ask = require('./_ask.js');

const clip = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const clean = t => String(t == null ? '' : t)
  .replace(/\\(?:d|t)?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (m, a, b) => (/^[\w.]+$/.test(a) ? a : '(' + a + ')') + '/' + (/^[\w.]+$/.test(b) ? b : '(' + b + ')'))
  .replace(/\\sqrt\s*\{([^{}]*)\}/g, '√($1)').replace(/\\(?:text|mathrm|mathbf)\s*\{([^{}]*)\}/g, '$1')
  .replace(/\\times/g, '×').replace(/\\div/g, '÷').replace(/\\cdot/g, '·').replace(/\\pi/g, 'π').replace(/\\theta/g, 'θ').replace(/\\leq?/g, '≤').replace(/\\geq?/g, '≥').replace(/\\neq/g, '≠').replace(/\\(?:rightarrow|to)\b/g, '→').replace(/\\circ/g, '°')
  .replace(/\\[()[\]]/g, '').replace(/\$([^$]*[\\^_=][^$]*)\$/g, '$1').replace(/\^\{?2\}?(?!\d)/g, '²').replace(/\^\{?3\}?(?!\d)/g, '³').replace(/(^|[\s("'“:])\*\*(?=\S)([^*\n]+?)\*\*(?![\w(])/g, '$1$2'); // bold signs only: 2**3 in a Python question must stay

// Reads the AI's reply even when it was cut off or has a stray backslash: every complete {...} item is kept.
function items(text, name) {
  text = String(text || '').replace(/\\(?=(?:frac|dfrac|tfrac|times|theta|text|tan|to\b|rightarrow|rho|right|beta|neq|nu\b|bar)\b)/g, '\\\\');
  const tryParse = t => { try { return JSON.parse(t); } catch (e) { try { return JSON.parse(t.replace(/\\(?!["\\/bfnrtu])/g, '\\\\').replace(/,\s*([}\]])/g, '$1').replace(/[\u0000-\u001f]+/g, ' ')); } catch (e2) { return null; } } };
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  const whole = a >= 0 && b > a ? tryParse(text.slice(a, b + 1)) : null;
  if (whole && Array.isArray(whole[name])) return { head: whole, list: whole[name] };
  const at = text.indexOf('"' + name + '"'), list = [];
  let depth = 0, start = -1, str = false;
  for (let i = text.indexOf('[', at < 0 ? 0 : at); i >= 0 && i < text.length; i++) {
    const c = text[i];
    if (str) { if (c === '\\') i++; else if (c === '"') str = false; continue; }
    if (c === '"') str = true;
    else if (c === '{') { if (!depth++) start = i; }
    else if (c === '}' && depth && !--depth) { const o = tryParse(text.slice(start, i + 1)); if (o) list.push(o); }
  }
  const h = k => { const m = new RegExp('"' + k + '"\\s*:\\s*"([^"]{1,120})"').exec(text.slice(0, at < 0 ? 0 : at)); return m ? m[1] : ''; };
  return { head: { title: h('title'), topic: h('topic') }, list };
}
// The same for a small answer with lists of words: a missing comma or a comma too many is repaired. null = cannot be read.
function loose(text) {
  const s = String(text || ''), c = s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1);
  const fix = c.replace(/\\(?!["\\/bfnrtu])/g, '\\\\').replace(/"(\s*[\r\n]+\s*)"/g, '",$1"').replace(/([\]}])(\s*[\r\n]+\s*)"/g, '$1,$2"').replace(/,\s*([}\]])/g, '$1');
  for (const x of [c, fix]) { try { const o = JSON.parse(x); if (o && typeof o === 'object') return o; } catch (e) {} }
  return null;
}
const same = x => String(x || '').toLowerCase().replace(/[\s.,;:!?'"“”‘’।]+/g, '');
// the AI arguing with itself in the explanation ("wait, let me check"): the marked answer is usually wrong
const DOUBT = /\bwait\b[,: ]+(let|that|3|no|i)\b|\blet(?:'|’)?s? (?:me |us )?(?:re-?)(?:calculate|check|evaluate)|\blet me (?:re)?check|is incorrect wait|\boption index\b/i;
function question(q) {
  if (!q || typeof q !== 'object') return null;
  const text = clip(clean(q.q || q.question || q.text), 300);
  let opts = (Array.isArray(q.options) ? q.options : q.options && typeof q.options === 'object' ? Object.values(q.options) : []).map(o => clip(clean(o && typeof o === 'object' ? o.text : o), 160));
  if (opts.length === 4 && opts.every((o, i) => new RegExp('^\\(?' + 'ABCD'[i] + '[).:]\\s*', 'i').test(o))) opts = opts.map(o => o.replace(/^\(?[A-D][).:]\s*/i, ''));
  if (!text || opts.length !== 4 || opts.some(o => !o) || new Set(opts.map(o => o.toLowerCase())).size !== 4) return null;
  // the answer is asked for twice (its words and its number): the words decide, and a question where they disagree is dropped
  const raw = q.correct != null ? q.correct : q.correctIndex;
  let c = typeof raw === 'string' && /^[A-D]$/i.test(raw.trim()) ? raw.trim().toUpperCase().charCodeAt(0) - 65 : raw == null || raw === '' ? -1 : Number(raw);
  if (q.answer != null && String(q.answer).trim()) {
    const w = same(clip(clean(q.answer), 160)); const hit = opts.findIndex(o => same(o) === w);
    if (hit >= 0) { if (c >= 0 && c < 4 && c !== hit) return null; c = hit; }
  }
  if (!Number.isInteger(c) || c < 0 || c > 3) return null;
  const right = opts[c], fixed = opts.some(o => /\b(all|none|both|neither) of\b|\b[A-D] and [A-D]\b/i.test(o));
  if (!fixed) for (let i = 3; i > 0; i--) { const j = crypto.randomInt(i + 1); [opts[i], opts[j]] = [opts[j], opts[i]]; }
  const why = clip(clean(q.why || q.explanation), 300);
  if (DOUBT.test(why)) return null;
  return { q: text, options: opts, correct: opts.indexOf(right), why: twoAlpha(why) ? '' : why };
}
const card = c => { const f = clip(clean(c && (c.front || c.q)), 200), b = clip(clean(c && (c.back || c.a)), 400); return f && b && f !== b ? { f, b } : null; };

// Short names schools use. Written out in full so the AI never guesses (EVM once became "Earned Value Management").
const FULL = [[/^evm$/i, 'Environmental Management'], [/^evs$/i, 'Environmental Studies (EVS)'], [/^(sst|s\.?s\.?t\.?)$/i, 'Social Studies'], [/^(ict|i\.?t\.?|info ?tech)$/i, 'Information and Communication Technology'], [/^(pe|p\.?e\.?|p\.?t\.?|phys ed)$/i, 'Physical Education'],
  [/^(cs|comp(uter)?s?|comp sci)$/i, 'Computer Science'], [/^tok$/i, 'Theory of Knowledge'], [/^ess$/i, 'Environmental Systems and Societies'], [/^(bst|bs|b\.?st\.?)$/i, 'Business Studies'], [/^(ip)$/i, 'Informatics Practices'], [/^(d ?& ?t|dt)$/i, 'Design and Technology'], [/^(re|rs)$/i, 'Religious Education'], [/^gk$/i, 'General Knowledge'], [/^(ai)$/i, 'Artificial Intelligence']];
// "Telegu", "Hindhi", "Tamizh" or the name in its own letters: the real name of the language (same list as sfLang in the app)
const langName = (function(){var L=[['Telugu',/^(?:th?el+[aeiou]*g+[aeiou]*|తెలుగు)$/i],['Hindi',/^(?:hin+dh?(?:i+|ee|y|e)|हिंदी|हिन्दी)$/i],['Tamil',/^(?:th?am+(?:[ie]+(?:l+|zh+l?))|தமிழ்|தமிழ)$/i],['Kannada',/^(?:k[ae]n+a+d+h?a+m?|ಕನ್ನಡ)$/i],['Malayalam',/^(?:mal+[aei]*y+a+l+[ae]*m+|മലയാളം)$/i],['Marathi',/^(?:mar+a+t+h?(?:i+|ee|y)|मराठी)$/i],['Sanskrit',/^(?:san?[sc]+k*(?:ri+|ru|ir|r)t+h?(?:am)?|संस्कृत|संस्कृतम्)$/i],['Urdu',/^(?:u+r+d+(?:u+|oo)|اردو)$/i],['Gujarati',/^(?:gu?j+[ae]?r+[ae]*t+h?(?:i+|ee|y)|ગુજરાતી)$/i],['Punjabi',/^(?:p[aue]n+j+[aeu]+b+(?:i+|ee|y)|ਪੰਜਾਬੀ)$/i],['Bengali',/^(?:ben+g[ao]+l+(?:i+|ee|y)|বাংলা)$/i],['Odia',/^(?:od+iy?a|oriya|ଓଡ଼ିଆ|ଓଡ଼ିଆ)$/i],['Assamese',/^(?:as+h?am+(?:e+s+e|iya+)|axom+iya+|অসমীয়া|অসমীয়া)$/i],['Nepali',/^(?:nep+a+l+(?:i+|ee|y|ese)|नेपाली)$/i],['Konkani',/^(?:kon?k+a*n+(?:i+|ee|y)|कोंकणी)$/i],['Sindhi',/^(?:sin+dh?(?:i+|ee|y)|سنڌي)$/i],['Manipuri',/^(?:man+i+p+u+r+(?:i+|ee|y)|mei?t+ei(?:lon)?|ꯃꯤꯇꯩꯂꯣꯟ)$/i],['Santali',/^(?:san+t+h?a+l+(?:i+|ee|y)|ᱥᱟᱱᱛᱟᱲᱤ)$/i],['Maithili',/^(?:mai?t+h?i+l+(?:i+|ee|y)|मैथिली)$/i],['Kashmiri',/^(?:(?:k|c)as+h?m+[ie]+r+(?:i+|ee|y)|کٲشُر)$/i],['Dogri',/^(?:dog+a?r+(?:i+|ee|y)|डोगरी)$/i],['Bodo',/^(?:bodo|boro|बड़ो|बरो)$/i],['French',/^(?:fre+n+[cs]h+|franch|français)$/i],['German',/^(?:[gj]er+m[ae]n+|deutsch)$/i],['Spanish',/^(?:spa+n+i[sc]h+|espanish|español)$/i],['Japanese',/^(?:jap+[ae]n+e+a?s+e?|日本語)$/i],['Korean',/^(?:k[ou]r+[ei]+an+|한국어)$/i],['Arabic',/^(?:ar+[ae]b+i[ck]+|العربية)$/i],['Persian',/^(?:pers+[ie]an+|farsi|فارسی)$/i]];return function(x){x=String(x==null?'':x).trim().replace(/\s+/g,' ').normalize('NFC');var m=/^(.*?)( (?:language|lang|(?:1st|2nd|3rd|first|second|third) lang(?:uage)?|[ab]))?$/i.exec(x),w=m[1].toLowerCase();for(var i=0;i<L.length;i++)if(L[i][1].test(w))return L[i][0]+(m[2]||'');return ''}})();
const fullName = (sub, lv) => langName(sub) || (/^gp$/i.test(sub) ? (/a level|grade 1[12]/i.test(lv) ? 'General Paper' : 'Global Perspectives') : (FULL.find(x => x[0].test(sub)) || [0, sub])[1]);
// Language subjects must really be written in their own letters: not "barse badal", and no English letters inside a word.
const SCRIPT = [[/hindi(?!stani)|marathi|sanskrit|konkani|nepali|maithili|dogri/i, '\\u0900-\\u097f'], [/bengali|bangla|assamese/i, '\\u0980-\\u09ff'], [/punjabi|gurmukhi/i, '\\u0a00-\\u0a7f'], [/gujarati/i, '\\u0a80-\\u0aff'], [/odia|oriya/i, '\\u0b00-\\u0b7f'], [/tamil/i, '\\u0b80-\\u0bff'], [/telugu/i, '\\u0c00-\\u0c7f'], [/kannada/i, '\\u0c80-\\u0cff'], [/malayalam/i, '\\u0d00-\\u0d7f'], [/urdu|sindhi/i, '\\u0600-\\u06ff']];
// Languages the AI knows less well: asked in simple English, only things it is certain of, and both AIs must agree.
const RARE = /\b(manipuri|meitei|tulu|bodo|mizo|khasi|garo|santali|kashmiri|lepcha|limboo|limbu|bhutia|tibetan|tangkhul|kokborok|nagamese|ao|angami|kodava|kurukh|mundari|ladakhi)\b/i;
const RARE_NOTE = ' This subject is a smaller language. Write every question in simple English, and put words of the language in its usual school letters or in English letters, one way only, never two alphabets in one word. Ask only what you are completely certain of: its letters and script, well-known writers, books, songs, festivals and culture of its speakers, and a few very common everyday words. Never guess a word, a spelling or a grammar rule, and never put a second correct spelling among the options.';
// one word with letters of two alphabets is always a mistake of the AI
const ALPHA = ['\\u0600-\\u06ff\\u0750-\\u077f\\ufb50-\\ufdff\\ufe70-\\ufefc', '\\u0900-\\u0963\\u0966-\\u097f', '\\u0980-\\u09ff', '\\u0a00-\\u0a7f', '\\u0a80-\\u0aff', '\\u0b00-\\u0b7f', '\\u0b80-\\u0bff', '\\u0c00-\\u0c7f', '\\u0c80-\\u0cff', '\\u0d00-\\u0d7f', '\\u0d80-\\u0dff', '\\u0e00-\\u0e7f', '\\u0f00-\\u0fff', '\\u1c50-\\u1c7f', '\\uabc0-\\uabff'].map(x => new RegExp('[' + x + ']'));
const twoAlpha = t => String(t).split(/[\s,.;:!?()'"\/=+-]+/).some(w => ALPHA.filter(a => a.test(w)).length > 1);
const mixedUp = v => twoAlpha(v.q ? v.q + ' ' + v.options.join(' ') : v.f + ' ' + v.b);
const scriptOf = sub => { sub = langName(sub) || sub; const x = /\bmusic|dance\b/i.test(sub) ? null : SCRIPT.find(y => y[0].test(sub)); return x ? x[1] : ''; };
// a letter from another Indian or Arabic alphabet inside a word is a mistake of the AI
const foreign = (t, sc) => SCRIPT.some((x, i) => x[1] !== sc && SCRIPT.findIndex(y => y[1] === x[1]) === i && new RegExp('(?![\\u0964\\u0965])[' + x[1] + ']').test(t)) || /[\u0d80-\u1c7f\uabc0-\uabff]/.test(t);
function inScript(v, sc) {
  if (mixedUp(v)) return false;
  if (!sc) return true;
  const t = v.q ? v.q + ' ' + v.options.join(' ') : v.f + ' ' + v.b;
  if (foreign(t, sc)) return false;
  return new RegExp('[' + sc + ']').test(v.q ? v.options.join('') + v.q : v.f + v.b) && (t.match(new RegExp('[' + sc + ']', 'g')) || []).length > (t.match(/[a-z]/gi) || []).length && !new RegExp('[a-z][' + sc + ']|[' + sc + '][a-z]', 'i').test(t);
}
const COMMON = 'You write accurate, syllabus-aligned study material for school and college students. The subject may be ANY subject in the world (academic, language, arts, sport, religion, vocational, or a local or shortened name such as EVS, EVM, ICT, GP, SST, PE): first work out the real subject it means for this grade and board, then write ONLY about that subject. Never write general-knowledge or study-skills questions, and never refuse because a subject is unusual. Practical subjects (art, music, PE, dance) are asked about their terms, techniques, rules and famous works. If the subject is a language (Hindi, Telugu, Tamil, French, Arabic, Sanskrit...), test that language itself (words, grammar, usage, reading) in its own script, never general knowledge such as national birds or capitals; a first language at school is written fully in that language, a foreign language for beginners may ask in simple English. In maths, use short clear sentences: first what is given, then what to find. Plain text only: no LaTeX, no $ signs around maths, no backslashes; write x², √, ×, ÷, 3/4. Use the money and units of the student\'s own country. Only facts that are certainly true. Never ask who has a nickname or honorary title. Return ONLY JSON.';
// Questions a person looked at and found wrong. They are left out everywhere, also on phones that saved them.
const WRONG = [{ sub: /kannada/i, q: 'ಕನ್ನಡದ ಕೋಗಿಲೆ', full: "'ಕನ್ನಡದ ಕೋಗಿಲೆ' ಎಂದು ಯಾರನ್ನು ಕರೆಯಲಾಗುತ್ತದೆ?" },
  { sub: /manipuri/i, q: 'What script is traditionally used to write the Manipuri language in modern times?', full: 'What script is traditionally used to write the Manipuri language in modern times?' }];
const wrongFor = (sub, full) => WRONG.filter(x => x.sub.test(sub)).map(x => (full ? x.full : x.q));

// A second look before a quiz is kept: an AI answers every question again WITHOUT being told which option is marked.
// Only questions where both answers are the same stay. Returns null when nobody was free to check.
// In a language subject both AIs must agree with the marked answer, because one alone passes wrong grammar too often.
async function secondLook(list, lv, sub, models, ms, reserve, think) {
  const both = !!scriptOf(sub) || /sanskrit|language|grammar/i.test(sub) || RARE.test(sub);
  const text = 'Subject: ' + sub + '\nStudent: ' + lv + '\n\n' + list.map((q, i) => 'Question ' + (i + 1) + ': ' + q.q + '\n' + q.options.map((o, k) => (k + 1) + ') ' + o).join('\n')).join('\n\n');
  const system = 'You check multiple-choice questions before students see them. For each question, work out the answer yourself, step by step. In a language subject, apply the grammar rule to the real letters. For sandhi: write the two words, then check that their sounds really change where they meet (vowel + vowel for swara sandhi). Two words simply placed side by side, such as రామ + లక్ష్మణులు, are a compound (samasa) and have NO sandhi, so a question that asks for the sandhi in such a word gets 0. Case endings such as -ణామ్ are not sandhi either: 0. For authors, books and titles, give 0 unless you are certain. A question about who is called by a nickname or honorary title gets 0. Then give the number of the correct option. Give 0 if no option is correct, if more than one is correct, or if the question itself is wrong. Never guess. Return ONLY JSON: {"answers":[{"n":1,"work":"very short working","correct":1}]}, one entry for every question.';
  const end = Date.now() + ms;
  const one = async m => {
    if (end - Date.now() < 4000) return null;
    const j = await ask(m, text, { system, ms: end - Date.now(), wait: 1, reserve, max: 6000, think: think || 'medium' }), a = j && Array.isArray(j.answers) ? j.answers : [];
    if (a.length < list.length) return null;
    const said = {}; a.forEach(x => { if (x) said[Number(x.n)] = Number(x.correct); });
    return list.map((q, i) => said[i + 1] === q.correct + 1);
  };
  if (both) { const r = await Promise.all(models.map(one)); const f = r.filter(Boolean); if (!f.length) return null; const l = list.filter((q, i) => f.every(x => x[i])); if (f.length < r.length) l.half = 1; return l; }
  for (const m of models) { const r = await one(m); if (r) return list.filter((q, i) => r[i]); }
  return null;
}

// one set of quizzes for each chapter, shared by every student of that class
const chapterKey = (hash, ch) => 'sf:cq:' + hash + ':' + crypto.createHash('sha1').update(String(ch).toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}+# ]+/gu, ' ').replace(/\s+/g, ' ').trim()).digest('hex').slice(0, 20);
async function starter(req, res, body, ctx) {
  const { send, ip, poolKey, models, prices } = ctx, T0 = Date.now(), left = () => 55000 - (Date.now() - T0);
  const lv = clip(body.lv, 80), sub = fullName(clip(body.sub, 60), clip(body.lv, 80)), cards = body.kind === 'cards', n = Math.max(0, Math.min(3, parseInt(body.n, 10) || 0)), ch = cards ? '' : clip(body.ch, 80);
  if (!lv || !sub) return send(res, 400, { error: 'Invalid request.' });
  if (!S.configured()) return send(res, 503, { error: 'This needs the StudyStarX server. Try again later.' });
  const sc = scriptOf(sub), hash = poolKey(lv, sub).slice(6), K = x => (ch ? chapterKey(hash, ch) : (sc ? 'sf:pk2:' : 'sf:pk1:') + hash) + ':' + x, me = K(cards ? 'c' : 'q' + n);
  const rare = RARE.test(sub), WANT = sc || rare ? 2 : 1; // languages are checked more strictly
  const read = async k => { try { const v = await S.cmd('GET', k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
  let hit = await read(me);
  if (hit && rare && !hit.rv) hit = null; // made before the rule for smaller languages
  if (hit) { const k = cards ? 'cards' : 'questions', l = (hit[k] || []).filter(v => inScript(v, sc)); if (l.length < (hit[k] || []).length) hit = l.length >= 5 ? Object.assign({}, hit, { [k]: l }) : null; } // saved before the letters were checked this strictly
  if (hit && hit.questions) for (const w of wrongFor(sub)) { const l = hit.questions.filter(v => !v.q.includes(w)); if (l.length < hit.questions.length) { hit.questions = l; await S.cmd('SET', me, JSON.stringify(hit), 'EX', 31536000).catch(() => {}); } }
  // a quiz saved before the second look existed (or when nobody was free) is looked at now, once, if there is room for it
  if (hit && !cards && (hit.v2 || 0) < WANT && !body.peek && await S.cmd('SET', me + ':c', '1', 'NX', 'EX', 300).catch(() => null)) {
    const good = await secondLook(hit.questions || [], lv, sub, [...new Set(models.map(m => m[0]))], 16000, 10);
    if (good) { const was = hit.questions.length; hit = good.length >= 5 ? Object.assign({}, hit, { questions: good, v2: good.half ? 1 : WANT }) : null; if (hit) await S.cmd('SET', me, JSON.stringify(hit), 'EX', 31536000).catch(() => {}); if (good.length < was) console.log('quiz checked', sub, ch, 'kept', good.length, 'of', was); }
  }
  if (hit) return send(res, 200, Object.assign({ cached: true }, hit));
  if (body.peek) return send(res, 200, { none: true });
  // one student makes it, the others who ask at the same moment wait for the same one
  const lock = me + ':l';
  if (!(await S.cmd('SET', lock, '1', 'NX', 'EX', 60))) {
    while (left() > 12000) { await new Promise(r => setTimeout(r, 1500)); hit = await read(me); if (hit) return send(res, 200, Object.assign({ cached: true }, hit)); }
    return send(res, 503, { error: 'This quiz is still being made. It will appear by itself.' });
  }
  const done = (s, b) => { S.cmd('DEL', lock).catch(() => {}); return send(res, s, b); };
  try {
    // caps on NEW material only (saved quizzes are always free and unlimited). Many students can share one connection.
    const email = S.readSession(req), uk = 'sf:pku:' + (email || 'ip:' + ip) + ':' + S.today(), used = Number(await S.cmd('INCR', uk)) || 0;
    if (used === 1) await S.cmd('EXPIRE', uk, 172800);
    if (ch) { const ck = 'sf:cqu:' + (email || 'ip:' + ip) + ':' + S.today(), cn = Number(await S.cmd('INCR', ck)) || 0; if (cn === 1) await S.cmd('EXPIRE', ck, 172800); if (cn > (email ? 15 : 150)) return done(429, { limit: true, error: 'You have practised a lot of new chapters today. More tomorrow.' }); }
    if (used > (email ? 100 : 600)) return done(429, { limit: true, error: 'A lot of new quizzes were made today. More tomorrow.' });
    const month = 'sf:spend:free:' + new Date(Date.now() + 19800000).toISOString().slice(0, 7);
    if ((Number(await S.cmd('GET', month)) || 0) >= ctx.budget) return done(429, { limit: true, budget: true, error: 'Free AI has been used up for this month. It comes back on the 1st.' });
    const syl = ch ? null : await read('sf:syl:' + hash), topics = [];
    if (!cards) for (let i = 0; i < 4; i++) if (i !== n) { const o = await read(K('q' + i)); if (o) topics.push(o.topic); }
    const need = cards ? 12 : 8, ok = cards ? 8 : 6;
    const system = COMMON + (rare ? RARE_NOTE : "") + (cards
      ? ' Make revision flashcards: {"cards":[{"front":"term or question (max 80 characters)","back":"short answer (max 160 characters)"}]}. Exactly 12 cards on the most important topics.'
      : ' Make a quiz: {"title":"short quiz title","topic":"topic name","questions":[{"q":"question","options":["","","",""],"answer":"the correct option, copied exactly","correct":0,"why":"one short sentence that proves it"}]}. Exactly 9 questions on ONE important topic. Exactly 4 different options, only one correct; no "all of these" and no letters in front. "correct" is the position (0 to 3) of "answer". Work each answer out before you write it.');
    const user = 'Subject: ' + sub + '\nStudent: ' + lv + (ch ? '\nChapter: ' + ch + '\nEvery question must be about this chapter only, at this class level, from easy to hard, and cover its different parts. Use "' + ch.replace(/"/g, '') + '" as the topic.' : '') + (syl ? (syl.subject ? '\nFull subject name: ' + clip(syl.subject, 100) : '') + '\nOfficial topics for this grade (stay inside these): ' + clip((syl.topics || []).join('; '), 900) + (syl.avoid ? '\nDo NOT ask about: ' + clip(syl.avoid, 200) : '') + (syl.language ? '\nLanguage of the questions: ' + clip(syl.language, 40) : '') : '') + (sc ? '\nWrite every question, option and explanation in the real letters of this language, never in English letters.' : '') + (topics.length ? '\nPick a DIFFERENT topic from: ' + topics.join('; ') : '');
    const got = [], seen = new Set(); let title = '', topic = ''; const why = [];
    let freeIn = 1e9, checked = !cards, half = false;
    for (const [i, [model, key]] of models.entries()) {
      if (got.length >= ok || left() < 9000) break;
      // the first tries go only if there is room now; the later ones wait for a free place
      const wait = i < 2 ? 0 : Math.max(0, Math.min(i === 2 ? 8000 : 45000, left() - 13000));
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), Math.min(28000 + wait, left() - 2000));
      try {
        const r = await gfetch(model, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
          body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { temperature: 0.4, maxOutputTokens: 12000, thinkingConfig: { thinkingLevel: 'low' } } }) }, { wait, reserve: 3 });
        const j = await r.json().catch(() => ({}));
        const um = j.usageMetadata; if (um) { const p = prices(String(j.modelVersion || model)); const paise = Math.max(1, Math.ceil(((Number(um.promptTokenCount) || 0) * p[0] + ((Number(um.candidatesTokenCount) || 0) + (Number(um.thoughtsTokenCount) || 0)) * p[1]) / 1e6 * 9000)); const tot = Number(await S.cmd('INCRBY', month, paise)) || 0; await spent(paise); if (tot === paise) await S.cmd('EXPIRE', month, 3456000); }
        if (r.gated) { freeIn = Math.min(freeIn, j.error.waitMs); continue; }
        if (!r.ok) { const q = JSON.stringify((j.error && j.error.details) || '').match(/"quotaId":"([^"]+)"(?:.*?"quotaValue":"([^"]+)")?/); why.push(model + ' HTTP ' + r.status + ' ' + (q ? q[1] + ' ' + (q[2] || '') : clip(j.error && j.error.message, 80))); continue; }
        const text = ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).filter(p => !p.thought).map(p => p.text || '').join('');
        const o = items(text, cards ? 'cards' : 'questions'), before = got.length, fresh = [];
        if (!got.length) { title = clip(o.head.title, 80); topic = clip(o.head.topic, 60); }
        for (const x of o.list) { const v = cards ? card(x) : question(x), id = v && same(v.q || v.f); if (v && inScript(v, sc) && !(v.q && wrongFor(sub).some(w => v.q.includes(w))) && !seen.has(id) && got.length < need) { seen.add(id); fresh.push(v); } }
        if (!cards && fresh.length) { const good = left() > 9000 ? await secondLook(fresh, lv, sub, [...new Set(models.map(m => m[0]).filter(m => m !== model).concat(model))], Math.min(16000, left() - 4000), 3) : null; if (good) { if (good.length < fresh.length) why.push('second look dropped ' + (fresh.length - good.length)); fresh.splice(0, 99, ...good); if (good.half) half = true; } else checked = false; }
        got.push(...fresh.slice(0, need - got.length));
        if (got.length < ok) why.push(model + ' gave ' + (got.length - before) + ' of ' + o.list.length + ' usable ' + ((j.candidates && j.candidates[0] && j.candidates[0].finishReason) || (j.promptFeedback && j.promptFeedback.blockReason) || ''));
      } catch (e) { why.push(model + ' ' + (e.name === 'AbortError' ? 'took too long' : clip(e.message, 80))); } finally { clearTimeout(timer); }
    }
    if (why.length) S.cmd('LPUSH', 'sf:aierr', new Date().toISOString().slice(0, 16) + ' starter ' + sub + ': ' + why.join(' | ').slice(0, 260)).then(() => S.cmd('LTRIM', 'sf:aierr', 0, 19)).catch(() => {});
    // every place in this minute is taken: say when the next one is free, and the app asks again by itself
    if (got.length < (cards ? 6 : 5) && freeIn < 70000) return done(503, { retryIn: Math.ceil(freeIn / 1000) + 1, error: 'Many quizzes are being made right now. This one is next.' });
    if (got.length < (cards ? 6 : 5)) return done(502, { error: 'The quiz could not be made this time. It will be tried again by itself.' });
    const out = cards ? { cards: got, rv: 1 } : { title: title || sub + ' quiz ' + (n + 1), topic: topic || sub, questions: got, rv: 1, v2: checked ? (half ? 1 : WANT) : 0 };
    await S.cmd('SET', me, JSON.stringify(out), 'EX', 31536000);
    return done(200, out);
  } catch (e) { console.error('starter failed', e.message); return done(502, { error: 'The quiz could not be made this time. It will be tried again by itself.' }); }
}
module.exports = { DOUBT, secondLook, langName, wrongFor, loose, chapterKey, foreign, fullName, inScript, scriptOf, starter, items, question, card };
