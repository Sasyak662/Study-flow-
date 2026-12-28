const B='https://studystarx.app';const P=(p,b)=>fetch(B+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(async r=>[r.status,await r.json().catch(()=>({}))]);
const g=async()=>{const j=await(await fetch(B+'/api/ai?ping=1')).json();for(const k in j)console.log('CASE',k,JSON.stringify(j[k]).slice(0,2500))};await g();
let t=Date.now();const c=await P('/api/quizbank',{action:'chapters',subject:'EVM',syllabus:'Cambridge IGCSE',grade:'Grade 9'});console.log('CASE chapters',Date.now()-t,JSON.stringify(c).slice(0,300));
t=Date.now();const y=await P('/api/ai',{purpose:'syllabus',pool:{lv:'Grade 9 · Cambridge IGCSE',sub:'EVM'}});console.log('CASE syl',Date.now()-t,JSON.stringify(y).slice(0,500));await g();
