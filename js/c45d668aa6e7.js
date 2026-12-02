(function(){
var root=document.documentElement;
/* one-time: put the old colour themes back to the standard look (the new home themes replace them) */
try{if(!localStorage.getItem('sf-th-mig1')){localStorage.setItem('sf-th-mig1','1');if(window.sfTheme)sfTheme.save({id:'indigo',a:'#4338ca',b:'#f4f5f9',auto:false})}}catch(e){}
var TH=[{id:'galaxy',n:'Galaxy',d:'Default: stars, planets and space',bg:'radial-gradient(50% 60% at 20% 15%,#1d4fd8 0,transparent 70%),radial-gradient(40% 50% at 85% 85%,#2f6bff 0,transparent 70%),#040c2c',hc:'linear-gradient(135deg,#2f6bff,#1546d2)',mc:'rgba(255,255,255,.12)',t:['#7b5cff','#f26b2e','#2f9bff','#ef3f7a']},
 {id:'focus',n:'Focus',d:'Blue: calm and concentrated',bg:'linear-gradient(180deg,#041026 0%,#0a2a5a 45%,#145a9a 70%,#031024 100%)',hc:'linear-gradient(135deg,#2f8cff,#0f3f9a)',mc:'rgba(4,22,48,.9)',t:['#3b8cf0','#f26b2e','#26c6e8','#ff6a5a']},
 {id:'calm',n:'Calm',d:'Green: relaxed, easy on the eyes',bg:'linear-gradient(180deg,#03141a 0%,#0b4a4a 35%,#1c8a6a 50%,#06303a 65%,#041815 100%)',hc:'linear-gradient(135deg,#1fc98a,#0a6b55)',mc:'rgba(3,28,26,.9)',t:['#3b8cf0','#f26b2e','#2f9bff','#ff6a5a']},
 {id:'sunset',n:'Sunset',d:'Warm: energy and motivation',bg:'linear-gradient(180deg,#1e1550 0%,#5a2a8a 28%,#c2407e 48%,#ff7a52 62%,#ffb347 72%,#7a2e86 80%,#1a1036 100%)',hc:'linear-gradient(135deg,#ff7a59,#ff4f8b,#8b3dff)',mc:'#fff',t:['#7b5cff','#f26b2e','#2f9bff','#ef3f7a']},
 {id:'cloud',n:'Cloud',d:'White: clean, bright and simple',bg:'radial-gradient(60% 50% at 15% 10%,#dfe9ff 0,transparent 70%),linear-gradient(180deg,#ffffff,#eef3fc)',hc:'linear-gradient(135deg,#2f6bff,#1546d2)',mc:'#fff',t:['#2f6bff','#f26b2e','#16c2b0','#ffc93c']}];
function cur(){try{return localStorage.getItem('sf-home-theme')||'galaxy'}catch(e){return 'galaxy'}}
function eff(id){return id==='cloud'&&root.classList.contains('lap')?'galaxy':id}
function apply(){var v=eff(cur());if(root.getAttribute('data-hth')!==v)root.setAttribute('data-hth',v)}
function set(id){try{localStorage.setItem('sf-home-theme',id)}catch(e){}apply();paint()}
apply();try{new MutationObserver(apply).observe(root,{attributes:true,attributeFilter:['class']})}catch(e){}
function paint(){var box=document.getElementById('sfHomeTheme');if(!box)return;var c=cur();
 box.querySelectorAll('[data-hth]').forEach(function(b){b.setAttribute('aria-pressed',String(b.dataset.hth===c))});
 var sec=box.closest('.sx-sec');if(!sec)return;var o=sec.querySelector('.sx-sum'),n=sec.querySelector('.sx-s2');if(o)o.classList.add('hide');if(!n&&o){n=document.createElement('small');n.className='sx-s2';o.after(n)}if(n)n.textContent=(TH.find(function(t){return t.id===c})||TH[0]).n;}
function mkSec(icon,title,sum,node){var d=document.createElement('details');d.className='sx-sec';
 d.innerHTML='<summary><span class="sx-ic">'+icon+'</span><span class="sx-tt"><b>'+title+'</b><small class="sx-s2">'+sum+'</small></span><span class="sx-ch">›</span></summary><div class="sx-body sx-ext"></div>';
 d.querySelector('.sx-body').appendChild(node);
 d.addEventListener('toggle',function(){if(d.open)document.querySelectorAll('#sxSet .sx-sec[open]').forEach(function(o){if(o!==d)o.open=false})});
 return d}
function build(){var S=document.getElementById('sxSet'),A=document.getElementById('sfAppearance');if(!S||!A)return false;
 if(!document.getElementById('sfHomeTheme')){
  var box=document.createElement('div');box.id='sfHomeTheme';box.className='card sx-card';
  box.innerHTML='<div class="hth">'+TH.map(function(t){return '<button type="button" data-hth="'+t.id+'" aria-pressed="false"><i style="background:'+t.bg+';--hc:'+t.hc+';--mc:'+t.mc+'"><b>'+t.t.map(function(c){return '<s style="background:'+c+'"></s>'}).join('')+'</b></i><span>'+t.n+'<small>'+t.d+'</small></span></button>'}).join('')+'</div><p class="hth-note">Changes the background of Home, Exams, Mark my answer and Settings on a laptop or computer.</p>';
  box.addEventListener('click',function(e){var b=e.target.closest('[data-hth]');if(b)set(b.dataset.hth)});
  A.parentNode.insertBefore(box,A);
  var sec=box.closest('.sx-sec');if(sec){var tb=sec.querySelector('.sx-tt b');if(tb)tb.textContent='Theme'}}
 var P=document.getElementById('page-settings');
 [['gr3d','🎮','StudyQuest graphics',function(){var o=document.querySelector('#gr3d .gr-seg .on');return o?o.textContent:'Auto'}],
  ['grReport','📊','Weekly report for a parent',function(){return 'Send a summary of the last 7 days'}],
  ['lgCard','🛡️','Privacy & terms',function(){return 'Privacy Policy, Terms of Service'}]].forEach(function(x){
  var el=document.getElementById(x[0]);if(!el||el.closest('#sxSet'))return;S.appendChild(mkSec(x[1],x[2],x[3](),el));});
 paint();return true}
function sync(){var p=document.getElementById('page-settings');var on=root.classList.contains('lap')&&!!(p&&p.classList.contains('active'));root.classList.toggle('lap-set',on);if(p&&p.classList.contains('active'))build()}
function init(){build();var p=document.getElementById('page-settings');if(p){new MutationObserver(sync).observe(p,{attributes:true,attributeFilter:['class']});new MutationObserver(function(){if(!document.getElementById('sfHomeTheme')||document.getElementById('gr3d')&&!document.getElementById('gr3d').closest('#sxSet'))build()}).observe(p,{childList:true})}
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['class']});sync()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
