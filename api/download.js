// Delivers a purchased book only after Razorpay confirms the cart payment is paid
// and that this book was part of that payment.
// Needs env vars RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (set in Vercel, never in code).
const PRICES = require('./_catalog.js');
const S = require('./_store.js');
const B = require('./_bookstore.js'); // the PDFs, in a private store

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

// Owner only: the page that puts the book PDFs into the private store.
async function owner(req, res, q) {
  const email = S.readSession(req);
  if (!email || !S.isLifetime(email)) return send(res, 403, { error: 'Sign in to StudyStarX with the owner account first, then open this page again.' });
  if (q.manage) { res.statusCode = 200; res.setHeader('Content-Type', 'text/html; charset=utf-8'); res.setHeader('Cache-Control', 'no-store'); return res.end(require('./_bookspage.html.js')); }
  if (!B.ready()) return send(res, 503, { error: 'The book storage is not connected yet.' });
  try {
    if (q.have) { const have = await B.all(), ids = Object.keys(PRICES); return send(res, 200, { have, n: ids.filter(i => have[i]).length, total: ids.length, missing: ids.filter(i => !have[i]).slice(0, 40) }); }
    if (req.method !== 'POST' || !B.okId(q.put)) return send(res, 400, { error: 'Not a book.' });
    const chunks = []; let size = 0;
    for await (const c of req) { size += c.length; if (size > 4.4e6) return send(res, 413, { error: 'Too big.' }); chunks.push(c); }
    const buf = Buffer.concat(chunks);
    if (buf.length < 1000 || buf.slice(0, 5).toString('latin1') !== '%PDF-') return send(res, 400, { error: 'Not a PDF.' });
    await B.save(String(q.put), buf);
    return send(res, 200, { ok: true });
  } catch (e) { console.error('books', e && e.message); return send(res, 502, { error: 'The book storage did not answer. Please try again.' }); }
}

module.exports = async function handler(req, res) {
  const { pack, plink, manage, have, put } = req.query || {};
  if (manage || have || put) return owner(req, res, { manage, have, put });
  if (!PRICES[pack] || !B.okId(pack) || !B.ready()) return send(res, 404, { error: 'This book is not available yet.' });
  if (!plink || !/^[A-Za-z0-9_]{6,64}$/.test(plink)) return send(res, 400, { error: 'Missing payment reference.' });

  const id = process.env.RAZORPAY_KEY_ID, secret = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !secret) return send(res, 500, { error: 'Payments are not set up on the server yet.' });
  if (/^rzp_test_/.test(id)) return send(res, 503, { error: 'Payments open soon. Please try again later.' }); // test keys accept made-up cards

  try {
    const r = await fetch('https://api.razorpay.com/v1/payment_links/' + encodeURIComponent(plink), {
      headers: { Authorization: 'Basic ' + Buffer.from(id + ':' + secret).toString('base64') }
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return send(res, 403, { error: 'We could not confirm this payment.' });

    const bought = Object.values(j.notes || {}).map(String);
    if (!bought.includes(pack)) return send(res, 403, { error: 'This book was not part of that payment.' });
    const expected = bought.reduce((n, p) => n + (PRICES[p] || 0), 0) * 100;
    const paid = Number(j.amount_paid || 0);
    if (j.status !== 'paid' || paid < expected || paid <= 0) return send(res, 403, { error: 'Payment not completed for this book.' });

    const pdf = await B.read(pack);
    if (!pdf) { console.error('book missing from the store', pack); return send(res, 503, { error: 'This book could not be opened just now. Your payment is safe. Please try again in a few minutes.' }); }
    // A paid link can download each of its books a limited number of times, so it can't be shared publicly.
    if (S.configured()) {
      try {
        const dk = 'sf:dl:' + plink + ':' + pack;
        const n = Number(await S.cmd('INCR', dk)) || 0;
        if (n > Number(process.env.BOOK_DOWNLOADS_PER_PURCHASE || 15)) return send(res, 429, { error: 'This book has been downloaded the maximum number of times for this purchase. Contact us if you need help.' });
      } catch (e) {}
    }
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="StudyStarX-' + pack + '.pdf"');
    res.setHeader('Cache-Control', 'no-store');
    res.end(pdf);
  } catch (e) {
    console.error('download error', e);
    send(res, 502, { error: 'Could not deliver the book. Please try again.' });
  }
};
