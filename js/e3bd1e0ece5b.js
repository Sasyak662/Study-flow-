/* Under 18: a parent says yes by email before the AI reads the student's own words and photos. This shows the student where that stands. */
(function () {
  if (window.sfParent) return;
  var V = '2027-01', st = null, last = 0, open_ = null;
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function post(b) { return fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.__s = r.status; return j; }); }); }
  function inn() { try { return !!(window.sfAccount && sfAccount.signedIn && sfAccount.signedIn()); } catch (e) { return false; } }
  function waiting() { return !!(st && st.adult === false && st.version === V && !st.parentOk); }
  function set(c) {
    var was = waiting(); if (c) st = c;
    try { var i = sfAccount.info(); if (i && c) i.consent = c; } catch (e) {}
    if (was && st && st.parentOk) { shut(); try { (window.sfNotify || window.toast)('Your parent said yes. The AI is ready!'); } catch (e) {} }
    card();
  }
  function look(force) { // asks the server only while a student is waiting
    if (!inn() || document.hidden || (!force && Date.now() - last < 20000)) return; last = Date.now();
    post({ action: 'me' }).then(function (j) { if (j && j.consent) set(j.consent); }).catch(function () {});
  }
  var css = '#lapLobby #sfPar{position:relative;z-index:2;align-items:center;margin:14px 0}#lapLobby #sfPar>div{display:flex;align-items:center;gap:16px;flex:1}#lapLobby #sfPar p{margin:0;flex:1}#lapLobby #sfPar>div>b{margin:0;white-space:nowrap}.lg-consent .lg-btn,.lg-consent .lg-btn.alt.on{background:#1d4ed8}.lg-consent .lg-btn.alt:not(.on){background:#eef3ff}#sfPar{background:#fff;border:1.5px solid #cfdcff;border-radius:20px;padding:16px;margin:0 0 16px;display:flex;gap:12px;align-items:flex-start;color:#0d1b3d}#sfPar .pi{font-size:24px;line-height:1.2}#sfPar b{display:block;font-size:16px;margin-bottom:3px}#sfPar p{margin:0 0 10px;font-size:14px;line-height:1.5;color:#42506f}#sfPar button{border:0;border-radius:12px;background:#1d4ed8;color:#fff;font:700 14px Inter,system-ui,sans-serif;padding:11px 16px;min-height:44px;cursor:pointer}' +
    '.par-ov .lg-sh{font-family:Inter,system-ui,sans-serif;color:#0d1b3d}.par-ov .lg-btn{background:#1d4ed8;font-family:inherit}.par-ov .lg-btn.alt{background:#eef3ff;color:#0d1b3d}.par-ov .lg-ic{background:#eef3ff}.par-ok{color:#15803d!important;font-weight:700}' +
    '.sf-ainote{display:block;font-size:12.5px;line-height:1.45;color:#5b6785;margin:10px 2px;text-align:left}#page-quiz .kq-ai .sf-ainote,#page-quiz .qa-hero .sf-ainote{color:#dbe6ff}';
  var sty = document.createElement('style'); sty.textContent = css; document.head.appendChild(sty);
  function card() {
    var c = document.getElementById('sfPar'), top = document.documentElement.classList.contains('lap') && document.querySelector('#lapLobby .lb-top'), pg = top ? top.parentNode : document.getElementById('sxHome'), at = top ? top.nextElementSibling : pg && pg.firstElementChild; if (at === c && c) at = c.nextElementSibling; if (!pg) return;
    if (!waiting()) { if (c) c.remove(); return; }
    var key = (st.parentNo ? 'n' : 'w') + st.parent; if (c && c.dataset.k === key && c.parentNode === pg && (top ? top.nextElementSibling : pg.firstElementChild) === c) return;
    if (!c) { c = document.createElement('section'); c.id = 'sfPar'; } c.dataset.k = key;
    c.innerHTML = '<span class="pi" aria-hidden="true">' + (st.parentNo ? '🔒' : '✉️') + '</span><div><b>' + (st.parentNo ? 'Your parent has not allowed the AI' : 'One thing left: your parent’s yes') + '</b><p>' + (st.parentNo ? 'You can still use lessons, ready-made quizzes, flashcards, notes and StudyQuest.' : 'We sent an email to <b style="display:inline;font-size:inherit">' + E(st.parent) + '</b>. When they press Allow, the AI can mark your answers and make quizzes for you. Lessons, ready-made quizzes and notes work now.') + '</p><button type="button">See more</button></div>';
    c.querySelector('button').onclick = function () { win(); };
    pg.insertBefore(c, at);
  }
  function shut() { if (!open_) return; var o = open_; open_ = null; o.classList.remove('in'); setTimeout(function () { o.remove(); }, 200); }
  function win() {
    if (open_ || !st) return; var no = !!st.parentNo, o = open_ = document.createElement('div'); o.className = 'lg-ov par-ov';
    o.innerHTML = '<div class="lg-sh" role="dialog" aria-modal="true" aria-label="Parent’s permission"><div class="lg-ic">' + (no ? '🔒' : '✉️') + '</div><h2>' + (no ? 'Your parent has not allowed the AI' : 'Waiting for your parent’s yes') + '</h2><p>' +
      (no ? 'If they change their mind, they can open the link in our email again and press Allow.' : 'Because you are under 18, a parent or guardian needs to say yes before the AI can mark your photos or make quizzes from what you type. We sent an email to <b>' + E(st.parent) + '</b>. Ask them to open it and press Allow. It can be in spam.') + '</p>' +
      '<p>You can still use lessons, ready-made quizzes, flashcards, notes and StudyQuest.</p>' +
      (no ? '' : '<div class="lg-two"><button type="button" class="lg-btn alt" data-p="ch">Change email</button><button type="button" class="lg-btn alt" data-p="ag">Send again</button></div><div data-p="box" hidden><label class="lg-f"><span>Parent or guardian’s name</span><input data-p="pn" maxlength="60" autocomplete="off"></label><label class="lg-f"><span>Their email</span><input data-p="pe" type="email" maxlength="254" autocomplete="off"></label><button type="button" class="lg-btn" data-p="sv">Send to this email</button></div>') +
      '<p class="lg-err" role="alert" data-p="m"></p><button type="button" class="lg-btn" data-p="x">OK</button></div>';
    var q = function (x) { return o.querySelector('[data-p=' + x + ']'); }, say = function (t, good) { var m = q('m'); m.className = good ? 'lg-err par-ok' : 'lg-err'; m.textContent = t; };
    o.onclick = function (e) { if (e.target === o) shut(); }; o.onkeydown = function (e) { if (e.key === 'Escape') shut(); };
    q('x').onclick = shut;
    if (!no) {
      q('ch').onclick = function () { q('box').hidden = false; q('pn').focus(); };
      q('ag').onclick = function () { var b = this; b.disabled = true; say('Sending…', 1); post({ action: 'parent_again' }).then(function (j) { if (j.consent) set(j.consent); say(j.ok ? 'Sent. Ask them to check their email now.' : j.error || 'Could not send right now.', j.ok); }).catch(function () { say('No internet connection. Please try again.'); }).then(function () { setTimeout(function () { b.disabled = false; }, 15000); }); };
      q('sv').onclick = function () {
        var b = this, n = q('pn').value.trim(), m = q('pe').value.trim(); if (n.length < 2) return say('Type their name.'); if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(m)) return say('Type a valid email.');
        b.disabled = true; say('Sending…', 1); var kid = ''; try { kid = data.profile.name || ''; } catch (e) {}
        var c = { adult: false, version: V, at: Date.now(), parentName: n, parentEmail: m, childName: String(kid).trim().split(' ')[0] };
        post({ action: 'consent', consent: c }).then(function (j) { b.disabled = false; if (!j.ok) return say(j.error || 'Could not save that.'); try { localStorage.setItem('sf-consent-v1', JSON.stringify(c)); localStorage.setItem('sf-consent-sent', String(c.at)); } catch (e) {} set(j.consent); if (j.mailError) return say(j.mailError); shut(); try { (window.sfNotify || window.toast)('Email sent to ' + m + '.'); } catch (e) {} }).catch(function () { b.disabled = false; say('No internet connection. Please try again.'); });
      };
    }
    document.body.appendChild(o); requestAnimationFrame(function () { o.classList.add('in'); }); q('x').focus();
    look(true);
  }
  // any AI button the student presses before the yes: explain it in one window instead of an error
  var f0 = window.fetch;
  window.fetch = function (u, o) {
    var p = f0.apply(this, arguments), s = String((u && u.url) || u);
    if (!/\/api\/(ai|quizbank)(\?|$)/.test(s)) return p;
    return p.then(function (r) { if (r.status === 403) r.clone().json().then(function (j) { if (j && j.parent) { if (waiting()) win(); else post({ action: 'me' }).then(function (m) { if (m && m.consent) { set(m.consent); if (waiting()) win(); } }).catch(function () {}); } }).catch(function () {}); return r; });
  };
  // every page where the AI writes something says so
  var NOTE = 'StudyStarX’s AI is a computer program, not a person. It can make mistakes, so check important answers with your teacher or textbook. Do not send private things like your address, phone number or photos of people.';
  function notes() {
    ['mark', 'lost', 'flashcards'].forEach(function (p) { var g = document.getElementById('page-' + p); if (!g || !g.classList.contains('active')) return; var n = g.querySelector('.sf-ainote'); if (!n) { n = document.createElement('small'); n.className = 'sf-ainote'; n.textContent = NOTE; } if (g.lastElementChild !== n) g.appendChild(n); });
    var k = document.getElementById('kqGenMsg'); if (k && !(k.nextElementSibling && k.nextElementSibling.classList.contains('sf-ainote'))) { var kn = document.createElement('small'); kn.className = 'sf-ainote'; kn.textContent = NOTE; k.after(kn); }
    var a = document.getElementById('lgAiNote'); if (a && !a.dataset.p) { a.dataset.p = 1; a.textContent = NOTE; }
  }
  function tick() { try { var i = window.sfAccount && sfAccount.info && sfAccount.info(); if (i && i.consent && (!st || i.consent.at !== st.at || i.consent.parentOk !== st.parentOk)) set(i.consent); if (!inn()) st = null; card(); if (waiting()) look(); notes(); } catch (e) {} }
  setInterval(tick, 2500); document.addEventListener('sf:page', function () { setTimeout(tick, 60); }); document.addEventListener('visibilitychange', function () { if (!document.hidden && waiting()) look(true); });
  window.sfParent = { set: set, show: win, VERSION: V };
})();
