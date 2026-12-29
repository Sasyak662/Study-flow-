const B='https://studystarx.app';const P=(p,b)=>fetch(B+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(async r=>[r.status,await r.json().catch(()=>({}))]);const L=(...a)=>console.log('CASE',...a);
L('version',((await(await fetch(B+'/?open=1')).text()).match(/studyflow-v\d+/)||[])[0]);
const lv='Grade 12 · Karnataka State Board (KSEAB)';for(const n of [0,1,2]){const a=await P('/api/ai',{purpose:'starter',kind:'quiz',n,lv,sub:'Kannada'}),q=a[1].questions||[];L('Kannada',n,a[0],q.length,'wrong one still there:',q.some(x=>x.q.includes('ಕೋಗಿಲೆ')),a[1].error||'')}
const f=await P('/api/quizbank',{action:'wrong'});L('payready',JSON.stringify(await P('/api/plus',{action:'payready'})));L('sale',JSON.stringify((await P('/api/plus',{action:'sale'}))[1].prices));
const s=await fetch('https://checkout.razorpay.com/v1/checkout.js');L('razorpay window file',s.status);
