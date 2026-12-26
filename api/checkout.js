// Creates ONE Razorpay payment link for everything in the student's cart.
// Prices come from _catalog.js on the server, never from the browser.
// Needs env vars RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (set in Vercel).
const PRICES = require('./_catalog.js');
const P = require('./_pay.js');
const B = require('./_bookstore.js'); // the PDFs, in a private store
const MAX_ITEMS = 12;

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
  const chunks = [];
  for await (const c of req) chunks.push(c);
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, { error: 'Method not allowed.' }); }
  const id = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) return send(res, 500, { error: 'Payments are not set up on the server yet.' });
  if (/^rzp_test_/.test(id)) return send(res, 503, { error: 'Payments open soon. Please try again later.' }); // test keys accept made-up cards

  let body;
  try { body = await readBody(req); } catch (e) { return send(res, 400, { error: 'Invalid request.' }); }
  // Has this cart been paid? The app asks when the student comes back from the payment page.
  if (body && body.action === 'check') {
    const plink = String(body.plink || '');
    if (!/^[A-Za-z0-9_]{6,64}$/.test(plink)) return send(res, 400, { error: 'Missing payment reference.' });
    try {
      const r = await P.lookup(plink), j = r.j;
      if (!r.ok) return send(res, 403, { error: 'We could not confirm this payment.' });
      return send(res, 200, { paid: j.status === 'paid', dead: j.status === 'cancelled' || j.status === 'expired', items: Object.values(j.notes || {}).map(String).filter(B.okId) });
    } catch (e) { return send(res, 502, { error: 'Could not reach the payment service.' }); }
  }
  const items = [...new Set(Array.isArray(body.items) ? body.items.map(String) : [])];
  if (!items.length) return send(res, 400, { error: 'Your cart is empty.' });
  if (items.length > MAX_ITEMS) return send(res, 400, { error: `You can buy up to ${MAX_ITEMS} books at once.` });
  // Never take money for a book we cannot deliver.
  let bad;
  try { if (!B.ready()) throw new Error('store not connected'); const ok = await Promise.all(items.map(B.has)); bad = items.filter((p, i) => !ok[i]); }
  catch (e) { console.error('book store', e && e.message); return send(res, 503, { error: 'The book store is resting for a moment. Please try again soon.' }); }
  if (bad.length) return send(res, 400, { error: 'Some books in your cart are not available yet.', unavailable: bad });

  const total = items.reduce((n, p) => n + PRICES[p], 0);
  const notes = {};
  items.forEach((p, i) => { notes['p' + (i + 1)] = p; });
  const SITE = String(process.env.SITE_HOST || 'study-flow-app-ecru.vercel.app');
  const rawHost = String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().toLowerCase();
  // Only send buyers back to our own site (a faked Host header cannot redirect them elsewhere).
  const host = (rawHost === SITE || rawHost === 'studystarx-app.vercel.app' || rawHost === 'studystarx.app' || /^study-flow-[a-z0-9-]+\.vercel\.app$/.test(rawHost)) ? rawHost : SITE;
  if (body.inline) { // the payment window inside StudyStarX
    try { const o = await P.order(total, notes); if (o) return send(res, 200, Object.assign(o, { total, items, label: `${items.length} StudyStarX book${items.length === 1 ? '' : 's'}` })); } catch (e) { console.error('order error', e && e.message); }
    return send(res, 502, { error: 'Could not start the payment. Please try again.' });
  }
  const callback = 'https://' + host + '/?paid=cart';

  try {
    const r = await fetch('https://api.razorpay.com/v1/payment_links', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64')
      },
      body: JSON.stringify({
        amount: total * 100,
        currency: 'INR',
        description: `StudyStarX books (${items.length})`,
        notes,
        callback_url: callback,
        callback_method: 'get'
      })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.short_url) {
      console.error('Razorpay create link failed', r.status, j && j.error);
      return send(res, 502, { error: 'Could not start the payment. Please try again.' });
    }
    return send(res, 200, { url: j.short_url, linkId: j.id, total, items });
  } catch (e) {
    console.error('checkout error', e);
    return send(res, 502, { error: 'Could not reach the payment service.' });
  }
};
