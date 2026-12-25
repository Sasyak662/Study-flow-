// Razorpay helpers. A payment is either a payment link (plink_...) or an order paid in the window inside StudyStarX (order_...).
// Both answer with the same fields: status, amount_paid and notes. Only what Razorpay itself says counts, never what the page says.
const API = 'https://api.razorpay.com/v1/';
const auth = () => 'Basic ' + Buffer.from(process.env.RAZORPAY_KEY_ID + ':' + process.env.RAZORPAY_KEY_SECRET).toString('base64');
const okRef = id => /^[A-Za-z0-9_]{6,64}$/.test(String(id || ''));
const isOrder = id => /^order_/.test(String(id));
async function rz(path, body) {
  const r = await fetch(API + path, Object.assign({ headers: Object.assign({ Authorization: auth() }, body ? { 'Content-Type': 'application/json' } : {}), signal: AbortSignal.timeout(9000) }, body ? { method: 'POST', body: JSON.stringify(body) } : {}));
  return { ok: r.ok, status: r.status, j: await r.json().catch(() => ({})) };
}
// amount in rupees. notes are set by this server and come back with the payment.
async function order(amount, notes) {
  const r = await rz('orders', { amount: amount * 100, currency: 'INR', payment_capture: true, notes: Object.assign({ via: 'app' }, notes) });
  if (!r.ok || !r.j.id) { console.error('Razorpay order failed', r.status, r.j && r.j.error); return null; }
  return { orderId: r.j.id, linkId: r.j.id, key: process.env.RAZORPAY_KEY_ID, amount: amount * 100 };
}
async function lookup(id) {
  if (!isOrder(id)) return rz('payment_links/' + encodeURIComponent(id));
  const r = await rz('orders/' + encodeURIComponent(id));
  if (r.ok && r.j.status === 'attempted') {
    // Approved by the bank but not collected yet: collect it now, so the student gets what they paid for straight away.
    const p = await rz('orders/' + encodeURIComponent(id) + '/payments');
    const a = ((p.ok && p.j.items) || []).find(x => x && x.status === 'authorized' && Number(x.amount) >= Number(r.j.amount) && x.currency === 'INR');
    if (a) { const c = await rz('payments/' + encodeURIComponent(a.id) + '/capture', { amount: a.amount, currency: 'INR' }); if (c.ok && c.j.status === 'captured') return { ok: true, status: 200, j: Object.assign({}, r.j, { status: 'paid', amount_paid: a.amount }) }; return rz('orders/' + encodeURIComponent(id)); }
  }
  return r;
}
module.exports = { rz, order, lookup, okRef, isOrder };
