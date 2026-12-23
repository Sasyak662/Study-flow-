/* Small layout fixes: the quiz editor opens as its own page (no scrolling down to find it). */
(function(){
  var css = document.createElement('style'); css.id = 'sf-uifix-css';
  css.textContent =
    'html.kq-ed:not(#z1):not(#z2) body #page-quiz>#kqHome,html.kq-ed:not(#z1):not(#z2) body #page-quiz>.sfm-tabs{display:none!important}' +
    'html.kq-ed #page-quiz>#kqEd{margin-top:0!important;animation:sfEdIn .35s cubic-bezier(.2,1,.3,1)}@keyframes sfEdIn{from{opacity:0;transform:translateY(16px)}}' +
    '.fc-erow textarea{display:block!important;width:100%!important;box-sizing:border-box!important;min-height:66px;border:1.5px solid #dfe6f5;border-radius:12px;padding:10px 12px;font:500 15px/1.4 Inter,system-ui,sans-serif;color:#0d1b3d;background:#fff;resize:vertical}' +
    '.fc-erow textarea:focus{outline:none;border-color:#2563eb;box-shadow:0 0 0 3px rgba(37,99,235,.15)}' +
    '.fc-erow label{display:block!important;margin-top:6px;font:700 11px/1 Inter,system-ui,sans-serif;letter-spacing:.04em;color:#6b7690}' +
    '@media (prefers-reduced-motion:reduce){html.kq-ed #page-quiz>#kqEd{animation:none}}';
  css.textContent += '.fx-dw{position:relative;min-width:0}.fx-dw>.fx-deck{width:100%}#fcHome .fx-dw>.fx-sh{position:absolute!important;top:22px!important;right:10px!important;left:auto!important;bottom:auto!important;z-index:3;width:34px!important;height:34px!important;min-width:0!important;padding:0!important;margin:0!important;border-radius:50%!important;border:1px solid #dcece9!important;background:#fff!important;box-shadow:0 4px 10px -4px rgba(11,74,67,.5)!important;font-size:15px!important;line-height:1!important;cursor:pointer;display:grid!important;place-items:center;transition:transform .15s}#fcHome .fx-dw>.fx-sh:hover{transform:scale(1.1)}#fcHome .fx-dw>.fx-sh::before,#fcHome .fx-dw>.fx-sh::after{display:none!important}.fx-sh:focus-visible{outline:3px solid #0d9488;outline-offset:2px}';
  document.head.appendChild(css);
  /* a share button on every deck in "Your decks" */
  function decks(){
    document.querySelectorAll('#fcHome .fx-decks > .fx-deck[data-fcset]').forEach(function(t){
      var w = document.createElement('div'); w.className = 'fx-dw'; t.parentNode.insertBefore(w, t); w.appendChild(t);
      var b = document.createElement('button'); b.type = 'button'; b.className = 'fx-sh'; b.textContent = '🔗'; b.title = 'Share this deck'; b.setAttribute('aria-label', 'Share ' + t.dataset.fcset);
      b.onclick = function(e){ e.preventDefault(); e.stopPropagation(); t.click(); var n = 0; (function f(){ var s = document.querySelector('.page.active [data-fcshare]'); if (s && s.offsetParent) { s.click(); return; } if (++n < 20) setTimeout(f, 100); })(); };
      w.appendChild(b);
    });
  }
  setInterval(decks, 600);
  var was = false;
  setInterval(function(){
    var ed = document.getElementById('kqEd'), pg = document.getElementById('page-quiz');
    var open = !!(ed && pg && pg.classList.contains('active') && ed.offsetParent !== null && getComputedStyle(ed).display !== 'none' && ed.offsetHeight > 0);
    if (open && !document.documentElement.classList.contains('kq-ed')) {
      /* only count it as open when the editor is not inside the hidden home (it sits after it) */
      document.documentElement.classList.add('kq-ed');
      try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); }
    } else if (!open && was) document.documentElement.classList.remove('kq-ed');
    was = open;
  }, 200);

  /* ---------- laptop: no Focus Lock anywhere (it is phone only) ---------- */
  function lap(){ return document.documentElement.classList.contains('nofl'); }
  var HIDE = /^\W*(🔒\s*)?(start (a )?|first |new )?focus lock\b|focus lock schedules|block distracting apps|study videos in focus lock|focus lock sessions|auto-lock distracting sites|runs while studystarx is open in a browser with the focus lock extension|^lock 25\+ min/i;
  var BOX = 'li,tr,button,a,[role=button],.iq-go,.ft,.pp-perk,.sx-tile,label,.sfhero-btns .btn,details';
  var FIX = [
    [/,\s*Focus Lock and /g, ' and '], [/ and Focus Lock\b( to block distractions)?/g, ''], [/,\s*Focus Lock\b/g, ''], [/Focus Lock,\s*/g, ''],
    [/,? a focus timer,? and/g, ' and a focus timer'], [/ or start a Focus Lock/g, ''], [/start a Focus Lock/g, 'start a focus session'],
    [/Plan & Focus/g, 'Plan'], [/Focus Lock and the weekly league/g, 'The weekly league'], [/Focus Lock/g, 'focus sessions']
  ];
  function scrub(root){
    if (!lap() || !root) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n, hide = [], edit = [];
    while ((n = w.nextNode())) { var t = n.nodeValue; if (!/focus lock|block distracting apps|auto-lock distracting/i.test(t)) continue; var e = n.parentElement; if (!e || e.closest('script,style,#sfFl2,#page-focuslock')) continue; (HIDE.test(t.trim()) ? hide : edit).push(n); }
    hide.forEach(function(n){
      var e = n.parentElement, b = e.closest(BOX);
      /* the old Plus page: hide the whole schedules section and the Focus Lock perk */
      var sec = e.closest('#ppSched'); if (sec) b = sec;
      var pk = e.closest('#ppPerks'); if (pk) { var c = e; while (c.parentElement && c.parentElement !== pk) c = c.parentElement; if (c !== pk) b = c; }
      if (b && b.id !== 'page-premium' && !b.contains(document.querySelector('.page.active>h1'))) b.style.setProperty('display', 'none', 'important');
      else { var t = n.nodeValue; FIX.forEach(function(f){ t = t.replace(f[0], f[1]); }); n.nodeValue = t; }
    });
    edit.forEach(function(n){ var t = n.nodeValue; FIX.forEach(function(f){ t = t.replace(f[0], f[1]); }); if (t !== n.nodeValue) n.nodeValue = t; });
    root.querySelectorAll && root.querySelectorAll('[title*="Focus Lock"],[aria-label*="Focus Lock"]').forEach(function(e){ var b = e.closest(BOX) || e; if (!b.closest('#page-focuslock')) b.style.setProperty('display', 'none', 'important'); });
    var sched = document.getElementById('ppSched'); if (sched) sched.style.setProperty('display', 'none', 'important');
  }
  var pend = false;
  function later(){ if (pend) return; pend = true; setTimeout(function(){ pend = false; scrub(document.body); }, 120); }
  if (document.body) later(); else document.addEventListener('DOMContentLoaded', later);
  new MutationObserver(function(){ if (lap()) later(); }).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
})();