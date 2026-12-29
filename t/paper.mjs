import { chromium } from 'playwright';
const b = await chromium.launch(); const B='https://studystarx.app';
for (const [n,vp] of [['phone',{width:390,height:844}],['laptop',{width:1366,height:768}]]) {
  const c = await b.newContext({ viewport: vp }); const g = await c.newPage(); const er=[], miss=[];
  g.on('pageerror', e => er.push(String(e).slice(0,160))); g.on('response', r => { if (r.status()===404) miss.push(r.url()); });
  await g.goto(B+'/?open=1'); await g.waitForTimeout(9000);
  console.log('CASE', n, await g.evaluate(()=>document.querySelector('meta[name=sf-build]').content), 'draft', await g.evaluate(()=>!!document.getElementById('sf-draft-js')&&!!window.__sfLast&&!!window.__sfBackOn), 'errors', JSON.stringify(er), 'missing', JSON.stringify(miss));
  const v = await g.evaluate(async()=>{const r=await fetch('/api/voice?v=girl&t='+encodeURIComponent('Well done, check '+Date.now()));return [r.status,r.headers.get('content-type')]}); console.log('CASE', n, 'voice', JSON.stringify(v));
  await c.close();
}
await b.close();
