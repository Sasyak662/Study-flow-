// "I'm completely lost" lessons: the shared name (key) of a lesson, the question for the AI, and the check every lesson must pass.
// Used by ai.js (a student opens one), _warm.js (made at night before anyone asks) and _wrong.js (a student says it is wrong).
const canon = require('./_canon.js');
const { scriptOf, foreign, langName } = require('./_starter.js');
module.exports = function prep(body) {
  const cl = (v, n) => String(v || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
  const subj = langName(cl(body.subject, 60)) || cl(body.subject, 60), rawS = cl(body.syllabus, 60), rawG = cl(body.grade, 40), sylb = canon.board(rawS, rawG), grd = canon.grade(rawG), chap = cl(body.chapter, 80);
  if (!subj || !chap) return null;
  // letters of every language count: a Telugu or Tamil chapter name must never look the same as another one
  const kn = x => String(x || '').toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}\p{N}+# ]+/gu, ' ').replace(/\s+/g, ' ').trim();
  const kn0 = x => String(x || '').toLowerCase().replace(/[^a-z0-9ऀ-ॿ ]+/g, ' ').replace(/\s+/g, ' ').trim();
  const lkey = p => 'sf:lesson:' + require('crypto').createHash('sha1').update(p.join('|')).digest('hex');
  const sc = scriptOf(subj), tongue = sc ? (subj.match(/hindi|marathi|sanskrit|konkani|nepali|bengali|bangla|assamese|punjabi|gujarati|odia|oriya|tamil|telugu|kannada|malayalam|urdu/i) || [''])[0].replace(/^./, c => c.toUpperCase()) : '';
  // reads a lesson and refuses one that is cut off, has no usable quick check, or is written in the wrong language
  const fix = t => {
    t = String(t || ''); const a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b < a) return null; t = t.slice(a, b + 1); let o = null;
    for (const f of [x => x, x => x.replace(/\\(?!["\\/bfnrtu])/g, '\\\\'), x => x.replace(/\\(?!["\\/bfnrtu])/g, '\\\\').replace(/[\u0000-\u001f]+/g, ' ').replace(/,\s*([}\]])/g, '$1')]) { try { o = JSON.parse(f(t)); break; } catch (e) {} }
    if (!o || !Array.isArray(o.steps)) return null;
    o.steps = o.steps.filter(s => s && s.h && s.t); if (o.steps.length < 4) return null;
    o.check = (Array.isArray(o.check) ? o.check : []).map(q => {
      if (!q || !q.q || !Array.isArray(q.o) || q.o.length < 2) return null;
      let i = typeof q.a === 'number' ? q.a : /^[A-D]$/i.test(String(q.a).trim()) ? String(q.a).trim().toUpperCase().charCodeAt(0) - 65 : /^\d$/.test(String(q.a).trim()) ? +q.a : q.o.findIndex(x => String(x).trim() === String(q.a).trim());
      return q.o[i] == null ? null : Object.assign({}, q, { a: i });
    }).filter(Boolean).slice(0, 3);
    if (o.check.length < 2) return null;
    const all = [o.big].concat(o.steps.map(s => s.h + ' ' + s.t)).join(' '), ind = (all.match(/[\u0600-\u06ff\u0900-\u0d7f]/g) || []).length, lat = (all.match(/[a-z]/gi) || []).length;
    if (!sc && ind > lat && !/[^\u0000-\u024f\u2000-\u206f]/.test(chap)) return null;
    if (sc && tongue !== 'Sanskrit' && (lat > ind || foreign(JSON.stringify(o), sc))) return null;
    if (tongue === 'Marathi' && /(^|\s)(है|हैं)(?=[\s।.,]|$)/.test(all)) return null;
    if (tongue === 'Hindi' && /(^|\s)(आहे|आहेत)(?=[\s।.,]|$)/.test(all)) return null;
    return o;
  };
  const key = lkey([kn(sylb), kn(subj), kn(grd), kn(chap)]);
  const oldKey = kn0(chap) === kn(chap) && kn0(subj) === kn(subj) ? lkey([kn0(rawS), kn0(subj), kn0(rawG.slice(0, 30)), kn0(chap)]) : null; // lessons saved before class names were made the same
  const system = 'You are a kind, patient teacher. The student says: "I don\'t understand anything in this chapter." Teach it from the absolute basics, assuming they know nothing about it. Use short sentences and simple everyday words; explain every new term the first time you use it; use examples from everyday life a teenager knows. Stay inside this syllabus and year: only what is in this chapter for this exam.\nReturn ONLY JSON: {"title":"chapter name","why":"one sentence on why this chapter matters","big":"the whole chapter in two simple sentences","steps":[{"h":"short heading","t":"2 to 4 short sentences","eg":"one everyday example"}],"words":[{"w":"key term","m":"its meaning in simple words"}],"check":[{"q":"an easy question","o":["option","option","option","option"],"a":0,"why":"why that answer is right, one sentence"}],"next":"one sentence on what to do next"}\nRules: 5 to 7 steps that build from the simplest idea to the full chapter, in order; 5 to 8 key words; exactly 3 easy check questions with one correct option each (a is the index 0-3). Plain text only: no LaTeX and no ** signs; write powers as x² and fractions as 3/4. Simple words must still be exactly true: check every fact, and use the right term where a simpler one would be wrong. Inside the JSON, write code with single quotes. ' + (tongue && tongue !== 'Sanskrit' ? 'Write the WHOLE lesson (every heading, step, key word and question) in ' + tongue + ', in its own real letters. No other language.' : tongue ? 'Explain in simple English, with every Sanskrit word and example in Devanagari letters.' : 'Write the lesson in simple English' + (/[^\u0000-\u024f\u2000-\u206f]/.test(chap) ? ', or in the language of the chapter name if that is not English.' : '. Only if the subject itself is a foreign language, give its words and examples in that language with the English meaning.'));
  const user = 'Exam board / syllabus: ' + (sylb || 'not given') + '\nYear/class: ' + (grd || 'not given') + '\nSubject: ' + subj + '\nChapter: ' + chap;
  return { subj, sylb, grd, chap, key, oldKey, fix, system, user };
};
