// TEMPORARY, test version only (never on the live site): checks every saved question and lesson once. Removed after use.
const crypto = require('crypto'), S = require('./_store.js'), ask = require('./_ask.js');
const { MODEL } = require('./ai.js');
const same = x => String(x || '').toLowerCase().replace(/[\s.,;:!?'"“”‘’।]+/g, '');
const YEAR = 31536000;
const scan = async pat => { let c = '0', out = []; do { const r = await S.cmd('SCAN', c, 'MATCH', pat, 'COUNT', 1000); c = String(r[0]); out = out.concat(r[1]); } while (c !== '0'); return [...new Set(out)]; };
const load = async k => { if (/^sf:qp:/.test(k)) return ((await S.cmd('LRANGE', k, 0, 399)) || []).map(r => { try { return JSON.parse(r); } catch (e) { return null; } }).filter(Boolean); const o = await S.getJSON(k); return (o && o.questions) || []; };
const O = { ms: 40000, max: 9000, plus: true, wait: 1 };
const txt = l => l.map((q, i) => 'Question ' + (i + 1) + ': ' + q.q + '\n' + q.options.map((o, k) => (k + 1) + ') ' + o).join('\n')).join('\n\n');
async function blind(l, think, ctx) {
  const j = await ask(MODEL, (ctx ? 'These come from a school quiz titled: ' + ctx + '\n\n' : '') + txt(l), Object.assign({ think, system: 'You check multiple-choice questions for school students. Work out each answer yourself, carefully. Then give the number of the correct option. Give 0 only when no option is correct, when two options are equally correct, or when the question is really wrong or cannot be answered. Accept usual school-book simplifications. Return ONLY JSON: {"answers":[{"n":1,"correct":2,"why":"short proof"}]}' }, O));
  if (!j || !Array.isArray(j.answers) || j.answers.length < l.length) return null; const m = {}; j.answers.forEach(a => { m[Number(a.n)] = a; }); return l.map((q, i) => m[i + 1] || null);
}
async function set(k) {
  const all = (await load(k)).filter(q => q && q.q && Array.isArray(q.options) && q.options.length > 1), bad = []; let fail = 0; const parts = []; for (let i = 0; i < all.length; i += 9) parts.push(all.slice(i, i + 9));
  const meta = /^sf:qp:/.test(k) ? '' : await S.getJSON(k).then(o => [o && o.title, o && o.topic].filter(Boolean).join(' / ')).catch(() => '');
  await Promise.all(parts.map(async p => {
    const [a, w] = await Promise.all([blind(p, 'low', meta), ask(MODEL, p.map((q, i) => (i + 1) + ') Question: ' + q.q + '\nAnswer: ' + q.options[q.correct] + '\nExplanation shown to the student: ' + (q.why || '-')).join('\n\n'), Object.assign({ think: 'low', system: 'You check the explanations under quiz answers for school students. List only explanations that say something FALSE, contradict the answer, have a wrong calculation, or contain a wrong or meaningless word. A short or simple explanation that is true is fine; "-" is fine. Return ONLY JSON: {"wrong":[{"n":1,"why":"what is false","right":"a corrected one-sentence explanation in the same language"}]}' }, O))]);
    if (!a || !w) { fail += p.length; return; }
    const dis = p.filter((q, i) => !a[i] || Number(a[i].correct) !== Number(q.correct) + 1);
    if (dis.length) { const b = await blind(dis, 'medium', meta); if (!b) fail += dis.length; else dis.forEach((q, i) => { const x = b[i]; if (!x || Number(x.correct) !== Number(q.correct) + 1) bad.push({ k, q: q.q, o: q.options, marked: q.correct, says: x && Number(x.correct) - 1, proof: x && x.why, why: q.why }); }); }
    (w.wrong || []).forEach(x => { const q = p[Number(x.n) - 1]; if (q) bad.push({ k, expl: 1, q: q.q, ans: q.options[q.correct], why: q.why, false: x.why, right: x.right }); });
  }));
  return { n: all.length, fail, bad, meta };
}
async function lesson(k) {
  const raw = await S.cmd('GET', k); if (!raw) return { bad: [] };
  const j = await ask(MODEL, 'Lesson (JSON):\n' + raw, Object.assign({ think: 'medium', system: 'Read this school lesson like a strict subject expert, sentence by sentence (every step, example, key word and quick-check answer; a = option number, starting at 0). List every REAL mistake: a false fact, the wrong technical word, a wrong calculation, a wrong quick-check answer. A simple explanation that is true is not a mistake. Return ONLY JSON: {"mistakes":[{"says":"exact words from the lesson","why":"why it is wrong","right":"the exact replacement words"}]}. Use [] when there is none.' }, O));
  let t = ''; try { const o = JSON.parse(raw); t = o.title || o.name || (o.chapters && o.chapters[0]) || ''; } catch (e) {}
  return { fail: !j, t, bad: ((j && j.mistakes) || []).map(m => Object.assign({ k, t }, m)) };
}
const backup = async k => { const b = 'sf:bak:' + k; if (/^sf:qp:/.test(k)) { if (!(await S.cmd('EXISTS', b))) await S.cmd('COPY', k, b); } else { const v = await S.cmd('GET', k); if (v) await S.cmd('SET', b, v, 'NX'); } await S.cmd('EXPIRE', b, 7776000); };
module.exports = async b => {
  if (process.env.VERCEL_ENV === 'production' || crypto.createHash('sha256').update(String(b.t || '')).digest('hex') !== 'fe5ae7aab1aea7f9c9fd2e33091b62302b686ae2663fa1c406a66f92054e91e7') return { s: 404, error: 'Not found.' };
  if (b.op === 'list') { const o = {}; for (const [n, p] of [['pk', 'sf:pk[12]:*:q[0-9]'], ['cq', 'sf:cq:*:q[0-9]'], ['pool', 'sf:qp:*'], ['lesson', 'sf:lesson:*'], ['kc', 'sf:kc:*'], ['viz', 'sf:lviz2:*'], ['chapters', 'ch2:*'], ['syl', 'sf:syl:*']]) o[n] = (await scan(p)).filter(k => k !== 'sf:lesson:hits'); return o; }
  if (b.op === 'get') return { v: await Promise.all(b.keys.slice(0, 60).map(k => (/^(sf:(pk[12]|cq|qp|lesson|kc|syl|lviz2)|ch2):/.test(k) ? (/^sf:qp:/.test(k) ? load(k) : S.cmd('GET', k)) : null))) };
  if (b.op === 'check') return { r: await Promise.all(b.keys.slice(0, 12).map(k => (/^sf:(lesson|kc|lviz2):/.test(k) ? lesson(k) : /^sf:(pk[12]|cq|qp):/.test(k) ? set(k) : null))) };
  if (b.op === 'fix') { // [{k,q,to:index|null|undefined,why}] or [{k,says,right}] ; every changed item is copied first
    const out = []; for (const f of b.list.slice(0, 40)) {
      if (!/^sf:(pk[12]|cq|qp|lesson|kc):/.test(f.k)) { out.push('no'); continue; } await backup(f.k);
      if (f.says) { const raw = await S.cmd('GET', f.k); const a = JSON.stringify(f.says).slice(1, -1), c = JSON.stringify(f.right).slice(1, -1); if (!raw || raw.split(a).length !== 2) { out.push('found ' + (raw ? raw.split(a).length - 1 : 0)); continue; } const n = raw.replace(a, () => c); JSON.parse(n); await S.cmd('SET', f.k, n, 'EX', YEAR); await S.cmd('SET', 'sf:lfix:' + f.k, String(Date.now()), 'EX', YEAR); out.push('ok'); continue; }
      const edit = x => { if (f.to != null) x.correct = f.to; if (f.why) x.why = f.why; return x; }; let ans = null, ok = 0;
      if (/^sf:qp:/.test(f.k)) for (const r of (await S.cmd('LRANGE', f.k, 0, 399)) || []) { let x; try { x = JSON.parse(r); } catch (e) { continue; } if (x.q !== f.q) continue; await S.cmd('LREM', f.k, 0, r); ok++; if (!f.del) { edit(x); ans = x.options[x.correct]; await S.cmd('RPUSH', f.k, JSON.stringify(x)); } }
      else { const o = await S.getJSON(f.k); const at = o ? o.questions.findIndex(x => x.q === f.q) : -1; if (at >= 0) { ok++; if (f.del) o.questions.splice(at, 1); else { edit(o.questions[at]); ans = o.questions[at].options[o.questions[at].correct]; } if (o.questions.length < 5) await S.cmd('DEL', f.k); else await S.cmd('SET', f.k, JSON.stringify(o), 'EX', YEAR); } }
      if (ok) { const fk = 'sf:qfix:' + f.k.split(':')[2], L = (await S.getJSON(fk).catch(() => null)) || []; L.push({ q: f.q, answer: ans, why: f.del ? '' : f.why || '' }); await S.cmd('SET', fk, JSON.stringify(L.slice(-150)), 'EX', YEAR); }
      out.push(ok ? 'ok' : 'not found');
    } return { out };
  }
  if (b.op === 'judge') { const j = await ask(MODEL, 'Lesson: ' + b.t2 + '\n\n' + b.list.map((m, i) => i + ') Lesson says: "' + m.says + '"\nSuggested: "' + m.right + '"\nReason: ' + m.why).join('\n\n'), Object.assign({ think: 'medium', system: 'A very strict checker listed sentences in a simple school lesson. The lesson is for complete beginners (about class 5 to 12, mostly India), so simple words, "usually" left out, and normal school-book simplifications are FINE and must stay. Pick ONLY the ones where the lesson sentence teaches something false that would make a student give a WRONG answer in a school exam, uses the wrong technical word, has a wrong calculation, a spelling mistake, or a wrong rule AND the suggested words are true, equally simple and fit in the same place. If the school book itself teaches the lesson sentence, do not pick it. Return ONLY JSON: {"real":[numbers]}' }, O)); return { real: j && j.real }; }
  if (b.op === 'plus') { const e = String(b.email || ''); if (!/^lunacheck\d+@studystarx\.test$/.test(e)) return { s: 400 }; const u = await S.getJSON(S.userKey(e)); if (!u) return { s: 404 }; u.plusUntil = Date.now() + 1800000; await S.setJSON(S.userKey(e), u); return { ok: 1 }; }
  return { s: 400 };
};
