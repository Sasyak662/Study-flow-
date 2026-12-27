import {createRequire} from 'module';import fs from 'fs';const P=createRequire(process.cwd()+'/')('playwright');fs.mkdirSync('pics',{recursive:true});
for(const en of ['webkit','chromium']){const b=await P[en].launch(en=='chromium'?{args:['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist']}:{});
for(const [n,ls,u] of [['new','{}','https://www.studystarx.app/'],['signedout','{"sf-ob3":"1"}','https://studystarx.app/'],['signedin','{"sf-session":"x"}','https://studystarx.app/'],['openapp','{}','https://studystarx.app/?open=1']]){const c=await b.newContext({viewport:{width:1200,height:720}});await c.addInitScript(`try{if(!sessionStorage._d){sessionStorage._d=1;var o=${ls};for(var k in o)localStorage.setItem(k,o[k])}}catch(e){}`);const g=await c.newPage(),er=[];g.on('pageerror',e=>er.push(e.message));
await g.goto(u,{waitUntil:'commit'});if(n=='new')for(let i=0;i<8;i++){await g.screenshot({path:`pics/${en}${i}.jpg`,type:'jpeg',quality:60}).catch(e=>console.log('CASE shot',e.message.slice(0,60)));await g.waitForTimeout(150)}
await g.waitForTimeout(5000);if(n=='new'){await g.screenshot({path:`pics/${en}8.jpg`,type:'jpeg',quality:60});}
console.log('CASE',en,n,'->',g.url(),await g.$('#tour')?'site':'app',JSON.stringify(er));
if(n=='new'){await g.click('text=Open app');await g.waitForTimeout(5000);console.log('CASE',en,'open app ->',await g.$('#tour')?'site':'app');
await g.goto('https://studystarx.app/pricing.html');}
await c.close()}await b.close()}
const r=await fetch('https://studystarx.app/api/account');const j=await r.json();console.log('CASE support email set:',!!j.support);
const p=await fetch('https://studystarx.app/api/plus');console.log('CASE plus',p.status,(await p.text()).slice(0,400));
