(function(){
  /* "I'm completely lost": pick a chapter, get a lesson that starts from zero. Lessons are shared per syllabus and chapter,
     so most open for free; a brand-new one uses 1 AI question. Saved lessons reopen offline for free. */
  if (window.__sfLost) return; window.__sfLost = 1;
  var KEY = 'sf-lost-v1', sub = '', busy = '', view = null, picks = {}, err = '', loadingCh = '', openT = '', loadT = '';
  /* Topics open up into the chapters inside them (worked out once and shared between students) */
  (function(){ var c = document.createElement('style'); c.textContent = '#page-lost .lo-sub{display:flex!important;flex-wrap:wrap;gap:7px;padding:2px 0 14px 4px!important;grid-column:1/-1;width:100%;box-sizing:border-box}#page-lost .lo-sub span{flex:0 1 auto!important;min-width:0!important;max-width:100%;white-space:normal;line-height:1.3;text-align:left;box-sizing:border-box;display:inline-flex;align-items:center;padding:8px 13px;border-radius:999px;background:#EEF3FF;color:#1D2F7A;font:600 13.5px Inter,sans-serif;cursor:pointer;border:1px solid #DCE5FB}#page-lost .lo-sub span:hover{background:#E0E9FF}#page-lost .lo-sub span.all{background:#fff;color:#2456F5;border-color:#C9D6F6}#page-lost .lo-sub em{font-style:normal;color:#6B7596;font-size:13px;padding:8px 2px}#page-lost .lo-chs button u.n{text-decoration:none;font-size:12.5px;color:#6B7596;font-weight:600;white-space:nowrap}html:not(.lap) #page-lost .lo-chs button u.n{font:700 12.5px Inter,sans-serif!important;color:#1546d2!important;background:var(--rd-tint,#EEF3FF);border-radius:999px;padding:7px 11px}html:not(.lap) #page-lost .lo-chs button u.n::after{content:none!important;display:none!important}'; document.head.appendChild(c); })();
  function D() { try { return typeof data !== 'undefined' ? data : window.data; } catch (e) { return window.data; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function prof() { var d = D(); return (d && d.profile) || {}; }
  function save() { try { persist(); } catch (e) {} }
  function tell(m) { try { window.sfNotify ? sfNotify(m) : toast(m); } catch (e) {} }
  function saved() { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  // saved lessons belong to one student and one class: another class or another account never gets the wrong lesson
  function crs() { var p = prof(), c = window.sfCanon, g = p.grade || '', b = p.curriculum || p.level || ''; return c ? c.grade(g) + '|' + c.board(b, g) : g + '|' + b; }
  function mine() { var k = crs(); return saved().filter(function (x) { return !x.k || x.k === k; }); }
  function keep(item) { item.k = crs(); var l = saved().filter(function (x) { return !(x.s === item.s && x.c === item.c && (!x.k || x.k === item.k)); }); l.unshift(item); try { localStorage.setItem(KEY, JSON.stringify(l.slice(0, 24))); } catch (e) {} }
  function subjects() {
    var d = D() || {}, s = (prof().subjects || []).slice();
    (d.exams || []).forEach(function (e) { if (e.subject && !s.some(function (x) { return window.sfSameSubject ? sfSameSubject(x, e.subject) : x === e.subject; })) s.push(window.sfSubjectName ? sfSubjectName(e.subject) : e.subject); });
    return s.length ? s : ['Mathematics', 'Science', 'English'];
  }
  function chOf(s) { var d = D(); d.exCh = d.exCh || {}; return d.exCh[s] || (d.exCh[s] = { list: [], done: {}, rew: {} }); }
  function host() { return document.querySelector('#page-lost .lo'); }
  function render() {
    var h = host(); if (!h) return;
    if (view) return lessonHtml(h);
    if (!sub) sub = subjects()[0];
    var c = chOf(sub), list = c.list, rec = mine().slice(0, 12);
    var out = '<div class="lo-hero"><span class="lo-badge">🆘 I’m completely lost</span><h1>Start any chapter from zero</h1><p>Pick a topic, then the chapter you don’t understand. You’ll get a lesson in simple words, step by step, with a quick check at the end.</p></div>';
    out += '<div class="lo-card"><div class="lo-step"><b>1</b><span>Pick a subject</span></div><div class="lo-subs">' + subjects().map(function (s) { return '<button type="button" data-lo="sub" data-s="' + esc(s) + '"' + (s === sub ? ' class="on"' : '') + '>' + esc(s) + '</button>'; }).join('') + '</div>';
    out += '<div class="lo-step"><b>2</b><span>Which topic are you lost in?</span></div>';
    if (loadingCh === sub) out += '<div class="lo-load"><i></i>Getting the chapters for ' + esc(sub) + '…</div>';
    else if (list.length) out += '<div class="lo-chs">' + list.map(function (ch) {
      var b = busy === sub + '|' + ch, P = (c.parts || {})[ch] || [], isOpen = openT === sub + '|' + ch;
      var btn = '<button type="button" data-lo="topic" data-c="' + esc(ch) + '"' + (busy ? ' disabled' : '') + ' aria-expanded="' + isOpen + '"><span>' + esc(ch) + '</span>' +
        (b ? '<u>…</u>' : P.length ? '<u class="n">' + P.length + (P.length === 1 ? ' chapter ' : ' chapters ') + (isOpen ? '▴' : '▾') + '</u>' : '<u>' + (loadT === sub + '|' + ch ? '…' : '›') + '</u>') + '</button>';
      if (isOpen && P.length) btn += '<div class="lo-sub">' + P.map(function (x) { return '<span role="button" tabindex="0" data-lo="open" data-c="' + esc(x) + '">' + esc(x) + '</span>'; }).join('') +
        '<span role="button" tabindex="0" class="all" data-lo="open" data-c="' + esc(ch) + '">Whole topic</span></div>';
      return btn; }).join('') + '</div>';
    else out += '<p class="lo-none">No chapter list yet for ' + esc(sub) + '.</p><button type="button" class="lo-b" data-lo="fetch">Get the chapter list</button>';
    out += '<form class="lo-own" data-lo="own"><input maxlength="80" placeholder="Or type any topic" aria-label="Type a chapter"><button type="submit"' + (busy ? ' disabled' : '') + '>Teach me</button></form>';
    if (busy) out += '<p class="lo-busy"><i></i>Writing your lesson… (about 15 seconds)</p>';
    if (err) out += '<p class="lo-err">' + esc(err) + '</p>';
    out += '<small class="lo-cost">Free when another student already opened this chapter. A brand-new lesson uses 1 AI question.</small></div>';
    if (rec.length) out += '<div class="lo-card"><h2>Your lessons</h2><div class="lo-rec">' + rec.map(function (r, i) { return '<button type="button" data-lo="rec" data-i="' + i + '"><b>' + esc(r.c) + '</b><small>' + esc(r.s) + '</small></button>'; }).join('') + '</div></div>';
    h.innerHTML = out;
  }
  function lessonHtml(h) {
    var L = view.l, done = view.ans || {};
    var out = '<button type="button" class="lo-back" data-lo="back">‹ All chapters</button>';
    out += '<div class="lo-lh"><span class="lo-badge">' + esc(view.s) + '</span><h1>' + esc(L.title || view.c) + '</h1>' + (L.why ? '<p>' + esc(L.why) + '</p>' : '') + '</div>';
    if (L.big) out += '<div class="lo-big"><b>💡 The big idea</b><p>' + esc(L.big) + '</p></div>';
    out += '<ol class="lo-steps">' + (L.steps || []).map(function (st) { return '<li><div><h3>' + esc(st.h) + '</h3><p>' + esc(st.t) + '</p>' + (st.eg ? '<p class="lo-eg"><b>Example:</b> ' + esc(st.eg) + '</p>' : '') + '</div></li>'; }).join('') + '</ol>';
    if ((L.words || []).length) out += '<div class="lo-card"><h2>📘 Key words</h2><dl class="lo-words">' + L.words.map(function (w) { return '<div><dt>' + esc(w.w) + '</dt><dd>' + esc(w.m) + '</dd></div>'; }).join('') + '</dl></div>';
    if ((L.check || []).length) {
      out += '<div class="lo-card"><h2>✅ Quick check</h2>' + L.check.map(function (q, qi) {
        var a = done[qi];
        return '<div class="lo-q"><p>' + (qi + 1) + '. ' + esc(q.q) + '</p><div>' + (q.o || []).map(function (o, oi) {
          var c = a == null ? '' : oi === +q.a ? ' ok' : oi === a ? ' bad' : ' dim';
          return '<button type="button" class="lo-o' + c + '" data-lo="ans" data-q="' + qi + '" data-o="' + oi + '"' + (a != null ? ' disabled' : '') + '>' + esc(o) + '</button>';
        }).join('') + '</div>' + (a != null && q.why ? '<p class="lo-why">' + esc(q.why) + '</p>' : '') + '</div>';
      }).join('');
      var n = Object.keys(done).length, right = Object.keys(done).filter(function (k) { return done[k] === +L.check[k].a; }).length;
      if (n === L.check.length) out += '<div class="lo-score">' + (right === n ? '🎉 ' + right + ' out of ' + n + '! You’ve got the basics.' : right + ' out of ' + n + '. Read the steps again, then try a practice quiz.') + '</div>';
      out += '</div>';
    }
    out += '<div class="lo-next">' + (L.next ? '<p>' + esc(L.next) + '</p>' : '') + '<div><button type="button" class="lo-b p" data-lo="practise">⚡ Practise this chapter</button><button type="button" class="lo-b" data-lo="back">Pick another chapter</button></div>' + (window.sfWrong ? '<button type="button" class="sfw-b" data-lo="wrong">🚩 Something here is wrong</button>' : '') + '</div>';
    h.innerHTML = out;
  }
  function parseJ(t) { t = String(t || ''); var a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b < a) return null; try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { try { return JSON.parse(t.slice(a, b + 1).replace(/,\s*([}\]])/g, '$1')); } catch (er) { return null; } } }
  function openLesson(s, ch) {
    var have = mine().filter(function (x) { return x.s === s && x.c === ch; })[0];
    if (have) { view = { s: s, c: ch, l: have.l, ans: {} }; render(); var v0 = view; if (window.sfWrong) sfWrong.fresh(v0, have.at, function (l) { put(v0, l); }); return top(); }
    if (navigator.onLine === false) { err = 'You’re offline. Connect to the internet to open a new lesson.'; return render(); }
    var p = prof(); busy = s + '|' + ch; err = ''; render();
    fetch('/api/ai', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ purpose: 'lesson', user: 'Lesson', subject: s, chapter: ch, syllabus: p.curriculum || p.level || '', grade: p.grade || '' }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        busy = '';
        if (!x.ok) { err = (x.j && x.j.error) || 'Could not open the lesson. Try again.'; return render(); }
        var l = parseJ(x.j.text);
        if (!l || !Array.isArray(l.steps) || !l.steps.length) { err = 'Could not open the lesson. Try again.'; return render(); }
        l.check = (l.check || []).filter(function (q) { return q && q.q && Array.isArray(q.o) && q.o.length >= 2 && q.o[+q.a] != null; }).slice(0, 3);
        keep({ s: s, c: ch, l: l, at: Date.now() });
        view = { s: s, c: ch, l: l, ans: {} }; render(); top();
        try { window.sfTrack && sfTrack('lost_lesson'); } catch (e) {}
      })
      .catch(function () { busy = ''; err = 'Could not open the lesson. Check your internet and try again.'; render(); });
  }
  // a corrected lesson takes the place of the old one
  function put(v, l) { keep({ s: v.s, c: v.c, l: l, at: Date.now() }); if (view === v) { v.l = l; v.ans = {}; render(); } }
  function top() { try { var pg = document.getElementById('page-lost'); window.scrollTo(0, 0); pg && pg.scrollIntoView && 0; } catch (e) {} }
  function fetchCh(s) {
    var p = prof(); loadingCh = s; render();
    fetch('/api/quizbank', { method: 'POST', headers: (function () { var h = { 'Content-Type': 'application/json' }; try { var t = localStorage.getItem('sf-session'); if (t) h.Authorization = 'Bearer ' + t; } catch (e) {} return h; })(), body: JSON.stringify({ action: 'chapters', subject: s, syllabus: p.curriculum || p.level || '', grade: p.grade || '' }) })
      .then(function (r) { return r.json(); }).then(function (j) { loadingCh = ''; if (j && Array.isArray(j.chapters)) { var c = chOf(s); if (!c.list.length) c.list = j.chapters.slice(0, 30); save(); } else err = (j && j.error) || 'Could not get the chapter list.'; render(); })
      .catch(function () { loadingCh = ''; err = 'Could not get the chapter list. Type the chapter instead.'; render(); });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#page-lost [data-lo]'); if (!b || b.tagName === 'FORM') return;
    var a = b.dataset.lo;
    if (a === 'sub') { sub = b.dataset.s; err = ''; render(); if (!chOf(sub).list.length && !picks[sub]) { picks[sub] = 1; fetchCh(sub); } }
    else if (a === 'open') { if (!busy) openLesson(sub, b.dataset.c); }
    else if (a === 'topic') {
      var t = b.dataset.c, k = sub + '|' + t, P = (chOf(sub).parts || {})[t] || [];
      if (P.length) { openT = openT === k ? '' : k; return render(); }
      if (loadT) return;
      if (!window.sfTopicChapters) return openLesson(sub, t);
      var s0 = sub; loadT = k; render();
      sfTopicChapters(s0, [t]).then(function (m) { loadT = ''; if ((m[t] || []).length) { openT = k; render(); } else openLesson(s0, t); })
        .catch(function () { loadT = ''; openLesson(s0, t); });
    }
    else if (a === 'fetch') fetchCh(sub);
    else if (a === 'rec') { var r = mine()[+b.dataset.i]; if (r) { view = { s: r.s, c: r.c, l: r.l, ans: {} }; render(); top(); } }
    else if (a === 'wrong') { var vw = view; sfWrong.lesson(vw, function (l) { put(vw, l); }); }
    else if (a === 'back') { view = null; render(); top(); }
    else if (a === 'ans') {
      var qi = +b.dataset.q; if (view.ans[qi] != null) return; view.ans[qi] = +b.dataset.o;
      if (+view.l.check[qi].a === view.ans[qi]) { try { window.dispatchEvent(new CustomEvent('sf:reward', { detail: { coins: 3, src: 'review' } })); } catch (er) {} }
      render();
    }
    else if (a === 'practise') {
      var t = view ? view.c : ''; try { go('quiz'); } catch (er) {}
      setTimeout(function () { var i = document.getElementById('kqTopic'); if (i) { i.value = t; i.dispatchEvent(new Event('input', { bubbles: true })); try { i.focus(); } catch (er) {} } }, 350);
    }
  });
  document.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('#page-lost .lo-sub span')) { e.preventDefault(); e.target.click(); } });
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f.closest || !f.closest('#page-lost') || f.dataset.lo !== 'own') return; e.preventDefault();
    var v = String(f.querySelector('input').value || '').trim().slice(0, 80); if (!v || busy) return; openLesson(sub, v);
  });
  // open from elsewhere (Exams chapters): sfLost.open(subject, chapter)
  window.sfLost = { open: function (s, ch) { try { go('lost'); } catch (e) {} sub = s; view = null; setTimeout(function () { ch ? openLesson(s, ch) : render(); }, 60); } };
  function wrapGo() {
    var g = window.go; if (typeof g != 'function' || g.__lo) return;
    var w = function (p) { var r = g.apply(this, arguments); if (p === 'lost') setTimeout(function () { if (!view) render(); }, 0); return r; };
    for (var k in g) w[k] = g[k]; w.__lo = 1; window.go = w;
  }
  wrapGo(); setInterval(wrapGo, 1500);
  setTimeout(render, 800);
})();
