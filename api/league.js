// Weekly league with friends. No AI.
//  - Every coin a student earns by studying this week = 1 league point (sent by the app, capped per day).
//  - Friends join each other's league with a 6-letter friend code. Only first names are shown, never emails.
//  - The week runs Monday to Sunday (India time) and starts again from zero every Monday.
const crypto = require('crypto');
const { configured, cmd, getJSON, readSession, send, readBody } = require('./_store');

const DAY_CAP = Number(process.env.LEAGUE_DAY_CAP || 600);
const MAX_FRIENDS = 30;
const ALPH = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ist = () => new Date(Date.now() + 5.5 * 3600e3);
function weekId(offset) {
  const d = ist(); d.setUTCHours(0, 0, 0, 0);
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  d.setUTCDate(d.getUTCDate() - dow + 7 * (offset || 0));
  return d.toISOString().slice(0, 10);
}
function endsAt() { const d = new Date(weekId(1) + 'T00:00:00Z'); return d.getTime() - 5.5 * 3600e3; }
const cleanName = n => String(n || '').replace(/[<>\n\r]/g, '').trim().split(/\s+/)[0].slice(0, 16) || 'Student';
const meKey = e => 'lg:me:' + e, frKey = e => 'lg:fr:' + e, wKey = w => 'lg:w:' + w;

async function me(email, name) {
  let m = await getJSON(meKey(email));
  if (!m || !m.code) {
    let code = '';
    for (let t = 0; t < 8; t++) { code = Array.from(crypto.randomBytes(6), x => ALPH[x % ALPH.length]).join(''); if (await cmd('SET', 'lg:code:' + code, email, 'NX')) break; code = ''; }
    if (!code) throw new Error('no code');
    m = { code, name: cleanName(name) };
    await cmd('SET', meKey(email), JSON.stringify(m));
  } else if (name && cleanName(name) !== m.name) { m.name = cleanName(name); await cmd('SET', meKey(email), JSON.stringify(m)); }
  return m;
}
async function board(email, m) {
  const fr = (await cmd('SMEMBERS', frKey(email))) || [];
  const all = [email].concat(fr.filter(x => x !== email)).slice(0, MAX_FRIENDS + 1);
  const [pts, last, metas] = await Promise.all([cmd('HMGET', wKey(weekId()), ...all), cmd('HMGET', wKey(weekId(-1)), ...all), cmd('MGET', ...all.map(meKey))]);
  const rows = all.map((e, i) => { let mm = {}; try { mm = JSON.parse(metas[i]) || {}; } catch (er) {} return { name: e === email ? m.name : (mm.name || 'Student'), code: e === email ? '' : (mm.code || ''), pts: Number(pts[i]) || 0, last: Number(last[i]) || 0, me: e === email }; });
  rows.sort((a, b) => b.pts - a.pts || (a.me ? -1 : 1));
  const lastWin = rows.slice().sort((a, b) => b.last - a.last)[0];
  return { code: m.code, name: m.name, week: weekId(), endsAt: endsAt(), rows, friends: fr.length, lastWinner: lastWin && lastWin.last > 0 && rows.length > 1 ? { name: lastWin.name, pts: lastWin.last, me: lastWin.me } : null };
}

module.exports = async (req, res) => {
  if (!configured()) return send(res, 503, { error: 'The league is not set up.' });
  if (req.method !== 'POST') return send(res, 405, { error: 'Use POST.' });
  const email = readSession(req);
  if (!email) return send(res, 401, { signin: true, error: 'Sign in to play in the weekly league.' });
  let b; try { b = await readBody(req, 20000); } catch (e) { return send(res, 400, { error: 'Bad request.' }); }
  try {
    // Points are sent in one batch when the app closes (about 2 database actions), to keep the database free.
    if (b.action === 'points') {
      const want = Math.max(0, Math.min(DAY_CAP, Math.floor(Number(b.pts) || 0)));
      if (want) {
        const dk = 'lg:d:' + email + ':' + ist().toISOString().slice(0, 10);
        const used = Number(await cmd('INCRBY', dk, want)) || 0;
        if (used === want) await cmd('EXPIRE', dk, 172800);
        const ok = Math.max(0, Math.min(want, DAY_CAP - (used - want)));
        if (ok) { const tot = Number(await cmd('HINCRBY', wKey(weekId()), email, ok)) || 0; if (tot === ok) await cmd('EXPIRE', wKey(weekId()), 3456000); }
      }
      return send(res, 200, { ok: true });
    }
    // Study room: friends who are in a focus session right now. One key per student, removed by itself when the
    // session ends (so the database is barely used: 1 write when a session starts, 2 reads when the room is opened).
    const fxKey = e => 'lg:fx:' + e;
    if (b.action === 'focus') {
      const mins = Math.max(1, Math.min(600, Math.floor(Number(b.mins) || 0)));
      const subj = String(b.subj || '').replace(/[<>\n\r]/g, '').slice(0, 24);
      await cmd('SET', fxKey(email), JSON.stringify({ until: Date.now() + mins * 60e3, subj }), 'EX', String(mins * 60));
      return send(res, 200, { ok: true });
    }
    if (b.action === 'unfocus') { await cmd('DEL', fxKey(email)); return send(res, 200, { ok: true }); }
    if (b.action === 'room') {
      const fr = ((await cmd('SMEMBERS', frKey(email))) || []).filter(x => x !== email).slice(0, MAX_FRIENDS);
      if (!fr.length) return send(res, 200, { now: [], friends: 0 });
      const vals = await cmd('MGET', ...fr.map(fxKey).concat(fr.map(meKey)));
      const now = [];
      fr.forEach((e, i) => {
        let fx = null, mm = {};
        try { fx = JSON.parse(vals[i]); } catch (er) {}
        try { mm = JSON.parse(vals[fr.length + i]) || {}; } catch (er) {}
        if (fx && fx.until > Date.now()) now.push({ name: mm.name || 'Student', subj: fx.subj || '', until: fx.until });
      });
      return send(res, 200, { now, friends: fr.length });
    }
    const m = await me(email, b.name);
    if (b.action === 'add') {
      const code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      if (code.length !== 6) return send(res, 400, { error: 'A friend code has 6 letters and numbers.' });
      if (code === m.code) return send(res, 400, { error: 'That’s your own code. Share it with a friend instead.' });
      const other = await cmd('GET', 'lg:code:' + code);
      if (!other) return send(res, 404, { error: 'No one has that code. Check it and try again.' });
      const n = Number(await cmd('SCARD', frKey(email))) || 0;
      if (n >= MAX_FRIENDS) return send(res, 400, { error: 'Your league is full (' + MAX_FRIENDS + ' friends).' });
      await cmd('SADD', frKey(email), other); await cmd('SADD', frKey(other), email);
      return send(res, 200, await board(email, m));
    }
    if (b.action === 'remove') {
      const code = String(b.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      const other = code ? await cmd('GET', 'lg:code:' + code) : null;
      if (other) { await cmd('SREM', frKey(email), other); await cmd('SREM', frKey(other), email); }
      return send(res, 200, await board(email, m));
    }
    return send(res, 200, await board(email, m));
  } catch (e) {
    console.error('league error', e.message);
    return send(res, 500, { error: 'The league had a problem. Try again.' });
  }
};
