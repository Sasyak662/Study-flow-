/* New short StudyStarx survey (6 quick screens, no adverts, no long tour).
   PREVIEW: open the app with ?survey=preview — it runs the whole survey, including the real syllabus photo reader,
   but saves nothing. window.sfSurvey.open({ preview }) */
(function(){
  if (window.sfSurvey) return;
  function $(s, r){ return (r || document).querySelector(s); }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function tok(){ try { return localStorage.getItem('sf-session') || ''; } catch (e) { return ''; } }
  var BOARDS = ['CBSE', 'ICSE', 'Cambridge IGCSE', 'IB', 'State board', 'Other'];
  function classes(b){
    var o = [], i;
    if (b === 'IB') { for (i = 1; i <= 5; i++) o.push('Grade ' + i + ' (PYP)'); for (i = 1; i <= 5; i++) o.push('MYP ' + i); return o.concat(['DP 1', 'DP 2']); }
    if (b === 'Cambridge IGCSE') { for (i = 1; i <= 10; i++) o.push('Grade ' + i); return o.concat(['AS Level', 'A Level']); }
    for (i = 1; i <= 12; i++) o.push('Class ' + i); return o;
  }
  function subjectsFor(b){
    if (b === 'Cambridge IGCSE') return ['Maths', 'Additional Maths', 'English', 'Physics', 'Chemistry', 'Biology', 'Business Studies', 'Economics', 'Computer Science', 'ICT', 'Geography', 'History', 'EVM', 'Global Perspectives', 'Accounting', 'Hindi', 'French'];
    if (b === 'IB') return ['Maths AA', 'Maths AI', 'English A', 'Physics', 'Chemistry', 'Biology', 'Economics', 'Business Management', 'Computer Science', 'History', 'Geography', 'Psychology', 'TOK'];
    return ['Maths', 'Science', 'English', 'Hindi', 'Social Science', 'Physics', 'Chemistry', 'Biology', 'History', 'Geography', 'Computer Science', 'Economics', 'Accountancy', 'Business Studies', 'Telugu', 'Sanskrit'];
  }
  var AIMS = [['grades', '🏆', 'Top exam grades'], ['understand', '💡', 'Really understand topics'], ['homework', '📝', 'Finish homework faster'], ['catchup', '🚀', 'Catch up quickly']];
  var MINS = [15, 30, 45, 60, 90, 120];
  var css = document.createElement('style');
  css.textContent =
    '#sfSv{position:fixed;inset:0;z-index:2147482600;background:radial-gradient(120% 90% at 50% 0%,#2A5BF5 0%,#13245E 62%,#0B1636 100%);overflow:auto;font-family:Inter,system-ui,sans-serif;color:#0E1733;display:flex;justify-content:center;align-items:flex-start;padding:28px 16px 40px;box-sizing:border-box}' +
    '#sfSv *{box-sizing:border-box}' +
    '#sfSv .cd{width:100%;max-width:600px;background:#fff;border-radius:28px;padding:26px 26px 22px;box-shadow:0 30px 80px -30px rgba(0,0,0,.6)}#sfSv .cd.in{animation:svIn .35s ease-out}' +
    '@keyframes svIn{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}' +
    '#sfSv .top{display:flex;align-items:center;gap:12px;margin-bottom:20px}#sfSv .bar{flex:1;height:8px;background:#E6ECFB;border-radius:99px;overflow:hidden}#sfSv .bar i{display:block;height:100%;background:linear-gradient(90deg,#2456F5,#22B8CF);border-radius:99px;transition:width .4s}' +
    '#sfSv .stp{font:700 12.5px Inter,sans-serif;color:#6B7596;white-space:nowrap}' +
    '#sfSv h2{margin:0 0 6px;font:800 27px/1.15 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.4px}#sfSv .sub{margin:0 0 18px;color:#5B6688;font-size:15px;line-height:1.45}' +
    '#sfSv label.f{display:block;margin:0 0 14px}#sfSv label.f span{display:block;font:700 13.5px Inter,sans-serif;color:#26324F;margin-bottom:7px}#sfSv label.f em{font-style:normal;color:#8A93AE;font-weight:500}' +
    '#sfSv input[type=text],#sfSv input[type=email],#sfSv textarea{width:100%;border:1.5px solid #D5DCEA;border-radius:14px;padding:13px 14px;font:600 16px Inter,sans-serif;color:#0E1733;outline:0;background:#fff}#sfSv textarea{min-height:84px;resize:vertical;font-weight:500;font-size:14.5px}' +
    '#sfSv input:focus,#sfSv textarea:focus{border-color:#2456F5;box-shadow:0 0 0 4px rgba(36,86,245,.12)}' +
    '#sfSv .chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}#sfSv .chips button{border:1.5px solid #D5DCEA;background:#fff;color:#26324F;border-radius:999px;padding:10px 15px;font:700 14px Inter,sans-serif;cursor:pointer}' +
    '#sfSv .chips button.on{background:#2456F5;border-color:#2456F5;color:#fff}#sfSv .chips.big button{padding:13px 17px;font-size:15px;border-radius:16px}' +
    '#sfSv .add{display:flex;gap:8px;margin-bottom:12px}#sfSv .add input{flex:1}' +
    '#sfSv .nav{display:flex;gap:10px;margin-top:8px}#sfSv .nav .b{border:0;border-radius:15px;padding:15px 18px;font:800 16px "Plus Jakarta Sans",Inter,sans-serif;cursor:pointer}' +
    '#sfSv .nav .b.g{flex:0 0 auto!important;width:auto!important;padding:15px 22px}#sfSv .nav .b.p{flex:1 1 auto!important}#sfSv .b{border:0!important;box-shadow:none!important;text-transform:none!important;letter-spacing:0!important}#sfSv .b.l{flex:none;border-radius:12px!important;font:700 13.5px Inter,sans-serif!important;padding:9px 13px!important}'+
    '#sfSv .b.p{flex:1;background:#2456F5;color:#fff}#sfSv .b.p:disabled{background:#B9C6EA;cursor:not-allowed}#sfSv .b.g{background:#EEF2FA;color:#26324F}#sfSv .b.l{background:#EEF3FF;color:#1D3FC0;padding:12px 15px;font-size:14px}' +
    '#sfSv .err{color:#C2361B;font:600 13.5px Inter,sans-serif;min-height:18px;margin:2px 0 6px}' +
    '#sfSv .pv{background:#FFF4D1;color:#7A5200;font:700 12.5px Inter,sans-serif;border-radius:12px;padding:8px 12px;margin:-6px 0 16px}' +
    '#sfSv .ph{display:block;width:100%;border:2px dashed #9DB3F2;background:#F4F7FF;border-radius:20px;padding:22px 16px;text-align:center;cursor:pointer;margin-bottom:14px}#sfSv .ph b{display:block;font:800 17px "Plus Jakarta Sans",Inter,sans-serif;color:#1D3FC0}#sfSv .ph small{color:#5B6688;font-size:13.5px}' +
    '#sfSv .sb{border:1.5px solid #E3E8F2;border-radius:18px;padding:13px 14px;margin-bottom:10px}#sfSv .sb.ok{border-color:#A9DFC9;background:#F6FCF9}#sfSv .sh{display:flex;align-items:center;gap:8px;margin-bottom:8px}#sfSv .sh b{flex:1;font:800 15.5px Inter,sans-serif}#sfSv .sh small{font:700 12.5px Inter,sans-serif;color:#0A7766}#sfSv .sh small.no{color:#B26A00}' +
    '#sfSv .tp{display:flex;flex-wrap:wrap;gap:6px}#sfSv .tp span{display:inline-flex;align-items:center;gap:6px;background:#EEF3FF;color:#1D2F7A;border-radius:999px;padding:6px 8px 6px 12px;font:600 13px Inter,sans-serif}#sfSv .tp span button{border:0;background:rgba(29,47,122,.1);width:20px;height:20px;border-radius:50%;cursor:pointer;color:#1D2F7A;font-size:11px}' +
    '#sfSv .spin{display:inline-block;width:15px;height:15px;border:2.5px solid #C9D6F6;border-top-color:#2456F5;border-radius:50%;animation:svR .8s linear infinite;vertical-align:-2px;margin-right:8px}@keyframes svR{to{transform:rotate(360deg)}}' +
    '#sfSv .tick{display:flex;gap:10px;align-items:flex-start;font:500 13.5px/1.45 Inter,sans-serif;color:#4A5578;margin:6px 0 10px}#sfSv .tick input{margin-top:3px;width:18px;height:18px}' +
    '@media (max-width:520px){#sfSv{padding:14px 10px 30px}#sfSv .cd{padding:20px 16px 18px;border-radius:22px}#sfSv h2{font-size:23px}}';
  document.head.appendChild(css);

  var A, root, SK = 'sf-sv-state';
  function keepState(){ try { var c = Object.assign({}, A); delete c.busy; delete c.shown; sessionStorage.setItem(SK, JSON.stringify(c)); } catch (e) {} }
  function dropState(){ try { sessionStorage.removeItem(SK); } catch (e) {} }
  function open(opts){
    opts = opts || {};
    var d = null; try { d = window.data; } catch (e) {}
    var p = (d && d.profile) || {};
    var was = null; try { was = JSON.parse(sessionStorage.getItem(SK) || 'null'); } catch (e) {}
    A = { preview: !!opts.preview, step: 0, name: opts.preview ? '' : (p.name || ''), role: 'student', board: '', cls: '', school: '', subs: [], extra: '', topics: {}, typing: {}, busy: '', msg: '', aim: 'grades', mins: 45, adult: null, pn: '', pe: '', agree: false, err: '' };
    if (was && !!was.preview === !!opts.preview) { A = Object.assign(A, was); A.busy = ''; }
    root = document.createElement('div'); root.id = 'sfSv'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true');
    document.body.appendChild(root); document.body.classList.add('sf-noscroll');
    draw();
  }
  function close(){ if (root) root.remove(); root = null; document.body.classList.remove('sf-noscroll'); if (window.__sfReloadLater) { window.__sfReloadLater = 0; setTimeout(function(){ location.reload(); }, 300); } }
  var N = 6;
  function ok(){
    var s = A.step;
    if (s === 0) return A.name.trim().length >= 2;
    if (s === 1) return A.board && A.cls;
    if (s === 2) return A.subs.length > 0;
    if (s === 3) return A.subs.every(function(x){ return (A.topics[x] || []).length; });
    if (s === 4) return !!A.aim;
    if (s === 5) return A.adult === true ? A.agree : A.adult === false ? (A.pn.trim().length >= 2 && /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(A.pe.trim()) && A.agree) : false;
    return true;
  }
  function chips(list, cur, key, big){ return '<div class="chips' + (big ? ' big' : '') + '">' + list.map(function(x){ var v = Array.isArray(x) ? x[0] : x, t = Array.isArray(x) ? x[1] + ' ' + x[2] : x; return '<button type="button" data-k="' + key + '" data-v="' + esc(v) + '" class="' + (String(cur) === String(v) ? 'on' : '') + '">' + esc(t) + '</button>'; }).join('') + '</div>'; }
  function screen(){
    var s = A.step, n = A.name.trim().split(' ')[0];
    if (s === 0) return '<h2>Hi! Let’s set up StudyStarx</h2><p class="sub">Six quick questions, about a minute.</p>' +
      '<label class="f"><span>What’s your name?</span><input type="text" id="svName" maxlength="40" autocomplete="given-name" placeholder="Your first name" value="' + esc(A.name) + '"></label>' +
      '<label class="f"><span>I am a…</span></label>' + chips([['student', '🎒', 'Student'], ['parent', '👪', 'Parent'], ['teacher', '🧑‍🏫', 'Teacher']], A.role, 'role', true);
    if (s === 1) return '<h2>Where do you study' + (n ? ', ' + esc(n) : '') + '?</h2><p class="sub">So your lessons and quizzes match your exams.</p>' +
      '<label class="f"><span>Exam board</span></label>' + chips(BOARDS, A.board, 'board') +
      (A.board ? '<label class="f"><span>Class or grade</span></label>' + chips(classes(A.board), A.cls, 'cls') : '') +
      '<label class="f"><span>School <em>(optional)</em></span><input type="text" id="svSchool" maxlength="80" placeholder="Your school’s name" value="' + esc(A.school) + '"></label>';
    if (s === 2) { var sug = subjectsFor(A.board), all = sug.concat(A.subs.filter(function(x){ return sug.indexOf(x) < 0; }));
      return '<h2>Which subjects do you study?</h2><p class="sub">Tap all of them. You can change this later.</p>' +
        '<div class="chips">' + all.map(function(x){ return '<button type="button" data-k="sub" data-v="' + esc(x) + '" class="' + (A.subs.indexOf(x) >= 0 ? 'on' : '') + '">' + esc(x) + '</button>'; }).join('') + '</div>' +
        '<div class="add"><input type="text" id="svAdd" maxlength="40" placeholder="Another subject"><button type="button" class="b l" data-a="addsub">Add</button></div>'; }
    if (s === 3) return '<h2>Add your syllabus</h2><p class="sub">Take one photo of your syllabus or textbook contents. StudyStarx reads the topics for every subject. Or type them.</p>' +
      '<label class="ph"><input type="file" accept="image/*" capture="environment" multiple hidden id="svPh"><b>' + (A.busy ? '<span class="spin"></span>Reading your photo…' : '📷 Take or upload a photo') + '</b><small>One photo can cover all your subjects · up to 4 pages</small></label>' +
      (A.msg ? '<div class="err" style="color:' + (A.msg.charAt(0) === '!' ? '#C2361B' : '#0A7766') + '">' + esc(A.msg.replace(/^!/, '')) + '</div>' : '') +
      A.subs.map(function(x, i){ var L = A.topics[x] || [], t = A.typing[x];
        return '<div class="sb' + (L.length ? ' ok' : '') + '"><div class="sh"><b>' + esc(x) + '</b><small class="' + (L.length ? '' : 'no') + '">' + (L.length ? '✓ ' + L.length + (L.length === 1 ? ' topic' : ' topics') : 'Needs topics') + '</small><button type="button" class="b l" data-a="type" data-i="' + i + '">' + (t ? 'Done' : 'Type them') + '</button></div>' +
          (t ? '<textarea data-ta="' + i + '" placeholder="One topic on each line, for example: Algebra">' + esc(L.join('\n')) + '</textarea>' : L.length ? '<div class="tp">' + L.map(function(c, j){ return '<span>' + esc(c) + '<button type="button" data-rm="' + i + ':' + j + '" aria-label="Remove ' + esc(c) + '">✕</button></span>'; }).join('') + '</div>' : '') + '</div>'; }).join('');
    if (s === 4) return '<h2>What are you aiming for?</h2><p class="sub">StudyStarx plans your days around this.</p>' + chips(AIMS, A.aim, 'aim', true) +
      '<label class="f"><span>How long can you study each day?</span></label>' + chips(MINS.map(function(m){ return [m, '', m < 60 ? m + ' min' : (m / 60) + (m === 60 ? ' hour' : ' hours')]; }), A.mins, 'mins');
    return '<h2>Last thing: how old are you?</h2><p class="sub">We ask everyone this once, to keep StudyStarx safe.</p>' +
      chips([['adult', '', 'I’m 18 or older'], ['child', '', 'I’m under 18']], A.adult === true ? 'adult' : A.adult === false ? 'child' : '', 'age', true) +
      (A.adult === false ? '<label class="f"><span>Parent or guardian’s name</span><input type="text" id="svPn" maxlength="80" value="' + esc(A.pn) + '"></label><label class="f"><span>Their email</span><input type="email" id="svPe" maxlength="254" value="' + esc(A.pe) + '"></label>' : '') +
      (A.adult != null ? '<label class="tick"><input type="checkbox" id="svOk"' + (A.agree ? ' checked' : '') + '><span>' + (A.adult ? 'I agree to the StudyStarx Terms and Privacy Policy.' : 'My parent or guardian has agreed to the StudyStarx Terms and Privacy Policy.') + '</span></label>' : '');
  }
  function draw(){
    if (!root) return;
    var foc = document.activeElement && document.activeElement.id, sy = root.scrollTop;
    var anim = A.shown !== A.step; A.shown = A.step; keepState();
    root.innerHTML = '<div class="cd' + (anim ? ' in' : '') + '"><div class="top"><div class="bar"><i style="width:' + ((A.step + 1) / N * 100) + '%"></i></div><span class="stp">' + (A.step + 1) + ' of ' + N + '</span></div>' +
      (A.preview ? '<div class="pv">Preview: nothing you enter is saved.' + '</div>' : '') + screen() +
      '<div class="err">' + esc(A.err) + '</div><div class="nav">' + (A.step ? '<button type="button" class="b g" data-a="back">Back</button>' : '') +
      '<button type="button" class="b p" data-a="next"' + (ok() ? '' : ' disabled') + '>' + (A.step === N - 1 ? (A.preview ? 'Finish preview' : 'Start studying 🚀') : 'Continue') + '</button></div></div>';
    bind();
    if (foc) { var f = document.getElementById(foc); if (f) { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (e) {} } }
    root.scrollTop = sy;
  }
  function refresh(){ var b = root && root.querySelector('[data-a="next"]'); if (b) b.disabled = !ok(); }
  function bind(){
    var r = root;
    var nm = $('#svName', r); if (nm) nm.oninput = function(){ A.name = nm.value; refresh(); };
    var sc = $('#svSchool', r); if (sc) sc.oninput = function(){ A.school = sc.value; };
    var pn = $('#svPn', r); if (pn) pn.oninput = function(){ A.pn = pn.value; refresh(); };
    var pe = $('#svPe', r); if (pe) pe.oninput = function(){ A.pe = pe.value; refresh(); };
    var okb = $('#svOk', r); if (okb) okb.onchange = function(){ A.agree = okb.checked; refresh(); };
    var ad = $('#svAdd', r); if (ad) ad.onkeydown = function(e){ if (e.key === 'Enter') { e.preventDefault(); addSub(); } };
    r.querySelectorAll('[data-k]').forEach(function(b){ b.onclick = function(){
      var k = b.dataset.k, v = b.dataset.v; A.err = '';
      if (k === 'role') { A.role = v; if (v !== 'student' && !A.preview && window.sfOnboardOld) { close(); return sfOnboardOld(v); } }
      else if (k === 'board') { if (A.board !== v) { A.board = v; A.cls = ''; } }
      else if (k === 'cls') A.cls = v;
      else if (k === 'sub') { var i = A.subs.indexOf(v); if (i >= 0) A.subs.splice(i, 1); else A.subs.push(v); }
      else if (k === 'aim') A.aim = v;
      else if (k === 'mins') A.mins = +v;
      else if (k === 'age') { A.adult = v === 'adult'; A.agree = false; }
      draw();
    }; });
    r.querySelectorAll('[data-rm]').forEach(function(b){ b.onclick = function(){ var p = b.dataset.rm.split(':'), s = A.subs[+p[0]]; A.topics[s].splice(+p[1], 1); draw(); }; });
    r.querySelectorAll('[data-ta]').forEach(function(t){ t.oninput = function(){ A.topics[A.subs[+t.dataset.ta]] = t.value.split('\n').map(function(x){ return x.trim(); }).filter(Boolean).slice(0, 40); refresh(); }; });
    var ph = $('#svPh', r); if (ph) ph.onchange = function(){ photo([].slice.call(ph.files || [], 0, 4)); };
    r.querySelectorAll('[data-a]').forEach(function(b){ b.onclick = function(){
      var a = b.dataset.a;
      if (a === 'back') { A.step--; A.err = ''; draw(); root.scrollTop = 0; }
      else if (a === 'next') next();
      else if (a === 'addsub') addSub();
      else if (a === 'type') { var s = A.subs[+b.dataset.i]; A.typing[s] = !A.typing[s]; draw(); }
    }; });
  }
  function addSub(){ var i = $('#svAdd', root), v = i && i.value.trim(); if (!v) return; v = v.charAt(0).toUpperCase() + v.slice(1); if (A.subs.indexOf(v) < 0) A.subs.push(v); draw(); }
  function shrink(f){
    return new Promise(function(ok, no){
      var r = new FileReader(); r.onerror = no; r.onload = function(){ var im = new Image(); im.onerror = no; im.onload = function(){ var k = Math.min(1, 1700 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .82).split(',')[1]); }; im.src = r.result; }; r.readAsDataURL(f);
    });
  }
  function photo(files){
    if (!files.length) return;
    A.busy = '1'; A.msg = ''; draw();
    Promise.all(files.map(shrink)).then(function(imgs){
      var h = { 'Content-Type': 'application/json' }, t = tok(); if (t) h.Authorization = 'Bearer ' + t;
      return fetch('/api/quizbank', { method: 'POST', headers: h, body: JSON.stringify({ action: 'chapters_photo', subjects: A.subs, images: imgs.map(function(d){ return { mimeType: 'image/jpeg', data: d }; }) }) }).then(function(r){ return r.json().then(function(j){ j.__ok = r.ok; return j; }); });
    }).then(function(j){
      A.busy = '';
      if (!j.__ok) { A.msg = '!' + (j.error || 'Could not read the photo. Try a clearer photo, or type the topics.'); return draw(); }
      if (j.notSyllabus) { A.msg = '!That doesn’t look like a syllabus or contents page. Try another photo, or type the topics.'; return draw(); }
      var found = 0; Object.keys(j.subjects || {}).forEach(function(s){ var L = j.subjects[s] || []; if (L.length && A.subs.indexOf(s) >= 0) { A.topics[s] = L.slice(0, 40); A.typing[s] = false; found++; } });
      A.msg = found ? 'Found topics for ' + found + (found === 1 ? ' subject' : ' subjects') + '. Remove any your school skips.' : '!No topics for your subjects in that photo. Try the contents page, or type them.';
      draw();
    }).catch(function(){ A.busy = ''; A.msg = '!Could not read the photo. Check your internet, or type the topics.'; draw(); });
  }
  function next(){
    if (!ok()) return;
    if (A.step < N - 1) { A.step++; A.err = ''; draw(); root.scrollTop = 0; return; }
    if (A.preview) { dropState(); close(); try { (window.sfNotify || window.toast)('Preview finished. Nothing was saved.'); } catch (e) {} return; }
    save(); dropState(); close();
  }
  function save(){
    var d = window.data; if (!d) return;
    var subs = A.subs.slice();
    d.profile = Object.assign({}, d.profile, { name: A.name.trim(), role: 'student', grade: A.cls, syllabus: window.sfCanon ? sfCanon.board(A.board, A.cls) : A.board, board: A.board, curriculum: A.board, school: A.school.trim(), subjects: subs, aim: A.aim, goal: A.mins, onboarded: true, sylDone: true, welcomed: true });
    d.exCh = d.exCh || {};
    subs.forEach(function(s){ var c = d.exCh[s] = d.exCh[s] || { list: [], done: {} }; c.list = (A.topics[s] || []).slice(); c.src = 'survey'; c.done = c.done || {}; });
    var consent = { adult: A.adult, version: '2026-11', at: Date.now() }; if (!A.adult) { consent.parentName = A.pn.trim(); consent.parentEmail = A.pe.trim(); }
    try { localStorage.setItem('sf-consent-v1', JSON.stringify(consent)); } catch (e) {}
    d.profile.consent = { adult: A.adult, version: '2026-11', at: consent.at };
    try { if (window.sfAccount && sfAccount.signedIn && sfAccount.signedIn()) { var h = { 'Content-Type': 'application/json' }, t = tok(); if (t) h.Authorization = 'Bearer ' + t; fetch('/api/account', { method: 'POST', headers: h, credentials: 'include', body: JSON.stringify({ action: 'consent', consent: consent }) }).catch(function(){}); } } catch (e) {}
    try { persist(); } catch (e) {}
    try { renderAll(); } catch (e) {}
    try { window.sfTrack && sfTrack('survey_done'); } catch (e) {}
    try { (window.sfNotify || window.toast)('All set, ' + A.name.trim().split(' ')[0] + '! Your study space is ready.'); } catch (e) {}
  }
  window.sfSurvey = { open: open };
  // ?survey=preview opens the survey without saving anything
  try { if (/[?&]survey=preview/.test(location.search)) setTimeout(function(){ open({ preview: true }); }, 1200); } catch (e) {}
})();
