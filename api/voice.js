// StudyStarX read-aloud voice: Supertonic 3 (Supertone, OpenRAIL-M) run here with sherpa-onnx (Apache-2.0).
// GET /api/voice?v=girl|boy&t=<text>  ->  audio/wav. Same text = same audio, so the CDN caches it.
const path = require('path');
let tts = null;
function engine() {
  if (tts) return tts;
  const sherpa = require('sherpa-onnx-node');
  const M = path.join(__dirname, '_voice') + '/';
  tts = new sherpa.OfflineTts({
    model: { supertonic: { durationPredictor: M + 'duration_predictor.onnx', textEncoder: M + 'text_encoder.onnx', vectorEstimator: M + 'vector_estimator.onnx', vocoder: M + 'vocoder.onnx', ttsJson: M + 'tts.json', unicodeIndexer: M + 'unicode_indexer.bin', voiceStyle: M + 'voice.bin' }, numThreads: Number(process.env.VOICE_THREADS || 1), debug: false, provider: 'cpu' },
    maxNumSentences: 1,
  });
  return tts;
}
// Making speech costs computer time, so there is a limit. Speech that was already made comes from the cache and never gets here.
const S = require('./_store.js');
const hits = new Map();
async function tooMany(req) {
  if (String(req.headers['sec-fetch-site'] || '') === 'cross-site') return true; // another website is using it
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'x', now = Date.now();
  const a = (hits.get(ip) || []).filter(t => now - t < 60000); a.push(now); if (hits.size > 5000) hits.clear(); hits.set(ip, a);
  if (a.length > 90) return true;
  try {
    if (!S.configured()) return false;
    const k = 'sf:voice:' + S.today() + ':', one = Number(await S.cmd('INCR', k + ip)) || 0; if (one === 1) await S.cmd('EXPIRE', k + ip, 90000);
    if (one > 1500) return true;
    const sum = Number(await S.cmd('INCR', k + 'all')) || 0; if (sum === 1) await S.cmd('EXPIRE', k + 'all', 90000);
    return sum > 20000;
  } catch (e) { return false; }
}
let lame = null;
async function mp3(samples, rate) {
  if (!lame) lame = await import('@breezystack/lamejs');
  const n = Math.floor(samples.length / 2), pcm = new Int16Array(n);
  for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, (samples[2 * i] + samples[2 * i + 1]) / 2)); pcm[i] = v < 0 ? v * 32768 : v * 32767; }
  const enc = new lame.Mp3Encoder(1, rate / 2, 56), out = [];
  for (let i = 0; i < n; i += 1152) { const m = enc.encodeBuffer(pcm.subarray(i, i + 1152)); if (m.length) out.push(Buffer.from(m)); }
  out.push(Buffer.from(enc.flush()));
  return Buffer.concat(out);
}
function wav(samples, rate) {
  // 44.1 kHz -> 22.05 kHz (average pairs) to halve the download; speech stays clear
  const n = Math.floor(samples.length / 2), b = Buffer.alloc(44 + n * 2), r = rate / 2;
  b.write('RIFF', 0); b.writeUInt32LE(36 + n * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(r, 24); b.writeUInt32LE(r * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, (samples[2 * i] + samples[2 * i + 1]) / 2)); b.writeInt16LE(v < 0 ? v * 32768 : v * 32767, 44 + i * 2); }
  return b;
}
module.exports = async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x');
    let text = String(u.searchParams.get('t') || '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 420);
    const sid = u.searchParams.get('v') === 'boy' ? 6 : 1;
    if (!text) { res.statusCode = 400; res.setHeader('Content-Type', 'application/json'); return res.end('{"error":"no text"}'); }
    if (await tooMany(req)) { res.statusCode = 429; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); return res.end('{"error":"The voice is resting. Your device’s own voice will read instead."}'); }
    const a = engine().generate({ text, sid, speed: 1, generationConfig: { sid, speed: 1, numSteps: Math.max(3, Math.min(8, Number(u.searchParams.get('s')) || 8)), extra: { lang: 'en' } } });
    let out, type = 'audio/mpeg';
    try { out = await mp3(a.samples, a.sampleRate); } catch (e) { out = wav(a.samples, a.sampleRate); type = 'audio/wav'; }
    res.statusCode = 200;
    res.setHeader('Content-Type', type);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.end(out);
  } catch (e) {
    res.statusCode = 500; res.setHeader('Content-Type', 'application/json'); res.end(JSON.stringify({ error: 'voice failed' }));
  }
};
