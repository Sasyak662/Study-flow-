/* AI Personalizer (Story mode): the AI coach page with Nova the robot tutor.
   Start screen: "What's confusing you today?" with 4 big choices built from the student's own data.
   Answers: long answers can be played as a story, one step per screen, with "Still confused" and "Got it". */
(function () {
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function D() { try { return window.data || (typeof data !== 'undefined' ? data : {}) || {}; } catch (e) { return {}; } }
  function day(t) { var x = new Date(t); x.setHours(0, 0, 0, 0); return x.getTime(); }
  var NOVA = '/js/px-nova.webp';
  function exam() {
    var now = day(Date.now()), best = null;
    (D().exams || []).forEach(function (e) { var t = e && e.date ? day(e.date) : NaN; if (!isNaN(t) && t >= now && (!best || t < best.t)) best = { t: t, s: e.subject || 'your' }; });
    if (best) best.days = Math.round((best.t - now) / 864e5);
    return best;
  }
  function weak() {
    var d = D(), subs = ((d.profile && d.profile.subjects) || []).map(function (s) { return String(s).toLowerCase(); }), w = null, t = (d.mx && d.mx.topics) || {};
    Object.keys(t).forEach(function (k) { var o = t[k]; if (!o || o.score == null) return; if (subs.length && subs.indexOf(String(o.subject || '').toLowerCase()) < 0) return; if (!w || o.score < w.score) w = o; });
    return w;
  }
  function subj() { var s = (D().profile && D().profile.subjects) || []; return s[0] || 'your subjects'; }
  function ask(text) {
    var ta = document.getElementById('chatText'), f = document.getElementById('chatForm'); if (!ta || !f) return;
    ta.value = text; ta.dispatchEvent(new Event('input', { bubbles: true }));
    wantStory = true;
    if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  }
  function home() {
    var ex = exam(), wk = weak();
    var h = '<img class="px-nova" src="' + NOVA + '" alt=""><div class="px-lbl">AI Personalizer · tuned to you</div><h1>What’s<br>confusing<br><em>you</em> today?</h1><div class="px-stack">';
    h += wk
      ? '<button type="button" class="px-pill px-p1" data-px-ask="Teach me ' + esc(wk.topic) + ' (' + esc(wk.subject) + ') from the start, step by step."><span class="px-e">🧩</span><span>' + esc(wk.topic) + '<small>Your weakest topic' + (ex ? ' · exam in ' + ex.days + (ex.days === 1 ? ' day' : ' days') : '') + '</small></span></button>'
      : '<button type="button" class="px-pill px-p1" data-px-ask="Ask me 5 quick questions to find my weakest topic, one at a time."><span class="px-e">🧩</span><span>Find my weak topic<small>' + (ex ? 'Your exam is in ' + ex.days + (ex.days === 1 ? ' day' : ' days') : '5 quick questions') + '</small></span></button>';
    h += '<button type="button" class="px-pill px-p2" data-px-snap><span class="px-e">📷</span><span>My homework<small>Snap it, I’ll explain step by step</small></span></button>';
    h += '<button type="button" class="px-pill px-p3" data-px-ask="Give me 5 quick questions on ' + esc(subj()) + ', one at a time, and check each answer."><span class="px-e">🎯</span><span>Test me<small>5 quick questions on ' + esc(subj()) + '</small></span></button>';
    h += '<button type="button" class="px-pill px-p4" data-px-voice><span class="px-e">🎙</span><span>Just talk<small>Live voice tutor</small></span></button></div>';
    return h;
  }
  // ---------- Story player ----------
  function steps(text) {
    text = String(text || '').replace(/\r/g, '').replace(/\*\*/g, '').trim();
    var lines = text.split('\n'), parts = [], cur = null, intro = [];
    var re = /^\s*(?:#+\s*)?(?:step\s*(\d+)\s*[:.)\-–]?|(\d+)[.)])\s*/i;
    lines.forEach(function (l) {
      if (re.test(l)) { if (cur) parts.push(cur); cur = [l.replace(re, '')]; }
      else if (cur) cur.push(l); else intro.push(l);
    });
    if (cur) parts.push(cur);
    var out = parts.map(function (p) { return p.join('\n').trim(); }).filter(Boolean);
    if (out.length < 2) out = text.split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    else if (intro.join('').trim()) out.unshift(intro.join('\n').trim());
    return out.slice(0, 8);
  }
  function isMath(l) { return /[=∫∑√≤≥±×÷^]/.test(l) && l.length < 70 && (l.match(/[a-zA-Z]{4,}/g) || []).length < 3; }
  function card(t) {
    var ls = t.split('\n').map(function (x) { return x.trim(); }).filter(Boolean), m = '', rest = [];
    ls.forEach(function (l) { var x = l.match(/^(.*?:)\s*(.+)$/); if (!m && isMath(l)) m = l; else if (!m && x && isMath(x[2])) { rest.push(x[1]); m = x[2]; } else rest.push(l); });
    var all = rest.join(' '), cut = all.search(/[.!?](\s|$)/), head = cut > 0 && cut < 90 ? all.slice(0, cut + 1) : all.slice(0, 90), body = all.slice(head.length).trim();
    if (head.length < all.length && cut < 0) { head = all.split(' ').slice(0, 8).join(' ') + '…'; body = all; }
    return '<h2>' + esc(head) + '</h2>' + (m ? '<div class="px-fm">' + esc(m) + '</div>' : '') + (body ? '<p class="px-tx">' + esc(body) + '</p>' : '');
  }
  var ov = null, st = null, wantStory = false;
  function show(i) {
    st.i = Math.max(0, Math.min(st.parts.length - 1, i));
    ov.querySelector('.px-bars').innerHTML = st.parts.map(function (_, k) { return '<i class="' + (k < st.i ? 'on' : k === st.i ? 'now' : '') + '"></i>'; }).join('');
    ov.querySelector('.px-k').textContent = 'Step ' + (st.i + 1) + ' of ' + st.parts.length;
    var c = ov.querySelector('.px-card'); c.innerHTML = card(st.parts[st.i]); c.classList.remove('px-in'); void c.offsetWidth; c.classList.add('px-in');
    ov.querySelector('[data-px-got]').textContent = st.i === st.parts.length - 1 ? 'Done ✓' : 'Got it ✓';
  }
  function play(text, title) {
    var p = steps(text); if (p.length < 2) return false;
    if (!ov) {
      ov = document.createElement('div'); ov.className = 'px-story'; ov.setAttribute('role', 'dialog'); ov.setAttribute('aria-label', 'Answer, one step at a time');
      ov.innerHTML = '<div class="px-bars"></div><div class="px-who"><img src="' + NOVA + '" alt=""><div><b></b><small>Made for you by AI Personalizer</small></div><button type="button" class="px-x" aria-label="Close">✕</button></div><div class="px-k"></div><div class="px-card"></div><div class="px-tap"><button type="button" data-px-prev aria-label="Previous step"></button><button type="button" data-px-next aria-label="Next step"></button></div><div class="px-hint">Tap the right side for the next step ›</div><div class="px-acts"><button type="button" class="px-a1" data-px-confused>😕 Still confused</button><button type="button" class="px-a2" data-px-got>Got it ✓</button></div>';
      document.body.appendChild(ov);
    }
    st = { parts: p, i: 0 };
    ov.querySelector('.px-who b').textContent = title ? (title.length > 34 ? title.slice(0, 32) + '…' : title) : 'Your answer';
    ov.classList.add('on'); document.documentElement.classList.add('px-lock'); show(0);
    return true;
  }
  function close() { if (ov) ov.classList.remove('on'); document.documentElement.classList.remove('px-lock'); }
  function lastUser() { var b = document.querySelectorAll('#messages .bubble.user'); var x = b[b.length - 1]; return x ? x.textContent.replace(/^\s*YOU\s*/i, '').trim() : ''; }
  function aiText(b) { var t = b.innerText || ''; b.querySelectorAll('small,button').forEach(function (e) { var x = (e.innerText || '').trim(); if (x) t = t.replace(x, ''); }); return t.trim(); }
  // ---------- page ----------
  var last = '';
  function draw() {
    var pg = document.getElementById('page-coach'); if (!pg) return;
    var cb = pg.querySelector('.chatbox'); if (!cb) return;
    var box = pg.querySelector('.px-home');
    if (!box) { box = document.createElement('div'); box.className = 'px-home'; cb.insertBefore(box, cb.firstChild); }
    var m = document.getElementById('messages');
    var empty = !m || !m.querySelector('.bubble.user');
    pg.classList.toggle('px-empty', empty);
    var html = empty ? home() : '<div class="px-bar"><img src="' + NOVA + '" alt=""><div><b>AI Personalizer</b><small>● Tuned to you</small></div></div>';
    if (html !== last) { box.innerHTML = html; last = html; }
    var dl = document.getElementById('dateLabel'); if (dl && /^coach$/i.test(dl.textContent.trim())) dl.textContent = 'AI PERSONALIZER';
    if (m) m.querySelectorAll('.bubble:not(.user)').forEach(function (b) {
      var sm = b.querySelector('small'); if (sm && /coach/i.test(sm.textContent)) sm.textContent = 'AI PERSONALIZER';
      if (b.querySelector('.px-play') || b.classList.contains('typing')) return;
      var t = aiText(b); if (steps(t).length < 3) return;
      var btn = document.createElement('button'); btn.type = 'button'; btn.className = 'px-play'; btn.textContent = '▶ Play as story'; b.appendChild(btn);
    });
  }
  // open a new long answer as a story once it has finished arriving
  var watchT = 0, lastLen = -1;
  setInterval(function () {
    if (!wantStory || document.body.dataset.sfpage !== 'coach') return;
    var bs = document.querySelectorAll('#messages .bubble:not(.user)'), b = bs[bs.length - 1]; if (!b) return;
    var len = b.textContent.length;
    if (len !== lastLen) { lastLen = len; watchT = Date.now(); return; }
    if (Date.now() - watchT > 1300 && len > 40) { wantStory = false; lastLen = -1; if (steps(aiText(b)).length >= 3) play(aiText(b), lastUser()); }
  }, 400);
  document.addEventListener('submit', function (e) { if (e.target && e.target.id === 'chatForm') wantStory = true; }, true);
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-px-ask],[data-px-snap],[data-px-voice],.px-play,.px-x,[data-px-next],[data-px-prev],[data-px-got],[data-px-confused]'); if (!t) return;
    if (t.dataset.pxAsk) ask(t.dataset.pxAsk);
    else if (t.hasAttribute('data-px-snap')) { var c = document.querySelector('#page-coach .cx-clip') || document.getElementById('cxFile'); if (c) c.click(); }
    else if (t.hasAttribute('data-px-voice')) { var v = document.getElementById('coachVoiceAsk'); if (v) v.click(); }
    else if (t.classList.contains('px-play')) { var b = t.closest('.bubble'); var prevU = b.previousElementSibling; play(aiText(b), prevU && prevU.classList.contains('user') ? prevU.textContent.replace(/^\s*YOU\s*/i, '').trim() : lastUser()); }
    else if (t.classList.contains('px-x')) close();
    else if (t.hasAttribute('data-px-next') || t.hasAttribute('data-px-got')) { if (st.i >= st.parts.length - 1) close(); else show(st.i + 1); }
    else if (t.hasAttribute('data-px-prev')) show(st.i - 1);
    else if (t.hasAttribute('data-px-confused')) { var step = st.parts[st.i]; close(); ask('I’m still confused about this step: "' + step.slice(0, 300) + '". Explain it another way, simpler, with an everyday example.'); }
    setTimeout(draw, 50);
  });
  document.addEventListener('keydown', function (e) { if (!ov || !ov.classList.contains('on')) return; if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') show(st.i + 1); if (e.key === 'ArrowLeft') show(st.i - 1); });
  window.addEventListener('popstate', close);
  setInterval(function () { if (document.body.dataset.sfpage === 'coach') draw(); }, 1000);
  setTimeout(draw, 600);
  window.pxPlay = play;
})();
