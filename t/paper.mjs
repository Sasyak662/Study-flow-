const B='https://studystarx.app';const L=(...a)=>console.log('CASE',...a);const Z=s=>new Promise(r=>setTimeout(r,s*1000));
const A='Manipuri,Hindi,Telugu'.split(',');let ok=0;
for(const s of A){const t=Date.now();let r,j,k=0;for(;k<4;k++){r=await fetch(B+'/api/ai',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({purpose:'starter',kind:'quiz',n:0,lv:'Grade 9 · CBSE',sub:s})});j=await r.json().catch(()=>({}));if(r.ok||j.limit)break;await Z((j.retryIn||5)+1)}if(r.ok)ok++;L('#',s,r.status,((Date.now()-t)/1000).toFixed(0)+'s','tries',k+1,'v2',j.v2,(j.questions||[]).length,j.error||'');(j.questions||[]).slice(0,8).forEach(q=>L('   ',q.q,'=>',q.options[q.correct],'['+q.options.join(' / ')+']'));if(!j.cached)await Z(9)}
L('TOTAL',ok,'of',A.length)
