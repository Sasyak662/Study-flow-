// One gate for every call to Google's AI. It keeps StudyStarX inside Google's limits, so a request that Google
// would refuse waits its turn or goes to another model instead of being sent and failing.
//  - 429 (too many requests): Google's answer says what the limit is. It is remembered, and calls are spaced to stay under it.
//  - 503 (Google is busy) several times in a row: that model is left alone for a few seconds.
//  - 404 (model retired): that model is not asked again for some hours.
const S = require('./_store.js');
const luna = require('./_luna.js');
const V = 'sf:g2:'; // change this name to forget the learned limits (for example after moving to a bigger Google plan)
const URL_ = m => 'https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent';
const SSE = m => URL_(m).replace(':generateContent', ':streamGenerateContent?alt=sse');
const sleep = ms => new Promise(r => setTimeout(r, ms));
// Returns 0 when the call may go now (and counts it), or how many milliseconds to wait.
const GATE = `local c=redis.call('PTTL',KEYS[1]) if c>0 then return c end
local l=tonumber(redis.call('GET',KEYS[2]) or '0') if l<=0 then return 0 end
local r=tonumber(ARGV[3]) if r>0 then r=math.max(r,math.floor(l/3)) end -- a third of every minute is only for Plus
l=math.max(1,l-r) local now=tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE',KEYS[3],0,now-61000)
if redis.call('ZCARD',KEYS[3])<l then redis.call('ZADD',KEYS[3],now,ARGV[2]) redis.call('PEXPIRE',KEYS[3],62000) return 0 end
local n=redis.call('ZCARD',KEYS[3]) local o=redis.call('ZRANGE',KEYS[3],n-l,n-l,'WITHSCORES')
return math.max(200,tonumber(o[2])+61000-now)`;
async function slot(model, reserve) {
  if (!S.configured()) return 0;
  const now = Date.now();
  try { return Number(await S.cmd('EVAL', GATE, 3, V + 'cool:' + model, V + 'lim:' + model, V + 'win:' + model, now, now + '-' + Math.random().toString(36).slice(2, 9), reserve || 0)) || 0; }
  catch (e) { return 0; } // the gate must never be the reason an answer fails
}
// Waits up to maxMs for a turn. 0 = go now, otherwise how long is still left to wait.
async function turn(model, maxMs, reserve) {
  const end = Date.now() + (maxMs || 0);
  for (;;) {
    const w = await slot(model, reserve); if (!w) return 0;
    if (Date.now() + w > end) return w;
    await sleep(w + Math.random() * 400);
  }
}
async function learn(model, status, j) {
  let cool = 0, limit = 0;
  if (status === 404) cool = 6 * 3600e3;
  else if (status === 503) {
    // One "busy" answer now and then is normal: this question just goes to the other model. Only when three come in a row
    // (no good answer in between) is the model left alone, 5 seconds at first and up to 1 minute.
    let n = 1; try { n = Number(await S.cmd('INCR', V + 'busy:' + model)) || 1; await S.cmd('EXPIRE', V + 'busy:' + model, 90); } catch (e) {}
    if (n < 3) return;
    cool = Math.min(60000, 5000 * (n - 2));
  }
  else if (status === 429) {
    const d = (j && j.error && j.error.details) || [];
    const ri = (Array.isArray(d) ? d : []).map(x => x && x.retryDelay).find(Boolean);
    cool = Math.min(65000, Math.max(2000, (parseFloat(ri) || 20) * 1000));
    for (const x of Array.isArray(d) ? d : []) for (const v of (x && x.violations) || []) {
      const id = String(v.quotaId || ''), n = Number(v.quotaValue);
      if (v.quotaValue != null && n === 0) cool = 3600e3; // not included in this Google plan
      else if (/PerDay/i.test(id)) cool = Math.max(cool, 3600e3); // today's share is used up: look again in an hour
      else if (/Request/i.test(id) && /PerMinute/i.test(id) && n > 0) limit = n;
    }
  } else return;
  if (!S.configured()) return;
  try {
    if (limit) await S.cmd('SET', V + 'lim:' + model, limit, 'EX', 3600); // forgotten after an hour, so a bigger Google plan is used by itself soon after it starts
    await S.cmd('SET', V + 'cool:' + model, status, 'PX', Math.round(cool));
  } catch (e) {}
}
const noSearch = init => { const b = JSON.parse(init.body); b.tools = (b.tools || []).filter(t => !t.google_search); if (!b.tools.length) delete b.tools; return Object.assign({}, init, { body: JSON.stringify(b) }); };
// Same as fetch() for one model. opt.wait: longest wait for a turn. opt.reserve: 0 for Plus; any other number leaves at least a third of each minute's places to Plus.
async function gfetch(model, init, opt) {
  // Luna answers everything. Google's AI is only the backup until Luna is paid for and tested, then it is removed.
  if (!/tts/.test(model) && await luna.ready()) {
    if (opt && opt.go) opt.go();
    const a = await luna.ask(init, !!(opt && opt.sse)); if (a) return a;
  }
  const w = await turn(model, opt && opt.wait, opt && opt.reserve);
  if (w) { const j = { error: { status: 'WAIT_TURN', waitMs: w, message: 'waiting for a free place (' + Math.ceil(w / 1000) + 's)' } }; return { ok: false, status: 429, gated: true, json: async () => j }; }
  if (opt && opt.go) opt.go(); // the wait is over, the question is sent now
  // Google Search has its own small allowance. When that is used up, the same question is asked without the search,
  // and the model itself is NOT marked as busy (that used to slow everybody down).
  const url = opt && opt.sse ? SSE(model) : URL_(model), plain = /"google_search"/.test(String(init.body)) ? noSearch(init) : null;
  let off = false; if (plain && S.configured()) try { off = !!(await S.cmd('GET', V + 'nosearch')); } catch (e) {}
  let r = await fetch(url, off ? plain : init);
  if (plain && !off && r.status === 429) {
    if (S.configured()) await S.cmd('SET', V + 'nosearch', '1', 'EX', 1800).catch(() => {});
    r = await fetch(url, plain);
  }
  if (r.ok) { if (S.configured()) S.cmd('DEL', V + 'busy:' + model).catch(() => {}); return r; }
  const j = await r.json().catch(() => ({}));
  await learn(model, r.status, j);
  return { ok: false, status: r.status, json: async () => j };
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
module.exports = { gfetch, turn, readSse };
