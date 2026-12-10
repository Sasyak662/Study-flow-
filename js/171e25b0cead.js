/* New Quiz Studio look (preview: open the site with ?qsnew=1, turn off with ?qsnew=0). Blue, teal, orange and
   green only; a clear "make a quiz" hero; ready-made quizzes in a grid instead of a sideways strip; a calmer game screen. */
(function(){
  var on = false;
  try {
    var m = location.search.match(/[?&]qsnew=([01])/);
    if (m) localStorage.setItem('sf-qs2', m[1]);
    on = localStorage.getItem('sf-qs2') === '1' || window.SF_QS2_DEFAULT === true;
  } catch (e) {}
  if (!on) return;
  document.documentElement.classList.add('qs2');

  var css = document.createElement('style');
  css.id = 'sf-qs2-css';
  var P = [['#2456F5','#1A3FC0'],['#0F9D86','#0A7766'],['#E8681F','#C24F0C'],['#1F9D55','#157A40'],['#1C8EE6','#1269B5'],['#24346E','#16214D']];
  var nth = P.map(function(c, i){ return 'html.qs2 body #kqHome.kqz .kq-grid>*:nth-child(6n+' + (i + 1) + '){--q2:' + c[0] + ';--q2d:' + c[1] + '}'; }).join('');
  css.textContent = nth +
  /* page */
  'html.qs2 #page-quiz{--qs-ink:#0E1733;--qs-mut:#5B6688;--qs-blue:#2456F5;--qs-navy:#0B1A4A}' +
  'html.qs2 body #kqHome.kqz{display:flex;flex-direction:column;gap:28px}' +
  /* hero */
  'html.qs2 body #kqHome.kqz .kq-hero{display:grid!important;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:40px;align-items:center;padding:48px 52px!important;border-radius:28px!important;min-height:0!important;background:radial-gradient(120% 140% at 0% 0%,#1E3FA8 0%,rgba(30,63,168,0) 55%),radial-gradient(90% 120% at 100% 100%,#123B8F 0%,rgba(18,59,143,0) 60%),#0B1A4A!important;box-shadow:0 18px 40px rgba(11,26,74,.22)!important;overflow:hidden;position:relative}' +
  'html.qs2 body #kqHome.kqz .kq-hero:before,html.qs2 body #kqHome.kqz .kq-hero:after,html.qs2 body #kqHome.kqz .kqz-art{display:none!important}' +
  'html.qs2 body #kqHome.kqz .kq-hero>div:not(.kq-ai):not(.kqz-art){display:flex;flex-direction:column;gap:14px;min-width:0}' +
  'html.qs2 body #kqHome.kqz .kq-hero h2{margin:0!important;color:#fff!important;font:800 clamp(34px,4.2vw,54px)/1.04 "Plus Jakarta Sans",Inter,system-ui,sans-serif!important;letter-spacing:-.8px!important;text-shadow:none!important;background:none!important;-webkit-text-fill-color:#fff!important}' +
  'html.qs2 body #kqHome.kqz .kq-hero .kq-shapes,html.qs2 body #kqHome.kqz .kq-hero>div>p:not(.q2-sub){display:none!important}' +
  'html.qs2 body #kqHome.kqz .kq-hero p.q2-sub{display:block!important;margin:0;color:#B9C8F2;font:500 17px/1.5 Inter,system-ui,sans-serif;letter-spacing:0;max-width:520px}' +
  'html.qs2 body .q2-try{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:6px;color:#8FA3DC;font:600 13px Inter,sans-serif}' +
  'html.qs2 body .q2-try button{border:1px solid rgba(185,200,242,.35);background:rgba(255,255,255,.06);color:#E3EAFF;font:600 13px Inter,sans-serif;padding:8px 13px;border-radius:999px;cursor:pointer}' +
  'html.qs2 body .q2-try button:hover{background:rgba(255,255,255,.14)}' +
  'html.qs2 body #kqHome.kqz .kq-hero h2:after,html.qs2 body #kqHome.kqz .kq-hero h2:before{content:none!important;display:none!important}' +
  'html.qs2 body #kqHome.kqz .kq-hero{grid-template-columns:minmax(0,1.15fr) minmax(0,1fr)!important;grid-template-rows:auto!important;column-gap:44px!important;align-items:center!important}' +
  'html.qs2 body #kqHome.kqz .kq-hero>div:not(.kq-ai):not(.kqz-art){grid-column:1!important;grid-row:1!important;align-self:center!important}' +
  'html.qs2 body #kqHome.kqz .kq-hero>.kq-ai{grid-column:2!important;grid-row:1!important;max-width:520px;justify-self:end;width:100%}' +
  'html.qs2 body #page-quiz #kqMine .kq-card.new{border:2px dashed #B9C6E8!important;background:#fff!important}html.qs2 body #page-quiz #kqMine .kq-card.new *{color:#2456F5!important}' +
  '@media (max-width:900px){html.qs2 body #kqHome.kqz .kq-hero{grid-template-columns:1fr!important}html.qs2 body #kqHome.kqz .kq-hero>.kq-ai{grid-column:1!important;grid-row:2!important;justify-self:stretch;max-width:none}}' +
  /* maker card */
  'html.qs2 body #kqHome.kqz .kq-ai{background:#fff!important;border:0!important;border-radius:22px!important;padding:24px!important;box-shadow:0 10px 30px rgba(3,10,40,.25)!important;display:flex!important;flex-direction:column;gap:12px;-webkit-backdrop-filter:none!important;backdrop-filter:none!important}' +
  'html.qs2 body #kqHome.kqz .kq-ai:before{content:"Make a new quiz";font:800 18px "Plus Jakarta Sans",Inter,sans-serif;color:#0E1733}' +
  'html.qs2 body #page-quiz #kqTopic{height:56px!important;box-sizing:border-box;border:1.5px solid #D5DCEA!important;border-radius:14px!important;background:#F7F9FD!important;font:500 17px Inter,sans-serif!important;color:#0E1733!important;padding:0 16px!important;box-shadow:none!important}' +
  'html.qs2 body #page-quiz #kqTopic:focus{border-color:#2456F5!important;background:#fff!important;outline:3px solid rgba(36,86,245,.15)!important}' +
  'html.qs2 body #page-quiz #kqGen{height:56px;border:0!important;border-radius:14px!important;background:#F5B83D!important;background-image:none!important;color:#2C1D00!important;font:800 17px "Plus Jakarta Sans",Inter,sans-serif!important;box-shadow:0 4px 0 #D99A1E!important;text-shadow:none!important}' +
  'html.qs2 body #page-quiz #kqGen:hover{background:#F7C457!important}' +
  'html.qs2 body #page-quiz #sfKqOpt{align-self:flex-start;color:#2456F5!important;font:700 14px Inter,sans-serif!important;background:none!important}' +
  'html.qs2 body #page-quiz #kqGenMsg{color:#5B6688!important;font:500 13px/1.4 Inter,sans-serif!important;text-align:left!important}' +
  /* daily quiz */
  'html.qs2 body #page-quiz #sfDQ{border-radius:20px!important;border:1px solid #E3E8F2!important;box-shadow:none!important;background:#fff!important}' +
  /* section titles */
  'html.qs2 body #kqHome.kqz .kq-sec{margin:4px 0 -12px!important;align-items:baseline}' +
  'html.qs2 body #kqHome.kqz .kq-sec h3{font:800 23px "Plus Jakarta Sans",Inter,sans-serif!important;color:#0E1733!important;letter-spacing:-.3px}' +
  /* grids: no sideways strip on a laptop */
  'html.qs2 body #kqHome.kqz .kq-grid{display:grid!important;grid-template-columns:repeat(auto-fill,minmax(210px,1fr))!important;gap:16px!important;overflow:visible!important;padding:0!important;margin:0!important;scroll-snap-type:none!important;grid-auto-flow:row!important;grid-auto-columns:auto!important}' +
  'html.qs2 body #kqHome.kqz .kq-grid>*{width:auto!important;min-width:0!important;max-width:none!important;flex:none!important}' +
  'html.qs2 body #kqHome.kqz .kq-card,html.qs2 body #kqHome.kqz .kqz-mode{min-height:178px;border-radius:20px!important;box-shadow:0 6px 16px rgba(14,23,51,.12)!important;transition:transform .15s ease,box-shadow .15s ease}' +
  'html.qs2 body #kqHome.kqz .kq-card:hover,html.qs2 body #kqHome.kqz .kqz-mode:hover{transform:translateY(-3px);box-shadow:0 12px 24px rgba(14,23,51,.18)!important}' +
  'html.qs2 body #kqHome.kqz .kq-card:not(.new) .kq-cover{background:linear-gradient(160deg,var(--q2),var(--q2d))!important}' +
  'html.qs2 body #kqHome.kqz .kqz-mode{background:linear-gradient(160deg,var(--q2),var(--q2d))!important;color:#fff!important}' +
  'html.qs2 body #kqHome.kqz .kq-card .t b,html.qs2 body #kqHome.kqz .kqz-mode b{font-family:"Plus Jakarta Sans",Inter,sans-serif!important;font-weight:800!important}' +
  'html.qs2 body #kqHome.kqz .kq-card.new{border:2px dashed #B9C6E8!important;background:#fff!important;color:#2456F5!important;box-shadow:none!important;min-height:0}' +
  'html.qs2 body #kqHome.kqz .kq-card.new *{color:#2456F5!important}' +
  /* play menu */
  'html.qs2 .kq-mbox .kq-cover{background:linear-gradient(160deg,#1E3FA8,#0B1A4A)!important}' +
  /* game screen */
  'html.qs2 #kqGame{background:radial-gradient(circle at 12% 15%,rgba(59,155,255,.45),transparent 40%),radial-gradient(circle at 90% 85%,rgba(245,184,61,.22),transparent 42%),linear-gradient(160deg,#0B1A4A,#1B3FA8)!important}' +
  'html.qs2 #kqGame .kq-c0{background:linear-gradient(160deg,#3B82F6,#1D4ED8)!important}' +
  'html.qs2 #kqGame .kq-c1{background:linear-gradient(160deg,#14B8A6,#0F8A7A)!important}' +
  'html.qs2 #kqGame .kq-c2{background:linear-gradient(160deg,#F38A3C,#C9520F)!important}' +
  'html.qs2 #kqGame .kq-c3{background:linear-gradient(160deg,#22C55E,#15803D)!important}' +
  'html.qs2 #kqGame .kq-c0 .kq-l{color:#1D4ED8!important}html.qs2 #kqGame .kq-c1 .kq-l{color:#0F8A7A!important}html.qs2 #kqGame .kq-c2 .kq-l{color:#C9520F!important}html.qs2 #kqGame .kq-c3 .kq-l{color:#15803D!important}' +
  'html.qs2 #kqGame .kq-tile{box-shadow:0 6px 0 rgba(4,12,40,.35)!important}' +
  'html.qs2 #kqArc{stroke:#2456F5!important}html.qs2 #kqLeft{color:#0B1A4A!important}' +
  '@media (max-width:900px){html.qs2 body #kqHome.kqz .kq-hero{grid-template-columns:1fr;padding:28px 22px!important;gap:22px}html.qs2 body #kqHome.kqz .kq-grid{grid-template-columns:repeat(2,minmax(0,1fr))!important}}';
  document.head.appendChild(css);

  var TRY = ['Photosynthesis', 'Quadratic equations', 'Market structures'];
  function dress(){
    var hero = document.querySelector('#kqHome .kq-hero');
    if (!hero) return;
    var h2 = hero.querySelector('h2');
    if (h2 && h2.textContent !== 'Make a quiz on anything.') h2.textContent = 'Make a quiz on anything.';
    var col = h2 && h2.parentNode;
    if (col && !col.querySelector('.q2-sub')) {
      var p = document.createElement('p'); p.className = 'q2-sub';
      p.textContent = 'Type a topic and get questions in seconds. Play on your own, race the bots, or send it to friends.';
      col.appendChild(p);
      var t = document.createElement('div'); t.className = 'q2-try';
      t.innerHTML = '<span>Try</span>' + TRY.map(function(x){ return '<button type="button">' + x + '</button>'; }).join('');
      t.addEventListener('click', function(e){
        var b = e.target.closest('button'); if (!b) return;
        var i = document.getElementById('kqTopic'); if (!i) return;
        i.value = b.textContent; i.dispatchEvent(new Event('input', {bubbles: true})); i.focus();
      });
      col.appendChild(t);
    }
  }
  new MutationObserver(function(){ dress(); }).observe(document.documentElement, {childList: true, subtree: true});
  dress();
})();
