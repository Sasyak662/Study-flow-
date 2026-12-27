import fs from 'fs';
const B='https://studystarx.app/api/ai';
const T={
'Grade 10 · CBSE':['Mathematics','Science','English','Social Science','Hindi','Telugu','Sanskrit','Tamil','Marathi','Kannada','Urdu','Information Technology','Home Science','Painting','Artificial Intelligence','French'],
'Grade 12 · CBSE':['Physics','Chemistry','Biology','Accountancy','Business Studies','Economics','Political Science','History','Geography','Sociology','Psychology','Computer Science','Informatics Practices','Physical Education','Legal Studies','Entrepreneurship','Hindustani Music','Biotechnology'],
'Grade 9 · Cambridge IGCSE':['Maths','Additional Maths','ICT','Environmental Management','Business Studies','Global Perspectives','Accounting','Literature in English','Travel and Tourism','Spanish','Arabic','Art and Design','Music','Drama','Food and Nutrition','Design and Technology','Marine Science','EVM','Islamiyat','Enterprise'],
'Grade 4 · Cambridge Primary':['EVS','GP','Science','Maths','Computing','Kannada'],
'Grade 11 · IB Diploma':['Maths AA','Maths AI','TOK','ESS','Philosophy','English A','Film','Spanish B','Digital Society','World Religions'],
'Grade 10 · ICSE (CISCE)':['Civics','Commercial Applications','Computer Applications','Bengali','Economic Applications'],
'Grade 10 · Telangana State Board':['Telugu','Hindi','Physical Science','Social Studies','Biology'],
'Grade 11 · Cambridge AS & A Level':['Further Mathematics','Media Studies','Law','Thinking Skills'],
'B.Tech 2nd year · College / university course':['Data Structures','Electronics','Mechanics','Thermodynamics'],
'Grade 8 · American Curriculum (Common Core)':['US History','Pre-Algebra','Health','Language Arts'],
'Grade 9 · Pakistani Curriculum (FBISE/BISE)':['Urdu','Pakistan Studies'],
'Grade 7 · Chinese National Curriculum':['Chinese','Morality and Law'],
'Grade 6 · CBSE':['Maths','Science','Hindi','SST','Computers'],
'Grade 8 · Karnataka State Board (KSEAB)':['Kannada','Maths','Science'],
'Grade 11 · Tamil Nadu State Board':['Tamil','Physics','Commerce'],
'Grade 9 · Maharashtra State Board (MSBSHSE)':['Marathi','Algebra','Geometry'],
'Grade 10 · British GCSE':['Combined Science','Religious Studies','German','Maths'],
'Grade 2 · CBSE':['EVS','English','Maths'],
'MBBS 1st year · College / university course':['Anatomy','Biochemistry'],
'Grade 11 · CBSE':['Applied Maths','Malayalam','Gujarati','Punjabi'],
'Grade 9 · Pearson Edexcel International GCSE':['Human Biology','Physics','Russian','Japanese']};
const jobs=[];for(const lv in T)for(const sub of T[lv])jobs.push({lv,sub});
jobs.splice(0,109);jobs.splice(20);
const out=[];let i=0;
async function w(){while(i<jobs.length){const j=jobs[i++];const t=Date.now();let r,o;try{for(let k=0;k<6;k++){r=await fetch(B,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({purpose:'starter',kind:'quiz',n:1,...j})});o=await r.json();if(!(o.retryIn>0))break;console.log('waits',o.retryIn,j.sub);await new Promise(q=>setTimeout(q,1e3*Math.min(70,o.retryIn)+4e3*Math.random()*(k+1)))}}catch(e){o={error:String(e)}}
const s=Math.round((Date.now()-t)/1000);out.push({...j,status:r&&r.status,s,...o});console.log(r&&r.status,s+'s',j.lv,'|',j.sub,'|',o.title||o.error,'|',(o.questions||[]).length)}}
await Promise.all(Array.from({length:10},w));
const bad=out.filter(o=>!(o.questions&&o.questions.length>=5));console.log('TOTAL',out.length,'OK',out.length-bad.length,'BAD',bad.map(b=>b.sub+':'+b.error).join(' ; '));
for(const o of out)for(const q of (o.questions||[]).slice(0,3))console.log('Q|'+o.lv.slice(0,16)+'|'+o.sub+'|'+q.q+' || '+q.options.map((x,i)=>(i===q.correct?'*':'')+x).join(' / ')+' || '+q.why);
fs.writeFileSync('out.json',JSON.stringify(out));
const p=await fetch(B+'?ping=1');console.log('PING',await p.text());
