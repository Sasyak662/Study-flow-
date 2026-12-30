// Every question to the AI goes through here. The AI is GPT-6 Luna (see _luna.js).
const luna = require('./_luna.js');
// Same answer shape as fetch(). It never throws for a refused question, only when the caller stopped waiting.
async function callAI(init, opt) {
  if (opt && opt.go) opt.go();
  return luna.ask(init, !!(opt && opt.sse));
}
// Reads an answer that arrives in pieces and joins it into the same shape as a normal answer. onText gets each new piece.
async function readSse(r, onText) {
  const out = { candidates: [{ content: { parts: [] } }] }, c0 = out.candidates[0], dec = new TextDecoder(); let buf = '';
  const line = l => {
    if (!l.startsWith('data:')) return; let j; try { j = JSON.parse(l.slice(5)); } catch (e) { return; }
    if (j.error) { const e = new Error(j.error.message || 'stream error'); e.status = j.error.code; throw e; }
    if (j.usageMetadata) out.usageMetadata = j.usageMetadata;
    if (j.modelVersion) out.modelVersion = j.modelVersion;
    if (j.promptFeedback) out.promptFeedback = j.promptFeedback;
    const c = j.candidates && j.candidates[0]; if (!c) return;
    if (c.finishReason) c0.finishReason = c.finishReason;
    if (c.groundingMetadata) c0.groundingMetadata = c.groundingMetadata;
    for (const p of (c.content && c.content.parts) || []) { c0.content.parts.push(p); if (typeof p.text === 'string' && p.text && !p.thought) onText(p.text); }
  };
  for await (const ch of r.body) { buf += dec.decode(ch, { stream: true }); let i; while ((i = buf.indexOf('\n')) >= 0) { line(buf.slice(0, i).trim()); buf = buf.slice(i + 1); } }
  line(buf.trim());
  return out;
}
module.exports = { callAI, readSse, MODEL: luna.MODEL };
