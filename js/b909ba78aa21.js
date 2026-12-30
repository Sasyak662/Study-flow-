/* Under 18: a parent says yes by email before the AI reads the student's own words and photos. This shows the student where that stands. */
(function () {
  if (window.sfParent) return;
  var V = '2027-01', st = null, last = 0, open_ = null;
  function E(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function post(b) { return fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include', body: JSON.stringify(b) }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j.__s = r.status; return j; }); }); }
  var STAR = '<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="#ffe08a" d="M50 2 50 50 38 38z"/><path fill="#ffcf57" d="M50 2 62 38 50 50z"/><path fill="#ffd875" d="M2 50 38 38 50 50z"/><path fill="#f8bd44" d="M98 50 50 50 62 38z"/><path fill="#fbc650" d="M2 50 50 50 38 62z"/><path fill="#eda62c" d="M98 50 62 62 50 50z"/><path fill="#f5b13a" d="M50 98 38 62 50 50z"/><path fill="#e2961f" d="M50 98 50 50 62 62z"/></svg>';
  function first() { try { return String(data.profile.name || '').trim().split(' ')[0].slice(0, 20); } catch (e) { return ''; } }
  function hero(t, p) { return '<div class="sfp-h"><span class="sfp-s">' + STAR + '</span><h2>' + t + '</h2><p>' + p + '</p></div>'; }
  // where the student is: 1 email, 2 the parent's yes, 3 the AI is ready
  function path(n) { return '<ol class="sfp-p">' + ['Your parent’s email', 'They say yes', 'Your AI is ready'].map(function (t, i) { return '<li class="' + (i + 1 < n ? 'd' : i + 1 === n ? 'n' : '') + '"><i>' + (i + 1 < n ? '✓' : i + 1) + '</i>' + t + '</li>'; }).join('') + '</ol>'; }
  function inn() { try { return !!(window.sfAccount && sfAccount.signedIn && sfAccount.signedIn()); } catch (e) { return false; } }
  function waiting() { return !!(st && st.adult === false && st.version === V && !st.parentOk); }
  function set(c) {
    var was = waiting(); if (c) st = c;
    try { var i = sfAccount.info(); if (i && c) i.consent = c; } catch (e) {}
    if (was && st && st.parentOk) { shut(); try { (window.sfNotify || window.toast)('Your parent said yes! Your AI helper is ready.'); } catch (e) {} }
    card();
  }
  function look(force) { // asks the server only while a student is waiting
    if (!inn() || document.hidden || (!force && Date.now() - last < 20000)) return; last = Date.now();
    post({ action: 'me' }).then(function (j) { if (j && j.consent) set(j.consent); }).catch(function () {});
  }
  var css = '.lg-ov.sfp .lg-sh{padding:0;overflow:auto;font-family:Inter,system-ui,sans-serif;color:#0d1b3d;background:#fff}.sfp-b{padding:18px 20px calc(20px + var(--sab,env(safe-area-inset-bottom)))}' +
    '.sfp-h{position:relative;overflow:hidden;background:linear-gradient(140deg,#2f6bff,#1546d2 60%,#0f3496);color:#fff;padding:24px 118px 24px 20px}.sfp-h h2{font:800 23px/1.2 Inter,system-ui,sans-serif!important;color:#fff;margin:0 0 6px!important}.sfp-h p{margin:0!important;color:#dfe8ff!important;font-size:14.5px!important;line-height:1.45!important}.sfp-s{position:absolute;right:14px;top:50%;width:92px;height:92px;margin-top:-46px;filter:drop-shadow(0 8px 14px #06123a66)}.sfp-s svg{width:100%;height:100%;display:block}' +
    '@media (prefers-reduced-motion:no-preference){.sfp .sfp-s{animation:sfpIn .6s cubic-bezier(.2,1.4,.4,1) both}}@keyframes sfpIn{from{transform:scale(.3) rotate(-60deg);opacity:0}}' +
    '.sfp-p{list-style:none;margin:4px 0 16px;padding:0;display:grid;grid-template-columns:1fr 1fr 1fr;counter-reset:none}.sfp-p li{position:relative;text-align:center;font-size:12.5px;line-height:1.3;font-weight:600;color:#5b6785;padding:0 4px}.sfp-p i{position:relative;z-index:1;display:grid;place-items:center;width:32px;height:32px;margin:0 auto 6px;border-radius:50%;background:#e4ebfb;color:#42506f;font:800 14px Inter,system-ui,sans-serif}.sfp-p li+li:before{content:"";position:absolute;top:15px;right:50%;width:100%;height:3px;background:#e4ebfb}.sfp-p .d i{background:#15803d;color:#fff}.sfp-p .n i{background:#ffc83d;color:#2e2100}.sfp-p .d,.sfp-p .n{color:#0d1b3d}.sfp-p li.d+li:before{background:#15803d}' +
    '.sfp .lg-sh p{color:#42506f}.sfp .lg-sh p b{color:#0d1b3d}.sfp .lg-q{font-size:16px!important;color:#0d1b3d!important;margin:0 0 8px!important}.sfp .lg-btn{background:#1d4ed8;font:700 15px Inter,system-ui,sans-serif;min-height:48px}.sfp .lg-btn.alt{background:#eef3ff;color:#0d1b3d}.sfp .lg-btn.alt.on{background:#1d4ed8;color:#fff}.sfp .lg-f input{background:#f5f8ff;border-color:#cfdcff;font-family:inherit}.sfp .lg-f input:focus{border-color:#1d4ed8}.sfp .lg-f span{color:#42506f}.sfp .lg-chk input{accent-color:#1d4ed8}.sfp .lg-sh a{color:#1d4ed8}.sfp .lg-chk{align-items:center}.sfp .lg-chk input[type=checkbox]{width:22px!important;height:22px!important;min-height:0;padding:0;border:0;background:none;box-shadow:none!important}.sfp .lg-chk input:focus{outline:none}.sfp .lg-chk input:focus-visible{outline:3px solid #ffc83d;outline-offset:2px}.sfp .sfp-t{font-size:12.5px!important;line-height:1.5!important;margin:14px 0 0!important}.sfp .lg-step{margin-top:14px}.par-ok{color:#15803d!important;font-weight:700}' +
    '#sfPar{position:relative;z-index:2;overflow:hidden;background:linear-gradient(140deg,#2f6bff,#1546d2 60%,#0f3496);border-radius:22px;padding:18px 104px 18px 18px;margin:0 0 16px;color:#fff;font-family:Inter,system-ui,sans-serif}#sfPar .sfp-s{width:78px;height:78px;margin-top:-39px;right:14px}#sfPar h3{font:800 18px/1.25 Inter,system-ui,sans-serif;margin:0 0 5px;color:#fff}#sfPar p{margin:0 0 12px!important;font-size:14px;line-height:1.45;color:#dfe8ff}#sfPar p b{color:#fff}#sfPar button{border:0;border-radius:12px;background:#ffc83d;color:#2e2100;font:700 14.5px Inter,system-ui,sans-serif;padding:11px 18px;min-height:44px;cursor:pointer}#sfPar button:focus-visible,.sfp button:focus-visible{outline:3px solid #ffc83d;outline-offset:2px}' +
    '#lapLobby #sfPar{margin:14px 0;padding:14px 20px 14px 90px;display:grid;grid-template-columns:auto 1fr auto;gap:18px;align-items:center}#lapLobby #sfPar .sfp-s{left:16px;right:auto;width:58px;height:58px;margin-top:-29px}#lapLobby #sfPar p,#lapLobby #sfPar h3{margin:0!important}' +
    '.sf-ainote{display:block;font-size:12.5px;line-height:1.45;color:#5b6785;margin:10px 2px;text-align:left}#page-quiz .kq-ai .sf-ainote,#page-quiz .qa-hero .sf-ainote{color:#dbe6ff}';
  var sty = document.createElement('style'); sty.textContent = css; document.head.appendChild(sty);
  function card() {
    var c = document.getElementById('sfPar'), top = document.documentElement.classList.contains('lap') && document.querySelector('#lapLobby .lb-top'), pg = top ? top.parentNode : document.getElementById('sxHome'), at = top ? top.nextElementSibling : pg && pg.firstElementChild; if (at === c && c) at = c.nextElementSibling; if (!pg) return;
    if (!waiting()) { if (c) c.remove(); return; }
    var key = (st.parentNo ? 'n' : st.gone ? 'g' : st.sent ? 'w' : 'u') + st.parent; if (c && c.dataset.k === key && c.parentNode === pg && (top ? top.nextElementSibling : pg.firstElementChild) === c) return;
    if (!c) { c = document.createElement('section'); c.id = 'sfPar'; } c.dataset.k = key;
    c.innerHTML = '<span class="sfp-s">' + STAR + '</span><h3>' + (st.parentNo ? 'Your AI helper is off' : st.gone ? 'That email doesn’t exist' : 'Nearly there! Just one yes left') + '</h3><p>' + (st.parentNo ? 'Your parent said no for now. Everything else is still here for you.' : st.gone ? 'We could not reach <b>' + E(st.parent) + '</b>. Type your parent’s real email to turn on your AI helper.' : (st.sent ? 'We sent a short email to <b>' + E(st.parent) + '</b>. When they say yes, your AI helper starts.' : 'Our email to <b>' + E(st.parent) + '</b> has not gone out yet. Open this and press “Send it again”.')) + '</p><button type="button">' + (st.parentNo ? 'What can I use?' : st.gone ? 'Type the right email' : 'See how it’s going') + '</button>';
    c.querySelector('button').onclick = function () { win(); };
    pg.insertBefore(c, at);
  }
  function shut() { if (!open_) return; var o = open_; open_ = null; o.classList.remove('in'); setTimeout(function () { o.remove(); }, 200); }
  function win() {
    if (open_ || !st) return; var no = !!st.parentNo, o = open_ = document.createElement('div'); o.className = 'lg-ov sfp par-ov';
    var nm = E(first());
    o.innerHTML = '<div class="lg-sh" role="dialog" aria-modal="true" aria-label="Parent’s permission">' + (no ? hero('Your AI helper is off', 'Your parent said no for now.') : st.gone ? hero('That email doesn’t exist', 'Type your parent’s real email.') : hero('Nearly there' + (nm ? ', ' + nm : '') + '!', 'This is the last step. Thanks for waiting with us.')) + '<div class="sfp-b">' +
      (no ? '<p>That’s okay. If they change their mind, they can open the link in our email again and say yes.</p>' : path(st.gone ? 1 : 2) + (st.gone ? '<p>We could not reach <b>' + E(st.parent) + '</b>. Check the spelling with your parent, then type it again.</p>' : st.sent ? '<p>We sent a short email to <b>' + E(st.parent) + '</b>. Ask them to open it and press one button. If they can’t find it, check spam.</p>' : '<p>Our email to <b>' + E(st.parent) + '</b> has not gone out yet. Check the address, then press “Send it again”.</p>')) +
      '<p><b>You can use these now:</b> lessons, ready-made quizzes, flashcards, notes and StudyQuest.</p>' +
      (no ? '' : '<div class="lg-two"><button type="button" class="lg-btn alt" data-p="ag"' + (st.gone ? ' hidden' : '') + '>Send it again</button><button type="button" class="lg-btn alt" data-p="ch">Change email</button></div><div data-p="box" hidden><label class="lg-f"><span>Your parent or guardian’s name</span><input data-p="pn" maxlength="60" autocomplete="off"></label><label class="lg-f"><span>Their email</span><input data-p="pe" type="email" maxlength="254" autocomplete="off"></label><button type="button" class="lg-btn" data-p="sv">Send to this email</button></div>') +
      '<p class="lg-err" role="alert" data-p="m"></p><button type="button" class="lg-btn" data-p="x">Keep studying</button></div></div>';
    var q = function (x) { return o.querySelector('[data-p=' + x + ']'); }, say = function (t, good) { var m = q('m'); m.className = good ? 'lg-err par-ok' : 'lg-err'; m.textContent = t; };
    o.onclick = function (e) { if (e.target === o) shut(); }; o.onkeydown = function (e) { if (e.key === 'Escape') shut(); };
    q('x').onclick = shut;
    if (!no) {
      q('ch').onclick = function () { q('box').hidden = false; q('pn').focus(); };
      q('ag').onclick = function () { var b = this; b.disabled = true; say('Sending…', 1); post({ action: 'parent_again' }).then(function (j) { if (j.consent) set(j.consent); say(j.ok ? 'Sent. Ask them to check their email now.' : j.error || 'Could not send right now.', j.ok); }).catch(function () { say('No internet connection. Please try again.'); }).then(function () { setTimeout(function () { b.disabled = false; }, 15000); }); };
      q('sv').onclick = function () {
        var b = this, n = q('pn').value.trim(), m = q('pe').value.trim(); if (n.length < 2) return say('Type their name.'); if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(m)) return say('Type a valid email.');
        b.disabled = true; say('Checking this email is real…', 1); var kid = ''; try { kid = data.profile.name || ''; } catch (e) {}
        var c = { adult: false, version: V, at: Date.now(), parentName: n, parentEmail: m, childName: String(kid).trim().split(' ')[0] };
        post({ action: 'consent', consent: c }).then(function (j) { b.disabled = false; if (!j.ok) return say(j.error || 'Could not save that.'); try { localStorage.setItem('sf-consent-v1', JSON.stringify(c)); localStorage.setItem('sf-consent-sent', String(c.at)); } catch (e) {} set(j.consent); if (j.mailError) return say(j.mailError); shut(); try { (window.sfNotify || window.toast)('Email sent to ' + m + '.'); } catch (e) {} }).catch(function () { b.disabled = false; say('No internet connection. Please try again.'); });
      };
    }
    if (st.gone && !no) q('box').hidden = false;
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
  window.sfParent = { set: set, show: win, VERSION: V, hero: hero, path: path, first: function () { return E(first()); } };
})();
