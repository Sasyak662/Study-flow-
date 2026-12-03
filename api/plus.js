// StudyStarx Plus: Razorpay payment, verified on the server, stored on the account.
// POST /api/plus (Bearer token)
//   {action:'start', plan:'monthly'|'quarterly'|'annual'} -> {url}  (Razorpay payment link)
//   {action:'verify', plink}                    -> {plan, plusUntil, ...}
//   {action:'offer'}                            -> {offer, prices, regular, fresh, canPlay}
//   {action:'claim', pct:40|50|60}              -> stores the welcome-game result once per account
// Welcome offer: the Find the Star game result (40/50/60% off the regular price) lasts 48 hours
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
const REG = {
  monthly: Number(process.env.PLUS_MONTHLY_REG_INR || 629),
  quarterly: Number(process.env.PLUS_QUARTERLY_REG_INR || 1649),
  annual: Number(process.env.PLUS_ANNUAL_REG_INR || 7499)
};
// Welcome-offer prices by card won (each is at least that % off the regular price).
const OFFER = {
  60: { monthly: 249, quarterly: 649, annual: 2999 },
  50: { monthly: 309, quarterly: 819, annual: 3749 },
  40: { monthly: 369, quarterly: 989, annual: 4499 }
};
const OFFER_MS = 48 * 3600e3;
function offerOf(u) {
  const o = u && u.offer;
  if (!o || !OFFER[o.pct]) return null;
  const endsAt = (+o.at || 0) + OFFER_MS;
  return { pct: o.pct, endsAt, active: Date.now() < endsAt };
}
function priceOf(u, plan) {
  if (!REG[plan]) return PLANS[plan] ? PLANS[plan].amount : 0;
  const o = offerOf(u);
  return o && o.active ? OFFER[o.pct][plan] : REG[plan];
}
function offerInfo(u) {
  return {
    offer: offerOf(u),
    prices: { monthly: priceOf(u, 'monthly'), quarterly: priceOf(u, 'quarterly'), annual: priceOf(u, 'annual') },
    regular: REG,
    fresh: Date.now() - (+u.created || 0) < 3 * 864e5,
    canPlay: !u.offer
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return S.send(res, 405, { error: 'Method not allowed.' }); }
  const id = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  if (!S.configured()) return S.send(res, 503, { error: 'Accounts are not switched on for this website yet, so Plus cannot be bought.' });
  if (!id || !secret) return S.send(res, 503, { error: 'Payments are not set up on the server yet.' });
  const email = S.readSession(req);
  if (!email) return S.send(res, 401, { error: 'Log in first so Plus can be added to your account.', signedOut: true });
  let body;
  try { body = await S.readBody(req, 20000); } catch (e) { return S.send(res, 400, { error: 'Invalid request.' }); }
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

    if (body.action === 'start') {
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
