/* StudyStarx survey: 4 quick steps (you, school, syllabus, finish), no adverts, no long tour.
   PREVIEW: open the app with ?survey=preview — runs the whole survey, including the real syllabus photo reader,
   but saves nothing. window.sfSurvey.open({ preview }) */
(function(){
  if (window.sfSurvey) return;
  function $(s, r){ return (r || document).querySelector(s); }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function tok(){ try { return localStorage.getItem('sf-session') || ''; } catch (e) { return ''; } }
  function nat(){ return window.SFNative || null; }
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
  var ICON = [[/add.*math/i, '➕'], [/math/i, '📐'], [/english/i, '📖'], [/hindi|telugu|sanskrit|french|tamil|kannada|marathi|urdu/i, '🗣️'], [/physics/i, '⚛️'], [/chem/i, '🧪'], [/bio/i, '🧬'], [/^science/i, '🔬'], [/business/i, '💼'], [/econ/i, '📈'], [/account/i, '🧾'], [/computer/i, '💻'], [/ict/i, '🖥️'], [/geog/i, '🌍'], [/hist/i, '🏛️'], [/evm|environment/i, '🌱'], [/global/i, '🌐'], [/social/i, '🗺️'], [/psych/i, '🧠'], [/tok/i, '💭']];
  function icon(s){ for (var i = 0; i < ICON.length; i++) if (ICON[i][0].test(s)) return ICON[i][1]; return '📘'; }
  var AIMS = [['grades', '🏆', 'Top grades'], ['understand', '💡', 'Understand topics'], ['homework', '📝', 'Homework faster'], ['catchup', '🚀', 'Catch up']];
  var MINS = [15, 30, 45, 60, 90, 120];
  var STEPS = [['You', 'Name and age'], ['School', 'Board, class, subjects'], ['Syllabus', 'Photo or type'], ['Finish', 'Goal and reminders']];
  var css = document.createElement('style');
  css.textContent =
    '#sfSv{position:fixed;inset:0;z-index:2147482600;background:#0B1636;overflow:auto;font-family:Inter,system-ui,sans-serif;color:#0E1733;display:flex;align-items:flex-start;justify-content:center;padding:24px;box-sizing:border-box}#sfSv .wrap{margin:auto 0}' +
    '#sfSv *{box-sizing:border-box}' +
    '#sfSv .wrap{width:100%;max-width:980px;min-height:min(640px,calc(100vh - 48px));display:grid;grid-template-columns:300px 1fr;background:#fff;border-radius:30px;overflow:hidden;box-shadow:0 40px 100px -40px rgba(0,0,0,.8)}' +
    '#sfSv .side{background:linear-gradient(160deg,#16307F 0%,#0E1E55 60%,#0B1636 100%);color:#fff;padding:30px 26px;display:flex;flex-direction:column;gap:26px;position:relative;overflow:hidden}' +
    '#sfSv .side::after{content:"";position:absolute;right:-80px;bottom:-80px;width:240px;height:240px;border-radius:50%;background:radial-gradient(circle,rgba(34,184,207,.35),transparent 70%)}' +
    '#sfSv .brand{display:flex;align-items:center;gap:10px;font:800 20px "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.3px}#sfSv .brand i{width:34px;height:34px;border-radius:10px;background:#FFD34D;color:#0B1636;display:grid;place-items:center;font-style:normal;font-size:18px}' +
    '#sfSv .steps{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}#sfSv .steps li{display:flex;gap:12px;align-items:center;padding:10px 12px;border-radius:14px;color:rgba(255,255,255,.55)}' +
    '#sfSv .steps li .n{width:28px;height:28px;border-radius:50%;border:2px solid rgba(255,255,255,.3);display:grid;place-items:center;font:800 13px Inter,sans-serif;flex:none}' +
    '#sfSv .steps li b{display:block;font:700 15px Inter,sans-serif}#sfSv .steps li small{font-size:12.5px}' +
    '#sfSv .steps li.on{background:rgba(255,255,255,.1);color:#fff}#sfSv .steps li.on .n{background:#fff;color:#16307F;border-color:#fff}#sfSv .steps li.done{color:rgba(255,255,255,.85)}#sfSv .steps li.done .n{background:#22B8CF;border-color:#22B8CF;color:#0B1636}' +
    '#sfSv .note{margin-top:auto;font:500 13px/1.5 Inter,sans-serif;color:rgba(255,255,255,.7);position:relative;z-index:1}' +
    '#sfSv .main{padding:34px 38px 28px;display:flex;flex-direction:column}' +
    '#sfSv .body{flex:1}#sfSv .body.in{animation:svIn .3s ease-out}@keyframes svIn{from{opacity:0;transform:translateX(12px)}to{opacity:1;transform:none}}' +
    '#sfSv .mbar{display:none}' +
    '#sfSv h2{margin:0 0 6px;font:800 30px/1.12 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.6px;color:#0B1636}#sfSv .sub{margin:0 0 22px;color:#5B6688;font-size:15px;line-height:1.45}' +
    '#sfSv .lb{display:block;font:700 13px Inter,sans-serif;color:#26324F;margin:0 0 8px}#sfSv .lb em{font-style:normal;color:#8A93AE;font-weight:500}' +
    '#sfSv .fld{margin:0 0 18px}' +
    '#sfSv input[type=text],#sfSv input[type=email],#sfSv textarea{width:100%;border:1.5px solid #DCE2EE;border-radius:14px;padding:13px 15px;font:600 16px Inter,sans-serif;color:#0E1733;outline:0;background:#F8FAFD;transition:border-color .15s,background .15s}#sfSv textarea{min-height:84px;resize:vertical;font-weight:500;font-size:14.5px}' +
    '#sfSv input:focus,#sfSv textarea:focus{border-color:#2456F5;background:#fff;box-shadow:0 0 0 4px rgba(36,86,245,.1)}' +
    '#sfSv .chips{display:flex;flex-wrap:wrap;gap:8px}#sfSv .chips button{border:1.5px solid #DCE2EE!important;background:#fff;color:#26324F;border-radius:12px!important;padding:9px 14px!important;font:600 14px Inter,sans-serif!important;cursor:pointer;transition:background .12s,border-color .12s,color .12s;box-shadow:none!important}' +
    '#sfSv .chips button:hover{border-color:#9DB3F2!important}#sfSv .chips button.on{background:#0B1636;border-color:#0B1636!important;color:#fff}' +
    '#sfSv .seg{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}#sfSv .seg.two{grid-template-columns:1fr 1fr}#sfSv .seg button{border:1.5px solid #DCE2EE!important;background:#fff;border-radius:14px!important;padding:12px 10px!important;font:700 14.5px Inter,sans-serif!important;color:#26324F;cursor:pointer;box-shadow:none!important}#sfSv .seg button.on{border-color:#2456F5!important;background:#EEF3FF;color:#1D3FC0}' +
    '#sfSv .grid4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}#sfSv .grid4 button{border:1.5px solid #DCE2EE!important;background:#fff;border-radius:16px!important;padding:12px 8px!important;font:700 13.5px Inter,sans-serif!important;color:#26324F;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;box-shadow:none!important}#sfSv .grid4 button span{font-size:22px}#sfSv .grid4 button.on{border-color:#2456F5!important;background:#EEF3FF;color:#1D3FC0}' +
    '#sfSv .add{display:flex;gap:8px;margin-top:10px}#sfSv .add input{flex:1;padding:10px 13px;font-size:14.5px}' +
    '#sfSv .foot{display:flex;gap:10px;align-items:center;margin-top:20px;padding-top:18px;border-top:1px solid #EEF1F7}' +
    '#sfSv .b{border:0!important;border-radius:14px!important;cursor:pointer;box-shadow:none!important;text-transform:none!important;letter-spacing:0!important}' +
    '#sfSv .b.p{margin-left:auto;background:#2456F5;color:#fff;padding:14px 26px!important;font:800 15.5px "Plus Jakarta Sans",Inter,sans-serif!important}#sfSv .b.p:disabled{background:#C3CDE8;cursor:not-allowed}' +
    '#sfSv .b.g{background:transparent;color:#4A5578;padding:14px 10px!important;font:700 15px Inter,sans-serif!important}#sfSv .b.l{background:#EEF3FF;color:#1D3FC0;padding:9px 14px!important;font:700 13.5px Inter,sans-serif!important;flex:none}' +
    '#sfSv .err{color:#C2361B;font:600 13.5px Inter,sans-serif;margin:8px 0 0}#sfSv .okm{color:#0A7766}' +
    '#sfSv .pv{background:#FFF4D1;color:#7A5200;font:700 12.5px Inter,sans-serif;border-radius:10px;padding:7px 11px;margin:0 0 16px;display:inline-block}' +
    '#sfSv .ph{display:flex;align-items:center;gap:14px;width:100%;border:2px dashed #9DB3F2;background:#F4F7FF;border-radius:18px;padding:16px 18px;cursor:pointer;margin-bottom:12px}#sfSv .ph .ic{width:48px;height:48px;border-radius:14px;background:#2456F5;color:#fff;display:grid;place-items:center;font-size:22px;flex:none}#sfSv .ph b{display:block;font:800 16px "Plus Jakarta Sans",Inter,sans-serif;color:#0B1636}#sfSv .ph small{color:#5B6688;font-size:13px}' +
    '#sfSv .sb{border:1.5px solid #E3E8F2;border-radius:16px;padding:11px 13px;margin-bottom:8px}#sfSv .sb.ok{border-color:#B7E4D2;background:#F7FCFA}#sfSv .sh{display:flex;align-items:center;gap:8px}#sfSv .sh b{flex:1;font:700 15px Inter,sans-serif}#sfSv .sh small{font:700 12.5px Inter,sans-serif;color:#0A7766}#sfSv .sh small.no{color:#B26A00}' +
    '#sfSv .tp{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}#sfSv .tp span{display:inline-flex;align-items:center;gap:6px;background:#EEF3FF;color:#1D2F7A;border-radius:999px;padding:5px 7px 5px 11px;font:600 12.5px Inter,sans-serif}#sfSv .tp span button{border:0;background:rgba(29,47,122,.12);width:18px;height:18px;border-radius:50%;cursor:pointer;color:#1D2F7A;font-size:10px;padding:0}' +
    '#sfSv .spin{display:inline-block;width:16px;height:16px;border:2.5px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;animation:svR .8s linear infinite}@keyframes svR{to{transform:rotate(360deg)}}' +
    '#sfSv .tick input{-webkit-appearance:auto!important;appearance:auto!important;background:none!important;border:0!important;box-shadow:none!important;padding:0!important}#sfSv .tick{display:flex;gap:10px;align-items:flex-start;font:500 13.5px/1.45 Inter,sans-serif;color:#4A5578;margin:12px 0 0}#sfSv .tick input{margin-top:2px;width:18px;height:18px;accent-color:#2456F5}' +
    '#sfSv .two{display:grid;grid-template-columns:1fr 1fr;gap:10px}' +
    '#sfSv .perm{display:flex;align-items:center;gap:12px;border:1.5px solid #E3E8F2;border-radius:16px;padding:12px 14px;margin-bottom:8px}#sfSv .perm .ic{font-size:22px}#sfSv .perm div{flex:1}#sfSv .perm b{display:block;font:700 14.5px Inter,sans-serif}#sfSv .perm small{color:#5B6688;font-size:12.5px;line-height:1.4}#sfSv .perm .st{font:700 13px Inter,sans-serif;color:#0A7766}#sfSv .perm .st.off{color:#8A93AE}' +
    '@media (max-width:760px){#sfSv{padding:0;align-items:stretch}#sfSv .wrap{grid-template-columns:1fr;border-radius:0;min-height:100%}#sfSv .side{display:none}#sfSv .main{padding:18px 18px 20px}' +
    '#sfSv .mbar{display:flex;align-items:center;gap:10px;margin:0 0 18px}#sfSv .mbar .brand{color:#0B1636;font-size:17px}#sfSv .mbar .brand i{width:28px;height:28px;font-size:15px}#sfSv .mbar .dots{margin-left:auto;display:flex;gap:5px}#sfSv .mbar .dots i{width:22px;height:5px;border-radius:9px;background:#E3E8F2}#sfSv .mbar .dots i.on{background:#2456F5}' +
    '#sfSv h2{font-size:25px}#sfSv .grid4{grid-template-columns:1fr 1fr}#sfSv .foot{position:sticky;bottom:0;background:#fff;margin:16px -18px -20px;padding:12px 18px 16px}}';
  document.head.appendChild(css);

  var A, root, SK = 'sf-sv-state';
  function keepState(){ try { var c = Object.assign({}, A); delete c.busy; delete c.shown; sessionStorage.setItem(SK, JSON.stringify(c)); } catch (e) {} }
  function dropState(){ try { sessionStorage.removeItem(SK); } catch (e) {} }
  function open(opts){
    opts = opts || {};
    var was = null; try { was = JSON.parse(sessionStorage.getItem(SK) || 'null'); } catch (e) {}
    var p = {}; try { p = (window.data && data.profile) || {}; } catch (e) {}
    A = { preview: !!opts.preview, step: 0, name: opts.preview ? '' : (p.name || ''), role: 'student', adult: null, pn: '', pe: '', agree: false, board: '', cls: '', subs: [], topics: {}, typing: {}, busy: '', msg: '', aim: 'grades', mins: 45, notif: '', block: '' };
    if (was && !!was.preview === !!opts.preview) { A = Object.assign(A, was); A.busy = ''; }
    root = document.createElement('div'); root.id = 'sfSv'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Set up StudyStarx');
    document.body.appendChild(root); document.body.classList.add('sf-noscroll');
    draw();
  }
  function close(){ if (root) root.remove(); root = null; document.body.classList.remove('sf-noscroll'); if (window.__sfReloadLater) { window.__sfReloadLater = 0; setTimeout(function(){ location.reload(); }, 300); } }
  var N = STEPS.length;
  function emailOk(v){ return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(v || '').trim()); }
  function ok(){
    var s = A.step;
    if (s === 0) return A.name.trim().length >= 2 && A.adult != null && A.agree && (A.adult || (A.pn.trim().length >= 2 && emailOk(A.pe)));
    if (s === 1) return A.board && A.cls && A.subs.length > 0;
    if (s === 2) return A.subs.every(function(x){ return (A.topics[x] || []).length; });
    return !!A.aim;
  }
  function permState(k){
    if (k === 'notif') { var n = nat(); if (A.notif) return A.notif; try { if (n && n.notifyReady) return n.notifyReady() ? 'granted' : 'default'; return 'Notification' in window ? Notification.permission : 'none'; } catch (e) { return 'none'; } }
    try { return nat() && nat().blockerReady && nat().blockerReady() ? 'granted' : (A.block || 'default'); } catch (e) { return 'default'; }
  }
  function screen(){
    var s = A.step;
    if (s === 0) return '<h2>Let’s set you up</h2><p class="sub">Four quick steps, under a minute.</p>' +
      '<div class="fld"><label class="lb" for="svName">Your first name</label><input type="text" id="svName" maxlength="40" autocomplete="given-name" placeholder="e.g. Sam" value="' + esc(A.name) + '"></div>' +
      '<div class="fld"><span class="lb">I am a</span><div class="seg">' + [['student', '🎒 Student'], ['parent', '👪 Parent'], ['teacher', '🧑‍🏫 Teacher']].map(function(x){ return '<button type="button" data-k="role" data-v="' + x[0] + '" class="' + (A.role === x[0] ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="fld"><span class="lb">How old are you?</span><div class="seg two">' + [['adult', '18 or older'], ['child', 'Under 18']].map(function(x){ var on = (A.adult === true && x[0] === 'adult') || (A.adult === false && x[0] === 'child'); return '<button type="button" data-k="age" data-v="' + x[0] + '" class="' + (on ? 'on' : '') + '">' + x[1] + '</button>'; }).join('') + '</div>' +
      (A.adult === false ? '<div class="two" style="margin-top:10px"><input type="text" id="svPn" maxlength="80" placeholder="Parent’s name" value="' + esc(A.pn) + '"><input type="email" id="svPe" maxlength="254" placeholder="Parent’s email" value="' + esc(A.pe) + '"></div>' : '') +
      (A.adult != null ? '<label class="tick"><input type="checkbox" id="svOk"' + (A.agree ? ' checked' : '') + '><span>' + (A.adult ? 'I agree to the Terms and Privacy Policy.' : 'My parent or guardian agrees to the Terms and Privacy Policy.') + '</span></label>' : '') + '</div>';
    if (s === 1) { var sug = A.board ? subjectsFor(A.board) : [], all = sug.concat(A.subs.filter(function(x){ return sug.indexOf(x) < 0; }));
      return '<h2>Your school</h2><p class="sub">So lessons and quizzes match your exams.</p>' +
        '<div class="fld"><span class="lb">Exam board</span><div class="chips">' + BOARDS.map(function(x){ return '<button type="button" data-k="board" data-v="' + esc(x) + '" class="' + (A.board === x ? 'on' : '') + '">' + esc(x) + '</button>'; }).join('') + '</div></div>' +
        (A.board ? '<div class="fld"><span class="lb">Class</span><div class="chips">' + classes(A.board).map(function(x){ return '<button type="button" data-k="cls" data-v="' + esc(x) + '" class="' + (A.cls === x ? 'on' : '') + '">' + esc(x) + '</button>'; }).join('') + '</div></div>' +
          '<div class="fld"><span class="lb">Subjects <em>· tap all you study</em></span><div class="chips">' + all.map(function(x){ return '<button type="button" data-k="sub" data-v="' + esc(x) + '" class="' + (A.subs.indexOf(x) >= 0 ? 'on' : '') + '">' + icon(x) + ' ' + esc(x) + '</button>'; }).join('') + '</div>' +
          '<div class="add"><input type="text" id="svAdd" maxlength="40" placeholder="Another subject"><button type="button" class="b l" data-a="addsub">Add</button></div></div>' : ''); }
    if (s === 2) return '<h2>Your syllabus</h2><p class="sub">One photo of your syllabus or textbook contents, and StudyStarx reads the topics for every subject.</p>' +
      '<label class="ph"><input type="file" accept="image/*" capture="environment" multiple hidden id="svPh"><span class="ic">' + (A.busy ? '<span class="spin"></span>' : '📷') + '</span><span><b>' + (A.busy ? 'Reading your photo…' : 'Take or upload a photo') + '</b><small>Up to 4 pages · or type the topics below</small></span></label>' +
      (A.msg ? '<p class="err' + (A.msg.charAt(0) === '!' ? '' : ' okm') + '" style="margin:0 0 10px">' + esc(A.msg.replace(/^!/, '')) + '</p>' : '') +
      A.subs.map(function(x, i){ var L = A.topics[x] || [], t = A.typing[x];
        return '<div class="sb' + (L.length ? ' ok' : '') + '"><div class="sh"><b>' + icon(x) + ' ' + esc(x) + '</b><small class="' + (L.length ? '' : 'no') + '">' + (L.length ? '✓ ' + L.length + (L.length === 1 ? ' topic' : ' topics') : 'Needs topics') + '</small><button type="button" class="b l" data-a="type" data-i="' + i + '">' + (t ? 'Done' : 'Type') + '</button></div>' +
          (t ? '<textarea data-ta="' + i + '" style="margin-top:8px" placeholder="One topic on each line">' + esc(L.join('\n')) + '</textarea>' : L.length ? '<div class="tp">' + L.map(function(c, j){ return '<span>' + esc(c) + '<button type="button" data-rm="' + i + ':' + j + '" aria-label="Remove ' + esc(c) + '">✕</button></span>'; }).join('') + '</div>' : '') + '</div>'; }).join('');
    var nf = permState('notif'), bl = permState('block');
    return '<h2>Almost done</h2><p class="sub">Pick your goal, and let StudyStarx remind you.</p>' +
      '<div class="fld"><span class="lb">Your goal</span><div class="grid4">' + AIMS.map(function(x){ return '<button type="button" data-k="aim" data-v="' + x[0] + '" class="' + (A.aim === x[0] ? 'on' : '') + '"><span>' + x[1] + '</span>' + x[2] + '</button>'; }).join('') + '</div></div>' +
      '<div class="fld"><span class="lb">Study time each day</span><div class="chips">' + MINS.map(function(m){ return '<button type="button" data-k="mins" data-v="' + m + '" class="' + (A.mins === m ? 'on' : '') + '">' + (m < 60 ? m + ' min' : (m / 60) + (m === 60 ? ' hour' : ' hours')) + '</button>'; }).join('') + '</div></div>' +
      '<div class="fld"><span class="lb">Permissions <em>· optional, change any time</em></span>' +
        perm('notif', '🔔', 'Reminders', 'When a study session starts, when the timer ends and before exams.', nf) +
        (nat() && nat().openBlocker ? perm('block', '🔒', 'Block distracting apps', 'Focus Lock pauses apps like YouTube while you study. It never reads your messages.', bl) : '') + '</div>';
  }
  function perm(k, ic, t, d, st){
    return '<div class="perm"><span class="ic">' + ic + '</span><div><b>' + t + '</b><small>' + d + '</small></div>' +
      (st === 'granted' ? '<span class="st">✓ On</span>' : st === 'denied' || st === 'none' ? '<span class="st off">' + (st === 'denied' ? 'Blocked' : 'Not here') + '</span>' : '<button type="button" class="b l" data-perm="' + k + '">Allow</button>') + '</div>';
  }
  function draw(){
    if (!root) return;
    var foc = document.activeElement && document.activeElement.id, main = root.querySelector('.main'), sy = main ? main.scrollTop : 0, rsy = root.scrollTop;
    var anim = A.shown !== A.step; A.shown = A.step; keepState();
    root.innerHTML = '<div class="wrap"><aside class="side"><div class="brand"><i>★</i>StudyStarx</div><ol class="steps">' +
      STEPS.map(function(x, k){ return '<li class="' + (k === A.step ? 'on' : k < A.step ? 'done' : '') + '"><span class="n">' + (k < A.step ? '✓' : k + 1) + '</span><span><b>' + x[0] + '</b><small>' + x[1] + '</small></span></li>'; }).join('') +
      '</ol><p class="note">Your answers shape your lessons, quizzes and study plan. You can change them later in Settings.</p></aside>' +
      '<section class="main"><div class="mbar"><div class="brand"><i>★</i>StudyStarx</div><div class="dots">' + STEPS.map(function(x, k){ return '<i class="' + (k <= A.step ? 'on' : '') + '"></i>'; }).join('') + '</div></div>' +
      (A.preview ? '<div class="pv">Preview · nothing you enter is saved</div>' : '') +
      '<div class="body' + (anim ? ' in' : '') + '">' + screen() + '</div>' +
      '<div class="foot">' + (A.step ? '<button type="button" class="b g" data-a="back">← Back</button>' : '') +
      '<button type="button" class="b p" data-a="next"' + (ok() ? '' : ' disabled') + '>' + (A.step === N - 1 ? (A.preview ? 'Finish preview' : 'Start studying') : 'Continue') + '</button></div></section></div>';
    bind();
    if (foc) { var f = document.getElementById(foc); if (f) { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (e) {} } }
    if (!anim) { var m2 = root.querySelector('.main'); if (m2) m2.scrollTop = sy; root.scrollTop = rsy; }
  }
  function refresh(){ var b = root && root.querySelector('[data-a="next"]'); if (b) b.disabled = !ok(); keepState(); }
  function bind(){
    var r = root;
    [['svName', 'name'], ['svPn', 'pn'], ['svPe', 'pe']].forEach(function(x){ var e = document.getElementById(x[0]); if (e) e.oninput = function(){ A[x[1]] = e.value; refresh(); }; });
    var okb = $('#svOk', r); if (okb) okb.onchange = function(){ A.agree = okb.checked; refresh(); };
    var ad = $('#svAdd', r); if (ad) ad.onkeydown = function(e){ if (e.key === 'Enter') { e.preventDefault(); addSub(); } };
    r.querySelectorAll('[data-k]').forEach(function(b){ b.onclick = function(){
      var k = b.dataset.k, v = b.dataset.v;
      if (k === 'role') { A.role = v; if (v !== 'student' && !A.preview && window.sfOnboardOld) { dropState(); close(); return sfOnboardOld(v); } }
      else if (k === 'age') { var nv = v === 'adult'; if (A.adult !== nv) { A.adult = nv; A.agree = false; } }
      else if (k === 'board') { if (A.board !== v) { A.board = v; A.cls = ''; A.subs = A.subs.filter(function(x){ return subjectsFor(v).indexOf(x) >= 0; }); } }
      else if (k === 'cls') A.cls = v;
      else if (k === 'sub') { var i = A.subs.indexOf(v); if (i >= 0) A.subs.splice(i, 1); else A.subs.push(v); }
      else if (k === 'aim') A.aim = v;
      else if (k === 'mins') A.mins = +v;
      draw();
    }; });
    r.querySelectorAll('[data-rm]').forEach(function(b){ b.onclick = function(){ var p = b.dataset.rm.split(':'), s = A.subs[+p[0]]; A.topics[s].splice(+p[1], 1); draw(); }; });
    r.querySelectorAll('[data-ta]').forEach(function(t){ t.oninput = function(){ A.topics[A.subs[+t.dataset.ta]] = t.value.split('\n').map(function(x){ return x.trim(); }).filter(Boolean).slice(0, 40); refresh(); }; });
    r.querySelectorAll('[data-perm]').forEach(function(b){ b.onclick = function(){ askPerm(b.dataset.perm); }; });
    var ph = $('#svPh', r); if (ph) ph.onchange = function(){ photo([].slice.call(ph.files || [], 0, 4)); };
    r.querySelectorAll('[data-a]').forEach(function(b){ b.onclick = function(){
      var a = b.dataset.a;
      if (a === 'back') { A.step--; draw(); }
      else if (a === 'next') next();
      else if (a === 'addsub') addSub();
      else if (a === 'type') { var s = A.subs[+b.dataset.i]; A.typing[s] = !A.typing[s]; draw(); }
    }; });
  }
  function askPerm(k){
    if (k === 'notif') {
      try {
        var n = nat();
        if (n && n.askNotify) { n.askNotify(); setTimeout(draw, 1500); setTimeout(draw, 4000); return; }
        if ('Notification' in window) Notification.requestPermission().then(function(v){ A.notif = v; draw(); });
      } catch (e) {}
    } else if (k === 'block') { try { nat().openBlocker(); A.block = 'default'; setTimeout(draw, 4000); } catch (e) {} }
  }
  function addSub(){ var i = $('#svAdd', root), v = i && i.value.trim(); if (!v) return; v = v.charAt(0).toUpperCase() + v.slice(1); if (A.subs.indexOf(v) < 0) A.subs.push(v); draw(); var j = $('#svAdd', root); if (j) j.focus(); }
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
    if (A.step < N - 1) { A.step++; A.msg = ''; draw(); return; }
    if (A.preview) { dropState(); close(); try { (window.sfNotify || window.toast)('Preview finished. Nothing was saved.'); } catch (e) {} return; }
    save(); dropState(); close();
  }
  function save(){
    var d = window.data; if (!d) return;
    var subs = A.subs.slice();
    d.profile = Object.assign({}, d.profile, { name: A.name.trim(), role: 'student', grade: A.cls, syllabus: window.sfCanon ? sfCanon.board(A.board, A.cls) : A.board, board: A.board, curriculum: A.board, subjects: subs, aim: A.aim, goal: A.mins, onboarded: true, sylDone: true, welcomed: true });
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
  // ?survey=preview opens the survey straight away without saving anything
  try { if (/[?&]survey=preview/.test(location.search)) { var go = function(){ if (document.body) open({ preview: true }); else setTimeout(go, 50); }; go(); } } catch (e) {}
})();
