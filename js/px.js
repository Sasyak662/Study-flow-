/* AI Personalizer: the AI coach page with a bento start screen built from the student's own data
   (next exam, weakest topic, homework photo, last question). */
(function () {
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function D() { try { return window.data || (typeof data !== 'undefined' ? data : {}) || {}; } catch (e) { return {}; } }
  function name() { var d = D(); return ((d.profile && d.profile.name) || '').split(' ')[0]; }
  function day(t) { var x = new Date(t); x.setHours(0, 0, 0, 0); return x.getTime(); }
  function exam() {
    var now = day(Date.now()), best = null;
    (D().exams || []).forEach(function (e) { var t = e && e.date ? day(e.date) : NaN; if (!isNaN(t) && t >= now && (!best || t < best.t)) best = { t: t, s: e.subject || 'Exam' }; });
    if (!best) return null;
    best.days = Math.round((best.t - now) / 864e5);
    best.when = new Date(best.t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    return best;
  }
  function weak() {
    var d = D(), subs = ((d.profile && d.profile.subjects) || []).map(function (s) { return String(s).toLowerCase(); }), w = null;
    var t = (d.mx && d.mx.topics) || {};
    Object.keys(t).forEach(function (k) { var o = t[k]; if (!o || o.score == null) return; if (subs.length && subs.indexOf(String(o.subject || '').toLowerCase()) < 0) return; if (!w || o.score < w.score) w = o; });
    return w;
  }
  function lastAsk() { try { var l = localStorage.getItem('px-last'); if (l) return l; } catch (e) {} var c = D().chat || []; for (var i = c.length - 1; i >= 0; i--) if (c[i] && c[i].role === 'user' && c[i].content) return String(c[i].content); return ''; }
  function week() {
    var on = {}, today = day(Date.now());
    (D().sessions || []).forEach(function (s) { if (s && s.date) on[day(s.date)] = 1; });
    (D().hist || []).forEach(function (h) { if (h && h.d) on[day(h.d)] = 1; });
    var out = ''; for (var i = 6; i >= 0; i--) { var t = today - i * 864e5; out += '<i class="' + (i === 0 ? 't' : on[t] ? 'on' : '') + '"></i>'; } return out;
  }
  function ask(text) {
    var ta = document.getElementById('chatText'), f = document.getElementById('chatForm'); if (!ta || !f) return;
    ta.value = text; ta.dispatchEvent(new Event('input', { bubbles: true }));
    if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
  }
  function bento() {
    var ex = exam(), wk = weak(), la = lastAsk(), n = name();
    var h = '<div class="px-top"><img src="/js/px-robot.webp" alt=""><div><small>AI Personalizer</small><b>' + esc(new Date().getHours() < 12 ? 'Morning' : new Date().getHours() < 17 ? 'Afternoon' : 'Evening') + (n ? ', ' + esc(n) : '') + ' 👋</b></div></div><div class="px-bento">';
    h += ex
      ? '<button type="button" class="px-bx px-ex" data-px-ask="My ' + esc(ex.s) + ' exam is in ' + ex.days + ' days. Make me a day-by-day revision plan for it."><span class="px-k">' + esc(ex.s) + ' exam in</span><span class="px-big">' + ex.days + '</span><span class="px-d">' + (ex.days === 1 ? 'day' : 'days') + ' · ' + esc(ex.when) + '</span><span class="px-wk">' + week() + '</span></button>'
      : '<button type="button" class="px-bx px-ex" data-px-go="timetable"><span class="px-k">Next exam</span><span class="px-big px-plus">+</span><span class="px-d">Add your exam date and I’ll plan for it</span><span class="px-wk">' + week() + '</span></button>';
    h += wk
      ? '<button type="button" class="px-bx px-wkk" data-px-ask="Teach me ' + esc(wk.topic) + ' (' + esc(wk.subject) + ') from the start, step by step, then check me with one question."><span class="px-k">Fix first</span><b>' + esc(wk.topic) + '</b><span class="px-g" style="--p:' + Math.round(wk.score) + '%"><span>' + Math.round(wk.score) + '%</span></span></button>'
      : '<button type="button" class="px-bx px-wkk" data-px-ask="Give me 5 quick questions to find my weakest topic, one at a time."><span class="px-k">Find my</span><b>weak topic</b><span class="px-g" style="--p:0%"><span>?</span></span></button>';
    h += '<button type="button" class="px-bx px-snap" data-px-snap><span class="px-k">Stuck?</span><b>Snap your homework</b><span class="px-cam">📷</span></button>';
    if (la) h += '<button type="button" class="px-bx px-cont" data-px-ask="' + esc('Let’s continue: ' + la.slice(0, 160)) + '"><span class="px-th">↻</span><span class="px-ct"><b>' + esc(la.length > 46 ? la.slice(0, 44) + '…' : la) + '</b><small>Pick up where you left off</small></span><span class="px-go">›</span></button>';
    h += '</div><div class="px-sug"><button type="button" data-px-ask="Give me 5 quick questions on my subjects, one at a time, and check each answer.">🎯 Quiz me</button><button type="button" data-px-ask="Make me a 7-day study plan for my subjects and exams.">🗓 Plan my week</button><button type="button" data-px-voice>🎙 Talk live</button></div>';
    return h;
  }
  var last = '';
  function draw() {
    var pg = document.getElementById('page-coach'); if (!pg) return;
    var cb = pg.querySelector('.chatbox'); if (!cb) return;
    var box = pg.querySelector('.px-home');
    if (!box) { box = document.createElement('div'); box.className = 'px-home'; cb.insertBefore(box, cb.firstChild); }
    var m = document.getElementById('messages');
    var empty = !m || !m.querySelector('.bubble.user');
    pg.classList.toggle('px-empty', empty);
    var html = empty ? bento() : '<div class="px-bar"><img src="/js/px-robot.webp" alt=""><div><b>AI Personalizer</b><small>● Tuned to you</small></div></div>';
    if (html !== last) { box.innerHTML = html; last = html; }
    var dl = document.getElementById('dateLabel'); if (dl && /^coach$/i.test(dl.textContent.trim())) dl.textContent = 'AI PERSONALIZER';
    pg.querySelectorAll('.bubble small').forEach(function (s) { if (/coach/i.test(s.textContent)) s.textContent = 'AI PERSONALIZER'; });
  }
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('#page-coach [data-px-ask],#page-coach [data-px-go],#page-coach [data-px-snap],#page-coach [data-px-voice]'); if (!t) return;
    if (t.dataset.pxAsk) ask(t.dataset.pxAsk);
    else if (t.dataset.pxGo) { try { go(t.dataset.pxGo); } catch (x) {} }
    else if (t.hasAttribute('data-px-snap')) { var c = document.querySelector('#page-coach .cx-clip') || document.getElementById('cxFile'); if (c) c.click(); }
    else { var v = document.getElementById('coachVoiceAsk'); if (v) v.click(); }
    setTimeout(draw, 50);
  });
  document.addEventListener('submit', function (e) { if (e.target && e.target.id === 'chatForm') { var t = document.getElementById('chatText'); var v = t && t.value.trim(); if (v && !/^Let’s continue: /.test(v)) try { localStorage.setItem('px-last', v.slice(0, 200)); } catch (x) {} } }, true);
  setInterval(function () { if (document.body.dataset.sfpage === 'coach') draw(); }, 1000);
  setTimeout(draw, 600);
})();
