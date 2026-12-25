// The book PDFs live in a PRIVATE Vercel Blob store (books/<id>.pdf). Nobody can open them by link:
// only this server can read them, after Razorpay confirms the payment. Vercel sets BLOB_READ_WRITE_TOKEN itself.
const PRICES = require('./_catalog.js');
const blob = () => require('@vercel/blob');
const okId = id => /^[a-z0-9-]{1,90}$/.test(String(id)) && Object.prototype.hasOwnProperty.call(PRICES, id);
const file = id => 'books/' + id + '.pdf';
const ready = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
async function has(id) {
  if (!okId(id)) return false;
  try { return Boolean(await blob().head(file(id))); }
  catch (e) { if (e instanceof blob().BlobNotFoundError) return false; throw e; }
}
async function read(id) {
  if (!okId(id)) return null;
  const r = await blob().get(file(id), { access: 'private' });
  if (!r || r.statusCode !== 200 || !r.stream) return null;
  return Buffer.from(await new Response(r.stream).arrayBuffer());
}
async function save(id, buf) { await blob().put(file(id), buf, { access: 'private', contentType: 'application/pdf', addRandomSuffix: false, allowOverwrite: true }); }
async function all() {
  const out = {}; let cursor;
  do { const r = await blob().list({ prefix: 'books/', limit: 1000, cursor }); r.blobs.forEach(b => { out[b.pathname.slice(6, -4)] = b.size; }); cursor = r.hasMore ? r.cursor : null; } while (cursor);
  return out;
}
module.exports = { okId, ready, has, read, save, all };
