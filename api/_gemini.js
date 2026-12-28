// One gate for every call to Google's AI. It keeps StudyStarX inside Google's limits, so a request that Google
// would refuse waits its turn or goes to another model instead of being sent and failing.
//  - 429 (too many requests): Google's answer says what the limit is. It is remembered, and calls are spaced to stay under it.
//  - 503 (Google is busy): that model is left alone for a few seconds.
//  - 404 (model retired): that model is not asked again for some hours.
const S = require('./_store.js');
const V = 'sf:g1:'; // change this name to forget the learned limits (for example after moving to a bigger Google plan)
const URL_ = m => 'https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent';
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
  else if (status === 503) { // the longer Google stays busy, the longer it is left alone (10 seconds up to 1 minute)
    let n = 1; try { n = Number(await S.cmd('INCR', V + 'busy:' + model)) || 1; await S.cmd('EXPIRE', V + 'busy:' + model, 180); } catch (e) {}
    cool = Math.min(60000, 10000 * n);
  }
  else if (status === 429) {
    const d = (j && j.error && j.error.details) || [];
    const ri = (Array.isArray(d) ? d : []).map(x => x && x.retryDelay).find(Boolean);
    cool = Math.min(65000, Math.max(2000, (parseFloat(ri) || 20) * 1000));
    for (const x of Array.isArray(d) ? d : []) for (const v of (x && x.violations) || []) {
      const id = String(v.quotaId || ''), n = Number(v.quotaValue);
      if (v.quotaValue != null && n === 0) cool = 6 * 3600e3; // not included in this Google plan
      else if (/PerDay/i.test(id)) cool = Math.max(cool, 3600e3); // today's share is used up: look again in an hour
      else if (/Request/i.test(id) && /PerMinute/i.test(id) && n > 0) limit = n;
    }
  } else return;
  if (!S.configured()) return;
  try {
    if (limit) await S.cmd('SET', V + 'lim:' + model, limit, 'EX', 86400);
    await S.cmd('SET', V + 'cool:' + model, status, 'PX', Math.round(cool));
  } catch (e) {}
}
// Same as fetch() for one model. opt.wait: longest wait for a turn. opt.reserve: 0 for Plus; any other number leaves at least a third of each minute's places to Plus.
async function gfetch(model, init, opt) {
  const w = await turn(model, opt && opt.wait, opt && opt.reserve);
  if (w) { const j = { error: { status: 'WAIT_TURN', waitMs: w, message: 'waiting for a free place (' + Math.ceil(w / 1000) + 's)' } }; return { ok: false, status: 429, gated: true, json: async () => j }; }
  const r = await fetch(URL_(model), init);
  if (r.ok) return r;
  const j = await r.json().catch(() => ({}));
  await learn(model, r.status, j);
  return { ok: false, status: r.status, json: async () => j };
}
module.exports = { gfetch, turn };
