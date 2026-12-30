import fs from 'fs';
const U=process.env.LUNA_URL,O=new URL(U).origin;
const r0=await fetch(U,{redirect:'manual'});const ck=(r0.headers.getSetCookie()||[]).map(x=>x.split(';')[0]).join('; ');
const P=async(base,path,b,tok)=>{const t=Date.now();try{const r=await fetch(base+path,{method:'POST',headers:{'Content-Type':'application/json',...(base===O?{cookie:ck}:{}),...(tok?{Authorization:'Bearer '+tok}:{})},body:JSON.stringify(b)});const x=await r.text();let j={};try{j=JSON.parse(x)}catch(e){j={error:'not json '+x.slice(0,80)}}return{s:r.status,j,ms:Date.now()-t}}catch(e){return{s:0,j:{error:String(e)},ms:Date.now()-t}}};
const say=(...a)=>console.log('CASE',...a),one=s=>String(s).replace(/\s*\n\s*/g,' ');
const email='lunacheck'+Date.now()+'@studystarx.test',pw='Zz'+Math.random().toString(36).slice(2)+'9';let c=await P(O,'/api/account',{action:'signup',email,password:pw});if(c.j.testCode)c=await P(O,'/api/account',{action:'signup',email,password:pw,code:c.j.testCode});const tok=c.j.token;say('account',c.s,!!tok,c.j.error||'');
if(tok)try{
const before=await P(O,'/api/ai',{system:'x',user:'What is 2+2?'},tok);say('before the age answer',before.s,before.j.error||'');
await P(O,'/api/account',{action:'consent',consent:{adult:true,version:'2027-01'}},tok);
const L=[['English','Physics','Pressure in liquids','Class 9'],['Hindi','Hindi','संधि और उसके भेद','Class 9'],['Telugu','Telugu','సంధులు','Class 9'],['Tamil','Tamil','புணர்ச்சி','Class 9']];
const les=(base,n)=>Promise.all(L.map(async l=>{const r=await P(base,'/api/ai',{purpose:'lesson',syllabus:'Speed Check '+n,grade:l[3],subject:l[1],chapter:l[2]},null);say('LESSON',n,l[0],r.s,(r.ms/1000).toFixed(1)+'s',r.j.text?r.j.text.length+' chars':r.j.error,JSON.stringify(r.j.model||''));if(r.j.text)say('LESSONTEXT',n,l[0],one(r.j.text))}));
await les(O,'Luna'+Date.now()%1e5);if(process.env.LIVE)await les('https://studystarx.app','Now'+Date.now()%1e5);
const img={mimeType:'image/jpeg',data:fs.readFileSync('t/hand.jpg').toString('base64')};
const m=await P(O,'/api/ai',{purpose:'mark',files:[img],subject:'Physics',board:'CBSE Class 9',total:5},tok);say('MARK',m.s,(m.ms/1000).toFixed(1)+'s',one(m.j.text||m.j.error));
const QS=fs.readFileSync('t/quiz.txt','utf8');
for(const [n,u] of [['maths','Topic: Quadratic equations. Student level: Class 10 CBSE. Number of questions: 10. DIFFICULTY: MEDIUM.'],['science','Topic: Electricity numericals. Student level: Class 10 CBSE. Number of questions: 10. DIFFICULTY: HARD.']]){const q=await P(O,'/api/ai',{purpose:'aiquiz',system:QS,user:u,temperature:.3,maxTokens:8000,json:true},tok);say('QUIZ',n,q.s,(q.ms/1000).toFixed(1)+'s',one(q.j.text||q.j.error))}
}finally{const d=await P(O,'/api/account',{action:'delete',password:pw},tok);say('test account deleted',d.s,!!d.j.deleted)}
