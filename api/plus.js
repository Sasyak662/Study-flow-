// StudyStarX Plus: Razorpay payment, verified on the server, stored on the account.
// POST /api/plus (Bearer token)
//   {action:'start', plan:'monthly'|'quarterly'|'annual'} -> {url}  (Razorpay payment link)
//   {action:'verify', plink}                    -> {plan, plusUntil, ...}
//   {action:'offer'}                            -> {offer, prices, regular, fresh, canPlay}
//   {action:'claim', pct:300|500|800}           -> stores the welcome-game result (rupees off yearly) once per account
//   {action:'focusreward'}                      -> Focus Lock reward: the first month for ₹250 for 24 hours, once per account
// Welcome offer: the Find the Star game result (₹300/₹500/₹800 off the regular yearly price) lasts 48 hours
// from the moment it is claimed. After that the regular price applies. The price is decided here, never by the app.
// Needs RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and the Redis/KV env vars.
const S = require('./_store.js');
const P = require('./_pay.js');
const E = require('./_offers.js'); // offers through the year, and the ₹250-a-month floor
const PLANS = {
  monthly: { amount: Number(process.env.PLUS_MONTHLY_INR || 249), days: 31, label: 'StudyStarX Plus (1 month)' },
  quarterly: { amount: Number(process.env.PLUS_QUARTERLY_INR || 649), days: 93, label: 'StudyStarX Plus (3 months)' },
  annual: { amount: Number(process.env.PLUS_ANNUAL_INR_V2 || 2999), days: 366, label: 'StudyStarX Plus Yearly (1 year, 10,950 AI credits)' },
  credits500: { amount: Number(process.env.CREDITS500_INR || 199), credits: 500, label: 'StudyStarX AI credits (500 questions)' },
  credits1500: { amount: Number(process.env.CREDITS1500_INR || 499), credits: 1500, label: 'StudyStarX AI credits (1,500 questions)' }
};

// Regular prices (charged once the 48-hour welcome offer has ended, or if it was never claimed).
const REG_OLD = {
  monthly: Number(process.env.PLUS_MONTHLY_REG_INR || 329),
  quarterly: Number(process.env.PLUS_QUARTERLY_REG_INR || 849),
  annual: Number(process.env.PLUS_ANNUAL_REG_INR || 3799)
};
// Christmas offer: lower prices until the end of 14 January 2027 (India time), 20 days longer than first planned.
// After that the new regular prices apply. No plan works out below ₹250 a month (E.floor).
// Cards won before the offer was made longer keep the price and the end date the student was shown.
const LONGER_AT = Date.parse('2026-12-25T13:55:00+05:30');
const FIRST_END = Date.parse('2026-12-25T23:59:59+05:30');
const SALE = {
  name: 'Christmas offer',
  endsAt: Date.parse(process.env.SALE_ENDS || '2027-01-14T23:59:59+05:30'),
  prices: E.floor({ monthly: 250, quarterly: 750, annual: 3000 }) // what the star card gives
};
const REG_NEW = {
  monthly: Number(process.env.PLUS_MONTHLY_REG2_INR || 350),
  quarterly: Number(process.env.PLUS_QUARTERLY_REG2_INR || 899),
  annual: Number(process.env.PLUS_ANNUAL_REG2_INR || 3999)
};
const saleOn = () => Date.now() < SALE.endsAt;
// The regular price: today's prices while the Christmas offer runs, the new prices once it ends.
const REG = new Proxy({}, { get: (t, k) => (saleOn() ? REG_OLD : REG_NEW)[k], ownKeys: () => Object.keys(REG_OLD), getOwnPropertyDescriptor: () => ({ enumerable: true, configurable: true }) });
const regNow = () => Object.assign({}, saleOn() ? REG_OLD : REG_NEW);
// Welcome-offer prices by card won (the card shows the rupees off the yearly price; the
// 3-month and monthly plans get the same share off). Regular is never more than ₹800 above these.
const OFFER = {
  800: E.floor({ monthly: 265, quarterly: 799, annual: 3199 }), // 24% off a month
  500: E.floor({ monthly: 297, quarterly: 819, annual: 3399 }), // 15%
  300: E.floor({ monthly: 315, quarterly: 849, annual: 3599 })  // 10%
};
// Christmas: the game decides the price. The star card gets the Christmas price (the best one);
// the other cards get a smaller discount; anyone who has not played pays the normal price.
const SALE_FIRST = { 800: { monthly: 250, quarterly: 649, annual: 2899 }, 500: { monthly: 309, quarterly: 729, annual: 3199 }, 300: { monthly: 319, quarterly: 779, annual: 3499 } };
const SALE_NEXT = { 800: SALE.prices, 500: E.floor({ monthly: 279, quarterly: 765, annual: 3199 }), 300: E.floor({ monthly: 296, quarterly: 779, annual: 3399 }) }; // 24%, 15% and 10% off a month
const firstEnd = o => (o && +o.at < LONGER_AT ? Math.max(FIRST_END, +o.at + 48 * 3600e3) : 0);
const firstOn = u => Date.now() < firstEnd(u && u.offer);
const offerSale = u => (firstOn(u) ? SALE_FIRST : SALE_NEXT);
// A card won during Christmas keeps its Christmas price for its full 48 hours, even just after the offer ends.
const tiersNow = u => (saleOn() || (u && u.offer && +u.offer.at < SALE.endsAt) ? offerSale(u) : OFFER);
const OLD = { 60: 800, 50: 500, 40: 300 }; // results saved by v58 (percent cards)
const OFFER_MS = 48 * 3600e3;
function offerOf(u) {
  const o = u && u.offer;
  const pct = o && (OFFER[o.pct] ? o.pct : OLD[o.pct]);
  if (!pct) return null;
  // during Christmas a won card lasts until the offer ends, then the normal 48 hours apply
  const endsAt = Date.now() < firstEnd(o) ? firstEnd(o) : saleOn() ? Math.max(SALE.endsAt, (+o.at || 0) + OFFER_MS) : (+o.at || 0) + OFFER_MS;
  return { pct, endsAt, active: Date.now() < endsAt, xmas: saleOn() };
}
// Focus Lock welcome reward (after a student's first 45-minute focus): the lowest price we ever charge on one month, for 24 hours.
const FOCUS_MS = 24 * 3600e3;
function focusOf(u) {
  const f = u && u.focusOffer;
  if (!f || !f.at) return null;
  const endsAt = +f.at + FOCUS_MS;
  return { endsAt, active: Date.now() < endsAt && !f.used, price: E.FLOOR, regular: REG.monthly };
}
// The offer that everyone gets right now (Christmas 2026 is won in the game, so it is not in here).
// New Year runs on its own days inside the longer Christmas offer.
const eventNow = () => E.current();
// Offers never add up: the student simply pays the lowest price that is open to them.
function best(u, plan) {
  const list = [{ from: 'regular', price: REG[plan] }];
  const e = eventNow(), o = offerOf(u), f = plan === 'monthly' ? focusOf(u) : null;
  if (e) list.push({ from: 'event', price: e.prices[plan], endsAt: e.endsAt });
  if (o && o.active) list.push({ from: 'welcome', price: tiersNow(u)[o.pct][plan], endsAt: o.endsAt });
  if (f && f.active) list.push({ from: 'focus', price: f.price, endsAt: f.endsAt });
  return list.reduce((a, b) => (b.price < a.price || (b.price === a.price && (b.endsAt || 0) > (a.endsAt || Infinity)) ? b : a));
}
function priceOf(u, plan) {
  if (!REG[plan]) return PLANS[plan] ? PLANS[plan].amount : 0;
  return best(u, plan).price;
}
const PK = ['monthly', 'quarterly', 'annual'];
const each = fn => PK.reduce((o, k) => (o[k] = fn(k), o), {});
// What the app shows about the offer running now. auto: everyone gets it, no game needed.
function saleInfo() {
  const e = eventNow(), after = Object.assign({}, saleOn() && !e ? REG_NEW : regNow());
  if (e) return { name: e.name, icon: e.icon, auto: true, endsAt: e.endsAt, best: e.prices, after };
  return saleOn() ? { name: SALE.name, icon: '🎄', auto: false, endsAt: SALE.endsAt, best: Object.assign({}, SALE.prices), after } : null;
}
// The next offer (within 14 days), so the app can set its "starts today" reminder. Not shown on the page.
function comingInfo() { const c = E.coming(); return c ? { name: c.name, icon: c.icon, startsAt: c.startsAt, endsAt: c.endsAt, prices: c.prices, regular: Object.assign({}, REG_NEW) } : null; }
function offerInfo(u) {
  return {
    offer: offerOf(u),
    prices: each(k => priceOf(u, k)),
    why: each(k => { const b = best(u, k); return { from: b.from, endsAt: b.endsAt || null }; }),
    regular: regNow(),
    sale: saleInfo(), coming: comingInfo(), floor: E.FLOOR,
    tiers: tiersNow(u),
    focus: focusOf(u),
    canFocusReward: !u.focusOffer,
    fresh: Date.now() - (+u.created || 0) < 3 * 864e5,
    canPlay: !u.offer
  };
}

const PEND_MS = 3 * 864e5;
const authHeader = () => 'Basic ' + Buffer.from(process.env.RAZORPAY_KEY_ID + ':' + process.env.RAZORPAY_KEY_SECRET).toString('base64');
// Razorpay test keys accept made-up cards, so with them only the owner can use the payment page.
const testOnly = id => /^rzp_test_/.test(String(id || ''));
// Checks one payment link with Razorpay and gives what was paid for, once only. u is updated in place.
async function settle(email, u, plink) {
  const key = S.userKey(email);
  const r = await P.lookup(plink), j = r.j;
  if (!r.ok) return { code: 403, error: 'We could not confirm this payment.' };
  const plan = PLANS[j.notes && j.notes.plus];
  if (!plan || String(j.notes.email || '') !== email) return { code: 403, error: 'This payment is not for StudyStarX Plus on this account.' };
  const due = Number(j.notes.amt) || plan.amount; // amt is set by this server when the link is made
  if (j.status !== 'paid' || Number(j.amount_paid || 0) < due * 100) return { code: 402, error: 'The payment is not complete yet.', dead: j.status === 'cancelled' || j.status === 'expired' };
  const mark = 'sf:plusused:' + plink, first = await S.cmd('SET', mark, email, 'NX');
  // the newest saved copy: the same payment can be checked from two places at once
  const fresh = await S.getJSON(key); if (fresh) { for (const k of Object.keys(u)) delete u[k]; Object.assign(u, fresh); }
  if (first) {
    try {
      if (plan.credits) await S.cmd('INCRBY', S.creditKey(email), plan.credits);
      else u.plusUntil = Math.max(Date.now(), u.plusUntil || 0) + plan.days * 864e5;
      u.plusHistory = (u.plusHistory || []).concat({ plink, plan: j.notes.plus, at: Date.now() }).slice(-24);
      u.pend = (u.pend || []).filter(p => p && p.id !== plink);
      if (!u.pend.length) delete u.pend;
      // the half-price first month can only be used once
      if (j.notes.plus === 'monthly' && u.focusOffer && !u.focusOffer.used && Number(j.notes.amt) <= E.FLOOR) u.focusOffer.used = Date.now();
      await S.setJSON(key, u);
    } catch (e) { if (!plan.credits) await S.cmd('DEL', mark).catch(() => {}); throw e; } // not saved: let the next try give it
    await S.grantYear(u, email);
  }
  return { plan, first, bought: j.notes.plus };
}
// Called when the app opens: someone who paid and closed the page still gets their Plus.
async function settlePending(email, u) {
  const id = process.env.RAZORPAY_KEY_ID, list = ((u && u.pend) || []).filter(p => p && p.id);
  if (!list.length || !id || !process.env.RAZORPAY_KEY_SECRET || (testOnly(id) && !S.isLifetime(email))) return;
  if (!(await S.cmd('SET', 'sf:pendchk:' + email, '1', 'NX', 'EX', 20))) return;
  const gone = [];
  for (const p of list) {
    if (Date.now() - p.at > PEND_MS) { gone.push(p.id); continue; }
    try { const g = await settle(email, u, p.id); if (!g.error || g.dead) gone.push(p.id); } catch (e) { console.error('pending payment', e && e.message); }
  }
  if ((u.pend || []).some(p => gone.includes(p.id))) {
    const fresh = await S.getJSON(S.userKey(email)); if (!fresh) return;
    fresh.pend = (fresh.pend || []).filter(p => !gone.includes(p.id)); if (!fresh.pend.length) delete fresh.pend;
    await S.setJSON(S.userKey(email), fresh); Object.assign(u, fresh);
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return S.send(res, 405, { error: 'Method not allowed.' }); }
  let body;
  try { body = await S.readBody(req, 20000); } catch (e) { return S.send(res, 400, { error: 'Invalid request.' }); }
  // Public: the prices anyone sees (no account needed), including the Christmas offer and its end time.
  if (body && body.action === 'sale') { const sl = saleInfo(); return S.send(res, 200, { regular: regNow(), prices: sl && sl.auto ? sl.best : regNow(), best: sl ? sl.best : null, sale: sl, coming: comingInfo(), tiers: tiersNow(), floor: E.FLOOR }); }
  // Public: can Razorpay be used right now? Only yes or no, and asked at most once in 5 minutes.
  if (body && body.action === 'payready') {
    try {
      const k = 'sf:payready', old = await S.cmd('GET', k); if (old) return S.send(res, 200, { ready: old });
      let v = 'no-keys';
      if (process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) {
        const r = await fetch('https://api.razorpay.com/v1/payment_links?count=1', { headers: { Authorization: authHeader() }, signal: AbortSignal.timeout(8000) });
        v = !r.ok ? 'refused-' + r.status : testOnly(process.env.RAZORPAY_KEY_ID) ? 'test' : 'live';
      }
      await S.cmd('SET', k, v, 'EX', 300);
      return S.send(res, 200, { ready: v });
    } catch (e) { return S.send(res, 200, { ready: 'no-answer' }); }
  }
  const id = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  if (!S.configured()) return S.send(res, 503, { error: 'Accounts are not switched on for this website yet, so Plus cannot be bought.' });
  const email = S.readSession(req);
  if (!email) return S.send(res, 401, { error: 'Log in first so Plus can be added to your account.', signedOut: true });
  const auth = 'Basic ' + Buffer.from(id + ':' + secret).toString('base64');
  const key = S.userKey(email);

  try {
    const u = await S.getJSON(key);
    if (!u) return S.send(res, 401, { error: 'Please log in again.', signedOut: true });

    if (body.action === 'offer') return S.send(res, 200, offerInfo(u));

    if (body.action === 'claim') {
      const pct = Number(body.pct);
      if (!OFFER[pct]) return S.send(res, 400, { error: 'Unknown offer.' });
      if (!u.offer) { u.offer = { pct, at: Date.now() }; await S.setJSON(key, u); }
      return S.send(res, 200, offerInfo(u));
    }

    if (body.action === 'focusreward') {
      if (!u.focusOffer) { u.focusOffer = { at: Date.now() }; await S.setJSON(key, u); }
      return S.send(res, 200, offerInfo(u));
    }

    if (body.action === 'start') {
      if (!id || !secret) return S.send(res, 503, { error: 'Payments are not set up on the server yet.' });
      if (testOnly(id) && !S.isLifetime(email)) return S.send(res, 503, { error: 'Payments open soon. Please try again later.' });
      const plan = PLANS[body.plan];
      if (!plan) return S.send(res, 400, { error: 'Choose a plan or a credit pack.' });
      const amt = priceOf(u, body.plan);
      const remember = async pid => { // so Plus still arrives if they pay and never come back to this page (see settlePending)
        const now = (await S.getJSON(key)) || u;
        now.pend = (now.pend || []).filter(p => p && Date.now() - p.at < PEND_MS).concat({ id: pid, at: Date.now() }).slice(-4);
        await S.setJSON(key, now).catch(() => {});
      };
      if (body.inline) { // the payment window inside StudyStarX
        const o = await P.order(amt, { plus: body.plan, email, amt: String(amt) });
        if (!o) return S.send(res, 502, { error: 'Could not start the payment. Please try again.' });
        await remember(o.linkId);
        return S.send(res, 200, Object.assign(o, { label: plan.label, email }));
      }
      const SITE = String(process.env.SITE_HOST || 'study-flow-app-ecru.vercel.app');
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  // Only send buyers back to our own site (a faked Host header cannot redirect them elsewhere).
  const host = (rawHost === SITE || rawHost === 'studystarx-app.vercel.app' || rawHost === 'studystarx.app' || /^study-flow-[a-z0-9-]+\.vercel\.app$/.test(rawHost)) ? rawHost : SITE;
      const r = await fetch('https://api.razorpay.com/v1/payment_links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: auth },
        body: JSON.stringify({ amount: amt * 100, currency: 'INR', description: plan.label, notes: { plus: body.plan, email, amt: String(amt) }, callback_url: 'https://' + host + '/?plus=1', callback_method: 'get' })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.short_url) { console.error('plus link failed', r.status, j && j.error); return S.send(res, 502, { error: 'Could not start the payment. Please try again.' }); }
      await remember(j.id);
      return S.send(res, 200, { url: j.short_url, linkId: j.id });
    }

    if (body.action === 'verify') {
      if (!id || !secret) return S.send(res, 503, { error: 'Payments are not set up on the server yet.' });
      if (testOnly(id) && !S.isLifetime(email)) return S.send(res, 503, { error: 'Payments open soon. Please try again later.' });
      const plink = String(body.plink || '');
      if (!/^[A-Za-z0-9_]{6,64}$/.test(plink)) return S.send(res, 400, { error: 'Missing payment reference.' });
      const g = await settle(email, u, plink);
      if (g.error) return S.send(res, g.code, { error: g.error });
      const { plan, first, bought } = g;
      const credits = await S.getCredits(email);
      return S.send(res, 200, { plan: S.isPlus(u) ? 'plus' : 'free', plusUntil: u.plusUntil || null, limit: S.planLimit(u, email), yearly: S.isYearly(u, email), credits, bought, creditsAdded: plan.credits || (bought === 'annual' ? S.LIMITS.yearCredits : 0), already: !first });
    }
    return S.send(res, 400, { error: 'Unknown action.' });
  } catch (e) {
    console.error('plus error', e);
    return S.send(res, 502, { error: 'Could not reach the payment service.' });
  }
};
module.exports.settlePending = settlePending;
