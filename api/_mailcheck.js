// Is this an address that can receive mail? Finds typing mistakes (gmial.com), names Gmail does not allow, and websites that do not exist or take no mail.
// Whether one person's mailbox is real can only be proved by an answer from it: a code, or the parent's yes.
const dns = require('dns').promises;
const SITES = ['gmail.com', 'yahoo.com', 'yahoo.co.in', 'yahoo.in', 'hotmail.com', 'outlook.com', 'icloud.com', 'rediffmail.com', 'live.com', 'proton.me', 'protonmail.com', 'aol.com', 'zoho.com', 'zohomail.in', 'ymail.com', 'msn.com', 'me.com', 'googlemail.com', 'mail.com', 'gmx.com', 'hotmail.co.uk', 'yahoo.co.uk', 'outlook.in'];
const near = (a, b) => { // one letter wrong, missing, extra or two swapped
  if (a === b || Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i); return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1) || (x[0] === y[1] && x[1] === y[0] && x.slice(2) === y.slice(2));
};
const late = ms => new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('slow'), { code: 'SLOW' })), ms));
async function takesMail(site) {
  if (SITES.includes(site)) return true;
  const none = e => e && (e.code === 'ENOTFOUND' || e.code === 'ENODATA');
  try { const m = await Promise.race([dns.resolveMx(site), late(2500)]); return m.some(x => x.exchange && x.exchange !== '.'); }
  catch (e) { if (!none(e)) return true; } // our own trouble is never the student's fault
  try { await Promise.race([dns.resolve4(site), late(2500)]); return true; } catch (e) { if (!none(e)) return true; }
  try { return !(await Promise.race([dns.resolveMx('gmail.com'), late(2500)])).length; } catch (e) { return true; } // only sure when the lookup works for a site that certainly exists
}
// '' = fine, otherwise what to tell the person
module.exports = async function mailCheck(email) {
  const [name, site] = String(email).split('@'); if (/^studystarx\.test$/.test(site)) return '';
  if (!SITES.includes(site)) { const s = SITES.find(x => near(site, x)); if (s) return 'Did you mean ' + name + '@' + s + '?'; }
  if (site === 'gmail.com' || site === 'googlemail.com') { const n = name.split('+')[0]; if (!/^[a-z0-9.]+$/.test(n) || /^\.|\.$|\.\./.test(n) || n.replace(/\./g, '').length < 6 || n.replace(/\./g, '').length > 30) return 'That Gmail address can’t be right. Check it again.'; }
  return await takesMail(site) ? '' : 'We can’t find “' + site + '”. Check the part after the @.';
};
