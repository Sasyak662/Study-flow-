// Plus offers through the year (India time). To change a price or a date, edit only this list.
// Rule: Plus never works out below ₹250 a month, on any plan. floor() makes sure of it, even if a number here is wrong.
const FLOOR = 250;
const MONTHS = { monthly: 1, quarterly: 3, annual: 12 };
const floor = p => { const o = {}; for (const k in MONTHS) o[k] = Math.max(FLOOR * MONTHS[k], Math.round(+p[k] || 0)); return o; };
const t = (d, end) => Date.parse(d + (end ? 'T23:59:59+05:30' : 'T00:00:00+05:30'));
//   key, icon, name, first day, last day, monthly, 3 months, yearly
const LIST = [
  ['newyear27', '🎆', 'New Year offer', '2026-12-31', '2027-01-03', 299, 829, 3299],
  ['republic27', '🇮🇳', 'Republic Day offer', '2027-01-24', '2027-01-26', 309, 849, 3399],
  ['exams27', '📝', 'Exam season offer', '2027-02-10', '2027-02-14', 299, 799, 3399],
  ['holi27', '🎨', 'Holi offer', '2027-03-20', '2027-03-23', 319, 849, 3499],
  ['newclass27', '🎒', 'New school year offer', '2027-04-01', '2027-04-05', 309, 849, 3199],
  ['school27', '📚', 'Back to school offer', '2027-06-12', '2027-06-15', 309, 829, 3299],
  ['independence27', '🇮🇳', 'Independence Day offer', '2027-08-13', '2027-08-15', 299, 829, 3299],
  ['teachers27', '🍎', 'Teachers’ Day offer', '2027-09-03', '2027-09-05', 319, 859, 3499],
  ['diwali27', '🪔', 'Diwali offer', '2027-10-27', '2027-10-31', 289, 799, 3199],
  ['children27', '🎈', 'Children’s Day offer', '2027-11-13', '2027-11-14', 299, 829, 3399],
  ['christmas27', '🎄', 'Christmas offer', '2027-12-21', '2027-12-25', 289, 799, 3199]
].map(([key, icon, name, a, b, monthly, quarterly, annual]) => ({ key, icon, name, startsAt: t(a), endsAt: t(b, true), prices: floor({ monthly, quarterly, annual }) }));
const current = (now = Date.now()) => LIST.find(e => now >= e.startsAt && now < e.endsAt) || null;
const coming = (now = Date.now()) => LIST.find(e => e.startsAt > now && e.startsAt - now < 14 * 864e5) || null;
module.exports = { FLOOR, MONTHS, floor, LIST, current, coming };
