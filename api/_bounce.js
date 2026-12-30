// Does this mailbox exist? When we email an address that is not real, Gmail sends us a "not found" message within seconds.
// This reads only those messages (from mailer-daemon) in our own sending mailbox, and remembers the addresses for a day.
const tls = require('tls'), crypto = require('crypto'), S = require('./_store.js');
const KEY = e => 'sf:nomail:' + crypto.createHash('sha1').update(String(e).trim().toLowerCase()).digest('hex'), LAST = 'sf:bounceuid', DAY = 86400;
const user = () => String(process.env.GMAIL_USER || '').trim(), pass = () => String(process.env.GMAIL_APP_PASSWORD || '').replace(/\s+/g, '');
const B = module.exports = {
  on: () => !!(user() && pass()) && !(process.env.RESEND_API_KEY && process.env.RESET_FROM),
  connect: () => tls.connect({ host: 'imap.gmail.com', port: 993, servername: 'imap.gmail.com' }),
  // addresses that do not exist, out of one "not delivered" message. A full mailbox or a slow server is not the same as a wrong address.
  failed(raw) {
    const out = [];
    for (const part of String(raw).split(/^Final-Recipient:/im).slice(1)) {
      const to = (/^\s*rfc822;\s*<?([^\s<>]+@[^\s<>]+?)>?\s*$/im.exec(part) || [])[1], act = (/^Action:\s*(\w+)/im.exec(part) || [])[1], st = (/^Status:\s*([\d.]+)/im.exec(part) || [])[1] || '';
      if (to && /^failed$/i.test(act || '') && /^5\.(1\.\d+|2\.1|4\.[14])$/.test(st)) out.push(to.toLowerCase());
    }
    return out;
  },
  async dead(email) { return !!(await S.cmd('GET', KEY(email))); },
  async open() {
    const sock = B.connect(); let buf = '', wake = null, err = null; sock.setEncoding('latin1');
    sock.on('data', d => { buf += d; if (wake) wake(); }); sock.on('error', e => { err = e; if (wake) wake(); }); sock.on('close', () => { err = err || new Error('closed'); if (wake) wake(); });
    const until = async re => { const end = Date.now() + 6000; for (;;) { const m = re.exec(buf); if (m) { const t = buf.slice(0, m.index); buf = buf.slice(m.index + m[0].length); return [t, m]; } if (err) throw err; const left = end - Date.now(); if (left <= 0) throw new Error('imap slow'); await new Promise(r => { const t = setTimeout(r, left); wake = () => { clearTimeout(t); r(); }; }); wake = null; } };
    const cmd = async line => { const tag = 'T' + crypto.randomBytes(6).toString('hex'); sock.write(tag + ' ' + line + '\r\n'); const [t, m] = await until(new RegExp('^' + tag + ' (OK|NO|BAD)[^\\r\\n]*\\r\\n', 'm')); if (m[1] !== 'OK') throw new Error('imap ' + line.split(' ')[0] + ' ' + m[1]); return t; };
    try { await until(/^\* OK[^\r\n]*\r\n/m); await cmd('LOGIN "' + user() + '" "' + pass() + '"'); await cmd('EXAMINE INBOX'); } catch (e) { sock.destroy(); throw e; } // EXAMINE = look only, nothing is changed or marked as read
    return { cmd, end: () => { try { sock.end('Z LOGOUT\r\n'); } catch (e) {} setTimeout(() => sock.destroy(), 500).unref(); } };
  },
  // reads the new "not delivered" messages and remembers their addresses
  async sweep(box) {
    const last = Number(await S.cmd('GET', LAST)) || 0, d = new Date(Date.now() - DAY * 1000), since = d.getUTCDate() + '-' + ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()] + '-' + d.getUTCFullYear();
    await box.cmd('NOOP');
    const ids = ((/^\* SEARCH([\d ]*)/m.exec(await box.cmd('UID SEARCH FROM "mailer-daemon" SINCE ' + since)) || [])[1] || '').trim().split(/\s+/).map(Number).filter(n => n > last).sort((a, b) => a - b).slice(-25);
    if (!ids.length) return;
    for (const to of B.failed(await box.cmd('UID FETCH ' + ids.join(',') + ' (BODY.PEEK[]<0.90000>)'))) await S.cmd('SET', KEY(to), '1', 'EX', DAY);
    await S.cmd('SET', LAST, String(ids[ids.length - 1]), 'EX', DAY * 30);
  },
  // right after sending: true = that address does not exist. Any trouble of our own counts as "fine".
  async gone(email, ms = 9000) {
    if (!B.on()) return false; const t0 = Date.now(); let box = null;
    try {
      box = await B.open();
      while (Date.now() - t0 < ms) { await B.sweep(box); if (await B.dead(email)) { console.log('no such mailbox, known after', Date.now() - t0, 'ms'); return true; } await new Promise(r => setTimeout(r, 600)); }
    } catch (e) { console.error('bounce check', e && e.message); } finally { if (box) box.end(); }
    return false;
  },
  // later, while a student waits for the parent: at most one look a minute for everybody together
  async late(email) {
    if (!B.on()) return false;
    try { if (await S.cmd('SET', 'sf:bouncelook', '1', 'NX', 'EX', 60)) { const box = await B.open(); try { await B.sweep(box); } finally { box.end(); } } return await B.dead(email); } catch (e) { console.error('bounce check', e && e.message); return false; }
  }
};
