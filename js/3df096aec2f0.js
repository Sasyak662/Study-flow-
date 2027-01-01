/* StudyQuest: how to play. The first time only: the buttons at the bottom jump up one by one, like icons in a dock, and a
   short note says what each one does. After the last one it never comes back. A small "You" sign always shows the player. */
(function(){
  if (window.sfQuestGuide) return;
  var at = -1, tag = null, raf = 0, seen = 0;
  var STOPS = [
    ['iqEarn', 'Earn', 'Answer questions to win coins. Coins build your island.'],
    ['iqShop', 'Shop', 'Buy pets, hats and new characters.'],
    ['iqMap', 'Map', 'Finish your island, then open new worlds.'],
    ['sqRunBtn', 'Study Run', 'A quick quiz. Right answers in a row win more coins.'],
    ['iqQ', 'Quests', 'Three small jobs every day. Finish them for gems.']
  ];
  function W(){ return document.getElementById('iqWrap'); }
  function I(){ return window.StudyFlowIsland; }
  function G(){ var d; try { d = data; } catch (e) { d = window.data; } return d.sqGuide || (d.sqGuide = { n: 0 }); }
  function buzz(n){ try { navigator.vibrate && navigator.vibrate(n); } catch (e) {} }
  function open(){ var w = W(); return !!w && w.classList.contains('full') && !!I() && !document.hidden; }
  function panel(){ var p = document.getElementById('iqPanel'); return !!p && !p.hidden || !!document.querySelector('.iq-celeb,.iq-pop,.kq-play,.sq-quiz'); }
  function ready(){ return STOPS.every(function(s){ var b = document.getElementById(s[0]); return b && b.offsetParent; }); }
  function clear(){ var g = document.getElementById('sqgL'); if (g) g.remove(); document.querySelectorAll('.sqg-up').forEach(function(b){ b.classList.remove('sqg-up'); }); }
  function done(){ clear(); at = -1; G().n = 9; try { persist(); } catch (e) {} }
  function show(i){
    clear(); if (i >= STOPS.length) return done(); at = i;
    var s = STOPS[i], b = document.getElementById(s[0]), w = W(); if (!b || !w) return done();
    var g = document.createElement('div'); g.id = 'sqgL'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-label', 'How to play');
    g.innerHTML = '<div class="bb" role="status"><b>' + s[1] + '</b><p>' + s[2] + '</p><footer><span aria-label="' + (i + 1) + ' of ' + STOPS.length + '">' + STOPS.map(function(x, k){ return '<i' + (k === i ? ' class="on"' : '') + '></i>'; }).join('') + '</span><button type="button">' + (i === STOPS.length - 1 ? 'Play' : 'Next') + '</button></footer><u></u></div>';
    w.appendChild(g); place(); b.classList.add('sqg-up'); buzz(20);
    g.onclick = function(e){ e.stopPropagation(); show(i + 1); };
    try { g.querySelector('button').focus({ preventScroll: true }); } catch (e) {}
  }
  function place(e){
    var g = document.getElementById('sqgL'), b = at >= 0 && document.getElementById(STOPS[at][0]), w = W(); if (!g || !b || !w) return;
    if (e) b.style.setProperty('animation', 'none', 'important'); var r = b.getBoundingClientRect(); if (e) b.style.removeProperty('animation'); var R = w.getBoundingClientRect(), c = g.firstChild, k = c.offsetWidth, cx = r.left - R.left + r.width / 2, x = Math.max(12, Math.min(R.width - k - 12, cx - k / 2));
    c.style.left = x + 'px'; c.lastChild.style.left = Math.max(20, Math.min(k - 20, cx - x)) + 'px';
    var low = r.top - R.top > R.height / 2; c.classList.toggle('dn', !low); if (low) { c.style.bottom = R.height - (r.top - R.top) + 46 + 'px'; c.style.top = 'auto'; } else { c.style.top = r.bottom - R.top + 40 + 'px'; c.style.bottom = 'auto'; }
  }
  /* the "You" sign over the player's head */
  function frame(){
    raf = 0; var w = W(); if (!open()) { if (tag) tag.style.display = 'none'; return; }
    raf = requestAnimationFrame(frame);
    if (!tag || !tag.isConnected) { tag = document.createElement('div'); tag.id = 'sqgY'; tag.setAttribute('aria-hidden', 'true'); tag.innerHTML = '<span>You</span><i></i>'; w.appendChild(tag); }
    var p = I()._G && I()._G.p, m = null; try { m = p && window.__sqP(p.px, p.py, 2.1); } catch (e) {}
    var on = !!m && m.vis && !panel(); tag.style.display = on ? '' : 'none'; if (on) tag.style.transform = 'translate(' + m.x.toFixed(1) + 'px,' + m.y.toFixed(1) + 'px)';
  }
  function tick(){
    if (!open()) { seen = 0; if (at >= 0) { clear(); at = -1; } return; }
    if (!raf) raf = requestAnimationFrame(frame);
    if (G().n >= 4) return; /* already shown, also to students who had the old guide */
    if (at >= 0) return;
    if (panel() || !ready()) { seen = 0; return; }
    if (++seen > 2) show(0);
  }
  var c = document.createElement('style'); c.textContent = '#sqgL{position:absolute;inset:0;z-index:4;background:#0a1440a6;cursor:pointer;font-family:Nunito,Inter,system-ui,sans-serif}#sqgL .bb{position:absolute;box-sizing:border-box;width:min(320px,calc(100% - 24px));padding:16px 18px 14px;border-radius:26px;background:#fff;color:#0d1b3d;cursor:auto;animation:sqgIn .28s cubic-bezier(.2,1.4,.4,1)}#sqgL b{display:block;font-size:22px;font-weight:900;line-height:1.15}#sqgL p{margin:4px 0 14px;font-size:16.5px;font-weight:700;line-height:1.35;color:#41507a}#sqgL footer{display:flex;align-items:center;justify-content:space-between}#sqgL footer span{display:flex;gap:6px}#sqgL footer i{width:8px;height:8px;border-radius:50%;background:#cfd9f2}#sqgL footer i.on{width:22px;border-radius:5px;background:#ff7a3c}#sqgL button{min-height:46px;padding:0 26px;border:0;border-radius:16px;background:#ff7a3c;color:#2b0d00;font:900 17px Nunito,Inter,sans-serif;cursor:pointer}#sqgL button:focus-visible{outline:3px solid #0d1b3d;outline-offset:2px}#sqgL u{position:absolute;bottom:-9px;width:20px;height:20px;margin-left:-10px;border-radius:4px;background:#fff;transform:rotate(45deg)}#sqgL .dn u{bottom:auto;top:-9px}' +
    '#iqWrap .sqg-up{position:relative;z-index:6!important;pointer-events:none;animation:sqgUp .95s cubic-bezier(.3,0,.4,1) infinite!important}#iqWrap:has(#sqgL) :has(>.sqg-up){z-index:6!important}@keyframes sqgUp{0%,100%{transform:translateY(0)}40%{transform:translateY(-26px)}58%{transform:translateY(0)}72%{transform:translateY(-9px)}84%{transform:translateY(0)}}@keyframes sqgIn{from{transform:translateY(14px) scale(.94);opacity:0}}' +
    '#sqgY{position:absolute;left:0;top:0;z-index:2;width:0;height:0;pointer-events:none;font:900 14px/1 Nunito,Inter,sans-serif;color:#2b0d00;display:grid;place-items:end center;white-space:nowrap}#sqgY span{position:absolute;left:0;bottom:0;transform:translateX(-50%);padding:6px 11px;border-radius:99px;background:#ffc83d;box-shadow:0 3px 0 #b97f00}#sqgY i{position:absolute;left:-6px;bottom:-7px;border:6px solid transparent;border-top:8px solid #ffc83d;border-bottom:0}' +
    '#iqWrap .iq-hintw,#sqgQ{display:none!important}@media(prefers-reduced-motion:reduce){#iqWrap .sqg-up{animation:none!important;transform:translateY(-14px)}#sqgL .bb{animation:none}}';
  document.head.appendChild(c); addEventListener('resize', place); setInterval(tick, 400);
  window.sfQuestGuide = { start: function(){ clear(); at = -1; seen = 0; G().n = 0; } };
})();
