/* Quiz Studio: find any quiz, and let other students find yours.
   - One search box at the top of Quiz Studio finds your quizzes, StudyStarx's quizzes and quizzes other students
     chose to show to everyone (server: /api/quizbank pub_search).
   - The ⋮ menu on your quizzes gets "Share link" and "Let everyone find it" / "Stop showing to everyone".
   - The quiz list is hidden while the quiz editor is open. */
(function(){
  if (window.__sfPub) return; window.__sfPub = 1;
  function $(s, r){ return (r || document).querySelector(s); }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function tok(){ try { return localStorage.getItem('sf-session') || ''; } catch (e) { return ''; } }
  function api(body){
    var h = { 'Content-Type': 'application/json' }, t = tok(); if (t) h.Authorization = 'Bearer ' + t;
    return fetch('/api/quizbank', { method: 'POST', headers: h, credentials: 'include', body: JSON.stringify(body) })
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ j.__status = r.status; return j; }); });
  }
  function say(m){ try { window.sfNotify ? sfNotify(m) : toast(m); } catch (e) {} }
  function mine(){ try { return customQuizzes || []; } catch (e) { return []; } }
  function lib(){ try { return (window.StudyFlowQuiz && StudyFlowQuiz.lib) ? StudyFlowQuiz.lib() : []; } catch (e) { return []; } }
  function myName(){ try { return (data && data.profile && data.profile.name) || ''; } catch (e) { return ''; } }
  function pubMap(){ try { return JSON.parse(localStorage.getItem('sf-pub') || '{}'); } catch (e) { return {}; } }
  function setPub(id, v){ var m = pubMap(); if (v) m[id] = v; else delete m[id]; try { localStorage.setItem('sf-pub', JSON.stringify(m)); } catch (e) {} }
  function norm(s){ return String(s || '').toLowerCase().replace(/[^a-z0-9ऀ-ॿ ]+/g, ' ').replace(/\s+/g, ' ').trim(); }
  function match(q, words){ var h = norm((q.title || '') + ' ' + (q.subject || '') + ' ' + (q.topic || '')); return words.every(function(w){ return h.indexOf(w) >= 0; }); }

  var css = document.createElement('style');
  css.textContent =
    'body.kq-create #kqHome.kqz,body.kq-arena #kqHome.kqz{display:none!important}' +
    '#kqHome .kq-search{display:none!important}' +
    '#kqHome #sfFind{order:2!important;margin:16px 0 16px!important;width:100%;box-sizing:border-box}' +
    '#sfFind .fb{display:flex;align-items:center;gap:10px;background:#fff;border:1.5px solid #D5DCEA;border-radius:16px;padding:0 14px;height:54px;box-shadow:0 8px 20px -16px rgba(19,32,74,.5)}' +
    '#sfFind .fb:focus-within{border-color:#2456F5;box-shadow:0 0 0 4px rgba(36,86,245,.12)}' +
    '#sfFind input::-webkit-search-cancel-button{display:none}#sfFind input{flex:1;min-width:0;border:0!important;outline:0!important;background:transparent!important;box-shadow:none!important;padding:0!important;height:auto!important;border-radius:0!important;font:600 16px Inter,system-ui,sans-serif;color:#0E1733}' +
    '#sfFind input::placeholder{color:#7A84A3;font-weight:500}' +
    '#sfFind .x{border:0;background:#EEF2FA;color:#4A5578;width:28px;height:28px;border-radius:50%;cursor:pointer;font-size:13px}' +
    '#sfFind .res{margin-top:12px;background:#fff;border:1px solid #E3E8F2;border-radius:18px;padding:6px 14px 10px}' +
    '#sfFind h5{margin:12px 0 6px;font:800 13px Inter,system-ui,sans-serif;color:#4A5578}' +
    '#sfFind .it{display:flex;align-items:center;gap:12px;padding:10px 0;border-top:1px solid #EEF1F7}#sfFind h5+.it{border-top:0}' +
    '#sfFind .it .tx{flex:1;min-width:0}#sfFind .it b{display:block;font:700 15px Inter,system-ui,sans-serif;color:#0E1733;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '#sfFind .it small{display:block;font:500 12.5px Inter,system-ui,sans-serif;color:#6B7596;margin-top:2px}' +
    '#sfFind .bt{border:0;border-radius:11px;padding:9px 13px;font:700 13.5px Inter,system-ui,sans-serif;cursor:pointer;flex:none;background:#2456F5;color:#fff}' +
    '#sfFind .bt.l{background:#EEF3FF;color:#1D3FC0}#sfFind .bt.r{background:transparent;color:#8A93AE;padding:9px 6px;font-weight:600}' +
    '#sfFind .none{padding:10px 0;color:#6B7596;font:500 14px Inter,system-ui,sans-serif}' +
    '#sfFind .spin{display:inline-block;width:13px;height:13px;border:2px solid #C9D6F6;border-top-color:#2456F5;border-radius:50%;animation:sfpubr .8s linear infinite;vertical-align:-2px;margin-right:6px}@keyframes sfpubr{to{transform:rotate(360deg)}}' +
    '.ke-menu.kqmenu .sfpb{display:block}';
  document.head.appendChild(css);

  /* ---------- search ---------- */
  var Q = '', found = [], loading = false, seq = 0, timer = 0, keep = {};
  function box(){
    var home = document.getElementById('kqHome'); if (!home) return;
    var f = document.getElementById('sfFind');
    if (f && f.parentNode === home && home.firstElementChild === f) return;
    var focused = f && document.activeElement && f.contains(document.activeElement);
    if (f) f.remove();
    f = document.createElement('div'); f.id = 'sfFind';
    f.innerHTML = '<label class="fb"><span aria-hidden="true">🔍</span><input type="search" autocomplete="off" placeholder="Search all quizzes: yours, StudyStarx and other students’" aria-label="Search all quizzes"><button type="button" class="x" hidden aria-label="Clear search">✕</button></label><div class="res" hidden></div>';
    home.insertBefore(f, home.firstChild);
    var inp = f.querySelector('input'); inp.value = Q;
    inp.addEventListener('input', function(){ Q = inp.value; clearTimeout(timer); timer = setTimeout(run, 280); paint(); });
    f.querySelector('.x').onclick = function(){ Q = ''; inp.value = ''; found = []; paint(); inp.focus(); };
    if (focused) { inp.focus(); try { inp.setSelectionRange(Q.length, Q.length); } catch (e) {} }
    paint();
  }
  function run(){
    var words = norm(Q).split(' ').filter(function(w){ return w.length > 1; });
    if (!words.length) { found = []; loading = false; return paint(); }
    var my = ++seq; loading = true; paint();
    api({ action: 'pub_search', q: Q }).then(function(j){ if (my !== seq) return; loading = false; found = (j && j.quizzes) || []; paint(); })
      .catch(function(){ if (my !== seq) return; loading = false; found = []; paint(); });
  }
  function paint(){
    var f = document.getElementById('sfFind'); if (!f) return;
    var res = f.querySelector('.res'), x = f.querySelector('.x');
    var words = norm(Q).split(' ').filter(function(w){ return w.length > 1; });
    x.hidden = !Q; if (!words.length) { res.hidden = true; res.innerHTML = ''; return; }
    keep = {};
    var a = mine().filter(function(q){ return (q.questions || []).length && match(q, words); }).slice(0, 8);
    var b = lib().filter(function(q){ return match(q, words); }).slice(0, 8);
    var myPub = pubMap(), mineIds = {}; Object.keys(myPub).forEach(function(k){ mineIds[myPub[k]] = 1; }); mine().forEach(function(q){ if (q.from) mineIds[q.from] = 1; });
    var c = found.filter(function(q){ return !mineIds[q.id]; });
    function row(kind, q, i){
      var key = kind + i; keep[key] = q;
      var meta = kind === 'p' ? [q.subject, (q.count || 0) + ' questions', q.by ? 'by ' + q.by : '', q.plays ? q.plays + ' plays' : ''] : [q.subject, (q.questions || []).length + ' questions'];
      return '<div class="it"><div class="tx"><b>' + esc(q.title || 'Quiz') + '</b><small>' + esc(meta.filter(Boolean).join(' · ')) + '</small></div>' +
        (kind === 'p' ? '<button type="button" class="bt r" data-sff="rep" data-k="' + key + '">Report</button><button type="button" class="bt l" data-sff="save" data-k="' + key + '">Save</button>' : '') +
        '<button type="button" class="bt" data-sff="play" data-k="' + key + '">▶ Play</button></div>';
    }
    var html = '';
    if (a.length) html += '<h5>Your quizzes</h5>' + a.map(function(q, i){ return row('m', q, i); }).join('');
    if (b.length) html += '<h5>StudyStarx quizzes</h5>' + b.map(function(q, i){ return row('l', q, i); }).join('');
    html += '<h5>Made by other students</h5>' + (loading && !c.length ? '<div class="none"><span class="spin"></span>Searching…</div>' : c.length ? c.map(function(q, i){ return row('p', q, i); }).join('') : '<div class="none">No student quizzes for “' + esc(Q.trim()) + '” yet. Make one and choose “Let everyone find it” from its ⋮ menu.</div>');
    res.innerHTML = html; res.hidden = false;
  }
  function open(q){ try { if (window.StudyFlowQuiz && StudyFlowQuiz.choose) StudyFlowQuiz.choose(q); else StudyFlowQuiz.play(q, { mode: 'solo' }); } catch (e) {} }
  function getPub(q){
    return api({ action: 'pub_get', id: q.id }).then(function(j){
      if (!j || !j.quiz) throw new Error((j && j.error) || 'Could not open this quiz.');
      return { id: 'pub-' + j.quiz.id, title: j.quiz.title, subject: j.quiz.subject, emoji: '🎯', color: '#2456f5', questions: j.quiz.questions.map(function(x){ return { text: x.text, options: x.options, correct: x.correct, explain: x.explain || '', time: x.time || 20, type: x.type }; }) };
    });
  }
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('#sfFind [data-sff]'); if (!b) return;
    var q = keep[b.dataset.k]; if (!q) return; var kind = b.dataset.k.charAt(0), act = b.dataset.sff;
    if (act === 'play' && kind !== 'p') return open(q);
    if (act === 'rep') { if (!confirmRep(q)) return; api({ action: 'pub_report', id: q.id }).then(function(){ say('Thanks. We’ll check this quiz.'); found = found.filter(function(x){ return x.id !== q.id; }); paint(); }); return; }
    b.disabled = true; var old = b.textContent; b.textContent = '…';
    getPub(q).then(function(quiz){
      b.disabled = false; b.textContent = old;
      if (act === 'play') return open(quiz);
      var copy = JSON.parse(JSON.stringify(quiz)); copy.id = 'q' + Date.now().toString(36); copy.from = q.id;
      try { customQuizzes.unshift(copy); saveCustomQuizzes(); } catch (er) {}
      say('Saved to your quizzes'); b.textContent = '✓ Saved';
      try { window.dispatchEvent(new Event('kq:home')); } catch (er) {}
    }).catch(function(er){ b.disabled = false; b.textContent = old; say(er.message); });
  });
  function confirmRep(q){ try { return window.confirm('Report “' + (q.title || 'this quiz') + '” as rude or wrong?'); } catch (e) { return true; } }

  /* ---------- ⋮ menu on your quizzes: Share link + Let everyone find it ---------- */
  function addMenu(m){
    if (!m || m.querySelector('.sfpb')) return;
    var id = m.dataset.id; if (!id) return;
    var on = !!pubMap()[id], hr = m.querySelector('hr');
    var html = '<button type="button" class="sfpb" data-pub="share" data-id="' + esc(id) + '">🔗 Share link</button>' +
      '<button type="button" class="sfpb" data-pub="' + (on ? 'off' : 'on') + '" data-id="' + esc(id) + '">' + (on ? '🌍 Shown to everyone · Stop' : '🌍 Let everyone find it') + '</button>';
    var tmp = document.createElement('div'); tmp.innerHTML = html;
    while (tmp.firstChild) m.insertBefore(tmp.firstChild, hr || null);
  }
  new MutationObserver(function(list){ list.forEach(function(r){ r.addedNodes.forEach(function(n){ if (n.nodeType === 1 && n.matches && n.matches('.ke-menu.kqmenu')) addMenu(n); }); }); })
    .observe(document.body, { childList: true });
  document.addEventListener('click', function(e){
    var b = e.target.closest && e.target.closest('.ke-menu.kqmenu [data-pub]'); if (!b) return;
    e.stopPropagation();
    var id = b.dataset.id, q = mine().filter(function(x){ return x.id === id; })[0], m = b.closest('.ke-menu'); if (m) m.remove();
    if (!q) return;
    if (b.dataset.pub === 'share') { if (window.sfShareQuiz) sfShareQuiz(q); return; }
    if (b.dataset.pub === 'off') { api({ action: 'pub_del', localId: id }).then(function(){ setPub(id, null); say('Only you can see this quiz now'); }); return; }
    say('Publishing…');
    api({ action: 'pub_put', localId: id, by: myName(), quiz: { title: q.title, subject: q.subject || '', questions: q.questions } }).then(function(j){
      if (j && j.id) { setPub(id, j.id); say('Done! Other students can now find “' + q.title + '”'); }
      else say((j && j.error) || 'Could not publish. Try again.');
    }).catch(function(){ say('Could not publish. Check your internet.'); });
  }, true);

  setInterval(box, 900); setTimeout(box, 300);
  window.addEventListener('kq:home', function(){ setTimeout(box, 50); });
})();
