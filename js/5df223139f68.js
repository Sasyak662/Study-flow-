(function(){
/* Quiz icons and colours by topic */
var EM=[['busin','💼','#f97316'],['market','📊','#f97316'],['econ','💹','#0ea5e9'],['account','🧾','#14b8a6'],['financ','💰','#16a34a'],['math','➗','#2563eb'],['quadr','📐','#2563eb'],['algebra','📐','#2563eb'],['geomet','📏','#2563eb'],['english','📖','#9333ea'],['poem','✒️','#9333ea'],['essay','✍️','#9333ea'],['photosyn','🌿','#16a34a'],['bio','🧬','#16a34a'],['cell','🔬','#16a34a'],['chem','⚗️','#db2777'],['phys','🧲','#0891b2'],['force','🧲','#0891b2'],['war','⚔️','#b45309'],['hist','🏛️','#b45309'],['geo','🌍','#0d9488'],['comput','💻','#4f46e5'],['code','💻','#4f46e5'],['space','🪐','#4338ca'],['music','🎵','#e11d48'],['art','🎨','#e11d48']];
var PAL=['#7c3aed','#f97316','#0ea5e9','#16a34a','#db2777','#2563eb','#ca8a04','#0d9488'];
function paint(){var g=document.getElementById('kqMine');if(!g)return;
 g.querySelectorAll('.kq-cardw').forEach(function(w,i){if(w.__p)return;w.__p=1;var c=w.querySelector('.kq-card'),t=((w.querySelector('.t b')||{}).textContent||'').toLowerCase(),hit=null;
  for(var k=0;k<EM.length;k++)if(t.indexOf(EM[k][0])>=0){hit=EM[k];break}
  c.style.setProperty('--qc',hit?hit[2]:PAL[i%PAL.length]);var s=w.querySelector('.kq-cover span');if(s&&hit&&/⭐/.test(s.textContent))s.textContent=hit[1];});}
/* sticky Quizzes/Flashcards bar sits right under the header */
function hdr(){var h=document.querySelector('header.top');if(h)document.documentElement.style.setProperty('--sf-hdr',Math.round(h.getBoundingClientRect().height)+'px')}
/* More sheet: add Flashcards, close on Escape and when a page opens */
function more(){var g=document.querySelector('.sfm-grid');if(g&&!g.querySelector('[data-sfmgo="flashcards"]')){var p=g.querySelector('[data-sfmgo="quiz"]');
  var b=document.createElement('button');b.type='button';b.className='sfm-card';b.setAttribute('data-sfmgo','flashcards');
  b.innerHTML='<span class="sfm-ic" style="background:linear-gradient(135deg,#06b6d4,#3b82f6)">🃏</span><b>Flashcards</b><small>Flip, learn and test</small>';
  if(p){p.querySelector('b').textContent='Quizzes';p.querySelector('small').textContent='Quiz Studio games';p.after(b)}else g.prepend(b);
  b.addEventListener('click',function(e){e.stopPropagation();close();try{go('flashcards')}catch(x){}})}}
function close(){var o=document.querySelector('.sfm-ov');if(!o||o.classList.contains('sfm-idle'))return;var x=o.querySelector('.sfm-x');if(x)x.click()}
document.addEventListener('keydown',function(e){if(e.key==='Escape')close()});
function init(){hdr();more();paint();
 new MutationObserver(function(){paint();more()}).observe(document.body,{childList:true,subtree:true});
 document.querySelectorAll('main .page').forEach(function(p){new MutationObserver(function(){if(p.classList.contains('active')){close();hdr()}}).observe(p,{attributes:true,attributeFilter:['class']})});
 addEventListener('resize',hdr);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();
})();
