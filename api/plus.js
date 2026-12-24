// StudyStarx Plus: Razorpay payment, verified on the server, stored on the account.
// POST /api/plus (Bearer token)
//   {action:'start', plan:'monthly'|'quarterly'|'annual'} -> {url}  (Razorpay payment link)
//   {action:'verify', plink}                    -> {plan, plusUntil, ...}
//   {action:'offer'}                            -> {offer, prices, regular, fresh, canPlay}
//   {action:'claim', pct:300|500|800}           -> stores the welcome-game result (rupees off yearly) once per account
//   {action:'focusreward'}                      -> Focus Lock reward: 50% off the first month for 24 hours, once per account
// Welcome offer: the Find the Star game result (₹300/₹500/₹800 off the regular yearly price) lasts 48 hours
// from the moment it is claimed. After that the regular price applies. The price is decided here, never by the app.
// Needs RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and the Redis/KV env vars.
const S = require('./_store.js');
const PLANS = {
  monthly: { amount: Number(process.env.PLUS_MONTHLY_INR || 249), days: 31, label: 'StudyStarx Plus (1 month)' },
  quarterly: { amount: Number(process.env.PLUS_QUARTERLY_INR || 649), days: 93, label: 'StudyStarx Plus (3 months)' },
  annual: { amount: Number(process.env.PLUS_ANNUAL_INR_V2 || 2999), days: 366, label: 'StudyStarx Plus Yearly (1 year, 10,950 AI credits)' },
  credits500: { amount: Number(process.env.CREDITS500_INR || 199), credits: 500, label: 'StudyStarx AI credits (500 questions)' },
  credits1500: { amount: Number(process.env.CREDITS1500_INR || 499), credits: 1500, label: 'StudyStarx AI credits (1,500 questions)' }
};

// Regular prices (charged once the 48-hour welcome offer has ended, or if it was never claimed).
const REG_OLD = {
  monthly: Number(process.env.PLUS_MONTHLY_REG_INR || 329),
  quarterly: Number(process.env.PLUS_QUARTERLY_REG_INR || 849),
  annual: Number(process.env.PLUS_ANNUAL_REG_INR || 3799)
};
// Christmas offer: lower prices until the end of 25 December (India time). After that the new regular prices apply.
const SALE = {
  name: 'Christmas offer',
  endsAt: Date.parse(process.env.SALE_ENDS || '2026-12-25T23:59:59+05:30'),
  prices: { monthly: 289, quarterly: 649, annual: 2899 } // monthly stays well above the yearly plan's ₹242 a month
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
  800: { monthly: 289, quarterly: 819, annual: 3199 }, // never under ₹250 a month
  500: { monthly: 309, quarterly: 849, annual: 3499 },
  300: { monthly: 329, quarterly: 879, annual: 3699 }
};
// Christmas: the game decides the price. The star card gets the Christmas price (the best one);
// the other cards get a smaller discount; anyone who has not played pays the normal price.
const OFFER_SALE = {
  800: { monthly: SALE.prices.monthly, quarterly: SALE.prices.quarterly, annual: SALE.prices.annual },
  500: { monthly: 309, quarterly: 729, annual: 3199 },
  300: { monthly: 319, quarterly: 779, annual: 3499 }
};
const tiersNow = () => (saleOn() ? OFFER_SALE : OFFER);
const OLD = { 60: 800, 50: 500, 40: 300 }; // results saved by v58 (percent cards)
const OFFER_MS = 48 * 3600e3;
function offerOf(u) {
  const o = u && u.offer;
  const pct = o && (OFFER[o.pct] ? o.pct : OLD[o.pct]);
  if (!pct) return null;
  // during Christmas a won card lasts until the offer ends, then the normal 48 hours apply
  const endsAt = saleOn() ? Math.max(SALE.endsAt, (+o.at || 0) + OFFER_MS) : (+o.at || 0) + OFFER_MS;
  return { pct, endsAt, active: Date.now() < endsAt, xmas: saleOn() };
}
// Focus Lock welcome reward (after a student's first 45-minute focus): half price on the first month, for 24 hours.
const FOCUS_MS = 24 * 3600e3;
function focusOf(u) {
  const f = u && u.focusOffer;
  if (!f || !f.at) return null;
  const endsAt = +f.at + FOCUS_MS;
  return { endsAt, active: Date.now() < endsAt && !f.used, price: Math.max(250, Math.round(REG.monthly / 2)), regular: REG.monthly };
}
function priceOf(u, plan) {
  if (plan === 'monthly') { const f = focusOf(u); if (f && f.active) return f.price; }
  if (!REG[plan]) return PLANS[plan] ? PLANS[plan].amount : 0;
  const o = offerOf(u);
  return o && o.active ? Math.min(REG[plan], tiersNow()[o.pct][plan]) : REG[plan];
}
function offerInfo(u) {
  return {
    offer: offerOf(u),
    prices: { monthly: priceOf(u, 'monthly'), quarterly: priceOf(u, 'quarterly'), annual: priceOf(u, 'annual') },
    regular: regNow(),
    sale: saleOn() ? { name: SALE.name, endsAt: SALE.endsAt, best: Object.assign({}, SALE.prices), after: Object.assign({}, REG_NEW) } : null,
    tiers: tiersNow(),
    focus: focusOf(u),
    canFocusReward: !u.focusOffer,
    fresh: Date.now() - (+u.created || 0) < 3 * 864e5,
    canPlay: !u.offer
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return S.send(res, 405, { error: 'Method not allowed.' }); }
  let body;
  try { body = await S.readBody(req, 20000); } catch (e) { return S.send(res, 400, { error: 'Invalid request.' }); }
  // Public: the prices anyone sees (no account needed), including the Christmas offer and its end time.
  if (body && body.action === 'sale') return S.send(res, 200, { regular: regNow(), prices: regNow(), best: saleOn() ? Object.assign({}, SALE.prices) : null, sale: saleOn() ? { name: SALE.name, endsAt: SALE.endsAt, best: Object.assign({}, SALE.prices), after: Object.assign({}, REG_NEW) } : null });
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
      const plan = PLANS[body.plan];
      if (!plan) return S.send(res, 400, { error: 'Choose a plan or a credit pack.' });
      const amt = priceOf(u, body.plan);
      const SITE = String(process.env.SITE_HOST || 'study-flow-app-ecru.vercel.app');
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  // Only send buyers back to our own site (a faked Host header cannot redirect them elsewhere).
  const host = (rawHost === SITE || /^study-flow-[a-z0-9-]+\.vercel\.app$/.test(rawHost)) ? rawHost : SITE;
      const r = await fetch('https://api.razorpay.com/v1/payment_links', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: auth },
        body: JSON.stringify({ amount: amt * 100, currency: 'INR', description: plan.label, notes: { plus: body.plan, email, amt: String(amt) }, callback_url: 'https://' + host + '/?plus=1', callback_method: 'get' })
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.short_url) { console.error('plus link failed', r.status, j && j.error); return S.send(res, 502, { error: 'Could not start the payment. Please try again.' }); }
      return S.send(res, 200, { url: j.short_url, linkId: j.id });
    }

    if (body.action === 'verify') {
      if (!id || !secret) return S.send(res, 503, { error: 'Payments are not set up on the server yet.' });
      const plink = String(body.plink || '');
      if (!/^[A-Za-z0-9_]{6,64}$/.test(plink)) return S.send(res, 400, { error: 'Missing payment reference.' });
      const r = await fetch('https://api.razorpay.com/v1/payment_links/' + encodeURIComponent(plink), { headers: { Authorization: auth } });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return S.send(res, 403, { error: 'We could not confirm this payment.' });
      const plan = PLANS[j.notes && j.notes.plus];
      if (!plan || String(j.notes.email || '') !== email) return S.send(res, 403, { error: 'This payment is not for StudyStarx Plus on this account.' });
      const due = Number(j.notes.amt) || plan.amount; // amt is set by this server when the link is made
      if (j.status !== 'paid' || Number(j.amount_paid || 0) < due * 100) return S.send(res, 402, { error: 'The payment is not complete yet.' });
      const first = await S.cmd('SET', 'sf:plusused:' + plink, email, 'NX');
      if (first) {
        if (plan.credits) await S.cmd('INCRBY', S.creditKey(email), plan.credits);
        else u.plusUntil = Math.max(Date.now(), u.plusUntil || 0) + plan.days * 864e5;
        u.plusHistory = (u.plusHistory || []).concat({ plink, plan: j.notes.plus, at: Date.now() }).slice(-24);
        // the half-price first month can only be used once
        if (j.notes.plus === 'monthly' && u.focusOffer && !u.focusOffer.used && Number(j.notes.amt) <= Math.max(250, Math.round(REG.monthly / 2))) u.focusOffer.used = Date.now();
        await S.setJSON(key, u);
        await S.grantYear(u, email);
      }
      const credits = await S.getCredits(email);
      return S.send(res, 200, { plan: S.isPlus(u) ? 'plus' : 'free', plusUntil: u.plusUntil || null, limit: S.planLimit(u, email), yearly: S.isYearly(u, email), credits, bought: j.notes.plus, creditsAdded: plan.credits || (j.notes.plus === 'annual' ? S.LIMITS.yearCredits : 0), already: !first });
    }
    return S.send(res, 400, { error: 'Unknown action.' });
  } catch (e) {
    console.error('plus error', e);
    return S.send(res, 502, { error: 'Could not reach the payment service.' });
  }
};
