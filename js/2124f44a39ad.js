/* "This is wrong" button, subject suggestions, the state question, and changing class. */
(function () {
  if (window.sfWrong) return;
  function D() { try { return data; } catch (e) { return window.data || {}; } }
  function prof() { return D().profile || {}; }
  function save() { try { persist(); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function same(x) { return String(x || '').toLowerCase().replace(/[\s.,;:!?'"“”‘’।]+/g, ''); }
  function tell(m) { try { (window.sfNotify || toast)(m); } catch (e) {} }
  function post(b) { var h = { 'Content-Type': 'application/json' }; try { var t = localStorage.getItem('sf-session'); if (t) h.Authorization = 'Bearer ' + t; } catch (e) {} return fetch('/api/quizbank', { method: 'POST', credentials: 'include', headers: h, body: JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.__ok = r.ok; return j; }); }); }
  function course() { try { return SFStarter.course(); } catch (e) { return ''; } }
  var css = document.createElement('style'); css.id = 'sf-better-css';
  css.textContent = '.sfw-b{display:block;margin:12px auto 0;border:0;background:none;color:#5B6688;font:600 14px Inter,system-ui,sans-serif;padding:10px 12px;min-height:44px;cursor:pointer;border-radius:12px}.sfw-b:hover{background:#F1F4FA}.sfw-b:focus-visible,.sfs button:focus-visible{outline:3px solid #9DB8FF;outline-offset:2px}' +
    '#page-lost .lo-next .sfw-b{margin:10px 0 0;padding-left:0}' +
    '.sfs{position:fixed;inset:0;z-index:2147483000;background:rgba(6,14,40,.55);display:flex;align-items:flex-end;justify-content:center;font-family:Inter,system-ui,sans-serif;color:#0E1733}.sfs *{box-sizing:border-box}.sfs-c{width:100%;max-width:520px;max-height:92vh;overflow:auto;background:#fff;border-radius:24px 24px 0 0;padding:22px 20px calc(20px + env(safe-area-inset-bottom));animation:sfsUp .22s ease-out}@keyframes sfsUp{from{transform:translateY(24px);opacity:0}}@media(min-width:700px){.sfs{align-items:center}.sfs-c{border-radius:24px;padding:26px}}@media(prefers-reduced-motion:reduce){.sfs-c{animation:none}}' +
    '.sfs h2{margin:0 0 6px;font:800 22px/1.2 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.3px;color:#0E1733}.sfs p{margin:0 0 14px;font-size:15px;line-height:1.5;color:#46527A}.sfs .q{background:#F3F6FC;border-radius:14px;padding:12px 14px;font-size:14.5px;line-height:1.45;color:#1E2A4A;margin:0 0 14px}.sfs .q b{display:block;margin-top:4px;color:#0E1733}' +
    '.sfs .o{display:block;width:100%;text-align:left;border:1.5px solid #DCE2EE;background:#fff;border-radius:14px;padding:14px;margin:0 0 8px;font:600 15px Inter,sans-serif;color:#1E2A4A;cursor:pointer}.sfs .o.on{border-color:#1546D2;background:#EEF3FF;color:#1546D2}.sfs textarea,.sfs input{width:100%;border:1.5px solid #DCE2EE;border-radius:14px;padding:13px 14px;font:500 16px Inter,sans-serif;color:#0E1733;background:#fff;outline:0;margin:0 0 14px}.sfs textarea:focus,.sfs input:focus{border-color:#1546D2;box-shadow:0 0 0 4px rgba(21,70,210,.12)}.sfs textarea{min-height:74px;resize:vertical}' +
    '.sfs label{display:block;font:700 13.5px Inter,sans-serif;color:#26324F;margin:4px 0 7px}.sfs .r{display:flex;gap:10px;margin-top:6px}.sfs .r button{flex:1;border:0;border-radius:14px;min-height:50px;font:700 15.5px Inter,sans-serif;cursor:pointer;background:#EEF3FF;color:#1546D2}.sfs .r button.p{background:#1546D2;color:#fff}.sfs .r button:disabled{opacity:.45;cursor:default}' +
    '.sfs .r:has([data-save]){position:sticky;bottom:calc(-20px - env(safe-area-inset-bottom));background:#fff;padding:12px 0 calc(20px + env(safe-area-inset-bottom));margin-bottom:calc(-20px - env(safe-area-inset-bottom))}.sfs .big{font-size:40px;line-height:1;margin:0 0 10px}.sfs .ans{background:#ECFBF3;border-radius:14px;padding:13px 14px;font-size:15px;line-height:1.5;color:#0B5D3B;margin:0 0 14px}.sfs .sp{width:34px;height:34px;border-radius:50%;border:4px solid #DCE6FF;border-top-color:#1546D2;animation:sfsR .8s linear infinite;margin:4px 0 14px}@keyframes sfsR{to{transform:rotate(360deg)}}.sfs .er{color:#B42318;font-weight:600;font-size:14px;margin:0 0 10px}' +
    '.sfg{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 4px}.sfg-l{width:100%;font:600 13px Inter,sans-serif;color:#5B6688;margin:0}.sfg button{border:1.5px solid #D5DEF5;background:#F5F8FF;color:#1546D2;border-radius:999px;padding:9px 14px;font:700 14px Inter,sans-serif;cursor:pointer;min-height:40px}.sfg button:hover{background:#E6EEFF}.sfg button.x{background:#1546D2;color:#fff;border-color:#1546D2}.sfg button.fix{background:#FFF6DC;border-color:#F1D58A;color:#6B4A00}' +
    '.sfst{margin:12px 0 0;padding:14px;border-radius:16px;background:#F3F6FC}.sfst b{display:block;font:700 14.5px Inter,sans-serif;color:#0E1733}.sfst p{margin:3px 0 0;font-size:13.5px;line-height:1.45;color:#5B6688}.sfst select{width:100%;margin-top:10px;min-height:50px;border:1.5px solid #DCE2EE;border-radius:14px;padding:0 12px;font:600 16px Inter,sans-serif;color:#0E1733;background:#fff}.sfst.need select{border-color:#1546D2;box-shadow:0 0 0 4px rgba(21,70,210,.12)}' +
    '.sfs .chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 10px}.sfs .chips span{display:inline-flex;align-items:center;gap:6px;background:#EEF3FF;color:#17265C;border-radius:999px;padding:7px 8px 7px 14px;font:700 14px Inter,sans-serif}.sfs .chips span button{border:0;background:#fff;color:#46527A;width:26px;height:26px;border-radius:50%;cursor:pointer;font-size:13px}.sfcl{border-top:1px solid #E8ECF5;margin:16px 0 0;padding:16px 0 0}.sfcl b{display:block;font:700 15px Inter,sans-serif;color:#0E1733}.sfcl p{margin:4px 0 12px;font-size:14px;line-height:1.5;color:#5B6688}.sfcl button{border:0;border-radius:13px;min-height:46px;padding:0 18px;background:#EEF3FF;color:#1546D2;font:700 15px Inter,sans-serif;cursor:pointer}' +
    '.sfmv{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;background:#fff;border:1.5px solid #CFDBFA;border-radius:18px;padding:15px 16px;margin:0 0 14px;font-family:Inter,sans-serif}.sfmv div{flex:1 1 200px}.sfmv b{display:block;font-size:15.5px;color:#0E1733}.sfmv small{display:block;margin-top:2px;font-size:13.5px;color:#5B6688;line-height:1.4}.sfmv button{border:0;border-radius:13px;min-height:44px;padding:0 16px;font:700 14.5px Inter,sans-serif;background:#EEF3FF;color:#1546D2;cursor:pointer}.sfmv button.p{background:#1546D2;color:#fff}' +
    '#page-lost [data-lo=practise]{line-height:1.25;min-height:60px;height:auto!important;padding-top:10px;padding-bottom:11px}#page-lost [data-lo=practise] small{display:block;margin-top:3px;font:600 13px Inter,sans-serif;color:#DCE6FF}#page-lost [data-lo=practise]:disabled{opacity:.85}.cq-sp{display:inline-block;width:16px;height:16px;margin-right:9px;vertical-align:-3px;border-radius:50%;border:3px solid rgba(255,255,255,.4);border-top-color:#fff;animation:sfsR .8s linear infinite}' +
    '#sfGc{background:#fff;border-radius:20px;padding:18px;margin:14px 0 14px;color:#0E1733;font-family:Inter,sans-serif}#sfGc h3{margin:0 0 10px;font:800 18px "Plus Jakarta Sans",Inter,sans-serif;color:#0E1733}#sfGc p{margin:10px 0 0;font-size:14px;line-height:1.5;color:#46527A}#sfGc label{display:block;margin:16px 0 7px;font:700 13.5px Inter,sans-serif;color:#26324F}#sfGc .gc-n b{font-size:22px;color:#0B5D3B}#sfGc .gc-n.low b{color:#B42318}#sfGc .gc-n span{margin-left:8px;font-size:14px;color:#5B6688}#sfGc .gc-b{height:10px;border-radius:9px;background:#E8ECF5;margin-top:10px;overflow:hidden}#sfGc .gc-b i{display:block;height:100%;border-radius:9px;background:#16A34A}#sfGc .gc-b i.low{background:#DC2626}#sfGc .gc-r{display:flex;gap:10px}#sfGc input{flex:1;min-width:0;border:1.5px solid #DCE2EE;border-radius:13px;padding:12px 14px;font:600 16px Inter,sans-serif;color:#0E1733;background:#fff}#sfGc button{border:0;border-radius:13px;min-height:48px;padding:0 22px;background:#1546D2;color:#fff;font:700 15px Inter,sans-serif;cursor:pointer}#sfGc .gc-m{min-height:20px;margin-top:6px}' +
    '#sfOb2 .ob2-ph:has(+.none){display:none}';
  document.head.appendChild(css);
  function sheet(html, cls) {
    var o = document.createElement('div'); o.className = 'sfs ' + (cls || ''); o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.innerHTML = '<div class="sfs-c">' + html + '</div>';
    o.addEventListener('click', function (e) { if (e.target === o || e.target.closest('[data-x]')) o.remove(); });
    o.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') o.remove(); });
    document.body.appendChild(o); return o;
  }
  /* ---------- 1. This is wrong ---------- */
  function applyFix(sub, f) { // change (or take out) the question everywhere it is kept on this phone
    var id = same(f.q), hit = false;
    try { customQuizzes.forEach(function (z) { if (!z || !Array.isArray(z.questions) || (z.subject && !(window.sfSameSubject ? sfSameSubject(z.subject, sub) : z.subject === sub))) return; z.questions = z.questions.filter(function (q) { if (same(q.text) !== id) return true; hit = true; if (f.answer == null) return false; var i = q.options.map(same).indexOf(same(f.answer)); if (i < 0) return false; q.correct = i; q.explain = f.why || q.explain; return true; }); }); if (hit) saveCustomQuizzes(); } catch (e) {}
    try { var B = D().island.qbank || {}; Object.keys(B).forEach(function (k) { if (window.sfSameSubject && !sfSameSubject(k, sub)) return; var b = B[k]; b.qs = (b.qs || []).filter(function (q) { if (same(q.text) !== id) return true; hit = true; if (f.answer == null) return false; var i = q.options.map(same).indexOf(same(f.answer)); if (i < 0) return false; q.correct = i; q.explain = f.why || q.explain; return true; }); }); } catch (e) {}
    if (hit) save(); return hit;
  }
  function result(o, j, what) {
    var c = o.querySelector('.sfs-c'), h;
    if (!j.__ok) h = '<div class="big">📨</div><h2>Thank you</h2><p>' + esc(j.error || 'Your report could not be sent. Check your internet and try again.') + '</p>';
    else if (j.verdict === 'fixed') h = '<div class="big">🎉</div><h2>You were right!</h2><p>We fixed this ' + what + ' for every student. Thank you.</p>' + (j.answer ? '<div class="ans"><b>Correct answer: ' + esc(j.answer) + '</b>' + (j.reason ? '<br>' + esc(j.reason) : '') + '</div>' : j.reason ? '<div class="ans">It now says: ' + esc(j.reason) + '</div>' : '');
    else if (j.verdict === 'removed') h = '<div class="big">🎉</div><h2>You were right!</h2><p>This question was not good, so we took it out for every student. Thank you.</p>';
    else if (j.verdict === 'ok') h = '<div class="big">✅</div><h2>We checked it again</h2><p>This ' + what + ' looks right to us.</p>' + (j.answer ? '<div class="ans"><b>Answer: ' + esc(j.answer) + '</b>' + (j.reason ? '<br>' + esc(j.reason) : '') + '</div>' : '');
    else if (j.verdict === 'noted') h = '<div class="big">📨</div><h2>Thank you</h2><p>We noted that. If more students say the same, the question is taken out.</p>';
    else h = '<div class="big">📨</div><h2>Thank you</h2><p>We are not sure about this one, so a person will look at it.</p>';
    c.innerHTML = h + '<div class="r"><button type="button" class="p" data-x>Done</button></div>'; c.querySelector('[data-x]').focus();
  }
  function report(o, what, body, done) {
    var why = '';
    o.addEventListener('click', function (e) {
      var b = e.target.closest('.o'); if (b) { why = b.dataset.w; o.querySelectorAll('.o').forEach(function (x) { x.classList.toggle('on', x === b); }); o.querySelector('[data-send]').disabled = false; return; }
      if (!e.target.closest('[data-send]')) return;
      var note = (o.querySelector('textarea') || {}).value || ''; o.querySelector('.sfs-c').innerHTML = '<div class="sp"></div><h2>Checking it again…</h2><p>This takes about 10 seconds. You can close this, and we will still fix it.</p><div class="r"><button type="button" data-x>Close</button></div>';
      post(Object.assign({ action: 'wrong', why: why, note: note.slice(0, 300) }, body)).catch(function () { return { __ok: false }; }).then(function (j) { try { done && done(j); } catch (x) {} if (o.isConnected) result(o, j, what); try { window.sfTrack && sfTrack('wrong_' + (j.verdict || 'fail')); } catch (x) {} });
    });
  }
  window.sfWrong = {
    can: function (q, z) { return !!(z && !/^gen-/.test(String(z.id || '')) && q.options && q.options.length === 4); },
    quiz: function (q, z) {
      var ans = q.options[q.correct], o = sheet('<h2>What is wrong?</h2><div class="q">' + esc(q.text) + '<b>Marked answer: ' + esc(ans) + '</b></div><button type="button" class="o" data-w="wrong">The marked answer is wrong</button><button type="button" class="o" data-w="unclear">The question is unclear, or has two right answers</button><button type="button" class="o" data-w="syllabus">This is not in my syllabus</button><div class="r"><button type="button" data-x>Cancel</button><button type="button" class="p" data-send disabled>Check it</button></div>');
      report(o, 'question', { kind: 'q', lv: course(), sub: z.subject || 'General Knowledge', ch: (customQuizzes.filter(function (x) { return x && x.id === z.id; })[0] || {}).ch || '', q: q.text, options: q.options, answer: ans }, function (j) { if (j.verdict === 'fixed') applyFix(z.subject, { q: q.text, answer: j.answer, why: j.reason }); else if (j.verdict === 'removed') applyFix(z.subject, { q: q.text, answer: null }); });
    },
    lesson: function (v, put) {
      var p = prof(), o = sheet('<h2>What is wrong in this lesson?</h2><p>Tell us in a few words, or leave it empty and we check the whole lesson.</p><textarea maxlength="300" aria-label="What is wrong" placeholder="e.g. In step 3 the formula is wrong"></textarea><div class="r"><button type="button" data-x>Cancel</button><button type="button" class="p" data-send>Check it</button></div>');
      report(o, 'lesson', { kind: 'lesson', subject: v.s, chapter: v.c, syllabus: p.curriculum || p.level || '', grade: p.grade || '' }, function (j) { if (j.lesson) put(JSON.parse(j.lesson)); });
    },
    // a lesson kept on this phone: was it fixed since then?
    fresh: function (v, at, put) { var p = prof(); if (navigator.onLine === false) return; post({ action: 'fixes', subject: v.s, chapter: v.c, syllabus: p.curriculum || p.level || '', grade: p.grade || '', at: at || 0 }).then(function (j) { if (j.lesson) put(JSON.parse(j.lesson)); }).catch(function () {}); }
  };
  // once a day: bring in the fixes other students caused
  function pull() { try { var d = new Date().toDateString(); if (localStorage.getItem('sf-fixday') === d || navigator.onLine === false || !prof().onboarded) return; localStorage.setItem('sf-fixday', d); (prof().subjects || []).slice(0, 24).forEach(function (s, i) { setTimeout(function () { post({ action: 'fixes', lv: course(), sub: s }).then(function (j) { (j.fixes || []).forEach(function (f) { applyFix(s, f); }); }).catch(function () {}); }, i * 400); }); } catch (e) {} }
  setTimeout(pull, 15000);

  /* ---------- Practise this chapter: up to 3 quizzes for every chapter, made once and shared by the whole class ---------- */
  function cqId(s, c, n) { var h = 5381, t = course() + '|' + s + '|' + same(c); for (var i = 0; i < t.length; i++) h = (h * 33 ^ t.charCodeAt(i)) >>> 0; return 'cq' + h.toString(36) + '-' + n; }
  function cqHave(s, c, n) { var id = cqId(s, c, n); try { return customQuizzes.filter(function (q) { return q && q.id === id; })[0]; } catch (e) { return null; } }
  function cqDone() { var p = prof(); return p.cqDone || (p.cqDone = {}); }
  function cqNext(s, c) { return (cqDone()[cqId(s, c, 0)] || 0) % 3; }
  window.sfChapterQuiz = function (s, c, btn) {
    if (btn && btn.disabled) return; var n = cqNext(s, c), have = cqHave(s, c, n), old = btn && btn.innerHTML;
    function start() { var d = cqDone(), k = cqId(s, c, 0); d[k] = n + 1; save(); go('quiz'); StudyFlowQuiz.play(StudyFlowQuiz.find(cqId(s, c, n)), { mode: 'solo' }); }
    function fail(m) { if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = old; } var a = cqHave(s, c, 0) || cqHave(s, c, 1) || cqHave(s, c, 2); if (a) { go('quiz'); return StudyFlowQuiz.play(StudyFlowQuiz.find(a.id), { mode: 'solo' }); } tell(m || 'The quiz could not be made. Check your internet and try again.'); }
    if (have) return start(); if (btn) { btn.disabled = true; btn.innerHTML = '<span class="cq-sp"></span>Getting your quiz…'; }
    var tries = 0; (function ask() {
      var h = { 'Content-Type': 'application/json' }; try { var t = localStorage.getItem('sf-session'); if (t) h.Authorization = 'Bearer ' + t; } catch (e) {}
      fetch('/api/ai', { method: 'POST', credentials: 'include', headers: h, body: JSON.stringify({ purpose: 'starter', kind: 'quiz', lv: course(), sub: s, ch: c, n: n }) }).then(function (r) { return r.json().catch(function () { return {}; }); }).then(function (j) {
        if (j.questions && j.questions.length >= 5) {
          customQuizzes.push({ id: cqId(s, c, n), title: c + (n ? ' ' + (n + 1) : ''), subject: s, topic: c, ch: c, emoji: '⚡', theme: 'sunrise', created: Date.now(), questions: j.questions.map(function (q) { return { text: q.q, options: q.options, correct: q.correct, explain: q.why }; }) });
          var L = customQuizzes.filter(function (q) { return q && q.ch; }); if (L.length > 45) customQuizzes.splice(customQuizzes.indexOf(L[0]), 1); // the oldest one goes, it opens again from the shared copy
          saveCustomQuizzes(); save(); var here = document.getElementById('page-lost'); if (btn && btn.isConnected) { btn.disabled = false; btn.innerHTML = old; } if (here && here.classList.contains('active')) start(); return;
        }
        if (!j.limit && tries++ < 3) return setTimeout(ask, Math.min(30, j.retryIn || 3) * 1000); fail(j.error);
      }).catch(function () { fail(); });
    })();
  };
  window.sfChapterQuiz.label = function (s, c) { var d = cqDone()[cqId(s, c, 0)] || 0; return d ? 'Quiz ' + (d % 3 + 1) + ' of 3' : '8 questions'; };

  /* ---------- Owner only: how much Google AI credit is left ---------- */
  function acct(b) { var h = { 'Content-Type': 'application/json' }; try { var t = localStorage.getItem('sf-session'); if (t) h.Authorization = 'Bearer ' + t; } catch (e) {} return fetch('/api/account', { method: 'POST', credentials: 'include', headers: h, body: JSON.stringify(b) }).then(function (r) { return r.json(); }); }
  var gcAt = 0;
  function rs(n) { return '₹' + Math.round(n).toLocaleString('en-IN'); }
  function gcDraw(o, v, msg) { var low = v.set && v.pct <= 30; o.innerHTML = '<h3>Google AI credit</h3>' + (v.set ? '<div class="gc-n' + (low ? ' low' : '') + '"><b>About ' + rs(v.left) + ' left</b><span>of ' + rs(v.start) + '</span></div><div class="gc-b"><i class="' + (low ? 'low' : '') + '" style="width:' + Math.max(2, v.pct) + '%"></i></div><p>' + (v.pct <= 0 ? 'The AI may have stopped for every student. Add credit now.' : low ? 'Add credit soon. At ₹0 the AI stops for every student.' : 'You get an email when 30% is left, and again at 10%.') + '</p>' : '<p>After you add credit at Google, type the amount here. You get an email before it runs out.</p>') + '<label for="gcIn">How much credit does Google show now?</label><div class="gc-r"><input id="gcIn" type="number" inputmode="decimal" min="1" placeholder="e.g. 850"><button type="button">Save</button></div><p class="gc-m" role="status">' + esc(msg || '') + '</p>'; }
  function gcPlace() {
    var e = document.getElementById('lgOwner'), pg = document.getElementById('page-settings'); if (!e || !pg || !pg.classList.contains('active') || document.activeElement && document.activeElement.id === 'gcIn' || Date.now() - gcAt < 60000) return; gcAt = Date.now();
    acct({ action: 'gcredit' }).then(function (v) { if (!v || v.set == null) return; var o = document.getElementById('sfGc'); if (!o) { o = document.createElement('section'); o.id = 'sfGc'; e.parentNode.insertBefore(o, e); o.addEventListener('click', function (x) { if (!x.target.closest('button')) return; var n = +o.querySelector('input').value; if (!(n > 0)) return void (o.querySelector('.gc-m').textContent = 'Type the amount in rupees.'); acct({ action: 'gcredit', rupees: n }).then(function (w) { if (w.set) gcDraw(o, w, 'Saved.'); else o.querySelector('.gc-m').textContent = w.error || 'Try again.'; }).catch(function () { o.querySelector('.gc-m').textContent = 'No internet. Try again.'; }); }); } gcDraw(o, v); }).catch(function () {});
  }
  setInterval(function () { if (document.visibilityState === 'visible') gcPlace(); }, 2000);

  /* ---------- 5. Subject suggestions ---------- */
  var ALL = 'Maths|Science|English|Hindi|Social Science|Physics|Chemistry|Biology|History|Geography|Computer Science|Economics|Accountancy|Business Studies|Telugu|Sanskrit|Tamil|Kannada|Malayalam|Marathi|Bengali|Gujarati|Punjabi|Urdu|Odia|French|German|Spanish|Arabic|Japanese|Mandarin Chinese|Additional Maths|Further Maths|Applied Maths|Statistics|ICT|Information Technology|Informatics Practices|Computer Applications|Artificial Intelligence|EVS|EVM|Environmental Science|General Knowledge|Global Perspectives|English Literature|Psychology|Sociology|Political Science|Philosophy|Legal Studies|Law|Entrepreneurship|Commerce|Accounting|Commercial Applications|Travel and Tourism|Physical Education|Home Science|Biotechnology|Physical Science|Biological Science|Social Studies|History & Civics|Civics|Art and Design|Painting|Music|Hindustani Music|Carnatic Music|Dance|Drama|Design and Technology|Food and Nutrition|Media Studies|Religious Studies|Islamiyat|Pakistan Studies|Marine Science|Combined Science|Human Biology|Business Management|Maths AA|Maths AI|English A|TOK|ESS|Digital Society|Individuals and Societies|Design|Theory of Knowledge|Data Structures|Operating Systems|DBMS|Computer Networks|Discrete Maths|Digital Electronics|Electronics|Thermodynamics|Mechanics|Engineering Maths|Anatomy|Physiology|Biochemistry|Pharmacology|Financial Accounting|Cost Accounting|Business Law|Marketing|Botany|Zoology|Maths 1A|Maths 1B|Maths 2A|Maths 2B|Language Arts|US History|Algebra|Geometry|Pre-Algebra|Calculus'.split('|');
  function usual(g, b) { // the subjects most students of this class take
    var c = window.sfCanon, G = c ? c.grade(g) : g, B = c ? c.board(b, g) : b, n = +((String(G).match(/^(?:Grade|Year) (\d+)$/) || [])[1] || 0), S = String(B);
    var lang = /telangana|andhra/i.test(S) ? 'Telugu' : /tamil/i.test(S) ? 'Tamil' : /karnataka/i.test(S) ? 'Kannada' : /kerala/i.test(S) ? 'Malayalam' : /maharashtra/i.test(S) ? 'Marathi' : /gujarat/i.test(S) ? 'Gujarati' : /bengal/i.test(S) ? 'Bengali' : /punjab/i.test(S) ? 'Punjabi' : /odisha/i.test(S) ? 'Odia' : '';
    if (c && c.college(g)) return /mbbs|bds/i.test(g) ? ['Anatomy', 'Physiology', 'Biochemistry'] : /com|bba|mba/i.test(g + b) ? ['Financial Accounting', 'Economics', 'Business Law', 'Marketing', 'Statistics'] : /tech|b\.?\s?e\b|engineer|bca/i.test(g + ' ' + b) ? ['Engineering Maths', 'Data Structures', 'DBMS', 'Operating Systems', 'Digital Electronics', 'Computer Networks'] : [];
    if (/IB Diploma/.test(S)) return ['Maths AA', 'Maths AI', 'English A', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Business Management', 'History', 'Psychology', 'TOK', 'ESS'];
    if (/IB MYP/.test(S)) return ['Maths', 'Science', 'English', 'Individuals and Societies', 'Design', 'Hindi', 'French', 'Physical Education'];
    if (/AS & A Level/.test(S)) return ['Maths', 'Further Maths', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Business Studies', 'Computer Science', 'Psychology', 'Accounting'];
    if (/IGCSE|International GCSE|British GCSE/.test(S)) return ['Maths', 'Additional Maths', 'English', 'Physics', 'Chemistry', 'Biology', 'Business Studies', 'Economics', 'Computer Science', 'ICT', 'EVM', 'Geography', 'History', 'Hindi', 'French'];
    if (/Cambridge/.test(S)) return ['Maths', 'Science', 'English', 'Global Perspectives', 'ICT', 'Hindi'];
    if (n >= 11) return /telangana|andhra/i.test(S) ? ['Maths 1A', 'Maths 1B', 'Physics', 'Chemistry', 'Botany', 'Zoology', 'English', 'Sanskrit', 'Economics', 'Commerce', 'Civics'] : ['Physics', 'Chemistry', 'Maths', 'Biology', 'English', 'Accountancy', 'Business Studies', 'Economics', 'Computer Science', 'Physical Education', 'History', 'Political Science'].concat(lang || []);
    if (/telangana|andhra/i.test(S) && n >= 8) return ['Telugu', 'Hindi', 'English', 'Maths', 'Physical Science', 'Biological Science', 'Social Studies'];
    if (/ICSE/.test(S) && n >= 6) return ['Maths', 'Physics', 'Chemistry', 'Biology', 'English', 'History & Civics', 'Geography', 'Hindi', 'Computer Applications', 'Commercial Applications'];
    if (n && n <= 5) return ['Maths', 'English', 'EVS', lang || 'Hindi', 'General Knowledge', 'Computer Science'];
    return ['Maths', 'Science', 'English', 'Social Science', 'Hindi'].concat(lang || ['Telugu', 'Sanskrit'], ['Computer Science', 'French']);
  }
  function dist(a, b) { // spelling difference, a swapped pair of letters counts as one
    var m = a.length, n = b.length, d = [], i, j; if (Math.abs(m - n) > 3) return 9;
    for (i = 0; i <= m; i++) { d[i] = [i]; for (j = 1; j <= n; j++) d[i][j] = i ? Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1), i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1] ? d[i - 2][j - 2] + 1 : 99) : j; }
    return d[m][n];
  }
  var ALSO = { mathematics: 'Maths', 'social': 'Social Science', sst: 'Social Science', cs: 'Computer Science', computers: 'Computer Science', 'computer': 'Computer Science', pe: 'Physical Education', 'pt': 'Physical Education', ai: 'Artificial Intelligence', it: 'Information Technology', ip: 'Informatics Practices', gk: 'General Knowledge', gp: 'Global Perspectives', 'environmental management': 'EVM', 'accounts': 'Accountancy', 'business': 'Business Studies' };
  function known(x) { if (window.sfLang && sfLang(x)) return true; var k = String(x).trim().toLowerCase(); if (ALL.some(function (s) { return s.toLowerCase() === k; }) || ALSO[k]) return true; try { return ALL.some(function (s) { return sfSameSubject(s, x); }); } catch (e) { return false; } }
  function near(x) { // "Mathmatics" -> Maths, "phisics" -> Physics. Nothing for a real name we do not have.
    var k = String(x).trim().toLowerCase(); if (k.length < 4 || known(k)) return ''; var best = '', bd = 9;
    ALL.concat(Object.keys(ALSO)).forEach(function (s) { var t = s.toLowerCase(); if (t.length < 4) return; var e = dist(k, t); if (e < bd) { bd = e; best = ALSO[s] || s; } });
    return bd <= (k.length > 6 ? 2 : 1) ? best : '';
  }
  function find(v, first) { v = v.trim().toLowerCase(); if (!v) return first; var L = first.concat(ALL).filter(function (s, i, a) { return a.indexOf(s) === i; }), al = ALSO[v]; var a = L.filter(function (s) { return s.toLowerCase().indexOf(v) === 0; }), b = L.filter(function (s) { return s.toLowerCase().split(/[ &]+/).some(function (w) { return w.indexOf(v) === 0; }) && a.indexOf(s) < 0; }); return (al ? [al] : []).concat(a, b).filter(function (s, i, x) { return x.indexOf(s) === i; }).slice(0, 6); }
  /* box = where chips go, input = text field, has() = chosen subjects, add(name) */
  function suggest(box, input, g, b, has, add) {
    var first = usual(g, b), fix = null, last = null;
    function free(L) { var h = has(); return L.filter(function (s) { return !h.some(function (x) { return window.sfSameSubject ? sfSameSubject(x, s) : x === s; }); }); }
    function draw() {
      if (fix) { box.innerHTML = '<p class="sfg-l">Did you mean this?</p><button type="button" class="fix" data-f="' + esc(fix.to) + '">' + esc(fix.to) + '</button><button type="button" data-f="' + esc(fix.from) + '">Keep “' + esc(fix.from) + '”</button>'; return; }
      var v = input.value, L = free(find(v, first)); box.innerHTML = L.length ? '<p class="sfg-l">' + (v.trim() ? 'Tap to add' : 'Common subjects for your class. Tap to add.') + '</p>' + L.map(function (s) { return '<button type="button" data-s="' + esc(s) + '">+ ' + esc(s) + '</button>'; }).join('') : '';
    }
    box.className = 'sfg'; box.addEventListener('click', function (e) { var t = e.target.closest('[data-s],[data-f]'); if (!t) return; e.preventDefault(); last = fix = null; input.value = ''; add(t.dataset.s || t.dataset.f); draw(); });
    input.addEventListener('input', function () { fix = null; draw(); }); draw();
    return { draw: draw, check: function () { var v = input.value.trim(); if (!v || v.indexOf(',') >= 0) return true;
      if (last && last.from === v) { input.value = last.to; last = fix = null; draw(); return true; } // pressed again without choosing: take the corrected name, never lose the subject
      var n = near(v); if (!n) return true; last = fix = { from: v, to: n }; draw(); return false; }, busy: function () { return !!fix; } };
  }

  /* ---------- 2. Which state? ---------- */
  var STATES = 'Andhra Pradesh|Arunachal Pradesh|Assam|Bihar|Chhattisgarh|Delhi|Goa|Gujarat|Haryana|Himachal Pradesh|Jammu & Kashmir|Jharkhand|Karnataka|Kerala|Madhya Pradesh|Maharashtra|Manipur|Meghalaya|Mizoram|Nagaland|Odisha|Punjab|Rajasthan|Sikkim|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal'.split('|');
  function needState(v) { v = String(v || '').trim(); if (!/\bstate\b|\bssc\b|\bsslc\b|\bhsc\b|^(inter|intermediate|puc)$/i.test(v) || /open school|united states/i.test(v)) return false; if (STATES.some(function (s) { return v.toLowerCase().indexOf(s.toLowerCase()) >= 0; })) return false; var c = window.sfCanon ? sfCanon.board(v) : v; return !(window.sfCanon && sfCanon.list.indexOf(c) >= 0) || c === 'State Open School'; }
  function stateBox(input) {
    var b = document.createElement('div'); b.className = 'sfst'; b.hidden = true; b.innerHTML = '<b>Which state is it?</b><p>Every state has its own books and chapters.</p><select aria-label="Which state"><option value="">Choose your state</option>' + STATES.map(function (s) { return '<option>' + s + '</option>'; }).join('') + '</select>';
    var f = input.closest('label') || input; f.parentNode.insertBefore(b, f.nextSibling);
    function see() { b.hidden = !needState(input.value); b.classList.remove('need'); }
    input.addEventListener('input', see); input.addEventListener('change', see); see();
    b.querySelector('select').onchange = function () { if (!this.value) return; input.value = this.value + ' State Board'; input.dispatchEvent(new Event('input', { bubbles: true })); this.value = ''; };
    return function () { if (!needState(input.value)) return true; b.hidden = false; b.classList.add('need'); b.scrollIntoView({ block: 'nearest' }); b.querySelector('select').focus(); return false; };
  }

  /* the first survey uses both */
  var okState = null, sg = null;
  function hook() {
    var s = document.getElementById('ob2Syll'); if (s && !s.dataset.sf) { s.dataset.sf = 1; okState = stateBox(s); var gi = document.getElementById('ob2Grade'); if (gi) gi.addEventListener('change', function () { OB.g = gi.value; }); }
    if (s) { OB.b = s.value; OB.g = (document.getElementById('ob2Grade') || {}).value; }
    var i = document.getElementById('ob2Sub'); if (i && !i.dataset.sf) {
      i.dataset.sf = 1; var box = document.createElement('div'); i.closest('.ob2-subin').insertAdjacentElement('afterend', box);
      sg = suggest(box, i, OB.g || prof().grade || '', OB.b || prof().board || '', function () { return [].map.call(document.querySelectorAll('#ob2Subs .ob2-sub [data-rm]'), function (x) { return (x.getAttribute('aria-label') || '').replace(/^Remove /, ''); }); }, function (n) { i.value = n; force = true; document.getElementById('ob2SubAdd').click(); force = false; i.value = ''; });
      new MutationObserver(function () { if (sg && !sg.busy()) sg.draw(); }).observe(document.getElementById('ob2Subs'), { childList: true });
    }
  }
  var OB = { g: '', b: '' }, force = false;
  function guard(e) {
    if (force || !e.target.closest) return; var next = e.type === 'click' ? e.target.closest('#ob2Next') : e.key === 'Enter' && e.target.closest('#sfOb2') && e.target.id !== 'ob2Sub';
    var add = e.type === 'click' ? e.target.closest('#ob2SubAdd') : e.key === 'Enter' && e.target.id === 'ob2Sub';
    var sy = document.getElementById('ob2Syll'), su = document.getElementById('ob2Sub');
    if (next && sy) { OB.b = sy.value; OB.g = document.getElementById('ob2Grade').value; if (OB.g.trim() && okState && !okState()) { e.preventDefault(); e.stopImmediatePropagation(); } }
    else if ((next || add) && su && sg && !sg.check()) { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  document.addEventListener('click', guard, true); document.addEventListener('keydown', guard, true);
  new MutationObserver(function () { if (document.getElementById('sfOb2')) hook(); }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------- 4. Moved to a new class ---------- */
  function classSheet() {
    var p = prof(), subs = (p.subjects || []).slice(), g0 = p.grade || p.level || '', b0 = p.board || p.curriculum || p.syllabus || '';
    var o = sheet('<h2>Class and subjects</h2><label for="scG">Class or college year</label><input id="scG" maxlength="40" value="' + esc(g0) + '"><label for="scB">Syllabus or exam board</label><input id="scB" list="ob2SyllList" autocomplete="off" maxlength="60" value="' + esc(b0) + '"><label for="scS" style="margin-top:14px">Subjects</label><div class="chips"></div><input id="scS" maxlength="50" placeholder="Type a subject" autocomplete="off" style="margin-bottom:0"><div id="scX"></div><p id="scN" style="margin-top:14px" hidden></p><p class="er" id="scE" hidden role="alert"></p><div class="r"><button type="button" data-x>Cancel</button><button type="button" class="p" data-save>Save</button></div>');
    var G = o.querySelector('#scG'), Bd = o.querySelector('#scB'), S = o.querySelector('#scS'), okS = stateBox(Bd), X, box = o.querySelector('#scX');
    function chips() { o.querySelector('.chips').innerHTML = subs.map(function (s, i) { return '<span>' + esc(s) + '<button type="button" data-rm="' + i + '" aria-label="Remove ' + esc(s) + '">✕</button></span>'; }).join(''); }
    function add(n) { n = window.sfSubjectName ? sfSubjectName(n) : n; if (n && !subs.some(function (x) { return window.sfSameSubject ? sfSameSubject(x, n) : x === n; })) subs.push(n.slice(0, 50)); S.value = ''; chips(); X.draw(); }
    function sug() { var n = document.createElement('div'); box.innerHTML = ''; box.appendChild(n); X = suggest(n, S, G.value, Bd.value, function () { return subs; }, add); }
    function moved() { var c = window.sfCanon, k = function (g, b) { return c ? c.grade(g) + '|' + c.board(b, g) : g + '|' + b; }; return k(G.value, Bd.value) !== k(g0, b0); }
    function noteN() { var n = o.querySelector('#scN'), m = moved(); n.hidden = !m; n.textContent = m ? 'New quizzes, flashcards and chapter lists will be made for ' + (G.value.trim() || 'your class') + '. They replace the ready-made ones for ' + g0 + '. Quizzes and notes you made yourself stay.' : ''; }
    chips(); sug(); [G, Bd].forEach(function (i) { i.addEventListener('change', sug); i.addEventListener('input', noteN); });
    S.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); if (S.value.trim() && X.check()) add(S.value.trim()); } });
    o.addEventListener('click', function (e) {
      var r = e.target.closest('[data-rm]'); if (r) { subs.splice(+r.dataset.rm, 1); chips(); X.draw(); return; }
      if (!e.target.closest('[data-save]')) return;
      var er = o.querySelector('#scE'), bad = function (m) { er.hidden = false; er.textContent = m; };
      if (S.value.trim()) { if (!X.check()) return; add(S.value.trim()); }
      if (!G.value.trim()) return bad('Type your class.'); if (!Bd.value.trim()) return bad('Type your syllabus or exam board.'); if (!okS()) return; if (!subs.length) return bad('Add at least one subject.');
      apply(G.value.trim(), Bd.value.trim(), subs, moved()); o.remove();
    });
  }
  function apply(g, b, subs, moved) {
    var d = D(), p = d.profile, was = (p.subjects || []).slice(), c = window.sfCanon;
    p.grade = g; p.board = b; p.curriculum = b; p.syllabus = c ? c.board(b, g) : b; p.level = g + ' · ' + b; p.subjects = subs.slice(); p.classAt = Date.now();
    if (moved) { d.exCh = {}; }
    save();
    try { if (moved) SFStarter.redo(subs, was.concat(subs)); else { var gone = was.filter(function (s) { return subs.indexOf(s) < 0; }), fresh = subs.filter(function (s) { return was.indexOf(s) < 0; }); if (fresh.length) SFStarter.redo(fresh, fresh); void gone; } } catch (e) {}
    try { var l = document.getElementById('profileLevel'); if (l) { var op = document.createElement('option'); op.textContent = p.level; l.appendChild(op); l.value = p.level; } } catch (e) {}
    try { renderAll(); } catch (e) {} try { window.sfExams && sfExams.render && sfExams.render(); } catch (e) {} place();
    tell(moved ? 'Saved. Your new quizzes for ' + g + ' are being made now.' : 'Saved.'); try { window.sfTrack && sfTrack('class_change'); } catch (e) {}
  }
  function place() {
    var f = document.getElementById('profileForm'); if (f && prof().onboarded) { var x = document.getElementById('sfClass'); if (!x) { x = document.createElement('div'); x.id = 'sfClass'; x.className = 'sfcl'; f.insertAdjacentElement('afterend', x); x.addEventListener('click', function (e) { if (e.target.closest('button')) classSheet(); }); } var p = prof(), h = '<b>' + esc([p.grade, p.syllabus || p.board].filter(Boolean).join(', ') || 'Your class') + '</b><p>' + esc((p.subjects || []).join(', ')) + '</p><button type="button">Change class or subjects</button>'; if (x.__h !== h) { x.__h = h; x.innerHTML = h; } }
  }
  // once a year, when a new school year starts, the home page asks
  function season(now) { var m = now.getMonth(), y = now.getFullYear(), B = prof().syllabus || ''; if (/Cambridge|^IB|GCSE|American|Canad/i.test(B)) return m >= 7 && m <= 8 ? new Date(y, 7, 1).getTime() : 0; return m === 3 || m === 4 || m === 5 ? new Date(y, 3, 1).getTime() : 0; }
  function nextOf(g) { return String(g || '').replace(/\d+/, function (n) { return +n < 12 ? +n + 1 : n; }); }
  function yearCard() {
    try {
      var p = prof(), h = ['sxHome', 'lapLobby', 'page-dashboard'].map(function (i) { return document.getElementById(i); }).filter(function (e) { return e && e.offsetHeight > 0; })[0], force1 = !!window.__sfNewYear, st = force1 ? 1 : season(new Date()); if (!h || !p.onboarded || !st || (document.getElementById('sfMv') || {}).offsetHeight) return; if (document.getElementById('sfMv')) document.getElementById('sfMv').remove();
      var made = p.classAt || p.starterBuilt || 0; if (!force1 && (made > st || (p.mvNo || 0) > st)) return;
      var c = document.createElement('section'); c.id = 'sfMv'; c.className = 'sfmv'; c.innerHTML = '<div><b>New school year! Are you still in ' + esc(p.grade) + '?</b><small>Change your class to get new quizzes and chapters.</small></div><button type="button" class="p" data-m="1">Change class</button><button type="button" data-m="0">Same class</button>';
      c.onclick = function (e) { var b = e.target.closest('[data-m]'); if (!b) return; p.mvNo = Date.now(); save(); c.remove(); if (b.dataset.m === '1') { classSheet(); var i = document.getElementById('scG'); if (i) { i.value = nextOf(i.value); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } } };
      h.insertBefore(c, h.firstChild);
    } catch (e) {}
  }
  window.sfClass = { open: classSheet };
  // subjects saved earlier with a wrong spelling (Telegue) got wrong or no questions: make them again under the real name
  (function redo(n) { var L = window.__sfLangRedo || []; if (L.length && window.SFStarter && SFStarter.redo) { window.__sfLangRedo = []; try { SFStarter.redo(L.map(function (x) { return x[1]; }).filter(function (x, i, a) { return a.indexOf(x) === i; }), L.reduce(function (a, x) { return a.concat(x); }, [])); } catch (e) {} } else if (n < 40) setTimeout(function () { redo(n + 1); }, 700); })(0);
  setInterval(function () { if (document.visibilityState === 'visible') { place(); yearCard(); } }, 2500); setTimeout(function () { place(); yearCard(); }, 1500);
})();

/* The back button (and the back swipe) goes to the last page inside StudyStarX, not out of it. */
(function () {
  if (!window.history || !history.pushState || window.__sfBackOn) return; window.__sfBackOn = 1;
  var cur = '', popping = false, last = null, was = false;
  // what the browser's current step is ("pop" = a step made only because a window opened on top)
  ['pushState', 'replaceState'].forEach(function (k) { var f = history[k]; history[k] = function (st) { last = st; return f.apply(history, arguments); }; });
  function page() { return document.body.dataset.sfpage || ((document.querySelector('.page.active') || {}).id || '').replace('page-', ''); }
  // Windows that must be finished, not skipped, or that look after the back button themselves
  var KEEP = '#sfOb2,#sfOnb,#sfSv,#sfSyl,#pmTour,#sfPayBack,#sfWelF,.sf-net,.lg-consent';
  var WIN = '#kqGame,#kqModal,.ppg,.fl-modal,.nb-ov,.fc-modal,.fz-wov,.resource-modal,[role=dialog]';
  var stuck = new WeakSet(); // a window that would not close never blocks the back button twice
  function shown(e) { if (e.hidden || !e.getClientRects().length) return false; var c = getComputedStyle(e); return c.visibility !== 'hidden' && c.display !== 'none' && +c.opacity !== 0 && c.pointerEvents !== 'none'; }
  function root(e) { while (e.parentElement && e.parentElement !== document.body) e = e.parentElement; return e; }
  function top() { // the window on top of the page, if there is one
    var a = [].filter.call(document.querySelectorAll(WIN), function (e) {
      if (e.closest(KEEP) || e.closest('.page') || e.classList.contains('page')) return false;
      var r = root(e); if (r.classList.contains('app') || !shown(e) || !shown(r)) return false;
      if (/^(nb-ov|fl-modal|ppg)$/.test(r.classList[0] || '') && !r.classList.contains('in')) return false;
      return getComputedStyle(r).position === 'fixed';
    }).map(root).filter(function (r) { return !stuck.has(r); });
    return a.sort(function (x, y) { return (+getComputedStyle(x).zIndex || 0) - (+getComputedStyle(y).zIndex || 0); }).pop() || null;
  }
  function close(w) {
    var b = [].filter.call(w.querySelectorAll('button,a,[role=button]'), function (x) { return x.getClientRects().length && !x.disabled; });
    function f(rx) { return b.filter(function (x) { return rx.test((x.getAttribute('aria-label') || '').trim()) || rx.test(x.textContent.trim()); })[0]; }
    var x = f(/^(✕|×|✖|close|leave game)( ✕)?$/i) || f(/^(cancel|not now|maybe later|later|no thanks|keep it|stay|got it|ok|done)$/i) || f(/close/i);
    if (x) x.click(); else w.click();
  }
  function note() {
    var p = page(); if (!p || p === cur) return;
    try { if (popping || !cur || (last && last.pop)) history.replaceState({ sfp: p }, ''); else history.pushState({ sfp: p }, ''); } catch (e) {}
    popping = false; cur = p;
  }
  var tick = 0;
  function look() { // a window has just opened: give it its own step, so Back closes it and nothing else
    clearTimeout(tick); tick = setTimeout(function () {
      var w = !!top(); if (w && !was && last && last.sfp && !last.pop) { try { history.pushState({ sfp: cur, pop: 1 }, ''); } catch (e) {} }
      was = w;
    }, 120);
  }
  addEventListener('popstate', function (e) {
    var from = last; last = e.state;
    var p = e.state && e.state.sfp; if (!p || document.documentElement.classList.contains('fs-on')) return;
    var w = top();
    if (w) { // Back closes the window on top; the page under it stays
      e.stopImmediatePropagation(); close(w); was = false;
      if (p !== cur) { try { history.pushState({ sfp: cur }, ''); } catch (x) {} }
      setTimeout(function () { if (top() === w) stuck.add(w); was = false; look(); }, 450); return;
    }
    if (from && from.pop && p === page()) { if (e.state.pop !== 1) { history.back(); } return; } // the window was closed by hand: this step is empty, go one further
    if (p === page()) return;
    popping = true; try { window.go(p); } catch (x) { popping = false; }
    setTimeout(function () { popping = false; }, 1500);
  }, true);
  function start() {
    last = history.state; note(); new MutationObserver(note).observe(document.body, { attributes: true, attributeFilter: ['data-sfpage'] });
    new MutationObserver(look).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'style'] });
  }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
