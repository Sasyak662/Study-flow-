// Wake-up call from Vercel Queues (booked by arm() in push.js): sends the reminders that are due, then books the next one.
// Only the queue can call this file (see vercel.json).
const { QueueClient } = require('@vercel/queue');
const { run } = require('./push.js');
module.exports = new QueueClient().handleNodeCallback(async () => {
  const r = await run();
  if (r.busy) throw new Error('another run is still going'); // the queue tries again
}, { retry: (e, m) => (m.deliveryCount > 8 ? { acknowledge: true } : { afterSeconds: 60 }) });
