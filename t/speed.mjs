const U='https://studystarx.app',z=ms=>new Promise(r=>setTimeout(r,ms));
const post=async b=>{const a=performance.now();const r=await fetch(U+'/api/ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});const t=await r.text();return [Math.round(performance.now()-a),r.status,t]};
await fetch(U+'/api/ai');
const Q=['What causes rain?','Explain osmosis simply.','Solve 3x+7=22.','What is an ionic bond?'];const T=[];
for(const q of Q){const x=await post({system:'You are a friendly study coach. Answer in about 80 words.',user:q,messages:[],temperature:.3});T.push(x[0]);console.log('CASE question',x[0]+'ms',x[1],x[2].slice(0,90));await z(4000)}
T.sort((a,b)=>a-b);console.log('CASE questions typical',T[1],'slowest',T[3]);
