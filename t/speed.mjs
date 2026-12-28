const U='https://studystarx.app',med=a=>a.sort((x,y)=>x-y)[a.length>>1];
const run=async(n,f,k)=>{const t=[],st={};let reg='';for(let i=0;i<k;i++){const a=performance.now();const r=await f(i);const b=await r.text();t.push(performance.now()-a);st[r.status]=(st[r.status]||0)+1;reg=r.headers.get('x-vercel-id')}console.log('CASE',n,'typical',Math.round(med(t))+'ms','all',t.map(Math.round).join(','),JSON.stringify(st),reg);return med(t)};
const post=b=>()=>fetch(U+'/api/ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(typeof b=='function'?b():b)});
await run('warm',()=>fetch(U+'/api/ai'),3);
await run('no database',()=>fetch(U+'/api/ai'),7);
await run('saved quiz',post({purpose:'starter',kind:'quiz',n:0,lv:'CBSE Class 10',sub:'Science'}),6);
const Q=['What is photosynthesis?','Explain gravity simply.','What is a noun?','What causes rain?','What is profit?','What is 15% of 240?'];let i=0;
await run('chat question',post(()=>({system:'You are a friendly study coach. Answer in about 80 words.',user:Q[i++%6],messages:[],temperature:.3})),6);
