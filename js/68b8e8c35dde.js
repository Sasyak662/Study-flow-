/* Reminders that keep students coming back, and the Christmas offer.
   - Phone app: handed to the phone's alarm system with the timetable reminders, so they arrive even when the app is closed.
     They are worked out again every time the app is open, so today's study nudge is dropped once the student has studied.
   - Browser: shown while StudyStarx is open in a tab or installed as an app.
   - Asks once (and again after 3 days if they skipped) to turn notifications on. */
(function(){
  if (window.sfExtraNotifs) return;
  function D(){ try { return data; } catch (e) { return window.data || null; } }
  function L(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function plus(){ try { return !!(window.sfAccount && sfAccount.isPlus && sfAccount.isPlus()); } catch (e) { return false; } }
  function streak(){ try { return +window.sfStreak() || 0; } catch (e) { return 0; } }
  function name(){ try { var n = (D().profile || {}).name || ''; return n ? ' ' + String(n).split(' ')[0] : ''; } catch (e) { return ''; } }
  function dayStart(t){ var x = new Date(t); x.setHours(0, 0, 0, 0); return x.getTime(); }
  function at(dayOffset, h, m){ var x = new Date(dayStart(Date.now())); x.setDate(x.getDate() + dayOffset); x.setHours(h, m || 0, 0, 0); return x.getTime(); }
  function studiedToday(){
    try { var d = D(), t0 = dayStart(Date.now());
      if ((d.events || []).some(function(e){ return e && +e.d >= t0; })) return true;
      if ((d.sessions || []).some(function(s){ return s && (+s.at || +s.d || Date.parse(s.date) || 0) >= t0; })) return true;
    } catch (e) {}
    return false;
  }
  function ymd(t){ var x = new Date(t); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
  function goal(){ try { return Math.max(5, +(D().profile || {}).goal || 45); } catch (e) { return 45; } }
  function minsToday(){ try { var td = ymd(Date.now()); return (D().sessions || []).reduce(function(n, s){ return n + (s && s.date === td ? (+s.minutes || 0) : 0); }, 0); } catch (e) { return 0; } }
  function exams(){ try { var t0 = dayStart(Date.now()); return (D().exams || []).map(function(e){ var p = String(e.date || '').split('-'); var t = new Date(+p[0], +p[1] - 1, +p[2]).getTime(); return { s: e.subject || 'your', t: t, days: Math.round((t - t0) / 864e5) }; }).filter(function(e){ return e.days >= 0 && e.days <= 60; }).sort(function(a, b){ return a.t - b.t; }); } catch (e) { return []; } }
  function sale(){ var s = window.sfSale; return s && s.sale && Date.now() < s.sale.endsAt ? s : null; }
  function rs(n){ return '₹' + Math.round(n).toLocaleString('en-IN'); }

  var LINES = [
    ['📚 5 minutes is enough', 'A quick quiz now keeps your brain sharp. Tap to start.'],
    ['🧠 Your flashcards are waiting', 'Review the cards due today before you forget them.'],
    ['🎯 Daily quiz is ready', 'Win coins in StudyQuest with today’s questions.'],
    ['⚡ Quick win?', 'Answer 5 questions and grow your StudyQuest island.'],
    ['📈 Small steps, big marks', 'One short session today makes the exam easier.'],
    ['🏆 Climb the weekly league', 'Every right answer moves you up. Tap to play.'],
    ['✍️ Practise one exam answer', 'Mark my answer shows how to win the missing marks.']
  ];

  window.sfExtraNotifs = function(){
    var out = [], now = Date.now(), st = streak(), done = studiedToday(), nm = name();
    for (var k = 0; k < 7; k++) {
      var day = new Date(at(k, 12)).getDate(), ln = LINES[(day + k) % LINES.length];
      var t2 = at(k, 21, 15);
      if (t2 > now && !(k === 0 && done)) out.push({ id: 'ns' + day, at: t2,
        title: st > 0 ? (k ? '🔥 Keep your streak going' + (nm ? ',' + nm : '') : '🔥 Don’t lose your ' + st + '-day streak' + (nm ? ',' + nm : '')) : '🔥 Start a streak today',
        body: st > 0 ? 'Study for 2 minutes before midnight to keep it going.' : 'Study for 2 minutes today and your streak begins.' });
    }
    /* daily goal from the survey: morning plan, and a push in the evening if it isn't done yet */
    var G = goal(), mt = minsToday();
    for (var g = 0; g < 7; g++) {
      var dg = new Date(at(g, 12)).getDate(), tm = at(g, 7, 30), te = at(g, 18, 30), lg = LINES[(dg + g) % LINES.length];
      if (tm > now) out.push({ id: 'gm' + dg, at: tm, title: '☀️ Today’s goal: ' + G + ' minutes', body: 'Plan your ' + G + ' minutes now — one focus session after school is enough.' });
      if (te > now && !(g === 0 && mt >= G)) out.push({ id: 'ge' + dg, at: te,
        title: g === 0 && mt > 0 ? '⏱️ ' + (G - mt) + ' minutes left for today’s goal' : '⏱️ Finish your ' + G + ' minutes today',
        body: g === 0 && mt > 0 ? 'You’ve done ' + mt + ' of ' + G + ' minutes. Start a Focus session to finish.' : lg[1] });
    }
    /* exams: countdown reminders with what to revise */
    exams().slice(0, 4).forEach(function(e, i){
      [14, 7, 3, 1, 0].forEach(function(b){
        var dd = e.days - b; if (dd < 0) return;
        var t = at(dd, b === 0 ? 7 : 17, b === 0 ? 0 : 45 + i); if (t <= now) return;
        var title = b === 0 ? '🍀 ' + e.s + ' exam today — you’ve got this!' : b === 1 ? '📅 ' + e.s + ' exam tomorrow' : '📅 ' + e.s + ' exam in ' + b + ' days';
        var body = b === 0 ? 'Quick 10-minute warm-up quiz before you go?' : b === 1 ? 'Do a last revision quiz on your weak topics tonight.' : b <= 3 ? 'Revise your weak chapters now — take a practice paper today.' : 'Make a revision plan: one chapter a day keeps you on track.';
        out.push({ id: 'ex' + i + 'b' + b, at: t, title: title, body: body });
      });
    });
    /* comeback: two days after the last time the app was open */
    out.push({ id: 'cb' + new Date(at(2, 12)).getDate(), at: at(2, 17, 0), title: '👋 We miss you' + (nm ? nm : '') + '!', body: 'Your study plan and today’s quiz are ready. Come back for a quick win.' });
    out.push({ id: 'cc' + new Date(at(4, 12)).getDate(), at: at(4, 17, 30), title: '🏝️ Your StudyQuest island needs you', body: 'Your shops are full of coins. Answer a few questions to collect them.' });
    /* Christmas offer for students without Plus */
    var s = sale();
    if (s && !plus()) {
      var end = s.sale.endsAt, p = (s.sale.best || s.prices).monthly, r = s.regular.monthly, a = s.sale.after.monthly;
      [[-1, 10, 0, '🎄 Christmas offer: Plus from ' + rs(p) + ' a month', 'Play Find the Star to unlock your price. More AI help every day for every subject. Ends on Christmas night.'],
       [0, 10, 0, '🎅 Last day: Plus from ' + rs(p) + ' a month', 'The Christmas offer ends at midnight. After that it’s ' + rs(a) + '.'],
       [0, 20, 30, '⏰ 3 hours left on the Christmas offer', 'Get Plus from ' + rs(p) + ' a month before it goes up to ' + rs(a) + '.']
      ].forEach(function(o, i){
        var x = new Date(end); x.setDate(x.getDate() + o[0]); x.setHours(o[1], o[2], 0, 0); var t = x.getTime();
        if (t > now && t < end) out.push({ id: 'xm' + i, at: t, title: o[3], body: o[4] });
      });
      var xa = +L('sf-xmas-now') || 0; if (!xa && now < end) { xa = Math.min(end - 60e3, now + 90 * 60e3); L('sf-xmas-now', String(xa)); } if (xa > now) { out.push({ id: 'xmn', at: xa, title: '🎄 Christmas offer is on: Plus from ' + rs(p) + ' a month', body: 'Play Find the Star for your price. It ends on Christmas night, then goes up to ' + rs(a) + '.' }); }
    }
    return out.sort(function(a, b){ return a.at - b.at; });
  };

  /* ---------- browser: show them while the app is open ---------- */
  function native(){ return !!(window.SFNative && typeof SFNative.scheduleReminders === 'function'); }
  function webShow(n){
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      var opt = { body: n.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: n.id };
      if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(function(r){ r.showNotification(n.title, opt); }).catch(function(){ new Notification(n.title, opt); });
      else new Notification(n.title, opt);
    } catch (e) {}
  }
  var fired = {}; try { fired = JSON.parse(L('sf-nudge-fired') || '{}'); } catch (e) {}
  function tick(){
    if (native()) return;
    var now = Date.now(), list = window.sfExtraNotifs();
    list.forEach(function(n){ if (n.at <= now && now - n.at < 5 * 60e3 && !fired[n.id + '@' + n.at]) { fired[n.id + '@' + n.at] = now; webShow(n); } });
    Object.keys(fired).forEach(function(k){ if (now - fired[k] > 8 * 864e5) delete fired[k]; });
    L('sf-nudge-fired', JSON.stringify(fired));
  }
  setInterval(tick, 30e3);

  /* ---------- ask to turn notifications on ---------- */
  function enabled(){
    try { if (native()) return !SFNative.notifyOn || SFNative.notifyOn(); } catch (e) {}
    return !('Notification' in window) || Notification.permission === 'granted';
  }
  function blocked(){ return !native() && 'Notification' in window && Notification.permission === 'denied'; }
  function flReady(){ try { if (!native() || !SFNative.permState) return true; var p = JSON.parse(SFNative.permState() || '{}'); return p.ready !== false && !!(p.usage && p.overlay); } catch (e) { return true; } }
  function ask(){
    if (document.getElementById('sfNudgeAsk') || blocked()) return;
    var needN = !enabled(), needF = !flReady();
    if (!needN && !needF) return;
    if (+L('sf-nudge-ask') > Date.now()) return;
    var pg = document.querySelector('.page.active'); if (!pg || pg.id !== 'page-dashboard') return;
    if (document.querySelector('#sfOb2,#sfWelF,#sfSyl,.lg-ov,#st2Ov,#sfSplash')) return;
    var s = sale(), e = document.createElement('div'); e.id = 'sfNudgeAsk'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Turn on reminders');
    if (native()) {
      e.classList.add('two');
      e.innerHTML = '<div class="hd"><b>Set up StudyStarx on this phone</b><button type="button" class="n" aria-label="Not now">✕</button></div>' +
        '<div class="row' + (needN ? '' : ' ok') + '"><span class="i">🔔</span><div class="t"><b>Reminders</b><span>Keep your streak and hit your daily goal' + (s && !plus() ? ', plus offer alerts' : '') + '.</span></div>' + (needN ? '<button type="button" class="y" data-a="n">Turn on</button>' : '<em>✓ On</em>') + '</div>' +
        '<div class="row' + (needF ? '' : ' ok') + '"><span class="i">🔒</span><div class="t"><b>Focus Lock</b><span>Allow it to pause distracting apps while you study.</span></div>' + (needF ? '<button type="button" class="y" data-a="f">Allow</button>' : '<em>✓ Ready</em>') + '</div>';
    } else
    e.innerHTML = '<div class="i">🔔</div><div class="t"><b>Turn on reminders</b><span>We’ll remind you to keep your streak' + (s && !plus() ? ' and tell you before the Christmas offer ends' : '') + '.</span></div><button type="button" class="y">Turn on</button><button type="button" class="n" aria-label="Not now">✕</button>';
    document.body.appendChild(e); requestAnimationFrame(function(){ e.classList.add('on'); });
    function close(days){ L('sf-nudge-ask', String(Date.now() + days * 864e5)); e.classList.remove('on'); setTimeout(function(){ e.remove(); }, 400); }
    if (native()) {
      e.addEventListener('click', function(ev){
        var b = ev.target.closest('[data-a]'); if (!b) return;
        if (b.dataset.a === 'n') { try { SFNative.askNotify(); } catch (x) {} var r = b.closest('.row'); r.classList.add('ok'); b.outerHTML = '<em>✓ On</em>'; }
        if (b.dataset.a === 'f') { close(1); try { go('focuslock'); } catch (x) {} }
        if (!e.querySelector('[data-a]')) setTimeout(function(){ close(30); }, 900);
      });
      e.querySelector('.n').onclick = function(){ close(3); };
      return;
    }
    e.querySelector('.y').onclick = function(){
      try { if (native() && SFNative.askNotify) SFNative.askNotify(); else if ('Notification' in window) Notification.requestPermission().then(function(r){ if (r === 'granted') webShow({ id: 'hello', title: '🔔 Reminders are on', body: 'We’ll nudge you at study time and keep your streak safe.' }); }); } catch (x) {}
      close(3);
    };
    e.querySelector('.n').onclick = function(){ close(3); };
  }
  var css = document.createElement('style');
  css.textContent = '#sfNudgeAsk{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147480000;transform:translate(-50%,140%);width:min(460px,calc(100% - 24px));display:flex;align-items:center;gap:12px;padding:14px 14px 14px 16px;border-radius:20px;background:#0f1f4d;color:#fff;box-shadow:0 18px 40px rgba(0,10,40,.35);transition:transform .45s cubic-bezier(.2,1.2,.3,1);font-family:Inter,system-ui,sans-serif}' +
    '#sfNudgeAsk.on{transform:translate(-50%,0)}#sfNudgeAsk .i{font-size:26px;animation:sfRing 1.6s ease-in-out infinite}#sfNudgeAsk .t{flex:1;display:flex;flex-direction:column;gap:2px;font-size:13.5px;line-height:1.35}#sfNudgeAsk .t b{font-size:15px}' +
    '#sfNudgeAsk .y{border:0;border-radius:12px;padding:10px 14px;font:700 14px Inter,sans-serif;background:#ffc21a;color:#2a1c00;cursor:pointer}#sfNudgeAsk .n{border:0;background:transparent;color:#fff;opacity:.7;font-size:18px;cursor:pointer;padding:6px}' +
    '#sfNudgeAsk.two{flex-direction:column;align-items:stretch;gap:10px;padding:14px 16px}#sfNudgeAsk .hd{display:flex;align-items:center;justify-content:space-between;font-size:15px}#sfNudgeAsk .row{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.08)}#sfNudgeAsk .row .i{font-size:22px}#sfNudgeAsk .row.ok{opacity:.75}#sfNudgeAsk .row em{font-style:normal;font:700 13px Inter,sans-serif;color:#7ee2a8;white-space:nowrap}' +
    'html:not(.lap) #sfNudgeAsk{bottom:calc(92px + env(safe-area-inset-bottom))}' +
    '@keyframes sfRing{0%,60%,100%{transform:rotate(0)}10%,30%{transform:rotate(-14deg)}20%,40%{transform:rotate(14deg)}}@media (prefers-reduced-motion:reduce){#sfNudgeAsk{transition:none}#sfNudgeAsk .i{animation:none}}';
  document.head.appendChild(css);
  setTimeout(function(){ setInterval(ask, 5000); }, 25000);

  /* ---------- the "Try Plus" button shows the Christmas price ---------- */
  function chip(){
    var s = sale(); if (!s || plus()) return;
    document.querySelectorAll('button').forEach(function(b){
      if (b.dataset.sfx) return;
      if (/^\s*✨\s*Try Plus\s*$/.test(b.textContent)) { b.dataset.sfx = b.textContent; var bp = (s.sale.best || s.prices).monthly; b.textContent = '🎄 Plus from ' + rs(bp); b.title = 'Christmas offer: Plus from ' + rs(bp) + ' a month'; }
    });
  }
  setInterval(chip, 3000);
  function loadSale(){ if (window.sfSaleInfo) window.sfSaleInfo().catch(function(){}); else fetch('/api/plus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"action":"sale"}' }).then(function(r){ return r.json(); }).then(function(j){ if (j && j.prices) window.sfSale = j; }).catch(function(){}); }
  setTimeout(loadSale, 4000); setInterval(loadSale, 30 * 60e3);
})();
