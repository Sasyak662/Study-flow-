import fs from 'fs';
// Owner-approved check of the "This is wrong" button on the live site: 2 lessons and 16 saved questions.
const B='https://studystarx.app';const z=m=>new Promise(q=>setTimeout(q,m));const P=(p,b)=>fetch(B+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(async r=>[r.status,await r.json().catch(()=>({}))]);
const L={subject:'Data Structures',chapter:'Linked lists',syllabus:'B.Tech CSE',grade:'B.Tech 2nd year'};
const rep=async(l,note)=>{const t=Date.now(),w=await P('/api/quizbank',{action:'wrong',kind:'lesson',...l,note});console.log('CASE',l.chapter,note?'(with a note)':'(no note)',Date.now()-t+'ms',w[0],w[1].verdict||w[1].error,w[1].reason||'');return w[1]};
const web=async()=>/web address/.test((await P('/api/ai',{purpose:'lesson',user:'x',...L}))[1].text);
await rep(L);console.log('CASE still says web address:',await web());if(await web()){await rep(L,'It says web address but it should be memory address');console.log('CASE after note, still:',await web())}
await rep({subject:'Physics',chapter:'Laws of Motion',syllabus:'CBSE',grade:'Class XI'});
const x=JSON.parse((await P('/api/ai',{purpose:'lesson',user:'x',...L}))[1].text);console.log('CASE text',JSON.stringify(x).slice(0,1200));
