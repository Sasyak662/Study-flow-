/* Reminders that keep students coming back, and tell them when an offer starts or is about to end.
   - Phone app: handed to the phone's alarm system with the timetable reminders, so they arrive even when the app is closed.
     They are worked out again every time the app is open, so today's study nudge is dropped once the student has studied.
   - Browser: sent by the server (/api/push), so they arrive when StudyStarx is closed. The app sends its list again when it changes.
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

  window.sfExtraNotifs = function(from){
    var out = [], now = from || Date.now(), st = streak(), done = studiedToday(), nm = name();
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
    [9, 16, 30].forEach(function(d, i){ out.push({ id: 'cd' + d, at: at(d, 17, 15), title: ['📚 Ready for a fresh start?', '🎯 One quiz, five questions', '👋 Your notes and decks are still here'][i], body: ['Open StudyStarx and do 5 minutes today. Your plan is still here.', 'That is all it takes to get going again.', 'Pick up where you stopped whenever you like.'][i], go: 'dashboard' }); });
    if (testAt > now) out.push({ id: 'tst' + testAt, at: testAt, title: '🔔 Reminders work!', body: 'This arrived while StudyStarx was closed. You’re all set.' });
    /* offers, for students without Plus: the real price for this student, when it ends and what it changes to */
    if (!plus()) offers(now).forEach(function(n){ out.push(n); });
    out.forEach(function(n){ if (!n.go) n.go = /^(xm|of)/.test(n.id) ? 'premium' : /^ex/.test(n.id) ? 'quiz' : 'dashboard'; });
    return out.sort(function(a, b){ return a.at - b.at; });
  };
  var testAt = 0, mine = null;
  function when(t){ var x = new Date(t), h = x.getHours(), m = x.getMinutes(); return x.getDate() + ' ' + ['January','February','March','April','May','June','July','August','September','October','November','December'][x.getMonth()] + ', ' + (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); }
  /* never at night: anything between 9:30 pm and 8 am moves back to 8:30 pm the evening before */
  function polite(t){ var x = new Date(t), h = x.getHours() + x.getMinutes() / 60; if (h >= 8 && h <= 21.5) return t; if (h < 8) x.setDate(x.getDate() - 1); x.setHours(20, 30, 0, 0); return x.getTime(); }
  function offers(now){
    var out = [], I = mine && signed() ? mine : window.sfSale, seen = {};
    if (!I) return out;
    var P = I.prices, G = I.regular, S = I.sale && now < I.sale.endsAt ? I.sale : null, w = mine && signed() && mine.offer && mine.offer.active ? mine.offer : null, f = mine && signed() && mine.focus && mine.focus.active ? mine.focus : null, c = I.coming;
    function add(id, t, title, body, end){ if (t > now && (!end || t < end)) out.push({ id: 'of' + id, at: t, title: title, body: body, go: 'premium' }); }
    function all(p){ return 'Monthly ' + rs(p.monthly) + ', 3 months ' + rs(p.quarterly) + ', yearly ' + rs(p.annual) + '.'; }
    function ending(id, icon, name, p, end, after){
      var d = polite(end - 24 * 36e5), l = polite(end - 3 * 36e5), was = 'Then it goes back up to ' + rs(after) + '.';
      if (after <= p.monthly) return;
      if (l - d > 6 * 36e5) add(id + 'd', d, icon + ' ' + name + ' ends soon', 'Plus is ' + rs(p.monthly) + ' a month until ' + when(end) + '. ' + was, end);
      add(id + 'l', l, '⏰ Last hours: Plus for ' + rs(p.monthly) + ' a month', name + ' ends ' + when(end) + '. ' + all(p) + ' ' + was, end);
    }
    if (S && S.auto) ending('e', S.icon, S.name, P, S.endsAt, S.after.monthly);
    else if (S && !w) { /* won in the game */
      var e = S.endsAt, l = polite(e - 3 * 36e5), d = new Date(e); d.setHours(10, 0, 0, 0);
      add('xd', d.getTime(), S.icon + ' Last day: Plus from ' + rs(S.best.monthly) + ' a month', 'Play Find the Star to get your ' + S.name + ' price. It ends ' + when(e) + ', then Plus is ' + rs(S.after.monthly) + '.', e);
      add('xl', l, '⏰ Last hours of the ' + S.name, 'Play Find the Star for Plus from ' + rs(S.best.monthly) + ' a month. After ' + when(e) + ' it is ' + rs(S.after.monthly) + '.', e);
    }
    if (w && !(S && S.auto && S.best.monthly <= I.tiers[w.pct].monthly)) ending('w', S ? S.icon : '⭐', S ? 'Your ' + S.name : 'Your welcome offer', I.tiers[w.pct], w.endsAt, S && !S.auto ? S.after.monthly : S ? P.monthly : G.monthly);
    if (f) add('f', polite(f.endsAt - 3 * 36e5), '⏰ Your ' + rs(f.price) + ' month ends soon', 'Your Focus Lock reward: one month of Plus for ' + rs(f.price) + ' instead of ' + rs(f.regular) + '. It ends ' + when(f.endsAt) + '.', f.endsAt);
    if (c && c.startsAt > now) {
      var a = new Date(c.startsAt); a.setHours(10, 0, 0, 0);
      add('s', a.getTime(), c.icon + ' ' + c.name + ' is on: Plus ' + rs(c.prices.monthly) + ' a month', 'Normally ' + rs(c.regular.monthly) + '. ' + all(c.prices) + ' Ends ' + when(c.endsAt) + '.', c.endsAt);
      ending('c', c.icon, c.name, c.prices, c.endsAt, c.regular.monthly);
    }
    return out;
  }
  function signed(){ try { return !!(window.sfAccount && sfAccount.signedIn() && L('sf-session')); } catch (e) { return false; } }
  /* planned study sessions from the Smart Timetable, when their reminders are on */
  function sessions(){
    try {
      var tt = D().timetable, r = tt && tt.set && tt.set.remind; if (!r || !r.on) return [];
      var now = Date.now();
      return (tt.plan || []).filter(function(x){ return x && x.date && x.start && !x.done && x.kind !== 'break'; }).map(function(x){
        var d = String(x.date).split('-'), h = String(x.start).split(':');
        return { id: 'tt' + String(x.id).slice(0, 30), at: new Date(+d[0], d[1] - 1, +d[2], +h[0], +h[1]).getTime() - (+r.lead || 0) * 6e4, title: '⏰ Time for: ' + x.title, body: (x.subject ? x.subject + ' · ' : '') + x.start + '–' + x.end, go: 'timetable' };
      }).filter(function(x){ return x.at > now; }).sort(function(a, b){ return a.at - b.at; }).slice(0, 20);
    } catch (e) { return []; }
  }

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
  function post(b){ return fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok) throw j; return j; }); }); }
  function canPush(){ return !native() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function b64(k){ var p = k.replace(/-/g, '+').replace(/_/g, '/'), t = atob(p + '==='.slice((p.length + 3) % 4)); return Uint8Array.from(t, function(c){ return c.charCodeAt(0); }); }
  var sub = null, subBusy = null, sent = '', sentAt = 0;
  /* joins this browser to the server's reminders (only after the student allowed notifications) */
  function subscribe(){
    if (!canPush() || Notification.permission !== 'granted') return Promise.resolve(null);
    if (sub) return Promise.resolve(sub);
    if (subBusy) return subBusy;
    return subBusy = navigator.serviceWorker.ready.then(function(reg){
      return post({ action: 'key' }).then(function(k){
        var key = b64(k.key);
        return reg.pushManager.getSubscription().then(function(old){
          var same = old && old.options && old.options.applicationServerKey && String(new Uint8Array(old.options.applicationServerKey)) === String(key);
          if (same) return old;
          return (old ? old.unsubscribe().catch(function(){}) : Promise.resolve()).then(function(){ return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); });
        });
      });
    }).then(function(x){ sub = x; subBusy = null; return x; }, function(e){ subBusy = null; throw e; });
  }
  /* gives the server the newest list of reminders */
  function sync(force){
    if (!canPush() || Notification.permission !== 'granted' || !D()) return Promise.resolve(false);
    return subscribe().then(function(x){
      if (!x) return false;
      var items = window.sfExtraNotifs().concat(sessions()).map(function(n){ return { id: n.id, at: n.at, title: n.title, body: n.body, go: n.go }; });
      var key = JSON.stringify(items.map(function(n){ return n.id + n.title + n.body + (/^(xmn|tst)/.test(n.id) ? '' : n.at); }));
      if (!force && (key === sent || Date.now() - sentAt < 60e3)) return true;
      sentAt = Date.now();
      return post({ action: 'save', sub: x.toJSON(), items: items }).then(function(){ sent = key; return true; });
    });
  }
  function tick(){
    if (native()) return;
    var now = Date.now(), due = window.sfExtraNotifs(now - 5 * 60e3).filter(function(n){ return n.at <= now && !fired[n.id + '@' + n.at]; });
    due.forEach(function(n){ fired[n.id + '@' + n.at] = now; });
    if (due.length) {
      var one = due[due.length - 1];
      if (sub && sent) { post({ action: 'run' }).then(function(j){ if (j.busy) webShow(one); }, function(){ webShow(one); }); sentAt = Date.now(); }
      else webShow(one);
    }
    Object.keys(fired).forEach(function(k){ if (now - fired[k] > 8 * 864e5) delete fired[k]; });
    L('sf-nudge-fired', JSON.stringify(fired));
    sync().then(function(ok){ if (ok) joinErr = false; }).catch(function(){ joinErr = true; });
  }
  setInterval(tick, 30e3); setTimeout(tick, 9000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function(e){ if (e.data && e.data.type === 'sf-go') try { go(e.data.go); } catch (x) {} });

  /* ---------- ask to turn notifications on ---------- */
  function enabled(){
    try { if (native()) return !SFNative.notifyOn || SFNative.notifyOn(); } catch (e) {}
    return !('Notification' in window) || Notification.permission === 'granted';
  }
  function blocked(){ return !native() && 'Notification' in window && Notification.permission === 'denied'; }
  function perms(){ try { return JSON.parse(SFNative.permState() || '{}'); } catch (e) { return {}; } }
  function batteryBad(){ return native() && perms().battery === false && typeof SFNative.openPerm === 'function'; }
  function flReady(){ try { if (!native() || !SFNative.permState) return true; var p = JSON.parse(SFNative.permState() || '{}'); return p.ready !== false && !!(p.usage && p.overlay); } catch (e) { return true; } }
  /* One card that always shows what is really wrong, and stays until it is fixed (✕ hides it until tomorrow):
     off, blocked, allowed but not connected to the server, or a test that did not pop up. */
  var joinErr = false, step = '', mac = /Mac/.test(navigator.platform || '');
  function appWin(){ try { return matchMedia('(display-mode: standalone),(display-mode: window-controls-overlay),(display-mode: minimal-ui)').matches; } catch (e) { return false; } }
  function stateNow(){
    if (native()) return !enabled() ? 'noff' : batteryBad() ? 'nbat' : !flReady() ? 'nlock' : '';
    if (step) return step;
    if (blocked()) return 'blocked';
    if (!('Notification' in window)) return '';
    if (Notification.permission !== 'granted') return 'off';
    return joinErr && canPush() ? 'join' : '';
  }
  function view(k){
    var s = sale(), of = s && !plus() ? ', plus when an offer is about to end' : '';
    if (k === 'off') return ['🔔', 'Reminders are off', 'Turn them on, then press Allow. You get your daily goal, streak and exam reminders' + of + '.', [['on', 'Turn on']]];
    if (k === 'blocked') return ['🔕', 'Reminders are blocked', appWin() ? 'Click ⋮ at the top right of this window → App info → Notifications → Allow. Then close StudyStarx and open it again.' : 'Click the icon to the left of the web address → Site settings → Notifications → Allow. Then reload this page.', []];
    if (k === 'join') return ['⚠️', 'Reminders are not connected yet', 'They are allowed, but this ' + (mac ? 'Mac' : 'computer') + ' could not join. Check your internet and try again.', [['on', 'Try again']]];
    if (k === 'busy') return ['⏳', 'Sending a test…', 'It pops up at the ' + (mac ? 'top right' : 'corner') + ' of your screen.', []];
    if (k === 'check') return ['👀', 'Did a test reminder just pop up?', 'Look at the ' + (mac ? 'top right' : 'corner') + ' of your screen.', [['yes', 'Yes'], ['no', 'No']]];
    if (k === 'fix') return ['🛠️', mac ? 'Your Mac is hiding them' : 'Your computer is hiding them', mac ? 'Open System Settings → Notifications → ' + (appWin() ? '“StudyStarx”' : 'your browser') + ' → turn on Allow notifications. Turn off Do Not Disturb too. Then test again.' : 'Open Settings → System → Notifications, turn them on for ' + (appWin() ? 'StudyStarx' : 'your browser') + ', then test again.', [['test', 'Test again']]];
    if (k === 'done') return ['✅', 'Reminders are on', 'They arrive even when StudyStarx is closed.', []];
    return null;
  }
  function hush(days){ L('sf-nudge-ask2', String(Date.now() + days * 864e5)); }
  function shut(e){ e = e || document.getElementById('sfNudgeAsk'); if (!e) return; e.classList.remove('on'); setTimeout(function(){ e.remove(); }, 400); }
  function test2(){
    step = 'busy'; paint();
    return subscribe().then(function(x){ if (!x) throw 0; return post({ action: 'test', sub: x.toJSON() }); }).then(function(){ joinErr = false; step = 'busy'; setTimeout(function(){ step = 'check'; paint(); }, 2500); return sync(true); }).catch(function(j){ if (j && j.gone) sub = null; step = ''; joinErr = true; paint(); });
  }
  function act(a){
    if (native()) {
      try { if (a === 'n') SFNative.askNotify(); if (a === 'b') SFNative.openPerm('battery'); if (a === 't') test(); } catch (x) {}
      if (a === 'f') { hush(1); shut(); try { go('focuslock'); } catch (x) {} }
      if (a === 't') { hush(30); shut(); try { toast('Close StudyStarx now. A test reminder comes in 1 minute.'); } catch (x) {} }
      return;
    }
    if (a === 'on') { if (Notification.permission === 'granted') return test2(); return Notification.requestPermission().then(function(r){ if (r === 'granted') return test2(); step = ''; paint(); }); }
    if (a === 'test') return test2();
    if (a === 'no') { step = 'fix'; return paint(); }
    if (a === 'yes') { step = 'done'; paint(); setTimeout(function(){ step = ''; hush(0); shut(); }, 2200); }
  }
  function paint(){
    var e = document.getElementById('sfNudgeAsk'), k = stateNow(), h;
    if (!k) { if (e && !e.dataset.keep) shut(e); return; }
    if (k.charAt(0) === 'n') {
      var row = function(ok, i, t, d, a, l){ return '<div class="row' + (ok ? ' ok' : '') + '"><span class="i">' + i + '</span><div class="t"><b>' + t + '</b><span>' + d + '</span></div>' + (ok ? '<em>✓ On</em>' : '<button type="button" class="y" data-a="' + a + '">' + l + '</button>') + '</div>'; };
      var on = enabled(), bat = !batteryBad(), s = sale();
      h = '<div class="hd"><b>Set up StudyStarx on this phone</b><button type="button" class="n" data-a="x" aria-label="Not now">✕</button></div>' +
        row(on, '🔔', 'Reminders', 'Your daily goal, streak and exams' + (s && !plus() ? ', plus offers' : '') + '.', 'n', 'Turn on') +
        row(bat, '🔋', 'Arrive on time', 'Your battery saver stops reminders. Let StudyStarx run in the background.', 'b', 'Allow') +
        (on && bat ? '<div class="row"><span class="i">🧪</span><div class="t"><b>Check it works</b><span>Get a test reminder in 1 minute.</span></div><button type="button" class="y" data-a="t">Test</button></div>' : '') +
        row(flReady(), '🔒', 'Focus Lock', 'Allow it to pause distracting apps while you study.', 'f', 'Allow');
    } else { var v = view(k); h = '<div class="i">' + v[0] + '</div><div class="t"><b>' + v[1] + '</b><span>' + v[2] + '</span></div>' + v[3].map(function(b){ return '<button type="button" class="y' + (b[0] === 'no' ? ' g' : '') + '" data-a="' + b[0] + '">' + b[1] + '</button>'; }).join('') + '<button type="button" class="n" data-a="x" aria-label="Not now">✕</button>'; }
    if (!e) {
      e = document.createElement('div'); e.id = 'sfNudgeAsk'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Study reminders'); if (native()) e.classList.add('two');
      e.addEventListener('click', function(ev){ var b = ev.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'x') { step = ''; hush(1); shut(e); } else act(b.dataset.a); });
      document.body.appendChild(e); requestAnimationFrame(function(){ requestAnimationFrame(function(){ e.classList.add('on'); }); });
    }
    if (e._h !== h) { e._h = h; e.innerHTML = h; }
  }
  function ask(){
    var up = document.getElementById('sfNudgeAsk');
    if (up && native() && !document.querySelector('#page-dashboard.active')) return shut(up);
    if (up || step) return paint();
    if (!stateNow() || +L('sf-nudge-ask2') > Date.now()) return;
    var pg = document.querySelector('.page.active'); if (!pg || !(native() ? /^page-dashboard$/ : /^page-(dashboard|exams|mark|progress|timetable)$/).test(pg.id)) return;
    if (document.querySelector('#sfOb2,#sfWelF,#sfSyl,.lg-ov,#st2Ov,#sfSplash')) return;
    paint();
  }
  var css = document.createElement('style');
  css.textContent = '#sfRemCard p{margin:0}#sfRemCard .rb{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}#sfRemCard .rn{margin-top:12px;font-weight:600}#sfRemCard .rx{margin-top:12px}' + '#sfNudgeAsk{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147480000;transform:translate(-50%,140%);width:min(560px,calc(100% - 24px));display:flex;align-items:center;gap:12px;padding:14px 14px 14px 16px;border-radius:20px;background:#0f1f4d;color:#fff;box-shadow:0 18px 40px rgba(0,10,40,.35);transition:transform .45s cubic-bezier(.2,1.2,.3,1);font-family:Inter,system-ui,sans-serif}' +
    '#sfNudgeAsk.on{transform:translate(-50%,0)}#sfNudgeAsk .i{font-size:26px;animation:sfRing 1.6s ease-in-out infinite}#sfNudgeAsk .t{flex:1;display:flex;flex-direction:column;gap:2px;font-size:13.5px;line-height:1.35}#sfNudgeAsk .t b{font-size:15px}' +
    '#sfNudgeAsk .y{border:0;border-radius:12px;padding:10px 14px;font:700 14px Inter,sans-serif;background:#ffc21a;color:#2a1c00;cursor:pointer}#sfNudgeAsk .y.g{background:rgba(255,255,255,.16);color:#fff}#sfNudgeAsk .n{border:0;background:transparent;color:#fff;opacity:.7;font-size:18px;cursor:pointer;padding:6px}' +
    '#sfNudgeAsk.two{flex-direction:column;align-items:stretch;gap:10px;padding:14px 16px}#sfNudgeAsk .hd{display:flex;align-items:center;justify-content:space-between;font-size:15px}#sfNudgeAsk .row{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.08)}#sfNudgeAsk .row .i{font-size:22px}#sfNudgeAsk .row.ok{opacity:.75}#sfNudgeAsk .row em{font-style:normal;font:700 13px Inter,sans-serif;color:#7ee2a8;white-space:nowrap}' +
    'html:not(.lap) #sfNudgeAsk{bottom:calc(92px + env(safe-area-inset-bottom))}' +
    '@keyframes sfRing{0%,60%,100%{transform:rotate(0)}10%,30%{transform:rotate(-14deg)}20%,40%{transform:rotate(14deg)}}@media (prefers-reduced-motion:reduce){#sfNudgeAsk{transition:none}#sfNudgeAsk .i{animation:none}}';
  document.head.appendChild(css);
  setTimeout(function(){ ask(); setInterval(ask, 1500); }, 9000);

  function turnOn(){
    return Notification.requestPermission().then(function(r){
      if (r !== 'granted') return card();
      return sync(true).then(function(ok){ if (!ok) webShow({ id: 'hello', title: '🔔 Reminders are on', body: 'We’ll nudge you at study time while StudyStarx is open.' }); else return test(); }).catch(function(){ note = 'Reminders are allowed, but we could not reach the server. We will try again by ourselves.'; }).then(function(){ card(); });
    });
  }
  function test(){
    note = 'Sending…'; card();
    if (native()) { testAt = Date.now() + 60e3; try { StudyFlowReminders.sync(); } catch (e) {} note = 'Close StudyStarx now and lock your phone. A test reminder comes in 1 minute.'; card(); return Promise.resolve(); }
    return subscribe().then(function(x){ if (!x) throw 0; return post({ action: 'test', sub: x.toJSON() }); }).then(function(){ note = 'Sent! ' + (/Mac/.test(navigator.platform) ? 'Nothing popped up? On your Mac open System Settings → Notifications, choose your browser and turn on Allow notifications.' : 'Nothing popped up? Check that notifications are on for your browser in your computer’s settings.'); }).catch(function(j){ if (j && j.gone) sub = null; note = (j && j.error) || 'The test could not be sent. Check your internet and try again.'; }).then(card);
  }
  /* ---------- Settings: study reminders ---------- */
  var note = '', cardH = '';
  function card(){
    var pg = document.getElementById('page-settings'); if (!pg) return;
    var c = document.getElementById('sfRemCard'), n = native(), on = enabled(), st, btn = '', ex = '';
    if (n) {
      st = !on ? 'Off. Turn them on to get your daily goal, streak and exam reminders.' : batteryBad() ? 'On, but your phone’s battery saver may stop them.' : 'On. They arrive even when the app is closed.';
      btn = (on ? '<button type="button" class="btn sm" data-r="test">Send a test</button>' : '<button type="button" class="btn sm" data-r="on">Turn on</button>') + (batteryBad() ? '<button type="button" class="btn sm" data-r="bat">Fix battery saver</button>' : '') + (SFNative.openAutostart ? '<button type="button" class="btn alt sm" data-r="auto">Allow auto-start</button>' : '');
      ex = 'Still nothing? On OnePlus, Oppo, Realme, Xiaomi and Vivo phones, hold the StudyStarx icon → App info → Battery → allow background activity and auto-launch.';
    } else if (!('Notification' in window)) { st = 'This browser cannot show reminders. Try Chrome, Edge or Safari.'; }
    else if (Notification.permission === 'denied') { st = 'Blocked in this browser.'; ex = 'To allow them: click the icon to the left of the web address → Site settings → Notifications → Allow. Then reload this page.'; }
    else if (Notification.permission !== 'granted') { st = 'Off. Turn them on to get your daily goal, streak and exam reminders.'; btn = '<button type="button" class="btn sm" data-r="on">Turn on</button>'; }
    else { st = canPush() ? 'On. They arrive even when StudyStarx is closed, as long as your browser is running.' : 'On while StudyStarx is open.'; btn = canPush() ? '<button type="button" class="btn sm" data-r="test">Send a test</button>' : ''; }
    var h = '<p class="rs">' + st + '</p>' + (btn ? '<div class="rb">' + btn + '</div>' : '') + (note ? '<p class="rn" role="status">' + note + '</p>' : '') + (ex ? '<p class="tiny muted rx">' + ex + '</p>' : '');
    var S = document.getElementById('sxSet'); if (!c && !S) return; /* Settings builds its list of sections first */
    if (!c) { c = document.createElement('div'); c.id = 'sfRemCard'; c.className = 'card sx-card'; cardH = '';
      var sec = document.createElement('details'); sec.className = 'sx-sec'; sec.id = 'sfRemSec';
      sec.innerHTML = '<summary><span class="sx-ic">🔔</span><span class="sx-tt"><b>Study reminders</b><small class="sx-s2"></small></span><span class="sx-ch">›</span></summary><div class="sx-body sx-ext"></div>';
      sec.querySelector('.sx-body').appendChild(c);
      sec.addEventListener('toggle', function(){ if (sec.open) S.querySelectorAll('.sx-sec[open]').forEach(function(o){ if (o !== sec) o.open = false; }); });
      var first = S.querySelector('.sx-sec'); first ? first.insertAdjacentElement('afterend', sec) : S.appendChild(sec);
      c.addEventListener('click', function(e){ var b = e.target.closest('[data-r]'); if (!b) return; var a = b.dataset.r;
        if (a === 'test') test(); else if (a === 'on') { if (native()) { try { SFNative.askNotify(); } catch (x) {} } else turnOn(); } else if (a === 'bat') { try { SFNative.openPerm('battery'); } catch (x) {} } else if (a === 'auto') { try { SFNative.openAutostart(); } catch (x) {} } }); }
    if (h !== cardH) { cardH = h; c.innerHTML = h; var sm = c.closest('.sx-sec') && c.closest('.sx-sec').querySelector('.sx-s2'); if (sm) sm.textContent = /^On/.test(st) ? (/may stop/.test(st) ? 'On, needs a fix' : 'On') : st.split('.')[0]; }
  }
  setInterval(function(){ var p = document.getElementById('page-settings'); if (p && p.classList.contains('active')) card(); }, 1000);
  window.sfReminders = { sync: sync, test: test, card: card, tick: tick };

  /* ---------- the "Try Plus" button shows the offer price ---------- */
  function chip(){
    var s = sale(); if (!s || plus()) return;
    var I = mine && signed() ? mine : s, own = I.prices.monthly < I.regular.monthly, pr = own ? I.prices.monthly : (s.sale.best || {}).monthly || I.prices.monthly, ic = s.sale.icon || '🎄', nm = s.sale.name;
    document.querySelectorAll('button').forEach(function(b){
      if (b.dataset.sfx) return;
      if (/^\s*✨\s*Try Plus\s*$/.test(b.textContent)) { b.dataset.sfx = b.textContent; b.textContent = ic + ' Plus ' + (own ? '' : 'from ') + rs(pr); b.title = nm + ': Plus ' + (own ? '' : 'from ') + rs(pr) + ' a month (normally ' + rs(I.regular.monthly) + ')'; }
    });
  }
  setInterval(chip, 3000);
  function loadSale(){
    if (window.sfSaleInfo) window.sfSaleInfo().catch(function(){}); else fetch('/api/plus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"action":"sale"}' }).then(function(r){ return r.json(); }).then(function(j){ if (j && j.prices) window.sfSale = j; }).catch(function(){});
    if (!signed()) { mine = null; return; }
    if (!plus()) fetch('/api/plus', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + L('sf-session') }, body: '{"action":"offer"}' }).then(function(r){ return r.json(); }).then(function(j){ if (j && j.prices && j.tiers) mine = j; }).catch(function(){});
  }
  setTimeout(loadSale, 4000); setInterval(loadSale, 30 * 60e3);
  /* a game result or a purchase changes the offer straight away */
  setInterval(function(){ var i = window.sfPlusInfo; if (i && i.tiers && i !== mine && signed() && !i.out) mine = i; }, 3000);
})();
