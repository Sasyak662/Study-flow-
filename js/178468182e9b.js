(function(){
  /* Quiz Studio: show only the newest few saved quizzes, with a button to see the rest (less scrolling). */
  var open=false;
  function tick(){
    var g=document.getElementById('kqMine'); if(!g) return;
    var srch=document.querySelector('#kqHome input[type=search], #kqHome .kq-search input, #kqSearch');
    var searching=srch&&srch.value&&srch.value.trim();
    var n=g.children.length, extra=n-5;
    var b=document.getElementById('sfMineMore');
    if(extra<=0||searching){ g.classList.remove('sf-col'); if(b) b.style.display='none'; return; }
    g.classList.toggle('sf-col',!open);
    if(!b){ b=document.createElement('button'); b.type='button'; b.id='sfMineMore'; b.onclick=function(){ open=!open; tick(); if(!open) g.scrollIntoView({block:'start',behavior:'smooth'}); }; g.parentNode.insertBefore(b,g.nextSibling); }
    else if(b.previousElementSibling!==g) g.parentNode.insertBefore(b,g.nextSibling);
    b.style.display=''; b.textContent=open?'Show fewer':'Show all '+(n-1)+' quizzes';
  }
  // Put the sections in a clear order: builder, daily quiz, play now, weak topics, filters, your quizzes.
  function order(){
    var h=document.getElementById('kqHome'); if(!h) return;
    var kids=[].slice.call(h.children), mineSec=null, weakSec=null;
    kids.forEach(function(e){ if(e.classList.contains('kq-sec')){ var t=(e.textContent||''); if(/weak topics/i.test(t)) weakSec=e; else if(/Your quizzes/i.test(t)) mineSec=e; } });
    kids.forEach(function(e){
      var o=50;
      if(e.classList.contains('kq-hero')) o=1; else if(e.id==='sfDQ') o=2;
      else if(e.classList.contains('kqz-feat')) o=3; else if(e.previousElementSibling&&e.previousElementSibling.classList.contains('kqz-feat')) o=4;
      else if(e===weakSec) o=5; else if(weakSec&&e.previousElementSibling===weakSec) o=6;
      else if(e.classList.contains('kq-modes')) o=7; else if(e.classList.contains('kqz-bar')) o=8;
      else if(e===mineSec) o=9; else if(e.id==='kqMine') o=10; else if(e.id==='sfMineMore') o=11;
      if(e.style.order!==String(o)) e.style.order=o;
    });
    if(weakSec) weakSec.classList.add('sf-weak-h');
    var ai=h.querySelector('.kq-ai'), tp=document.getElementById('kqTopic');
    if(ai&&tp&&!document.getElementById('sfKqOpt')){ var ob=document.createElement('button'); ob.type='button'; ob.id='sfKqOpt'; ob.className='sf-kqopt'; ob.textContent='Options'; ob.onclick=function(){ ai.classList.toggle('sf-opts'); ob.classList.toggle('on'); }; ai.insertBefore(ob, document.getElementById('kqGen')); }
    var hero=h.querySelector('.kq-hero'), h2=hero&&hero.querySelector('h2');
    if(false){ var u=document.createElement('ul'); u.className='sf-kqpts'; u.innerHTML='<li>Any subject, any level</li><li>Ready in about 10 seconds</li><li>Saved to Your quizzes to play again</li><li>Play solo, vs bots or with friends</li>'; h2.parentNode.insertBefore(u,h2.nextSibling); }
  }
  setInterval(function(){ order(); tick(); },700); document.addEventListener('input',function(e){ if(e.target.closest&&e.target.closest('#kqHome')) setTimeout(tick,30); });
})();