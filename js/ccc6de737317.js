/* StudyQuest: how to play. Professor Owl says who he is and what to do, and arrows on the ground lead from the
   player to the place to go. The line of arrows gets shorter with every step. */
(function(){
  if (window.sfQuestGuide) return;
  var W = function(){ return document.getElementById('iqWrap'); }, I = function(){ return window.StudyFlowIsland; }, cv, cx, T = null, buzzed = '', lastPath = 0, path = [], here = '', t0 = 0, raf = 0;
  function S(){ return I().state(); }
  function G(){ var d; try { d = data; } catch (e) { d = window.data; } return d.sqGuide || (d.sqGuide = { n: 0 }); }
  function set(n){ G().n = n; buzzed = ''; path = []; lastPath = 0; try { persist(); } catch (e) {} say(); }
  function buzz(ms){ try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  function b(k){ return I()._I.B_().filter(function(x){ return I()._I.KF(x) === k; })[0]; }
  function open(){ var w = W(); return !!w && w.classList.contains('full') && !!I() && !document.hidden; }
  function panel(){ var p = document.getElementById('iqPanel'); return !!p && !p.hidden || !!document.querySelector('.iq-celeb,.iq-pop,#sqgC,.kq-play,.sq-quiz'); }
  /* where to go now */
  function goal(){
    var s = S(), n = G().n, g = I()._G, lib = b('library');
    if (n === 1) return { k: 'owl', x: g.owl.x, y: g.owl.y, dx: g.owl.x + 1, dy: g.owl.y, h: 1.5 };
    if (n >= 2 && n < 4) return lib && place(lib);
    if (n > 3) { var l = I().level(), o = I()._I.B_().filter(function(x){ return !s.built[x.k] && x.lv <= l && I()._I.reqMet(x) && s.coins >= x.cost && (s.gems || 0) >= (x.gem || 0); }).sort(function(a, c){ return a.lv - c.lv || a.cost - c.cost; })[0]; return o ? place(o) : null; }
    return null;
  }
  function place(o){ var d = I()._I.door(o), z = ((o.s || 2) - 1) / 2; return { k: o.k, b: o, x: o.x + z, y: o.y + z, dx: d[0], dy: d[1], h: 1.9 }; }
  var STEP = {
    1: ['Walk to Professor Owl', 'Follow the arrows. Tap the ground to walk, or tap him.'],
    2: ['Build your library', 'Follow the arrows, then press Build. It costs 40 coins and you have enough.'],
    3: ['Answer to earn coins', 'Go into your library and play one quiz. Right answers give you coins.']
  };
  function say(){
    var w = W(); if (!w) return; var n = G().n, e = document.getElementById('sqgB'), on = !!STEP[n] && open() && !panel();
    w.classList.toggle('sqg', on); if (!on) { if (e) e.remove(); return; }
    if (!e) { e = document.createElement('div'); e.id = 'sqgB'; e.setAttribute('role', 'status'); w.appendChild(e); }
    var h = '<i aria-hidden="true">🦉</i><span><b>' + STEP[n][0] + '</b><small>' + STEP[n][1] + '</small></span><em>' + n + ' of 3</em>'; if (e._h !== h) { e._h = h; e.innerHTML = h; }
  }
  function card(kind){
    var o = document.getElementById('sqgC'); if (o) o.remove(); o = document.createElement('div'); o.id = 'sqgC'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'How to play');
    var end = kind === 'end';
    o.innerHTML = '<div><i class="ow" aria-hidden="true">🦉</i>' + (end ? '<h2>You know how to play!</h2><p>The arrows always show your next building. Tap the ? if you want help again.</p><button type="button">Let’s play</button>'
      : '<h2>Hi, I’m Professor Owl!</h2><p>I’m your teacher on this island. I give you a new job every day, and gems when you finish it.</p><ul><li><i>❓</i><span><b>Answer questions</b>from your own subjects</span></li><li><i>🪙</i><span><b>Win coins</b>for every right answer</span></li><li><i>🏗️</i><span><b>Build your island</b>and open new worlds</span></li></ul><button type="button">Show me around</button>') + '</div>';
    (W() || document.body).appendChild(o); var q = o.querySelector('button'); q.focus(); buzz(30);
    q.onclick = function(){ o.remove(); if (!end) set(1); };
  }
  function arrive(g){
    if (buzzed === g.k + G().n) return; buzzed = g.k + G().n; buzz([60, 40, 60]);
    if (G().n === 1) { var e = document.getElementById('sqgB'); if (e) { e._h = ''; e.innerHTML = '<i aria-hidden="true">🦉</i><span><b>You found me!</b><small>Tap me any day to see your quests.</small></span><em>✓</em>'; } G().n = 0.5; setTimeout(function(){ set(S().built.library ? 3 : 2); }, 2600); }
  }
  function proj(x, y, h){ var p = null; try { p = window.__sqP(x, y, h); } catch (e) {} if (!p) try { p = I()._I.p2(x, y); p.vis = true; p.y -= (h || 0) * 26; } catch (e) {} return p; }
  /* the points from the player to the goal: along the tiles the player will really walk on */
  function route(g){
    var p = I()._G.p, now = performance.now(); if (p.path && p.path.length) { var l = p.path[p.path.length - 1]; if (Math.abs(l[0] - g.dx) + Math.abs(l[1] - g.dy) < 1.5) return smooth([[p.px, p.py]].concat(p.path)); }
    var k = p.x + ',' + p.y + g.k; if (k !== here || now - lastPath > 1500) { here = k; lastPath = now; try { path = I()._I.pth(p.x, p.y, g.dx, g.dy) || [[g.dx, g.dy]]; } catch (e) { path = [[g.dx, g.dy]]; } }
    return smooth([[p.px, p.py]].concat(path));
  }
  function smooth(P){ if (P.length < 4) return P; var o = [P[0]]; for (var i = 1; i < P.length - 1; i++) o.push([(P[i][0] + P[i + 1][0]) / 2, (P[i][1] + P[i + 1][1]) / 2]); o.push(P[P.length - 1]); return o; }
  function frame(t){
    raf = 0; if (!open()) { if (cv) cv.style.display = 'none'; say(); return; }
    raf = requestAnimationFrame(frame); var w = W();
    if (!cv || !cv.isConnected) { cv = document.createElement('canvas'); cv.id = 'sqgT'; w.appendChild(cv); cx = cv.getContext('2d'); }
    var A = w.clientWidth, H = w.clientHeight, r = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(A * r) || cv.height !== Math.round(H * r)) { cv.width = Math.round(A * r); cv.height = Math.round(H * r); }
    cx.setTransform(r, 0, 0, r, 0, 0); cx.clearRect(0, 0, A, H);
    var g = panel() ? null : goal(); cv.style.display = g ? '' : 'none'; if (!g) return;
    var P = route(g), len = 0, seg = [], i; for (i = 1; i < P.length; i++) { var d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); seg.push(d); len += d; }
    var p = I()._G.p, near = Math.abs(p.px - g.dx) + Math.abs(p.py - g.dy) < 1.2; if (near && G().n < 4) arrive(g);
    var still = matchMedia('(prefers-reduced-motion:reduce)').matches, off = still ? .35 : (t / 900) % .62;
    if (!near) for (var s = .35 + off; s < len; s += .62) {
      var q = s; for (i = 0; i < seg.length && q > seg[i]; i++) q -= seg[i]; if (i >= seg.length) break;
      var a = P[i], c = P[i + 1], f = seg[i] ? q / seg[i] : 0, m = proj(a[0] + (c[0] - a[0]) * f, a[1] + (c[1] - a[1]) * f, .06), v = proj(a[0] + (c[0] - a[0]) * Math.min(1, f + .1), a[1] + (c[1] - a[1]) * Math.min(1, f + .1), .06);
      if (!m || !v || !m.vis) continue; var an = Math.atan2(v.y - m.y, v.x - m.x), z = Math.max(8, Math.min(15, A / 38));
      cx.save(); cx.translate(m.x, m.y); cx.scale(1, .72); cx.rotate(Math.atan2(Math.sin(an) / .72, Math.cos(an))); cx.globalAlpha = Math.min(1, s * 1.6, (len - s) * 2 + .3);
      cx.beginPath(); cx.moveTo(-z * .7, -z); cx.lineTo(z * .15, 0); cx.lineTo(-z * .7, z); cx.lineTo(-z * .02, z); cx.lineTo(z * .95, 0); cx.lineTo(-z * .02, -z); cx.closePath(); cx.lineJoin = 'round'; cx.lineWidth = 5; cx.strokeStyle = '#0b2466'; cx.stroke(); cx.fillStyle = '#ffd23d'; cx.fill(); cx.restore();
    }
    /* the ring and the pointing hand on the place itself */
    var e = proj(g.dx, g.dy, .05), hd = proj(g.x, g.y, g.h); if (e && e.vis) { var k = still ? .5 : (t / 1100) % 1; cx.globalAlpha = 1 - k; cx.lineWidth = 5; cx.strokeStyle = '#ffd23d'; cx.beginPath(); cx.ellipse(e.x, e.y, 12 + k * 26, 8 + k * 17, 0, 0, 7); cx.stroke(); cx.globalAlpha = 1; }
    if (hd && hd.vis && G().n === 1) { cx.beginPath(); cx.arc(hd.x, hd.y, 27, 0, 7); cx.fillStyle = '#fff'; cx.fill(); cx.lineWidth = 4; cx.strokeStyle = '#ffd23d'; cx.stroke(); cx.font = '34px system-ui'; cx.textAlign = 'center'; cx.fillStyle = '#000'; cx.fillText('🦉', hd.x, hd.y + 12); }
    if (hd && hd.vis && G().n < 4) { cx.font = '38px system-ui'; cx.textAlign = 'center'; cx.fillText('👇', Math.max(26, Math.min(A - 26, hd.x)), Math.max(150, hd.y - 34 - (still ? 0 : Math.abs(Math.sin(t / 260)) * 12))); }
  }
  function tick(){
    if (!open()) return say();
    var w = W(), n = G().n;
    if (n === 0.5 && !t0) t0 = 1; else if (n === 0.5 && !document.getElementById('sqgB')) set(S().built.library ? 3 : 2);
    if (!w.querySelector('#sqgQ')) { var q = document.createElement('button'); q.type = 'button'; q.id = 'sqgQ'; q.textContent = '?'; q.setAttribute('aria-label', 'How to play'); q.onclick = function(){ card(); }; w.appendChild(q); }
    if (n === 0 && !document.getElementById('sqgC')) { if (S().built.library) set(4); else card(); }
    if (n === 2 && S().built.library) set(3);
    /* the step ends with the first coins won in a quiz (building first settles its own coins and XP) */
    var c3 = +S().coins || 0; if (n === 3 && (!G().t || Date.now() - G().t < 5000)) { G().t = G().t || Date.now(); G().c = c3; }
    if (n === 3 && c3 < G().c) G().c = c3;
    if (n === 3 && c3 > G().c && !panel()) { set(4); if (!document.getElementById('sqgC')) card('end'); }
    say(); if (!raf) raf = requestAnimationFrame(frame);
  }
  var c = document.createElement('style'); c.textContent = '#sqgT{position:absolute;inset:0;width:100%;height:100%;z-index:1;pointer-events:none}#sqgB{position:absolute;z-index:6;left:50%;top:calc(84px + env(safe-area-inset-top));transform:translateX(-50%);box-sizing:border-box;width:min(430px,calc(100% - 24px));display:flex;align-items:center;gap:12px;padding:12px 16px 13px 12px;border-radius:24px;background:#fff;border-bottom:6px solid #c6d4f4;color:#0d1b3d;font-family:Nunito,Inter,system-ui,sans-serif;pointer-events:none}#sqgB i{font-style:normal;font-size:40px;line-height:1}#sqgB span{flex:1}#sqgB b{display:block;font-size:19px;font-weight:900;line-height:1.2}#sqgB small{display:block;margin-top:2px;font-size:15px;font-weight:700;line-height:1.3;color:#41507a}#sqgB em{align-self:flex-start;font-style:normal;font-weight:800;font-size:13.5px;color:#41507a;white-space:nowrap}#iqWrap.sqg .iq-hintw{visibility:hidden}#sqgQ{position:absolute;z-index:5;right:16px;top:calc(158px + env(safe-area-inset-top));width:48px;height:48px;border:0;border-bottom:5px solid #c6d4f4;border-radius:50%;background:#fff;color:#0d1b3d;font:900 23px Nunito,Inter,sans-serif;cursor:pointer}#iqWrap:not(.full) #sqgQ{display:none}#iqWrap.sqg #sqgQ{display:none}' +
    '#sqgC{position:absolute;inset:0;z-index:30;display:grid;place-items:center;padding:16px;background:#0a1440b8;font-family:Nunito,Inter,system-ui,sans-serif;color:#0d1b3d}#sqgC>div{box-sizing:border-box;width:min(420px,100%);max-height:100%;overflow:auto;padding:20px 22px 24px;border-radius:36px;background:#fff;text-align:center}#sqgC .ow{display:block;font-style:normal;font-size:92px;line-height:1.05}#sqgC h2{margin:4px 0 7px;font-size:28px;font-weight:900;line-height:1.15;color:#0d1b3d}#sqgC p{margin:0;font-size:17px;font-weight:600;line-height:1.4;color:#41507a}#sqgC ul{display:grid;gap:9px;margin:18px 0 0;padding:0;list-style:none;text-align:left}#sqgC li{display:flex;align-items:center;gap:14px;padding:11px 15px;border-radius:20px;background:#eef3ff}#sqgC li:nth-child(2){background:#fff3cc}#sqgC li:nth-child(3){background:#e2f7ea}#sqgC li i{font-style:normal;font-size:32px}#sqgC li span{font-size:15.5px;font-weight:600;color:#41507a}#sqgC li b{display:block;font-size:18px;font-weight:900;color:#0d1b3d}#sqgC button{width:100%;margin-top:20px;padding:16px;border:0;border-bottom:7px solid #3c8f04;border-radius:22px;background:#58c80a;color:#0c2600;font:900 20px Nunito,Inter,sans-serif;cursor:pointer}#sqgC button:focus-visible,#sqgQ:focus-visible{outline:3px solid #ffd23d;outline-offset:3px}@media(max-height:560px){#sqgB{top:66px;left:16px;transform:none;width:340px}#sqgC .ow{font-size:56px}#sqgC>div{width:min(640px,100%)}#sqgC ul{grid-template-columns:repeat(3,1fr)}}';
  document.head.appendChild(c); setInterval(tick, 500);
  window.sfQuestGuide = { start: function(){ set(0); }, step: set };
})();
