(function(){
  /* Exam countdown: replaces the old smart timetable page. Exams live in data.exams (shared with onboarding);
     chapter ticks live in data.exCh[subject]. The chapter list comes from the shared bank (made by AI once per syllabus). */
  if (window.__sfEx) return; window.__sfEx = 1;
  var openSub = {}, adding = false, loading = '';
  function D() { try { return typeof data !== 'undefined' ? data : window.data; } catch (e) { return window.data; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ymd(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function daysTo(s) { return Math.round((new Date(s + 'T12:00:00') - new Date(ymd() + 'T12:00:00')) / 864e5); }
  function nice(s) { try { return new Date(s + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return s; } }
  function save() { try { persist(); } catch (e) { try { localStorage.setItem('studyflow-data', JSON.stringify(D())); } catch (er) {} } }
  function tell(m) { try { window.sfNotify ? sfNotify(m) : toast(m); } catch (e) {} }
  function prof() { var d = D(); return (d && d.profile) || {}; }
  function subjects() { var s = (prof().subjects || []).filter(Boolean); return s.length ? s : ['Mathematics', 'Science', 'English']; }
  function exams() { var d = D(); if (!d) return []; if (!Array.isArray(d.exams)) d.exams = []; return d.exams; }
  function chOf(sub) { var d = D(); d.exCh = d.exCh || {}; var k = String(sub || '').trim(); return d.exCh[k] || (d.exCh[k] = { list: [], done: {}, rew: {} }); }
  function words(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').split(' ').filter(function (w) { return w.length >= 4 && !/^(with|from|their|this|that|and|the|unit|chapter|topic|part|introduction|basics)$/.test(w); }); }
  function same(a, b) { a = String(a || '').toLowerCase().trim(); b = String(b || '').toLowerCase().trim(); if (!a || !b) return false; if (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0) return true; var wa = words(a), wb = words(b); return wa.some(function (w) { return w.length >= 5 && wb.indexOf(w) >= 0; }); }
  function sameSub(a, b) { a = String(a || '').toLowerCase(); b = String(b || '').toLowerCase(); return a === b || (a.length > 3 && b.length > 3 && (a.indexOf(b) >= 0 || b.indexOf(a) >= 0)); }
  // Quiz results for this subject: {topic, acc, n, mastered}
  function quizTopics(sub) {
    var m = (D() || {}).mastery || {}, out = [];
    Object.keys(m).forEach(function (k) { var x = m[k]; if (!x || !sameSub(x.subject, sub)) return; var n = +x.total || 0; out.push({ topic: x.topic || '', acc: n ? (+x.correct || 0) / n : null, n: n, mastered: !!x.mastered }); });
    return out;
  }
  function stats(sub) {
    var c = chOf(sub), qt = quizTopics(sub), done = 0, fromQuiz = {};
    c.list.forEach(function (ch) {
      if (c.done[ch]) { done++; return; }
      if (qt.some(function (q) { return q.mastered && same(q.topic, ch); })) { done++; fromQuiz[ch] = 1; }
    });
    var weak = qt.filter(function (q) { return q.n >= 3 && q.acc != null && q.acc < 0.6; }).sort(function (a, b) { return a.acc - b.acc; })[0];
    var weakName = weak ? (c.list.filter(function (ch) { return same(weak.topic, ch); })[0] || weak.topic) : '';
    return { total: c.list.length, done: done, fromQuiz: fromQuiz, weak: weakName, weakAcc: weak ? Math.round(weak.acc * 100) : 0 };
  }
  function pace(left, days) {
    if (!left) return 'All chapters done. Keep revising with quizzes.';
    if (days <= 0) return 'Exam day. Quick revision of your weak chapters only.';
    var r = left / days;
    if (r >= 1) return 'About ' + Math.ceil(r) + ' chapter' + (Math.ceil(r) > 1 ? 's' : '') + ' a day to finish in time.';
    var every = Math.floor(days / left);
    return 'About 1 chapter every ' + (every > 1 ? every + ' days' : 'day') + ' to finish in time.';
  }
  function tone(d) { return d <= 7 ? 'r' : d <= 21 ? 'g' : 'b'; }

  var tried = {}, failed = {};
  var EMO = [['math', '📐'], ['phys', '⚛️'], ['chem', '⚗️'], ['bio', '🧬'], ['science', '🔬'], ['english', '📖'], ['lit', '📚'], ['hist', '🏛️'], ['geo', '🌍'], ['econ', '📊'], ['business', '💼'], ['account', '🧾'], ['comp', '💻'], ['ict', '💻'], ['hindi', '🇮🇳'], ['french', '🇫🇷'], ['spanish', '🇪🇸'], ['german', '🇩🇪'], ['art', '🎨'], ['music', '🎵'], ['psych', '🧠'], ['soc', '👥'], ['env', '🌱'], ['global', '🌐']];
  function emo(s) { s = String(s || '').toLowerCase(); for (var i = 0; i < EMO.length; i++) if (s.indexOf(EMO[i][0]) >= 0) return EMO[i][1]; return '📘'; }
  var COLS = ['#1546d2', '#0e9f8a', '#f5a400', '#2f9bff', '#14a35a', '#e36414', '#0f6fb8', '#c8352c'];
  function col(s) { var h = 0; s = String(s || ''); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return COLS[Math.abs(h) % COLS.length]; }
  function tile(act, ic, t, sub, extra) { return '<button type="button" class="ex-t' + (extra || '') + '" data-ex="' + act + '"><i>' + ic + '</i><b>' + t + '</b><small>' + sub + '</small></button>'; }
  function card(e) {
    var d = daysTo(e.date), s = stats(e.subject), c = chOf(e.subject), pct = s.total ? Math.round(s.done / s.total * 100) : 0, open = !!openSub[e.id];
    var h = '<article class="ex-c" data-id="' + esc(e.id) + '" style="--sc:' + col(e.subject) + '">';
    h += '<div class="ex-ct"><div class="ex-days ' + tone(d) + '"><b>' + (d === 0 ? '0' : d) + '</b><small>' + (d === 0 ? 'today' : d === 1 ? 'day' : 'days') + '</small></div>' +
      '<div class="ex-cn"><h3><span class="ex-emo">' + emo(e.subject) + '</span>' + esc(e.subject) + '</h3><p>' + esc(xName(e) ? xName(e) + ' · ' : '') + '<button type="button" class="ex-date" data-ex="date" aria-label="Change the exam date">' + nice(e.date) + ' ✎</button></p></div>' +
      '<button type="button" class="ex-del" data-ex="del" aria-label="Remove this exam">✕</button></div>';
    if (s.total) {
      h += '<div class="ex-bar"><i style="width:' + pct + '%"></i></div>' +
        '<div class="ex-stat"><b>' + s.done + ' of ' + s.total + ' chapters done</b><span>' + pct + '%</span></div>';
      var td = todayTask(e);
      if (td) h += '<button type="button" class="ex-today" data-ex="plan"><span>📌 Today</span><b>' + esc(td) + '</b><u>›</u></button>';
    } else if (loading === e.subject) h += '<div class="ex-load"><i></i><span>Getting the chapter list for ' + esc(e.subject) + '…</span></div>';
    else h += '<div class="ex-empty"><p>' + (failed[e.subject] ? esc(failed[e.subject]) : 'Add the chapters for ' + esc(e.subject) + ' to see how much is left.') + '</p><div class="ex-row"><button type="button" class="ex-b p" data-ex="fetch">' + (failed[e.subject] ? 'Try again' : 'Get my chapter list') + '</button><button type="button" class="ex-b" data-ex="own">Type my own</button></div></div>';
    var rescue = d <= 3, pl = rescueState(e.id);
    h += '<div class="ex-tools">' +
      (rescue ? tile('plan', '🚨', 'Rescue mode', s.total ? 'What to do in the hours left' : 'Needs the chapter list', ' r')
        : tile('plan', '🗺️', 'Study plan', pl.daily ? 'Day by day until the exam' : 'Make a day-by-day plan')) +
      tile('predict', '🎯', 'Predicted paper' + (plus() ? '' : ' <em>PLUS</em>'), 'From past papers') +
      tile('toggle', '✅', open ? 'Hide chapters' : 'Chapters', s.total ? s.done + ' of ' + s.total + ' done' : 'Tick them off', open ? ' on' : '') +
      tile('practise', '⚡', 'Practise' + (plus() ? '' : ' <em>PLUS</em>'), s.weak ? 'Weak: ' + esc(s.weak) : 'Quick quiz on ' + esc(e.subject), s.weak ? ' w' : '') +
      '</div>';
    if (open && s.total) {
      h += '<ul class="ex-chs">' + c.list.map(function (ch, i) {
        var on = !!c.done[ch], q = !!s.fromQuiz[ch];
        return '<li><label class="' + (on || q ? 'on' : '') + '"><input type="checkbox" data-ex="tick" data-i="' + i + '"' + (on || q ? ' checked' : '') + (q ? ' disabled' : '') + '><span><i>' + esc(ch) + '</i>' + (q ? '<em>done in quizzes</em>' : '') + '</span></label><button type="button" class="ex-lost" data-ex="lost" data-i="' + i + '" title="Start this chapter from zero">🧭 Lost?</button><button type="button" class="ex-rm" data-ex="rmch" data-i="' + i + '" aria-label="Remove chapter">✕</button></li>';
      }).join('') + '</ul><form class="ex-addch" data-ex="addch"><input maxlength="70" placeholder="Add a chapter" aria-label="Add a chapter"><button type="submit">Add</button></form>';
    }
    return h + '</article>';
  }
  function render() {
    var pg = document.getElementById('page-timetable'); if (!pg) return;
    var el = document.getElementById('sfEx');
    if (!el) { el = document.createElement('div'); el.id = 'sfEx'; el.className = 'ex'; pg.insertBefore(el, pg.firstChild); }
    if (!D()) return;
    var all = exams().slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    var up = all.filter(function (e) { return daysTo(e.date) >= 0; }), past = all.filter(function (e) { return daysTo(e.date) < 0; });
    // chapter lists load by themselves (free and shared), one subject at a time
    if (!loading && navigator.onLine !== false) { var need = up.filter(function (e) { return !chOf(e.subject).list.length && !tried[e.subject]; })[0]; if (need) { tried[need.subject] = 1; setTimeout(function () { fetchCh(need.subject, true); }, 0); } }
    var h = '', nx = up[0];
    h += '<section class="ex-hero">';
    if (nx) {
      var nd = daysTo(nx.date), ns = stats(nx.subject), td = todayTask(nx);
      h += '<div class="ex-hl"><span class="ex-tag">⏳ ' + (nd === 0 ? 'Exam today' : nd === 1 ? 'Exam tomorrow' : nd + ' days to go') + '</span><h1>' + (nd === 0 ? 'Your ' + esc(nx.subject) + ' exam is today' : 'Next up: ' + esc(nx.subject) + (xName(nx) ? ' · ' + esc(xName(nx)) : '')) + '</h1>' +
        '<p>' + nice(nx.date) + (ns.total ? ' · ' + (ns.total - ns.done) + ' chapter' + (ns.total - ns.done === 1 ? '' : 's') + ' left' : '') + (up.length > 1 ? ' · ' + up.length + ' exams coming up' : '') + '</p>' +
        '<button type="button" class="ex-hb" data-ex="plan" data-id="' + esc(nx.id) + '">' + (nd <= 3 ? '🚨 Open rescue mode' : td ? '📌 Today: ' + esc(td) : '🗺️ Make my study plan') + '</button></div>';
      h += '<div class="ex-big" aria-hidden="true"><b>' + nd + '</b><small>' + (nd === 1 ? 'day' : 'days') + '</small></div>';
    } else {
      h += '<div class="ex-hl"><span class="ex-tag">⏳ Exam prep</span><h1>Get ready for your exams</h1><p>Add an exam. You’ll get the chapter list, a day-by-day plan, your weak topics and predicted papers.</p></div>';
    }
    h += '</section>';
    h += '<div class="ex-grid' + (up.length === 1 ? ' one' : '') + '">' + up.map(card).join('') + '</div>';
    if (adding || !up.length) {
      var subs = subjects();
      h += '<form class="ex-add" data-ex="add" novalidate><h2>Add an exam</h2><div class="ex-f">' +
        '<label>Subject<select name="s">' + subs.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '<option value="__other">Other…</option></select></label>' +
        '<label class="ex-oth" hidden>Subject name<input name="o" maxlength="50" placeholder="e.g. Accounting"></label>' +
        '<label>Exam date<input type="date" name="d" min="' + ymd() + '" max="' + far() + '"></label>' +
        '<label><span>Paper name <em>optional</em></span><input name="n" maxlength="40" placeholder="e.g. Paper 1"></label></div>' +
        '<p class="ex-msg" aria-live="polite"></p><div class="ex-row"><button type="submit" class="ex-b p">Add exam</button>' + (up.length ? '<button type="button" class="ex-b" data-ex="cancel">Cancel</button>' : '') + '</div></form>';
    } else h += '<button type="button" class="ex-new" data-ex="new">+ Add an exam</button>';
    if (past.length) h += '<details class="ex-past"><summary>Finished exams (' + past.length + ')</summary>' + past.reverse().map(function (e) { return '<div><span>' + esc(e.subject) + (xName(e) ? ' · ' + esc(xName(e)) : '') + ' · ' + nice(e.date) + '</span><span class="ex-pb"><button type="button" class="ex-pd" data-ex="date" data-id="' + esc(e.id) + '">Change date</button><button type="button" data-ex="del" data-id="' + esc(e.id) + '" aria-label="Remove">✕</button></span></div>'; }).join('') + '</details>';
    if (el.__h !== h) {
      var f = document.activeElement, keep = f && el.contains(f) && f.tagName === 'INPUT' ? { v: f.value, sel: f.closest('form') && f.closest('form').className + '|' + f.name } : null;
      el.innerHTML = h; el.__h = h;
      if (keep) { var t = [].slice.call(el.querySelectorAll('input')).filter(function (x) { return (x.closest('form') && x.closest('form').className + '|' + x.name) === keep.sel; })[0]; if (t) { t.value = keep.v; t.focus(); } }
    }
  }
  function fetchCh(sub, quiet) {
    var p = prof(); loading = sub; delete failed[sub]; render();
    fetch('/api/quizbank', { method: 'POST', headers: (function () { var h = { 'Content-Type': 'application/json' }; try { var t = localStorage.getItem('sf-session'); if (t) h.Authorization = 'Bearer ' + t; } catch (e) {} return h; })(), body: JSON.stringify({ action: 'chapters', subject: sub, syllabus: p.curriculum || p.level || '', grade: p.grade || '' }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        loading = '';
        if (!x.ok || !x.j || !Array.isArray(x.j.chapters)) { failed[sub] = (x.j && x.j.error) || 'Could not get the chapter list.'; render(); return; }
        var c = chOf(sub); if (!c.list.length) c.list = x.j.chapters.slice(0, 30); save(); render();
        if (!quiet) tell(c.list.length + ' chapters added. Remove any you don’t study.');
      })
      .catch(function () { loading = ''; failed[sub] = navigator.onLine === false ? 'You’re offline. Connect to get the chapter list, or type your own.' : 'Could not get the chapter list.'; render(); });
  }
  function find(btn) { var a = btn.closest('[data-id]'); var id = a && a.dataset.id; return exams().filter(function (e) { return e.id === id; })[0]; }
  document.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('#sfEx [data-ex]'); if (!b || b.tagName === 'FORM' || b.tagName === 'INPUT') return;
    var a = b.dataset.ex, e = find(b);
    if (a === 'new') { adding = true; render(); var s = document.querySelector('#sfEx .ex-add select'); s && s.focus(); }
    else if (a === 'cancel') { adding = false; render(); }
    else if (a === 'toggle' && e) { openSub[e.id] = !openSub[e.id]; render(); }
    else if (a === 'fetch' && e) fetchCh(e.subject);
    else if (a === 'own' && e) { window.sfAskText('Add a chapter for ' + e.subject, '', { title: 'Add a chapter', placeholder: 'e.g. Marketing', ok: 'Add' }).then(function (v) { v = String(v || '').trim().slice(0, 70); if (!v) return; var c = chOf(e.subject); if (c.list.indexOf(v) < 0) c.list.push(v); openSub[e.id] = 1; save(); render(); }); }
    else if (a === 'rmch' && e) { var c = chOf(e.subject), ch = c.list[+b.dataset.i]; c.list.splice(+b.dataset.i, 1); delete c.done[ch]; save(); render(); }
    else if (a === 'del' && e) {
      window.sfAsk('Remove your ' + e.subject + ' exam on ' + nice(e.date) + '? Your chapter ticks stay saved.', { title: 'Remove this exam?', ok: 'Yes, remove', danger: true }).then(function (ok) {
        if (!ok) return; var d = D(); d.exams = exams().filter(function (x) { return x.id !== e.id; }); save(); render();
      });
    }
    else if (a === 'practise') { if (!plus()) return gate('Practise is a Plus feature', 'Get a quick quiz on your exam subject, aimed at your weakest chapter. Get StudyStarX Plus to use it.'); if (b.dataset.t) practise(b.dataset.t); else if (e) { var sw = stats(e.subject).weak; practise(sw || e.subject + ': mixed revision'); } }
    else if (a === 'date' && e) {
      window.sfAskText('New date for your ' + e.subject + ' exam', e.date, { title: 'Change the exam date', type: 'date', ok: 'Save' }).then(function (v) {
        if (!v) return; if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || v < ymd()) return tell('Choose a date from today onwards.'); if (v > far()) return tell('That date is too far away. Check the year.');
        e.date = v; save(); render(); tell('Exam date changed to ' + nice(v) + '.');
      });
    }
    else if (a === 'lost' && e) { var lc = chOf(e.subject).list[+b.dataset.i]; if (lc && window.sfLost) sfLost.open(e.subject, lc); }
    else if (a === 'plan' && e) openSheet(daysTo(e.date) <= 3 ? 'rescue' : 'plan', e.id);
    else if (a === 'predict' && e) {
      if (!plus()) return gate('Predicted papers are a Plus feature', 'Upload past papers or school tests and get a practice paper built from the topics that keep coming up. Get StudyStarX Plus to use it.');
      openSheet('predict', e.id);
    }
  });
  function far() { return (+ymd().slice(0, 4) + 5) + ymd().slice(4, 8) + (ymd().slice(5) === '02-29' ? '28' : ymd().slice(8)); } // an exam more than 5 years away is a typing mistake
  function practise(t) {
    try { go('quiz'); } catch (er) {}
    setTimeout(function () { var i = document.getElementById('kqTopic'); if (i) { i.value = t; i.dispatchEvent(new Event('input', { bubbles: true })); try { i.scrollIntoView({ block: 'center' }); i.focus(); } catch (er) {} } }, 350);
  }
  document.addEventListener('change', function (ev) {
    var t = ev.target; if (!t.closest || !t.closest('#sfEx')) return;
    if (t.dataset.ex === 'tick') {
      var e = find(t); if (!e) return; var c = chOf(e.subject), ch = c.list[+t.dataset.i]; if (!ch) return;
      if (t.checked) {
        c.done[ch] = Date.now();
        if (!c.rew[ch]) { c.rew[ch] = 1; try { window.dispatchEvent(new CustomEvent('sf:reward', { detail: { coins: 10, src: 'plan' } })); } catch (er) {} }
      } else delete c.done[ch];
      save(); render();
      var s = stats(e.subject); if (t.checked && s.total && s.done === s.total) tell('Every ' + e.subject + ' chapter done! Now revise your weak ones with quizzes.');
    }
    if (t.name === 's' && t.closest('.ex-add')) { var o = document.querySelector('#sfEx .ex-oth'); if (o) { o.hidden = t.value !== '__other'; if (!o.hidden) o.querySelector('input').focus(); } }
  });
  document.addEventListener('submit', function (ev) {
    var f = ev.target; if (!f.closest || !f.closest('#sfEx')) return; ev.preventDefault();
    if (f.dataset.ex === 'addch') {
      var e = find(f), v = String(f.querySelector('input').value || '').trim().slice(0, 70); if (!e || !v) return;
      var c = chOf(e.subject); if (c.list.indexOf(v) < 0) c.list.push(v); f.querySelector('input').value = ''; save(); render();
      var ni = document.querySelector('#sfEx .ex-c[data-id="' + e.id + '"] .ex-addch input'); ni && ni.focus();
    } else if (f.dataset.ex === 'add') {
      var sub = f.s.value === '__other' ? String(f.o.value || '').trim() : f.s.value, dt = f.d.value, nm = String(f.n.value || '').trim();
      var m = f.querySelector('.ex-msg');
      if (!sub) { m.textContent = 'Type the subject name.'; f.o.focus(); return; }
      if (!dt || dt < ymd()) { m.textContent = 'Choose the exam date.'; f.d.focus(); return; }
      if (dt > far()) { m.textContent = 'That date is too far away. Check the year.'; f.d.focus(); return; }
      var id = 'ex' + Date.now().toString(36);
      exams().push({ id: id, name: nm || sub + ' exam', subject: sub, date: dt, weak: 3 });
      adding = false; save(); render();
      if (!chOf(sub).list.length) fetchCh(sub);
    }
  });
  function tick() { var p = document.getElementById('page-timetable'); if (p && p.classList.contains('active')) render(); }
  setInterval(tick, 2000);
  window.addEventListener('focus', tick);
  var tries = 0; (function boot() { render(); if (!document.getElementById('sfEx') && tries++ < 40) setTimeout(boot, 500); })();
  /* ===================== Rescue mode + Predicted paper (a sheet over the page) ===================== */
  function plus() { try { return typeof isPlus == 'function' ? !!isPlus() : !!(window.sfAccount && sfAccount.isPlus()); } catch (e) { return false; } }
  function gate(t, d) { try { if (window.sfPlusGate) return sfPlusGate(t, d); go('premium'); } catch (e) {} }
  function ls(k, v) { try { if (v === undefined) return JSON.parse(localStorage.getItem(k) || 'null'); localStorage.setItem(k, JSON.stringify(v)); } catch (e) { return null; } }
  function examBy(id) { return exams().filter(function (e) { return e.id === id; })[0]; }
  var SH = null; // {kind, id, view, busy, err, files, count, paper}
  function openSheet(kind, id) {
    SH = { kind: kind, id: id, view: kind === 'predict' ? 'make' : 'plan', files: [], count: 10 };
    var bg = document.getElementById('exSheet');
    if (!bg) {
      bg = document.createElement('div'); bg.id = 'exSheet'; bg.className = 'exs-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
      bg.innerHTML = '<div class="exs"><div class="exs-h"><h2></h2><button type="button" class="exs-x" data-xs="close" aria-label="Close">✕</button></div><div class="exs-b"></div></div>';
      document.body.appendChild(bg);
      bg.addEventListener('click', sheetClick); bg.addEventListener('change', sheetChange);
    }
    document.documentElement.classList.add('exs-open');
    bg.hidden = false; requestAnimationFrame(function () { bg.classList.add('on'); });
    drawSheet(); bg.querySelector('.exs-b').scrollTop = 0;
  }
  function closeSheet() {
    var bg = document.getElementById('exSheet'); if (!bg) return;
    if (SH && SH.busy) return;
    bg.classList.remove('on'); document.documentElement.classList.remove('exs-open');
    setTimeout(function () { bg.hidden = true; }, 200); SH = null; render();
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && SH && !document.querySelector('.sfdl-bg')) closeSheet(); });
  function drawSheet() {
    var bg = document.getElementById('exSheet'); if (!bg || !SH) return;
    var e = examBy(SH.id); if (!e) return closeSheet();
    var body = SH.kind === 'rescue' ? rescueHtml(e) : SH.kind === 'plan' ? planHtml(e) : predictHtml(e);
    bg.querySelector('h2').textContent = (SH.kind === 'rescue' ? '🚨 Rescue mode · ' : SH.kind === 'plan' ? '🗺️ Study plan · ' : '🎯 Predicted paper · ') + e.subject;
    bg.querySelector('.exs-b').innerHTML = body;
  }

  /* ---------- Rescue mode: a plan from ticks, quiz scores and the hours left. No AI. ---------- */
  function chAcc(sub, ch) {
    var qt = quizTopics(sub).filter(function (q) { return q.n >= 2 && q.acc != null && same(q.topic, ch); });
    if (!qt.length) return null; var c = 0, n = 0; qt.forEach(function (q) { c += q.acc * q.n; n += q.n; }); return c / n;
  }
  function rescueState(id) { var all = ls('sf-rescue-v1') || {}; return all[id] || {}; }
  function rescueSave(id, st) { var all = ls('sf-rescue-v1') || {}; all[id] = st; Object.keys(all).forEach(function (k) { if (!examBy(k)) delete all[k]; }); ls('sf-rescue-v1', all); }
  function buildPlan(e, hours) {
    var c = chOf(e.subject), s = stats(e.subject), T = Math.round(hours * 60);
    var todo = [], done = [];
    c.list.forEach(function (ch, i) { var a = chAcc(e.subject, ch); if (c.done[ch] || s.fromQuiz[ch]) done.push({ ch: ch, acc: a, i: i }); else todo.push({ ch: ch, acc: a, i: i }); });
    // weakest first; chapters with no quiz results count as middling; keep textbook order on ties
    todo.sort(function (x, y) { var ax = x.acc == null ? 0.55 : x.acc, ay = y.acc == null ? 0.55 : y.acc; return ax - ay || x.i - y.i; });
    var mock = T >= 180 ? 30 : T >= 90 ? 20 : 10, left = T - mock, steps = [], work = 0, learn = [], skim = [], skip = [];
    function add(st) { steps.push(st); left -= st.min; if (st.kind !== 'break') { work += st.min; if (work >= 50 && left > 30) { steps.push({ kind: 'break', min: 10, label: 'Break: water, stretch, no phone' }); left -= 10; work = 0; } } }
    var per = T >= 360 ? 45 : 35;
    todo.forEach(function (t) {
      var m = per + (t.acc != null && t.acc < 0.6 ? 10 : 0);
      if (left - m >= 0 && (left - m >= 10 || todo.length === 1)) { add({ kind: 'learn', ch: t.ch, acc: t.acc, min: m, label: 'Learn: ' + t.ch }); learn.push(t.ch); }
      else if (left >= 10) { add({ kind: 'skim', ch: t.ch, acc: t.acc, min: 10, label: 'Skim: ' + t.ch }); skim.push(t.ch); }
      else skip.push(t.ch);
    });
    done.slice().sort(function (x, y) { return (x.acc == null ? 0.7 : x.acc) - (y.acc == null ? 0.7 : y.acc); }).forEach(function (t) { if (left >= 5 + 0) add({ kind: 'review', ch: t.ch, min: 5, label: 'Quick review: ' + t.ch }); });
    if (steps.length && steps[steps.length - 1].kind === 'break') { left += steps.pop().min; }
    steps.push({ kind: 'mock', min: mock + Math.max(0, Math.min(left, 15)), label: 'Final mock test' });
    return { steps: steps, learn: learn, skim: skim, skip: skip, done: done.length, mock: mock };
  }
  function clock(d) { try { return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); } catch (er) { return ''; } }
  function rescueHtml(e) {
    var d = daysTo(e.date), st = rescueState(e.id), h = '';
    var when = d === 0 ? 'Your exam is today.' : d === 1 ? 'Your exam is tomorrow.' : 'Your exam is in ' + d + ' days.';
    if (!st.hours || SH.view === 'hours') {
      h += '<div class="rs-intro"><b>' + when + '</b><p>Tell me how many hours you can study before it, not counting sleep. You’ll get a plan: what to learn first, what to skim and what to leave.</p></div>';
      h += '<div class="rs-hours">' + [1, 2, 3, 4, 5, 6, 8, 10].map(function (x) { return '<button type="button" data-xs="hours" data-h="' + x + '"' + (st.hours === x ? ' class="on"' : '') + '>' + x + '<small>' + (x === 1 ? 'hour' : 'hours') + '</small></button>'; }).join('') + '</div>';
      return h + '<p class="rs-note">Free. Uses no AI credits.</p>';
    }
    var p = buildPlan(e, st.hours), sd = st.done || {}, t = new Date(); t.setMinutes(Math.ceil(t.getMinutes() / 5) * 5, 0, 0);
    h += '<div class="rs-sum"><div><b>' + st.hours + (st.hours === 1 ? ' hour' : ' hours') + '</b><button type="button" data-xs="rehours">Change</button></div><p>' + when + ' ' +
      (p.learn.length ? 'Learn <b>' + p.learn.length + '</b> chapter' + (p.learn.length > 1 ? 's' : '') + ' properly' : 'No time to learn new chapters properly') +
      (p.skim.length ? ', skim <b>' + p.skim.length + '</b>' : '') + (p.skip.length ? ', leave <b>' + p.skip.length + '</b>' : '') + ', then a mock test.</p></div>';
    h += '<ol class="rs-steps">' + p.steps.map(function (s, i) {
      var k = s.kind + '|' + (s.ch || i), on = !!sd[k], from = clock(t); t = new Date(t.getTime() + s.min * 60000);
      var sub = s.kind === 'learn' ? (s.acc != null ? Math.round(s.acc * 100) + '% in your quizzes · ' : '') + 'read notes, then practise questions'
        : s.kind === 'skim' ? 'headings, key terms and one past question only'
        : s.kind === 'review' ? 'you’ve done this one: flip through key points'
        : s.kind === 'mock' ? 'answer questions without notes, then check' : 'rest your eyes';
      var act = s.kind === 'learn' || s.kind === 'skim' ? '<button type="button" class="rs-go" data-xs="practise" data-t="' + esc(s.ch) + '">Practise</button>'
        : s.kind === 'mock' ? '<button type="button" class="rs-go p" data-xs="mock">Start</button>' : '';
      return '<li class="rs-' + s.kind + (on ? ' on' : '') + '"><label class="rs-ck">' + (s.kind === 'break' ? '<span class="rs-dot">☕</span>' : '<input type="checkbox" data-xs="step" data-k="' + esc(k) + '"' + (s.ch && s.kind !== 'review' ? ' data-ch="' + esc(s.ch) + '"' : '') + (on ? ' checked' : '') + '>') + '</label>' +
        '<div class="rs-tx"><small>' + from + ' · ' + s.min + ' min</small><b>' + esc(s.label) + '</b><span>' + sub + '</span></div>' + act + '</li>';
    }).join('') + '</ol>';
    if (p.skip.length) h += '<div class="rs-skip"><b>Leave for now</b><p>' + p.skip.map(esc).join(' · ') + '</p><small>If one of these comes up, write the key terms you know. Part marks still count.</small></div>';
    // key concepts (Plus, shared and saved: usually free)
    var kc = st.kc, want = p.learn.concat(p.skim).slice(0, 8);
    h += '<div class="rs-kc"><div class="rs-kch"><b>✨ Key concepts</b>' + (plus() ? '' : '<em>PLUS</em>') + '</div>';
    if (kc && kc.length) {
      h += kc.map(function (c) { return '<details><summary>' + esc(c.name) + '</summary><ul>' + (c.points || []).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' + (c.mistake ? '<p class="rs-mis"><b>Common mistake:</b> ' + esc(c.mistake) + '</p>' : '') + '</details>'; }).join('');
    } else if (want.length) {
      h += '<p>The 3–5 points that matter most in each chapter you’re learning, plus the most common mistake.</p>' +
        '<button type="button" class="ex-b p" data-xs="kc"' + (SH.busy ? ' disabled' : '') + '>' + (SH.busy ? 'Getting key concepts…' : 'Show key concepts') + '</button>' +
        '<small>' + (plus() ? 'Uses 2 AI credits at most. Free if other students already opened these chapters.' : 'Part of StudyStarX Plus.') + '</small>';
    } else h += '<p>Nothing left to learn. Use the mock test and quick reviews.</p>';
    if (SH.err) h += '<p class="rs-err">' + esc(SH.err) + '</p>';
    return h + '</div><p class="rs-note">This plan is worked out from your ticks and quiz scores. Free, no AI credits.</p>';
  }
  function getConcepts(e) {
    var st = rescueState(e.id), p = buildPlan(e, st.hours), want = p.learn.concat(p.skim).slice(0, 8), pr = prof();
    SH.busy = true; SH.err = ''; drawSheet();
    fetch('/api/ai', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ purpose: 'concepts', subject: e.subject, syllabus: pr.curriculum || pr.level || '', grade: pr.grade || '', chapters: want, user: 'Key concepts' }) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (!SH) return; SH.busy = false;
        if (!x.ok) { if (x.j && x.j.plus) { drawSheet(); return gate('Key concepts are a Plus feature', 'Get the points that matter most in every chapter, right before your exam.'); } SH.err = (x.j && x.j.error) || 'Could not get key concepts. Try again.'; return drawSheet(); }
        var o = parseJ(x.j.text), list = (o && o.chapters) || [];
        list.sort(function (a, b) { return want.indexOf(a.name) - want.indexOf(b.name); });
        if (!list.length) { SH.err = 'Could not get key concepts. Try again.'; return drawSheet(); }
        var s2 = rescueState(e.id); s2.kc = list; rescueSave(e.id, s2); drawSheet();
      })
      .catch(function () { if (!SH) return; SH.busy = false; SH.err = navigator.onLine === false ? 'You’re offline. Connect to the internet and try again.' : 'Could not get key concepts. Try again.'; drawSheet(); });
  }
  function parseJ(t) { t = String(t || ''); var a = t.indexOf('{'), b = t.lastIndexOf('}'); if (a < 0 || b < a) return null; var s = t.slice(a, b + 1); try { return JSON.parse(s); } catch (e) { try { return JSON.parse(s.replace(/,\s*([}\]])/g, '$1')); } catch (er) { return null; } } }

  /* ---------- Study plan (more than 3 days left): chapters spread over the days, weakest first. No AI. ---------- */
  function addD(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  function dailyPlan(e, mins) {
    var c = chOf(e.subject), s = stats(e.subject), days = daysTo(e.date), today = ymd(), st = rescueState(e.id), dd = (st.dayDone || {})[today] || [];
    var todo = [], doneCh = [];
    c.list.forEach(function (ch, i) {
      var a = chAcc(e.subject, ch);
      if (dd.indexOf(ch) >= 0) return; // ticked today: stays in today's list
      if (c.done[ch] || s.fromQuiz[ch]) doneCh.push({ ch: ch, acc: a }); else todo.push({ ch: ch, acc: a, i: i });
    });
    todo.sort(function (x, y) { var ax = x.acc == null ? 0.55 : x.acc, ay = y.acc == null ? 0.55 : y.acc; return ax - ay || x.i - y.i; });
    var learnDays = Math.max(1, days - 1), out = [], need = 0;
    for (var k = 0; k < days; k++) out.push({ date: addD(today, k), items: [], left: mins });
    dd.forEach(function (ch) { out[0].items.push({ kind: 'learn', ch: ch, min: 0, done: true }); out[0].left -= Math.min(out[0].left, 45); });
    var q = todo.map(function (t) { var m = t.acc != null && t.acc < 0.6 ? 60 : t.acc != null && t.acc >= 0.8 ? 25 : 45; need += m; return { ch: t.ch, acc: t.acc, rem: m, tot: m, part: 0 }; });
    var di = 0;
    while (q.length && di < learnDays) {
      var day = out[di];
      if (day.left < 15) { di++; continue; }
      var t = q[0];
      // keep a chapter on one day when it can fit on the next one; only split a chapter that is longer than a whole day
      if (t.rem > day.left && day.items.length && t.part === 0) { di++; continue; }
      var use = Math.min(t.rem, day.left);
      t.part++; t.rem -= use; day.left -= use;
      day.items.push({ kind: 'learn', ch: t.ch, acc: t.acc, min: use, part: t.part, last: t.rem <= 0, split: t.tot > use || t.part > 1 });
      if (t.rem <= 0) q.shift();
    }
    // days with time to spare: review chapters already finished (by then), the one not seen for longest first
    var last = {}, pool = doneCh.sort(function (x, y) { return (x.acc == null ? 0.7 : x.acc) - (y.acc == null ? 0.7 : y.acc); }).map(function (x) { return x.ch; });
    for (var j = 0; j < learnDays; j++) {
      var dy = out[j], got = 0;
      if (j > 0) out[j - 1].items.forEach(function (x) { if (x.kind === 'learn' && x.last && pool.indexOf(x.ch) < 0) pool.push(x.ch); });
      while (dy.left >= 15 && got < 2) {
        var pick = pool.filter(function (ch) { return last[ch] == null || j - last[ch] >= 3; }).sort(function (x, y) { return (last[x] == null ? -1 : last[x]) - (last[y] == null ? -1 : last[y]); })[0];
        if (!pick) break; last[pick] = j; got++;
        dy.items.push({ kind: 'review', ch: pick, min: 15 }); dy.left -= 15;
      }
    }
    if (days >= 2) out[days - 1].items.push({ kind: 'final', min: mins });
    return { days: out, leftover: q.map(function (t) { return t.ch; }), perDay: Math.ceil(need / learnDays / 5) * 5, need: need };
  }
  function todayTask(e) {
    var d = daysTo(e.date), st = rescueState(e.id); if (d <= 3 || !st.daily || !chOf(e.subject).list.length) return '';
    var p = dailyPlan(e, st.daily), it = (p.days[0] || {}).items || [], open = it.filter(function (x) { return !x.done; });
    if (!it.length) return 'Rest day';
    if (!open.length) return 'Done for today ✓';
    var x = open[0]; return (x.kind === 'learn' ? 'Learn ' + x.ch : x.kind === 'review' ? 'Review ' + x.ch : 'Final revision') + ' · ' + x.min + ' min';
  }
  function planHtml(e) {
    var st = rescueState(e.id), d = daysTo(e.date), h = '';
    if (!chOf(e.subject).list.length) return '<div class="rs-intro"><b>First, add your chapters</b><p>Close this and tap “Get my chapter list” on the ' + esc(e.subject) + ' card. Then come back to make your plan.</p></div>';
    if (!st.daily || SH.view === 'hours') {
      h += '<div class="rs-intro"><b>' + d + ' days until your ' + esc(e.subject) + ' exam.</b><p>How long can you study ' + esc(e.subject) + ' on a normal day? Your chapters get spread over the days, weakest first. If you miss a day, the plan moves forward by itself.</p></div>';
      h += '<div class="rs-hours">' + [20, 30, 45, 60, 90, 120].map(function (x) { return '<button type="button" data-xs="daily" data-m="' + x + '"' + (st.daily === x ? ' class="on"' : '') + '>' + (x >= 60 ? (x / 60) + '<small>' + (x === 60 ? 'hour' : 'hours') + '</small>' : x + '<small>min</small>') + '</button>'; }).join('') + '</div>';
      return h + '<p class="rs-note">Free. Uses no AI credits.</p>';
    }
    var p = dailyPlan(e, st.daily), dd = (st.dayDone || {})[ymd()] || [];
    var lastLearn = ''; p.days.forEach(function (dy) { dy.items.forEach(function (x) { if (x.kind === 'learn' && x.last) lastLearn = dy.date; }); });
    h += '<div class="rs-sum"><div><b>' + (st.daily >= 60 ? st.daily / 60 + (st.daily === 60 ? ' hour' : ' hours') : st.daily + ' min') + ' a day</b><button type="button" data-xs="rehours">Change</button></div><p>' +
      (p.leftover.length ? '⚠️ Not enough time for every chapter. You need about <b>' + p.perDay + ' min a day</b>, or skim the last ' + p.leftover.length + '.'
        : lastLearn ? 'All new chapters done by <b>' + nice(lastLearn) + '</b>, then revision and a final mock before the exam.' : 'Every chapter is done. Your days are for revision and practice.') + '</p></div>';
    h += '<div class="pl-days">' + p.days.map(function (dy, k) {
      var label = k === 0 ? 'Today' : k === 1 ? 'Tomorrow' : nice(dy.date);
      var tot = 0; dy.items.forEach(function (x) { tot += x.min || 0; });
      var rows = dy.items.length ? dy.items.map(function (x) {
        if (x.kind === 'final') return '<li class="pl-f"><span>🏁</span><div><b>Final revision + mock test</b><small>Weak chapters first, then a mock without notes</small></div>' + (k === 0 ? '<button type="button" class="rs-go p" data-xs="mock">Start</button>' : '') + '</li>';
        var name = (x.kind === 'learn' ? 'Learn: ' : 'Review: ') + x.ch + (x.split ? ' (part ' + x.part + ')' : '');
        var sub = x.done ? 'Done today' : (x.min ? x.min + ' min' : '') + (x.acc != null && x.kind === 'learn' ? ' · ' + Math.round(x.acc * 100) + '% in your quizzes' : '');
        var ck = k === 0 && (x.kind === 'learn' && (x.last || x.done)) ? '<input type="checkbox" data-xs="dtick" data-ch="' + esc(x.ch) + '"' + (x.done ? ' checked' : '') + ' aria-label="Done">' : '<span>' + (x.kind === 'review' ? '🔁' : '📖') + '</span>';
        return '<li class="' + (x.done ? 'on' : '') + '">' + ck + '<div><b>' + esc(name) + '</b><small>' + sub + '</small></div>' + (k === 0 && !x.done ? '<button type="button" class="rs-go" data-xs="practise" data-t="' + esc(x.ch) + '">Practise</button>' : '') + '</li>';
      }).join('') : '<li class="pl-r"><span>😌</span><div><b>Free day</b><small>Nothing planned</small></div></li>';
      return '<section class="pl-d' + (k === 0 ? ' now' : '') + (k > 6 ? ' more' : '') + '"><h4>' + label + (tot ? '<em>' + tot + ' min</em>' : '') + '</h4><ul>' + rows + '</ul></section>';
    }).join('') + '</div>';
    if (p.days.length > 7) h += '<button type="button" class="ex-b pl-all" data-xs="alldays">Show all ' + p.days.length + ' days</button>';
    if (p.leftover.length) h += '<div class="rs-skip"><b>No time left for</b><p>' + p.leftover.map(esc).join(' · ') + '</p><small>Study a bit longer each day, or skim these on the last days.</small></div>';
    return h + '<p class="rs-note">Worked out from your ticks and quiz scores. Free, no AI credits.</p>';
  }
  /* ---------- Predicted paper (Plus): built from uploaded past papers, or the syllabus chapters ---------- */
  function papersFor(id) { var all = ls('sf-pp-v1') || {}; return all[id] || []; }
  function predictHtml(e) {
    var h = '', list = papersFor(e.id);
    if (SH.view === 'paper' && SH.paper) return paperHtml(e, SH.paper);
    h += '<div class="pp-warn">🔮 <b>A prediction for practice, not the real exam.</b> The real paper can ask anything in your syllabus.</div>';
    h += '<div class="pp-step"><b>1</b><span>Add past papers or school tests <em>optional</em></span></div>' +
      '<p class="pp-hint">Up to 10 papers, as PDFs or photos. Big scanned PDFs are fine, up to 60 MB each. The more papers you add, the better it spots the topics that keep coming up.</p>';
    h += '<div class="pp-files">' + SH.files.map(function (f, i) { return '<div class="pp-f">' + (f.thumb ? '<img src="' + f.thumb + '" alt="">' : '<i>📄</i>') + '<span>' + esc(f.name) + '</span><button type="button" data-xs="rmf" data-i="' + i + '" aria-label="Remove">✕</button></div>'; }).join('') + '</div>';
    if (SH.files.length < 10) h += '<div class="pp-btns"><label class="pp-pick p"><input type="file" accept="image/*" capture="environment" data-xs="cam">📷 Take a photo</label><label class="pp-pick"><input type="file" accept="image/*,application/pdf" multiple data-xs="gal">📁 Upload files</label></div>';
    h += '<div class="pp-step"><b>2</b><span>How many questions?</span></div><div class="pp-n">' + [6, 10, 14].map(function (n) { return '<button type="button" data-xs="count" data-n="' + n + '"' + (SH.count === n ? ' class="on"' : '') + '>' + n + '</button>'; }).join('') + '</div>';
    var cost = SH.files.length ? 5 : 3;
    h += '<button type="button" class="ex-b p pp-go" data-xs="make"' + (SH.busy ? ' disabled' : '') + '>' + (SH.busy ? (SH.files.length ? '<span id="ppStep">' + esc(SH.step || 'Reading your papers…') + '</span>' : 'Writing your paper…') : 'Make my predicted paper') + '</button>';
    h += '<p class="pp-cost">' + (SH.busy ? 'This takes about 30–60 seconds. Keep this open.' : 'Uses ' + cost + ' AI credits' + (SH.files.length ? '' : ' (5 with past papers)') + '.') + '</p>';
    if (SH.err) h += '<p class="rs-err" role="alert">' + esc(SH.err) + '</p>';
    if (list.length) h += '<div class="pp-old"><b>Your predicted papers</b>' + list.map(function (p, i) { return '<button type="button" data-xs="openp" data-i="' + i + '"><span>' + nice(new Date(p.at).toISOString().slice(0, 10)) + ' · ' + (p.questions || []).length + ' questions</span><small>' + (p.basedOn === 'papers' ? 'From ' + p.papersRead + ' past paper' + (p.papersRead === 1 ? '' : 's') : 'From your syllabus') + '</small></button>'; }).join('') + '</div>';
    return h;
  }
  function mh(t) { return window.sfMathHtml ? sfMathHtml(t) : esc(t); }
  function paperHtml(e, p) {
    var marks = 0; (p.questions || []).forEach(function (q) { marks += +q.marks || 0; });
    var h = '<div class="pp-warn">🔮 <b>Predicted practice paper, not the real exam questions.</b> ' + (p.basedOn === 'papers' ? 'Based on ' + p.papersRead + ' past paper' + (p.papersRead === 1 ? '' : 's') + ' you uploaded.' : 'No past papers were used, so it follows your syllabus chapters.') + '</div>';
    if (p.cut) h += '<p class="pp-w2">📄 ' + esc(p.cut) + '</p>';
    if (p.warning) h += '<p class="pp-w2">⚠️ ' + esc(p.warning) + '</p>';
    if ((p.topics || []).length) h += '<div class="pp-top"><b>Topics that keep coming up</b><div>' + p.topics.slice(0, 10).map(function (t) { return '<span title="' + esc(t.style || '') + '">' + esc(t.name) + ' <em>' + (+t.seen || 0) + '/' + (+t.of || p.papersRead || 0) + '</em></span>'; }).join('') + '</div></div>';
    h += '<div class="pp-meta">' + (p.questions || []).length + ' questions · ' + marks + ' marks' + (p.minutes ? ' · about ' + p.minutes + ' min' : '') + '</div>';
    h += '<ol class="pp-qs">' + (p.questions || []).map(function (q, i) {
      return '<li><div class="pp-qh"><span>' + esc(q.topic || '') + '</span><b>[' + (+q.marks || 0) + ']</b></div><div class="pp-q">' + mh(q.q) + '</div>' + (q.why ? '<small class="pp-why">' + esc(q.why) + '</small>' : '') +
        '<details><summary>Mark scheme</summary><ul>' + (q.ms || []).map(function (m) { return '<li>' + mh(m) + '</li>'; }).join('') + '</ul></details></li>';
    }).join('') + '</ol>';
    if (p.advice) h += '<div class="pp-adv"><b>What to revise first</b><p>' + esc(p.advice) + '</p></div>';
    h += '<div class="ex-row pp-end"><button type="button" class="ex-b p" data-xs="mark">✍️ Get my answer marked</button><button type="button" class="ex-b" data-xs="back">Make another</button></div>';
    return h;
  }
  function shrink(file) {
    return new Promise(function (ok, no) {
      if (/pdf/i.test(file.type) || /\.pdf$/i.test(file.name || '')) {
        var big = window.sfPapers ? sfPapers.check(file) : 'The file reader did not load. Refresh the page and try again.';
        return big ? no(new Error(big)) : ok({ name: file.name, file: file });
      }
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () { var k = Math.min(1, 160 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok({ name: file.name || 'Photo', file: file, thumb: c.toDataURL('image/jpeg', 0.6) }); };
      im.onerror = function () { URL.revokeObjectURL(u); no(new Error('Could not read ' + (file.name || 'that photo') + '.')); }; im.src = u;
    });
  }
  function makePaper(e) {
    var c = chOf(e.subject), s = stats(e.subject), pr = prof(), my = SH, cut = '';
    if (my.busy) return;
    function step(m) { my.step = m; var el = document.getElementById('ppStep'); if (el && SH === my) el.textContent = m; }
    my.busy = true; my.err = ''; my.step = 'Reading your papers…'; drawSheet();
    (my.files.length ? sfPapers.pack(my.files.map(function (f) { return f.file; }), step) : Promise.resolve({ files: [], papers: [], note: '' })).then(function (pk) {
    if (SH !== my) return; cut = pk.note; step('Writing your questions…');
    var body = { purpose: 'predict', user: 'Predicted paper', subject: e.subject, paper: xName(e), syllabus: pr.curriculum || pr.level || '', grade: pr.grade || '', chapters: c.list, weak: s.weak ? [s.weak] : [], count: SH.count, files: pk.files, papers: pk.papers };
    return fetch('/api/ai', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (x) {
        if (SH !== my) return; SH.busy = false;
        if (!x.ok) { if (x.j && x.j.plus) { drawSheet(); return gate('Predicted papers are a Plus feature', 'Get StudyStarX Plus to make predicted practice papers.'); } SH.err = (x.j && x.j.error) || 'The paper took too long to make. Try again, or pick 6 questions.'; return drawSheet(); }
        var o = parseJ(x.j.text);
        var qs = (o && Array.isArray(o.questions) ? o.questions : []).filter(function (q) { return q && q.q; }).map(function (q) { return { topic: String(q.topic || '').slice(0, 80), marks: Math.max(1, Math.min(30, parseInt(q.marks, 10) || 1)), q: String(q.q).slice(0, 1500), ms: (Array.isArray(q.ms) ? q.ms : []).map(String).slice(0, 12), why: String(q.why || '').slice(0, 140) }; });
        if (qs.length < 3) { SH.err = 'The paper came back incomplete. Try again, or pick 6 questions.'; return drawSheet(); }
        var pp = { at: Date.now(), basedOn: o.basedOn === 'papers' && (+o.papersRead || 0) > 0 ? 'papers' : 'syllabus', papersRead: Math.max(0, parseInt(o.papersRead, 10) || 0), warning: String(o.warning || '').slice(0, 300), topics: (Array.isArray(o.topics) ? o.topics : []).filter(function (t) { return t && t.name; }), minutes: Math.max(0, parseInt(o.minutes, 10) || 0), questions: qs, advice: String(o.advice || '').slice(0, 400), cut: cut };
        if (pp.basedOn === 'syllabus') pp.topics = [];
        var all = ls('sf-pp-v1') || {}; all[e.id] = [pp].concat(all[e.id] || []).slice(0, 3); ls('sf-pp-v1', all);
        SH.files = []; SH.paper = pp; SH.view = 'paper'; drawSheet(); document.querySelector('#exSheet .exs-b').scrollTop = 0;
        try { window.sfTrack && sfTrack('predicted_paper'); } catch (er) {}
      });
    }).catch(function (er) { if (SH !== my) return; SH.busy = false; SH.err = er && er.message && !/fetch|network|load failed/i.test(er.message) && er.constructor === Error ? er.message : navigator.onLine === false ? 'You’re offline. Connect to the internet and try again.' : 'Could not make the paper. Try again.'; drawSheet(); });
  }
  function sheetClick(ev) {
    var bg = document.getElementById('exSheet'); if (ev.target === bg) return closeSheet();
    var b = ev.target.closest('[data-xs]'); if (!b || b.tagName === 'INPUT' || !SH) return;
    var a = b.dataset.xs, e = examBy(SH.id); if (!e) return closeSheet();
    if (a === 'close') closeSheet();
    else if (a === 'hours') { var st = rescueState(e.id); st.hours = +b.dataset.h; rescueSave(e.id, st); SH.view = 'plan'; drawSheet(); }
    else if (a === 'rehours') { SH.view = 'hours'; drawSheet(); }
    else if (a === 'daily') { var st2 = rescueState(e.id); st2.daily = +b.dataset.m; rescueSave(e.id, st2); SH.view = 'plan'; drawSheet(); }
    else if (a === 'alldays') { var bx = document.querySelector('#exSheet .pl-days'); bx && bx.classList.add('all'); b.remove(); }
    else if (a === 'practise') { closeSheet(); practise(b.dataset.t); }
    else if (a === 'mock') {
      var pl = papersFor(e.id);
      if (plus() && pl.length) { SH.kind = 'predict'; SH.view = 'paper'; SH.paper = pl[0]; drawSheet(); document.querySelector('#exSheet .exs-b').scrollTop = 0; }
      else { var p = buildPlan(e, rescueState(e.id).hours || 2); closeSheet(); practise('Mixed revision: ' + e.subject + ' – ' + p.learn.concat(p.skim).slice(0, 4).join(', ')); }
    }
    else if (a === 'kc') { if (!plus()) return gate('Key concepts are a Plus feature', 'Get the points that matter most in every chapter, right before your exam.'); getConcepts(e); }
    else if (a === 'rmf') { SH.files.splice(+b.dataset.i, 1); drawSheet(); }
    else if (a === 'count') { SH.count = +b.dataset.n; drawSheet(); }
    else if (a === 'make') makePaper(e);
    else if (a === 'openp') { SH.paper = papersFor(e.id)[+b.dataset.i]; SH.view = 'paper'; drawSheet(); document.querySelector('#exSheet .exs-b').scrollTop = 0; }
    else if (a === 'back') { SH.view = 'make'; SH.paper = null; SH.err = ''; drawSheet(); }
    else if (a === 'mark') { closeSheet(); try { go('mark'); } catch (er) {} }
  }
  function sheetChange(ev) {
    var t = ev.target; if (!SH) return; var e = examBy(SH.id); if (!e) return;
    if (t.dataset.xs === 'step') {
      var st = rescueState(e.id); st.done = st.done || {};
      if (t.checked) st.done[t.dataset.k] = 1; else delete st.done[t.dataset.k];
      rescueSave(e.id, st);
      var ch = t.dataset.ch; if (ch && t.checked) { var c = chOf(e.subject); if (!c.done[ch]) { c.done[ch] = Date.now(); if (!c.rew[ch]) { c.rew[ch] = 1; try { window.dispatchEvent(new CustomEvent('sf:reward', { detail: { coins: 10, src: 'plan' } })); } catch (er) {} } save(); } }
      t.closest('li').classList.toggle('on', t.checked);
    }
    if (t.dataset.xs === 'dtick') {
      var s3 = rescueState(e.id), td = ymd(), c3 = chOf(e.subject), ch3 = t.dataset.ch; s3.dayDone = s3.dayDone || {};
      Object.keys(s3.dayDone).forEach(function (k) { if (k < td) delete s3.dayDone[k]; });
      var arr = s3.dayDone[td] || (s3.dayDone[td] = []);
      if (t.checked) { if (arr.indexOf(ch3) < 0) arr.push(ch3); if (!c3.done[ch3]) { c3.done[ch3] = Date.now(); if (!c3.rew[ch3]) { c3.rew[ch3] = 1; try { window.dispatchEvent(new CustomEvent('sf:reward', { detail: { coins: 10, src: 'plan' } })); } catch (er) {} } } }
      else { s3.dayDone[td] = arr.filter(function (x) { return x !== ch3; }); delete c3.done[ch3]; }
      rescueSave(e.id, s3); save(); drawSheet(); render();
    }
    if (t.dataset.xs === 'cam' || t.dataset.xs === 'gal') {
      var fs = [].slice.call(t.files || []), left = 10 - SH.files.length; SH.err = fs.length > left ? 'You can add up to 10 papers, so only the first ' + left + ' were added.' : ''; fs = fs.slice(0, left); t.value = '';
      Promise.all(fs.map(function (f) { return shrink(f).catch(function (er) { SH.err = er.message; return null; }); })).then(function (got) { got.forEach(function (g) { if (g) SH.files.push(g); }); drawSheet(); });
    }
  }
  // "Today's plan" is gone: anything that opened it now opens Exams.
  function wrapGo() {
    var g = window.go; if (typeof g != 'function' || g.__ex) return;
    var w = function (p) { if (p === 'director') p = 'timetable'; return g.apply(this, [p].concat([].slice.call(arguments, 1))); };
    for (var k in g) w[k] = g[k]; w.__ex = 1; window.go = w;
  }
  wrapGo(); setInterval(wrapGo, 1500);
  // Home's "Study now" asks what the next exam step is (no AI, all on the device)
  function xName(e) {
    var n = String((e && e.name) || '').trim(); if (!n) return '';
    var core = n.replace(/\s*(exam|exams|test|paper)$/i, '').trim();
    if (!core || core.toLowerCase() === String(e.subject || '').toLowerCase() || (window.sfSameSubject && sfSameSubject(core, e.subject))) return '';
    return n;
  }
  function next() {
    var up = exams().filter(function (e) { var d = daysTo(e.date); return d >= 0 && d <= 60; }).sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); });
    var e = up[0]; if (!e) return null;
    var d = daysTo(e.date), c = chOf(e.subject), s = stats(e.subject), when = d === 0 ? 'Exam today' : d === 1 ? 'Exam tomorrow' : d + ' days to your ' + e.subject + ' exam';
    if (!c.list.length) return { id: e.id, t: 'Get ready for ' + e.subject, s: when + ' · add your chapters first', done: false };
    if (d <= 3) return { id: e.id, t: 'Rescue mode: ' + e.subject, s: when + ' · what to do in the time left', done: false };
    var td = todayTask(e);
    if (td === 'Done for today ✓') return { id: e.id, t: e.subject + ' plan done for today', s: when, done: true };
    if (td === 'Rest day') return null;
    if (td) { var bits = td.split(' · '); return { id: e.id, t: bits[0], s: e.subject + ' · ' + (bits[1] ? bits[1] + ' · ' : '') + when, done: false }; }
    return { id: e.id, t: 'Make your ' + e.subject + ' study plan', s: when + ' · ' + Math.max(0, s.total - s.done) + ' chapters to go', done: false };
  }
  function openExam(id) {
    var e = examBy(id); try { go('timetable'); } catch (er) {}
    if (e) setTimeout(function () { render(); openSheet(daysTo(e.date) <= 3 ? 'rescue' : 'plan', e.id); }, 250);
  }
  window.addEventListener('click', function (ev) {
    var b = ev.target.closest && ev.target.closest('[data-exid]'); if (!b) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); openExam(b.getAttribute('data-exid'));
  }, true);
  window.sfExams = { render: render, next: next, open: openExam };
})();
