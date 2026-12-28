// Wake-up call from Vercel Queues (booked by arm() in push.js): sends the reminders that are due, then books the next one.
// Only the queue can call this file (see vercel.json).
const { QueueClient } = require('@vercel/queue');
const { run } = require('./push.js');
module.exports = new QueueClient().handleNodeCallback(async msg => {
  if (msg && msg.warm) { // the night job: a few lessons at a time, then it books its next turn
    const w = await require('./_warm.js').step(); console.log('night lessons', JSON.stringify(w));
    if (w.more && msg.warm < 25) await require('@vercel/queue').send('reminders', { warm: msg.warm + 1 }, { delaySeconds: 30, retentionSeconds: 7200 });
    return;
  }
  const r = await run();
  if (r.busy) throw new Error('another run is still going'); // the queue tries again
}, { retry: (e, m) => (m.deliveryCount > 8 ? { acknowledge: true } : { afterSeconds: 60 }) });
