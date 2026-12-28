const U='https://studystarx.app',z=ms=>new Promise(r=>setTimeout(r,ms));
const post=async b=>{const a=performance.now();const r=await fetch(U+'/api/ai',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)});const t=await r.text();return [Math.round(performance.now()-a),r.status,t]};
await fetch(U+'/api/ai');
const L=[['Biology','Photosynthesis'],['Physics','Motion'],['Business Studies','Marketing mix'],['Chemistry','Acids and bases'],['Economics','Demand and supply']];
for(const [s,c] of L){const b={purpose:'lesson',subject:s,syllabus:'Cambridge IGCSE',grade:'Year 10',chapter:c};const x=await post(b);let n=0;try{n=JSON.parse(JSON.parse(x[2]).text).steps.length}catch{}const y=await post(b);console.log('CASE lesson',c,x[0]+'ms',x[1],'steps',n,JSON.parse(x[2]).cached?'(was saved)':'(new)','| opened again',y[0]+'ms',x[1]>299?x[2].slice(0,120):'');await z(9000)}
const Q=['What causes rain?','Explain osmosis simply.','What is inflation?','Solve 3x+7=22.','What is a metaphor?','Why is the sky blue?','What is an ionic bond?','Explain supply and demand.','What was the French Revolution?','What is a prime number?'];const T=[];
for(const q of Q){const x=await post({system:'You are a friendly study coach. Answer in about 80 words.',user:q,messages:[],temperature:.3});T.push(x[0]);console.log('CASE question',x[0]+'ms',x[1],x[2].length>60?'ok':x[2]);await z(13000)}
T.sort((a,b)=>a-b);console.log('CASE questions typical',T[5],'slowest',T[9]);
