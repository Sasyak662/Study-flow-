/* StudyStarX survey: 6 short screens, no app tour. You, school, subjects, exams, syllabus, finish.
   PREVIEW: open the app with ?survey=preview — runs the whole survey, including the real syllabus photo reader,
   but saves nothing. window.sfSurvey.open({ preview }) */
(function(){
  if (window.sfSurvey) return;
  function $(s, r){ return (r || document).querySelector(s); }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function tok(){ try { return localStorage.getItem('sf-session') || ''; } catch (e) { return ''; } }
  function nat(){ return window.SFNative || null; }
  var BOARDS = [['CBSE', '🇮🇳'], ['ICSE', '📘'], ['Cambridge IGCSE', '🎓'], ['IB', '🌐'], ['State board', '🏫'], ['Other', '✏️']];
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
  var MINS = [15, 30, 45, 60, 90, 120];
  var STEPS = ['👋', '🏫', '📚', '📅', '📸', '🚀'];
  var STAR = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='260' height='260'%3E%3Cg fill='%23fff'%3E%3Ccircle cx='20' cy='30' r='1.1' opacity='.8'/%3E%3Ccircle cx='140' cy='18' r='.8' opacity='.6'/%3E%3Ccircle cx='230' cy='70' r='1.2' opacity='.7'/%3E%3Ccircle cx='70' cy='120' r='.7' opacity='.5'/%3E%3Ccircle cx='190' cy='160' r='1' opacity='.8'/%3E%3Ccircle cx='30' cy='210' r='.9' opacity='.6'/%3E%3Ccircle cx='120' cy='240' r='1.3' opacity='.7'/%3E%3Ccircle cx='250' cy='230' r='.7' opacity='.5'/%3E%3C/g%3E%3C/svg%3E\")";
  var css = document.createElement('style');
  css.textContent =
    '#sfSv{position:fixed;inset:0;z-index:2147482600;overflow:auto;font-family:Inter,system-ui,sans-serif;color:#0E1733;background:' + STAR + ',radial-gradient(60% 45% at 15% 0%,#2a5bf0 0,transparent 70%),radial-gradient(50% 45% at 100% 100%,#1d7fd6 0,transparent 70%),#06123a;-webkit-tap-highlight-color:transparent}' +
    '#sfSv *{box-sizing:border-box}#sfSv .sv-pnote{margin:8px 2px 0;font-size:13px;line-height:1.5;color:#42506f}' +
    '#sfSv .sv-col{width:100%;max-width:600px;margin:0 auto;min-height:100%;display:flex;flex-direction:column;padding:18px 16px 0}' +
    '#sfSv .sv-top{display:flex;align-items:center;justify-content:space-between;color:#fff;gap:12px}' +
    '#sfSv .sv-brand{display:flex;align-items:center;gap:9px;font:800 18px "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.2px}#sfSv .sv-brand i{width:30px;height:30px;border-radius:9px;background:linear-gradient(180deg,#FFE07A,#F6B93B);color:#3B2A00;display:grid;place-items:center;font-style:normal;font-size:16px;box-shadow:0 6px 16px -6px #F6B93B}' +
    '#sfSv .sv-cnt{font:700 13px Inter,sans-serif;color:#B9C6F2}' +
    '#sfSv .sv-bar{display:flex;gap:6px;margin:14px 0 0}#sfSv .sv-bar i{flex:1;height:6px;border-radius:9px;background:rgba(255,255,255,.16);overflow:hidden;position:relative}#sfSv .sv-bar i.sv-on{background:linear-gradient(90deg,#FFE07A,#F6B93B)}#sfSv .sv-bar i.sv-now{background:rgba(255,255,255,.16)}#sfSv .sv-bar i.sv-now::after{content:"";position:absolute;inset:0;width:55%;border-radius:9px;background:linear-gradient(90deg,#FFE07A,#F6B93B)}' +
    '#sfSv .sv-hero{text-align:center;color:#fff;padding:22px 6px 20px}' +
    '#sfSv .sv-orb{width:84px;height:84px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;font-size:42px;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,.35),rgba(255,255,255,.08) 60%);box-shadow:0 0 0 1px rgba(255,255,255,.18) inset,0 16px 40px -12px rgba(80,140,255,.9)}' +
    '#sfSv .sv-hero.sv-in .sv-orb{animation:svPop .5s cubic-bezier(.2,1.5,.4,1)}#sfSv .sv-hero.sv-in h2,#sfSv .sv-hero.sv-in p{animation:svUp .4s ease-out both}#sfSv .sv-hero.sv-in p{animation-delay:.05s}' +
    '@keyframes svPop{from{transform:scale(.6);opacity:0}to{transform:none;opacity:1}}@keyframes svUp{from{transform:translateY(8px);opacity:0}to{transform:none;opacity:1}}' +
    '#sfSv h2{margin:0;font:800 28px/1.15 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.5px}#sfSv .sv-hero p{margin:8px auto 0;max-width:440px;color:#C9D4FA;font-size:15px;line-height:1.45}' +
    '#sfSv .sv-sheet{flex:1;background:#fff;border-radius:28px 28px 0 0;padding:22px 20px 0;display:flex;flex-direction:column;box-shadow:0 -20px 60px -30px rgba(0,0,0,.6)}' +
    '#sfSv .sv-body.sv-in{animation:svUp .35s ease-out}' +
    '#sfSv .sv-lb{display:block;font:700 13.5px Inter,sans-serif;color:#26324F;margin:0 0 9px}#sfSv .sv-lb em{font-style:normal;color:#8A93AE;font-weight:500}' +
    '#sfSv .sv-fld{margin:0 0 20px}' +
    '#sfSv input[type=text],#sfSv input[type=email],#sfSv input[type=date],#sfSv textarea{width:100%;border:1.5px solid #DCE2EE;border-radius:15px;padding:14px 15px;font:600 16px Inter,sans-serif;color:#0E1733;outline:0;background:#F7F9FD;transition:border-color .15s,background .15s}#sfSv textarea{min-height:90px;resize:vertical;font-weight:500;line-height:1.45}' +
    '#sfSv input:focus,#sfSv textarea:focus{border-color:#2F6BFF;background:#fff;box-shadow:0 0 0 4px rgba(47,107,255,.12)}' +
    '#sfSv .sv-tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}#sfSv .sv-tiles.sv-two{grid-template-columns:1fr 1fr}#sfSv .sv-tiles.sv-sub{grid-template-columns:repeat(auto-fill,minmax(104px,1fr))}' +
    '#sfSv .sv-tile{border:1.5px solid #E1E6F0;background:#fff;border-radius:18px;padding:14px 8px 12px;font:700 14px Inter,sans-serif;color:#1E2A4A;display:flex;flex-direction:column;align-items:center;gap:6px;cursor:pointer;transition:transform .12s,border-color .15s,background .15s,box-shadow .15s;position:relative;text-align:center;line-height:1.2}' +
    '#sfSv .sv-tile span{font-size:28px;line-height:1}#sfSv .sv-tile:hover{border-color:#B7C6F0}#sfSv .sv-tile:active{transform:scale(.97)}' +
    '#sfSv .sv-tile.sv-on{border-color:#2F6BFF;background:#EEF3FF;box-shadow:0 8px 18px -12px rgba(47,107,255,.8);color:#1546D2}#sfSv .sv-tile.sv-on::after{content:"✓";position:absolute;top:7px;right:8px;width:20px;height:20px;border-radius:50%;background:#2F6BFF;color:#fff;font:800 11px/20px Inter,sans-serif}' +
    '#sfSv .sv-tile.sv-flat{flex-direction:row;justify-content:center;padding:14px 10px}#sfSv .sv-tile.sv-flat span{font-size:20px}' +
    '#sfSv .sv-chips{display:flex;flex-wrap:wrap;gap:8px}#sfSv .sv-chips button{border:1.5px solid #E1E6F0;background:#fff;border-radius:999px;padding:9px 15px;font:700 14px Inter,sans-serif;color:#26324F;cursor:pointer}#sfSv .sv-chips button.sv-on{background:#1546D2;border-color:#1546D2;color:#fff}' +
    '#sfSv .sv-two-in{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px}' +
    '#sfSv .sv-tick{display:flex;gap:10px;align-items:flex-start;margin-top:14px;font:500 14px/1.4 Inter,sans-serif;color:#3A4566;cursor:pointer}#sfSv .sv-tick input{width:20px;height:20px;margin:1px 0 0;accent-color:#1546D2;flex:none}#sfSv .sv-tick a{color:#1546D2;font-weight:700}' +
    '#sfSv .sv-why{display:flex;gap:12px;background:linear-gradient(135deg,#EEF4FF,#F4F8FF);border:1px solid #D6E2FF;border-radius:18px;padding:14px 15px;margin:0 0 18px}#sfSv .sv-why .sv-ic{font-size:22px;line-height:1}#sfSv .sv-why b{display:block;font:800 14px Inter,sans-serif;color:#1546D2;margin-bottom:3px}#sfSv .sv-why p{margin:0;font-size:14px;line-height:1.45;color:#34406A}' +
    '#sfSv .sv-row{display:flex;align-items:center;gap:12px;border:1.5px solid #E6EAF3;border-radius:18px;padding:12px 14px;margin:0 0 10px;background:#fff}#sfSv .sv-row.sv-ok{border-color:#BFE8D3;background:#F4FCF8}' +
    '#sfSv .sv-row .sv-ri{width:42px;height:42px;border-radius:13px;background:#F1F4FA;display:grid;place-items:center;font-size:22px;flex:none}#sfSv .sv-row.sv-ok .sv-ri{background:#DFF6EA}' +
    '#sfSv .sv-row .sv-rt{flex:1;min-width:0}#sfSv .sv-row .sv-rt b{display:block;font:700 15px Inter,sans-serif}#sfSv .sv-row .sv-rt small{display:block;color:#7A84A0;font-size:13px;margin-top:2px}#sfSv .sv-row.sv-ok .sv-rt small{color:#13945F;font-weight:600}' +
    '#sfSv .sv-row input[type=date]{width:auto;min-width:150px;padding:10px 12px;font-size:14.5px}' +
    '#sfSv .sv-row .sv-acts{display:flex;gap:6px;flex:none}' +
    '#sfSv .sv-b{border:0;border-radius:14px;padding:11px 16px;font:700 14.5px Inter,sans-serif;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}#sfSv .sv-b.sv-l{background:#EEF3FF;color:#1546D2}#sfSv .sv-b.sv-l:hover{background:#E1EAFF}#sfSv .sv-b.sv-g{background:transparent;color:#5B6688}#sfSv .sv-b.sv-cam{background:#1546D2;color:#fff}' +
    '#sfSv .sv-b.sv-p{background:linear-gradient(180deg,#FFE07A,#F6B93B);color:#2E2100;padding:16px 22px;font-size:16.5px;border-radius:17px;box-shadow:0 10px 22px -10px rgba(200,140,0,.8),inset 0 -3px 0 rgba(0,0,0,.08);flex:1;transition:transform .1s,filter .15s}#sfSv .sv-b.sv-p:active{transform:translateY(1px)}#sfSv .sv-b.sv-p:disabled{filter:grayscale(1);opacity:.45;box-shadow:none;cursor:default}' +
    '#sfSv .sv-tp{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 2px 54px}#sfSv .sv-tp span{display:inline-flex;align-items:center;gap:4px;background:#fff;border:1px solid #CBEBDB;border-radius:99px;padding:4px 6px 4px 11px;font:600 12.5px Inter,sans-serif;color:#14513A}#sfSv .sv-tp button{border:0;background:#E8F6EF;border-radius:50%;width:20px;height:20px;cursor:pointer;color:#14513A;font-size:10px}' +
    '#sfSv .sv-tc{width:100%;background:#fff;border:1px solid #CBEBDB;border-radius:14px;padding:9px 9px 9px 13px;box-sizing:border-box}#sfSv .sv-tc>div{display:flex;align-items:center;gap:8px}#sfSv .sv-tc b{flex:1;font:700 14px Inter,sans-serif;color:#14513A}#sfSv .sv-tc p{margin:3px 0 0;font:500 12.5px/1.5 Inter,sans-serif;color:#4C6B5D}#sfSv .sv-tc button{width:26px;height:26px}' +
    '@media(max-width:699px){#sfSv .sv-tp{margin-left:0}}#sfSv .sv-sbx{margin:0 0 10px}#sfSv .sv-sbx textarea{margin-top:8px}' +
    '#sfSv .sv-msg{font:600 13.5px/1.4 Inter,sans-serif;color:#B42318;background:#FEF3F2;border-radius:12px;padding:9px 12px;margin:0 0 12px}#sfSv .sv-msg.sv-ok{color:#0E7A4F;background:#ECFBF3}' +
    '#sfSv .sv-spin{width:16px;height:16px;border:2.5px solid rgba(255,255,255,.4);border-top-color:#fff;border-radius:50%;display:inline-block;animation:svS .7s linear infinite}#sfSv .sv-b.sv-l .sv-spin{border-color:#C7D5FF;border-top-color:#1546D2}@keyframes svS{to{transform:rotate(360deg)}}' +
    '#sfSv .sv-add{display:flex;gap:8px;margin-top:12px}#sfSv .sv-add input{flex:1}' +
    '#sfSv .sv-perm{display:flex;gap:12px;align-items:center;border:1.5px solid #E6EAF3;border-radius:18px;padding:13px 14px;margin:0 0 10px}#sfSv .sv-perm .sv-ic{width:42px;height:42px;border-radius:13px;background:#FFF5D6;display:grid;place-items:center;font-size:22px;flex:none}#sfSv .sv-perm div{flex:1}#sfSv .sv-perm b{display:block;font:700 15px Inter,sans-serif}#sfSv .sv-perm small{color:#6C7794;font-size:13px;line-height:1.4}#sfSv .sv-perm .sv-st{font:800 13px Inter,sans-serif;color:#13945F}#sfSv .sv-perm .sv-st.sv-off{color:#8A93AE}' +
    '#sfSv .sv-hint{color:#7A84A0;font-size:13px;text-align:center;margin:4px 0 14px}' +
    '#sfSv .sv-pv{background:#FFF4D1;color:#7A5300;font:700 12.5px Inter,sans-serif;border-radius:10px;padding:7px 11px;margin:0 0 14px;text-align:center}' +
    '#sfSv .sv-foot{position:sticky;bottom:0;display:flex;gap:10px;align-items:center;padding:14px 0 calc(16px + env(safe-area-inset-bottom));margin-top:auto;background:linear-gradient(180deg,rgba(255,255,255,0),#fff 30%)}' +
    '@media(min-width:700px){#sfSv .sv-col{padding-top:28px}#sfSv .sv-sheet{border-radius:28px;margin-bottom:28px;padding:26px 28px 0;flex:none}#sfSv .sv-foot{border-radius:0 0 28px 28px;padding-bottom:22px}#sfSv h2{font-size:32px}#sfSv .sv-orb{width:92px;height:92px;font-size:46px}}' +
    '@media(max-width:380px){#sfSv .sv-tiles{grid-template-columns:1fr 1fr}#sfSv .sv-row{flex-wrap:wrap}#sfSv .sv-row .sv-acts{width:100%}#sfSv .sv-row .sv-acts .sv-b{flex:1}}' +
    '@media (prefers-reduced-motion:reduce){#sfSv *{animation:none!important}}' +
    'body.sf-noscroll{overflow:hidden}';
  document.head.appendChild(css);

  var A = null, root = null, SK = 'sf-sv2-state';
  function keepState(){ try { var c = Object.assign({}, A); delete c.busy; delete c.shown; sessionStorage.setItem(SK, JSON.stringify(c)); } catch (e) {} }
  function dropState(){ try { sessionStorage.removeItem(SK); } catch (e) {} }
  function open(opts){
    opts = opts || {};
    var was = null; try { was = JSON.parse(sessionStorage.getItem(SK) || 'null'); } catch (e) {}
    var p = {}; try { p = (window.data && data.profile) || {}; } catch (e) {}
    A = { preview: !!opts.preview, step: 0, name: opts.preview ? '' : (p.name || ''), role: 'student', adult: null, pn: '', pe: '', agree: false, board: '', cls: '', subs: [], exams: {}, notyet: {}, topics: {}, parts: {}, typing: {}, busy: '', msg: {}, mins: 45, notif: '', block: '' };
    if (was && !!was.preview === !!opts.preview) { A = Object.assign(A, was); A.busy = ''; }
    root = document.createElement('div'); root.id = 'sfSv'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'Set up StudyStarX');
    document.body.appendChild(root); document.body.classList.add('sf-noscroll');
    draw();
  }
  function close(){ if (root) root.remove(); root = null; document.body.classList.remove('sf-noscroll'); if (window.__sfReloadLater) { window.__sfReloadLater = 0; setTimeout(function(){ location.reload(); }, 300); } }
  var N = STEPS.length;
  function ownMail(v){ try { return String(v || '').trim().toLowerCase() === String(sfAccount.email() || '').toLowerCase(); } catch (e) { return false; } }
  function emailOk(v){ return /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(v || '').trim()); }
  function today(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function ok(){
    var s = A.step;
    if (s === 0) return A.name.trim().length >= 2 && A.adult != null && A.agree && (A.adult || (A.pn.trim().length >= 2 && emailOk(A.pe) && !ownMail(A.pe)));
    if (s === 1) return !!(A.board && A.cls);
    if (s === 2) { var t = $('#svAdd', root); return A.subs.length > 0 || !!(t && t.value.trim()); }
    return true;
  }
  function permState(k){
    if (k === 'notif') { var n = nat(); if (A.notif) return A.notif; try { if (n && n.notifyReady) return n.notifyReady() ? 'granted' : 'default'; return 'Notification' in window ? Notification.permission : 'none'; } catch (e) { return 'none'; } }
    try { return nat() && nat().blockerReady && nat().blockerReady() ? 'granted' : (A.block || 'default'); } catch (e) { return 'default'; }
  }
  var HERO = [
    ['Hi! What’s your name?', 'Let’s get StudyStarX ready for you. It takes about a minute.'],
    ['Where do you study?', 'So everything matches your board and class.'],
    ['What do you study?', 'Tap every subject you have this year.'],
    ['When are your exams?', 'Add the dates you know. You can skip the rest.'],
    ['Show us your syllabus', 'A photo of the topics and chapters for each subject.'],
    ['Last step', 'How long can you study each day?']
  ];
  function why(t){ return '<div class="sv-why"><span class="sv-ic">💡</span><div><b>Why we ask</b><p>' + t + '</p></div></div>'; }
  function screen(){
    var s = A.step;
    if (s === 0) return why('Your name lets your lessons talk to you. Your age tells us if a parent needs to agree, which the law asks for anyone under 18.') + '<div class="sv-fld"><label class="sv-lb" for="svName">Your first name</label><input type="text" id="svName" maxlength="40" autocomplete="given-name" placeholder="e.g. Sam" value="' + esc(A.name) + '"></div>' +
      '<div class="sv-fld"><span class="sv-lb">I am a</span><div class="sv-tiles">' + [['student', '🎒', 'Student'], ['parent', '👪', 'Parent'], ['teacher', '🧑‍🏫', 'Teacher']].map(function(x){ return '<button type="button" class="sv-tile' + (A.role === x[0] ? ' sv-on' : '') + '" data-k="role" data-v="' + x[0] + '"><span>' + x[1] + '</span>' + x[2] + '</button>'; }).join('') + '</div></div>' +
      '<div class="sv-fld"><span class="sv-lb">How old are you?</span><div class="sv-tiles sv-two">' + [['adult', '🧑', '18 or older'], ['child', '🧒', 'Under 18']].map(function(x){ var on = (A.adult === true && x[0] === 'adult') || (A.adult === false && x[0] === 'child'); return '<button type="button" class="sv-tile sv-flat' + (on ? ' sv-on' : '') + '" data-k="age" data-v="' + x[0] + '"><span>' + x[1] + '</span>' + x[2] + '</button>'; }).join('') + '</div>' +
      (A.adult === false ? '<div class="sv-two-in"><input type="text" id="svPn" maxlength="80" placeholder="Parent’s name" value="' + esc(A.pn) + '"><input type="email" id="svPe" maxlength="254" placeholder="Parent’s email" value="' + esc(A.pe) + '"></div><p class="sv-pnote">This is one simple thing we need from you. We’ll send them a short email, and when they press Allow, your AI helper starts. Use their email, not yours.</p>' : '') +
      (A.adult != null ? '<label class="sv-tick"><input type="checkbox" id="svOk"' + (A.agree ? ' checked' : '') + '><span>' + (A.adult ? 'I agree to the <a href="/terms.html" target="_blank">Terms</a> and <a href="/privacy.html" target="_blank">Privacy Policy</a>.' : 'My parent or guardian knows I am joining and agrees to the <a href="/terms.html" target="_blank">Terms</a> and <a href="/privacy.html" target="_blank">Privacy Policy</a>.') + '</span></label>' : '') + '</div>';
    if (s === 1) return why('Every board and class teaches different topics. This lets lessons, quizzes and practice papers match the ones you’ll sit.') + '<div class="sv-fld"><span class="sv-lb">Board</span><div class="sv-tiles">' + BOARDS.map(function(x){ return '<button type="button" class="sv-tile' + (A.board === x[0] ? ' sv-on' : '') + '" data-k="board" data-v="' + esc(x[0]) + '"><span>' + x[1] + '</span>' + esc(x[0]) + '</button>'; }).join('') + '</div></div>' +
      (A.board ? '<div class="sv-fld"><span class="sv-lb">Class</span><div class="sv-chips">' + classes(A.board).map(function(x){ return '<button type="button" data-k="cls" data-v="' + esc(x) + '" class="' + (A.cls === x ? 'sv-on' : '') + '">' + esc(x) + '</button>'; }).join('') + '</div></div>' : '');
    if (s === 2) { var sug = subjectsFor(A.board), all = sug.concat(A.subs.filter(function(x){ return sug.indexOf(x) < 0; }));
      return why('You only see quizzes, lessons and plans for the subjects you really take, nothing extra.') + '<div class="sv-fld"><div class="sv-tiles sv-sub">' + all.map(function(x){ return '<button type="button" class="sv-tile' + (A.subs.indexOf(x) >= 0 ? ' sv-on' : '') + '" data-k="sub" data-v="' + esc(x) + '"><span>' + icon(x) + '</span>' + esc(x) + '</button>'; }).join('') + '</div>' +
        '<div class="sv-add"><input type="text" id="svAdd" maxlength="40" placeholder="Another subject"><button type="button" class="sv-b sv-l" data-a="addsub">Add</button></div></div>'; }
    if (s === 3) return why('We count down to every exam and spread your revision across the days before it, so nothing is left for the last night.') +
      A.subs.map(function(x, i){ var d = A.exams[x] || '', ny = !!A.notyet[x];
        return '<div class="sv-row' + (d ? ' sv-ok' : '') + '"><span class="sv-ri">' + icon(x) + '</span><span class="sv-rt"><b>' + esc(x) + '</b><small>' + (d ? '✓ Added' : ny ? 'Not sure yet' : 'Exam date') + '</small></span>' +
          '<span class="sv-acts"><input type="date" data-ex="' + i + '" min="' + today() + '" value="' + esc(d) + '" aria-label="' + esc(x) + ' exam date"></span></div>'; }).join('') +
      '<p class="sv-hint">Don’t know a date yet? Leave it empty and add it later from Exams.</p>';
    if (s === 4) return why('Every school teaches different topics. A photo of each subject’s topics and chapters lets your lessons, quizzes and revision plan match exactly what you’ll be tested on.') +
      A.subs.map(function(x, i){ var L = A.topics[x] || [], t = A.typing[x], busy = A.busy === x, m = A.msg[x];
        return '<div class="sv-sbx"><div class="sv-row' + (L.length ? ' sv-ok' : '') + '"><span class="sv-ri">' + icon(x) + '</span><span class="sv-rt"><b>' + esc(x) + '</b><small>' + (busy ? 'Reading your photo…' : L.length ? '✓ ' + L.length + (L.length === 1 ? ' topic' : ' topics') + ' found' : 'Photo of the topic list') + '</small></span>' +
          '<span class="sv-acts"><label class="sv-b sv-cam"' + (A.busy ? ' style="opacity:.6;pointer-events:none"' : '') + '><input type="file" accept="image/*" capture="environment" multiple hidden data-ph="' + i + '">' + (busy ? '<span class="sv-spin"></span>' : '📷') + ' ' + (L.length ? 'Retake' : 'Photo') + '</label><button type="button" class="sv-b sv-l" data-a="type" data-i="' + i + '">' + (t ? 'Done' : 'Type') + '</button></span></div>' +
          (m ? '<p class="sv-msg' + (m.charAt(0) === '!' ? '' : ' sv-ok') + '">' + esc(m.replace(/^!/, '')) + '</p>' : '') +
          (t ? '<textarea data-ta="' + i + '" placeholder="One topic on each line">' + esc(L.join('\n')) + '</textarea>' : L.length ? '<div class="sv-tp">' + L.map(function(c, j){ var P = ((A.parts || {})[x] || {})[c] || []; return '<div class="sv-tc"><div><b>' + esc(c) + '</b><button type="button" data-rm="' + i + ':' + j + '" aria-label="Remove ' + esc(c) + '">✕</button></div>' + (P.length ? '<p>' + P.map(esc).join(' · ') + '</p>' : '') + '</div>'; }).join('') + '</div>' : '') + '</div>'; }).join('') +
      '<p class="sv-hint">No topic list with you? Continue, and add it later from I’m lost.</p>';
    var nf = permState('notif'), bl = permState('block');
    return why('Your daily plan fits into this time, so it never asks for more than you can give.') + '<div class="sv-fld"><div class="sv-chips">' + MINS.map(function(m){ return '<button type="button" data-k="mins" data-v="' + m + '" class="' + (A.mins === m ? 'sv-on' : '') + '">' + (m < 60 ? m + ' min' : (m / 60) + (m === 60 ? ' hour' : ' hours')) + '</button>'; }).join('') + '</div></div>' +
      '<div class="sv-fld"><span class="sv-lb">Helpful extras <em>· optional</em></span>' +
        perm('notif', '🔔', 'Reminders', 'When it’s time to study and before each exam.', nf) +
        (nat() && nat().openBlocker ? perm('block', '🔒', 'Block distracting apps', 'Focus Lock pauses videos and social media while you study.', bl) : '') + '</div>';
  }
  function perm(k, ic, t, d, st){
    return '<div class="sv-perm"><span class="sv-ic">' + ic + '</span><div><b>' + t + '</b><small>' + d + '</small></div>' +
      (st === 'granted' ? '<span class="sv-st">✓ On</span>' : st === 'denied' || st === 'none' ? '<span class="sv-st sv-off">' + (st === 'denied' ? 'Blocked' : 'Not here') + '</span>' : '<button type="button" class="sv-b sv-l" data-perm="' + k + '">Allow</button>') + '</div>';
  }
  function label(){
    if (A.step === N - 1) return A.preview ? 'Finish preview' : 'Start studying';
    if (A.step === 3 && !A.subs.some(function(x){ return A.exams[x]; })) return 'Skip for now';
    if (A.step === 4 && !A.subs.some(function(x){ return (A.topics[x] || []).length; })) return 'Skip for now';
    return 'Continue';
  }
  function draw(){
    if (!root) return;
    var foc = document.activeElement && document.activeElement.id, rsy = root.scrollTop;
    var anim = A.shown !== A.step; A.shown = A.step; keepState();
    root.innerHTML = '<div class="sv-col"><div class="sv-top"><div class="sv-brand"><i>★</i>StudyStarX</div><span class="sv-cnt">Step ' + (A.step + 1) + ' of ' + N + '</span></div>' +
      '<div class="sv-bar">' + STEPS.map(function(x, k){ return '<i class="' + (k < A.step ? 'sv-on' : k === A.step ? 'sv-now' : '') + '"></i>'; }).join('') + '</div>' +
      '<div class="sv-hero' + (anim ? ' sv-in' : '') + '"><div class="sv-orb">' + STEPS[A.step] + '</div><h2>' + HERO[A.step][0] + '</h2><p>' + HERO[A.step][1] + '</p></div>' +
      '<div class="sv-sheet">' + (A.preview ? '<div class="sv-pv">Preview · nothing you enter is saved</div>' : '') +
      '<div class="sv-body' + (anim ? ' sv-in' : '') + '">' + screen() + '</div>' +
      '<div class="sv-foot">' + (A.step ? '<button type="button" class="sv-b sv-g" data-a="back" aria-label="Back">← Back</button>' : '') +
      '<button type="button" class="sv-b sv-p" data-a="next"' + (ok() ? '' : ' disabled') + '>' + label() + '</button></div></div></div>';
    bind();
    if (foc) { var f = document.getElementById(foc); if (f) { f.focus(); try { f.setSelectionRange(f.value.length, f.value.length); } catch (e) {} } }
    root.scrollTop = anim ? 0 : rsy;
  }
  function refresh(){ var b = root && root.querySelector('[data-a="next"]'); if (b) { b.disabled = !ok(); b.textContent = label(); } keepState(); }
  function bind(){
    var r = root;
    [['svName', 'name'], ['svPn', 'pn'], ['svPe', 'pe']].forEach(function(x){ var e = document.getElementById(x[0]); if (e) e.oninput = function(){ A[x[1]] = e.value; refresh(); }; });
    var okb = $('#svOk', r); if (okb) okb.onchange = function(){ A.agree = okb.checked; refresh(); };
    var ad = $('#svAdd', r); if (ad) ad.oninput = refresh; if (ad) ad.onkeydown = function(e){ if (e.key === 'Enter') { e.preventDefault(); addSub(); } };
    r.querySelectorAll('[data-k]').forEach(function(b){ b.onclick = function(){
      var k = b.dataset.k, v = b.dataset.v;
      if (k === 'role') { A.role = v; if (v !== 'student' && !A.preview && window.sfOnboardOld) { dropState(); close(); return sfOnboardOld(v); } }
      else if (k === 'age') { var nv = v === 'adult'; if (A.adult !== nv) { A.adult = nv; A.agree = false; } }
      else if (k === 'board') { if (A.board !== v) { A.boardWas = A.board; A.board = v; A.cls = ''; var before = subjectsFor(A.boardWas || v); A.subs = A.subs.filter(function(x){ return subjectsFor(v).indexOf(x) >= 0 || (A.boardWas && before.indexOf(x) < 0); }); } }
      else if (k === 'cls') A.cls = v;
      else if (k === 'sub') { var i = A.subs.indexOf(v); if (i >= 0) A.subs.splice(i, 1); else A.subs.push(v); }
      else if (k === 'mins') A.mins = +v;
      draw();
    }; });
    r.querySelectorAll('[data-ex]').forEach(function(t){ t.onchange = function(){ var s = A.subs[+t.dataset.ex]; if (t.value && +t.value.slice(0, 4) <= new Date().getFullYear() + 5) A.exams[s] = t.value; else delete A.exams[s]; draw(); }; });
    r.querySelectorAll('[data-rm]').forEach(function(b){ b.onclick = function(){ var p = b.dataset.rm.split(':'), s = A.subs[+p[0]]; A.topics[s].splice(+p[1], 1); draw(); }; });
    r.querySelectorAll('[data-ta]').forEach(function(t){ t.oninput = function(){ A.topics[A.subs[+t.dataset.ta]] = t.value.split('\n').map(function(x){ return x.trim(); }).filter(Boolean).slice(0, 40); refresh(); }; });
    r.querySelectorAll('[data-perm]').forEach(function(b){ b.onclick = function(){ askPerm(b.dataset.perm); }; });
    r.querySelectorAll('[data-ph]').forEach(function(ph){ ph.onchange = function(){ photo(A.subs[+ph.dataset.ph], [].slice.call(ph.files || [], 0, 4)); }; });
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
  function takeSub(){ var i = $('#svAdd', root), v = i && i.value.trim(); if (!v) return; v.split(',').forEach(function(x){ x = x.trim(); if (!x) return; x = window.sfSubjectName ? sfSubjectName(x) : x.charAt(0).toUpperCase() + x.slice(1); var sug = subjectsFor(A.board).filter(function(y){ return window.sfSameSubject && sfSameSubject(x, y); })[0]; x = sug || x; if (!A.subs.some(function(y){ return y === x || (window.sfSameSubject && sfSameSubject(x, y)); })) A.subs.push(x); }); }
  function addSub(){ var i = $('#svAdd', root); if (!i || !i.value.trim()) return; takeSub(); draw(); var j = $('#svAdd', root); if (j) j.focus(); }
  function shrink(f){
    return new Promise(function(ok, no){
      var r = new FileReader(); r.onerror = no; r.onload = function(){ var im = new Image(); im.onerror = no; im.onload = function(){ var k = Math.min(1, 1700 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .82).split(',')[1]); }; im.src = r.result; }; r.readAsDataURL(f);
    });
  }
  function photo(sub, files){
    if (!files.length || !sub) return;
    A.busy = sub; delete A.msg[sub]; draw();
    Promise.all(files.map(shrink)).then(function(imgs){
      var h = { 'Content-Type': 'application/json' }, t = tok(); if (t) h.Authorization = 'Bearer ' + t;
      return fetch('/api/quizbank', { method: 'POST', headers: h, body: JSON.stringify({ action: 'chapters_photo', subjects: [sub], images: imgs.map(function(d){ return { mimeType: 'image/jpeg', data: d }; }) }) }).then(function(r){ return r.json().then(function(j){ j.__ok = r.ok; return j; }); });
    }).then(function(j){
      A.busy = '';
      if (!j.__ok) { A.msg[sub] = '!' + (j.error || 'Could not read the photo. Try a clearer photo, or type the topics.'); return draw(); }
      if (j.notSyllabus) { A.msg[sub] = '!That doesn’t look like a topic list. Try the syllabus or contents page, or type the topics.'; return draw(); }
      var L = (j.subjects || {})[sub] || [];
      if (!L.length) { var ks = Object.keys(j.subjects || {}); if (ks.length === 1) L = j.subjects[ks[0]] || []; }
      if (L.length) { A.topics[sub] = L.slice(0, 40); A.typing[sub] = false;
        var C = j.chapters || {}, ck = C[sub] ? sub : Object.keys(C)[0]; A.parts = A.parts || {}; A.parts[sub] = Object.assign({}, C[ck] || {});
        var n = 0; Object.keys(A.parts[sub]).forEach(function(k){ n += A.parts[sub][k].length; });
        A.msg[sub] = n ? 'Found ' + L.length + (L.length === 1 ? ' topic' : ' topics') + ' and ' + n + ' chapters. Remove any your school skips.' : 'Remove any topic your school skips.'; }
      else A.msg[sub] = '!No topics found in that photo. Try the contents page, or type them.';
      draw();
    }).catch(function(){ A.busy = ''; A.msg[sub] = '!Could not read the photo. Check your internet, or type the topics.'; draw(); });
  }
  function next(){
    if (A.step === 2) takeSub(); // a subject that was typed but not added with the button still counts
    if (!ok()) return;
    if (A.step === 0 && !A.preview) sendConsent(); // the parent's email goes out straight away
    if (A.step < N - 1) { A.step++; draw(); return; }
    if (A.preview) { dropState(); close(); try { (window.sfNotify || window.toast)('Preview finished. Nothing was saved.'); } catch (e) {} return; }
    save(); dropState(); close();
  }
  var sentC = null;
  function sendConsent(){
    var c = { adult: A.adult, version: '2027-01', childName: A.name.trim().split(' ')[0] }; if (!A.adult) { c.parentName = A.pn.trim(); c.parentEmail = A.pe.trim(); }
    var k = JSON.stringify(c); if (sentC && sentC.k === k) return sentC.c; c.at = Date.now(); sentC = { k: k, c: c };
    try { localStorage.setItem('sf-consent-v1', JSON.stringify(c)); } catch (e) {}
    try { if (window.sfAccount && sfAccount.signedIn && sfAccount.signedIn()) { var h = { 'Content-Type': 'application/json' }, t = tok(); if (t) h.Authorization = 'Bearer ' + t; fetch('/api/account', { method: 'POST', headers: h, credentials: 'include', body: JSON.stringify({ action: 'consent', consent: c }) }).then(function(r){ return r.json(); }).then(function(j){ if (j && j.ok) { try { localStorage.setItem('sf-consent-sent', String(c.at)); } catch (e) {} if (window.sfParent) sfParent.set(j.consent); } }).catch(function(){}); } } catch (e) {}
    return c;
  }
  function save(){
    var d = window.data; if (!d) return;
    var subs = A.subs.slice();
    d.profile = Object.assign({}, d.profile, { name: A.name.trim(), role: 'student', grade: A.cls, syllabus: window.sfCanon ? sfCanon.board(A.board, A.cls) : A.board, board: A.board, curriculum: A.board, subjects: subs, aim: 'grades', goal: A.mins, onboarded: true, sfFix1: 1, sylDone: true, welcomed: true });
    d.exCh = d.exCh || {};
    subs.forEach(function(s){ var L = A.topics[s] || []; if (!L.length) return; var c = d.exCh[s] = d.exCh[s] || { list: [], done: {} }; c.list = L.slice(); c.src = 'survey'; c.done = c.done || {}; var P = (A.parts || {})[s] || {}, keep = {}; L.forEach(function(x){ if ((P[x] || []).length) keep[x] = P[x]; }); c.parts = keep; });
    /* topics without chapters get the usual ones for this board and class */
    setTimeout(function(){ subs.forEach(function(s){ if ((A.topics[s] || []).length && window.sfTopicChapters) sfTopicChapters(s).catch(function(){}); }); }, 1500);
    d.exams = d.exams || [];
    subs.forEach(function(s){ var dt = A.exams[s]; if (!dt) return; if (d.exams.some(function(e){ return e.subject === s && e.date === dt; })) return; d.exams.push({ id: (window.uid ? uid() : 'ex' + Date.now() + Math.random().toString(36).slice(2, 6)), subject: s, date: dt, name: s + ' exam', weak: 3 }); });
    var consent = sendConsent();
    d.profile.consent = { adult: A.adult, version: '2027-01', at: consent.at };
    try { persist(); } catch (e) {}
    try { renderAll(); } catch (e) {}
    try { window.sfTrack && sfTrack('survey_done'); } catch (e) {}
    try { (window.sfNotify || window.toast)('All set, ' + A.name.trim().split(' ')[0] + '! Your study space is ready.'); } catch (e) {}
  }
  window.sfSurvey = { open: open };
  try { if (/[?&]survey=preview/.test(location.search)) { var go = function(){ if (document.body) open({ preview: true }); else setTimeout(go, 50); }; go(); } } catch (e) {}
})();
