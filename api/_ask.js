// One small question to Google's AI that must come back as JSON. Counted in the monthly spend for free AI. Returns null when it fails (o.fail says why).
const S = require('./_store.js');
const { gfetch } = require('./_gemini.js');
const { paiseOf, spent } = require('./_spend.js');
module.exports = async function ask(model, text, o) {
  o = o || {}; const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), o.ms || 25000);
  try {
    const r = await gfetch(model, { method: 'POST', signal: ctl.signal, headers: { 'Content-Type': 'application/json', 'x-goog-api-key': (process.env.GEMINI_API_KEY || '').trim() },
      body: JSON.stringify(Object.assign({ contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { temperature: 0.2, maxOutputTokens: o.max || 4000, thinkingConfig: { thinkingLevel: o.think || 'low' } } }, o.system ? { systemInstruction: { parts: [{ text: o.system }] } } : {})) }, { wait: o.wait || 6000, reserve: o.reserve || 2 });
    const j = await r.json().catch(() => ({})), um = j.usageMetadata;
    if (um) { const n = paiseOf(j.modelVersion || model, um); if (!o.plus) await S.cmd('INCRBY', 'sf:spend:free:' + new Date(Date.now() + 19800000).toISOString().slice(0, 7), n).catch(() => {}); await spent(n); }
    if (!r.ok) { o.fail = r.gated ? 'no place' : 'HTTP ' + r.status; return null; }
    const out = (((j.candidates || [])[0] || {}).content || {}).parts || [];
    const s = out.filter(x => !x.thought).map(x => x.text || '').join('');
    if (o.raw) return s;
    const a = s.indexOf('{'), b = s.lastIndexOf('}'), c = s.slice(a, b + 1);
    try { return JSON.parse(c); } catch (e) { return JSON.parse(c.replace(/\\(?!["\\/bfnrtu])/g, '\\\\').replace(/,\s*([}\]])/g, '$1')); }
  } catch (e) { o.fail = e.name === 'AbortError' ? 'too slow' : 'unreadable'; return null; } finally { clearTimeout(t); }
};
