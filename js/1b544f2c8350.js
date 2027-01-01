(function(){
  /* Weekly league with friends (no AI). Every coin earned this week = 1 point. Friends join with a 6-letter code. */
  if (window.__sfLg) return; window.__sfLg = 1;
  var Q = 'sf-lg-q', BK = 'sf-lg-b', B = (function () { try { var c = JSON.parse(localStorage.getItem('sf-lg-b') || 'null'); return c && c.b && c.b.endsAt > Date.now() ? c.b : null; } catch (e) { return null; } })(), busy = false, err = '', lastLoad = 0, msg = '';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function signedIn() { try { return !!(window.sfAccount && sfAccount.signedIn && sfAccount.signedIn()); } catch (e) { return false; } }
  function name() { try { return ((data.profile || {}).name || '').trim(); } catch (e) { return ''; } }
  function q() { try { return Math.max(0, +localStorage.getItem(Q) || 0); } catch (e) { return 0; } }
  function setQ(n) { try { localStorage.setItem(Q, String(Math.max(0, Math.min(2000, n)))); } catch (e) {} }
  // the island calls this for every coin earned
  window.sfLeagueSub = function () { if (!B) return ''; return B.rows.length > 1 ? 'You’re #' + myRank() + ' · ' + left() : left() + ' this week'; };
  window.sfLeaguePts = function (n) { n = Math.floor(+n || 0); if (n > 0) setQ(q() + n); };
  function api(body, keep) {
    var hd = { 'Content-Type': 'application/json' }; try { var tk = localStorage.getItem('sf-session'); if (tk) hd.Authorization = 'Bearer ' + tk; } catch (e) {}
    return fetch('/api/league', { method: 'POST', keepalive: !!keep, headers: hd, body: JSON.stringify(Object.assign({ name: name() }, body || {})) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, s: r.status, j: j }; }); });
  }
  var flushing = false;
  function flush() {
    if (flushing || !signedIn() || navigator.onLine === false) return Promise.resolve();
    var n = Math.min(600, q()); if (!n) return Promise.resolve();
    flushing = true; setQ(q() - n); // taken off first so closing the app can't send it twice
    return api({ action: 'points', pts: n }, true).then(function (x) { flushing = false; if (!x.ok) setQ(q() + n); }).catch(function () { flushing = false; setQ(q() + n); });
  }
  // Points are saved in ONE request when the app is closed or hidden, not every few seconds (keeps the database free).
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });
  window.addEventListener('pagehide', function () { flush(); });
  function load(force) {
    if (!signedIn()) { B = null; draw(); return; }
    if (!force && Date.now() - lastLoad < 15000) return draw();
    if (!force) { try { var c = JSON.parse(localStorage.getItem(BK) || 'null'); if (c && c.b && c.b.endsAt > Date.now() && Date.now() - c.at < 6 * 3600e3) { B = c.b; return draw(); } } catch (e) {} }
    lastLoad = Date.now();
    flush().then(function () { return api({}); }).then(function (x) { if (x.ok) { B = x.j; err = ''; try { localStorage.setItem(BK, JSON.stringify({ at: Date.now(), b: B })); } catch (e) {} } else err = (x.j && x.j.error) || 'Could not load the league.'; draw(); }).catch(function () { err = 'You’re offline. The league needs the internet.'; draw(); });
  }
  function left() { if (!B) return ''; var ms = B.endsAt - Date.now(); if (ms <= 0) return 'Ending now'; var d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5); return d ? d + (d === 1 ? ' day left' : ' days left') : h ? h + (h === 1 ? ' hour left' : ' hours left') : Math.max(1, Math.floor(ms / 6e4)) + ' min left'; }
  function myRank() { if (!B) return 0; for (var i = 0; i < B.rows.length; i++) if (B.rows[i].me) return i + 1; return 0; }
  function draw() {
    var h = document.querySelector('#page-league .lg'); if (h) h.innerHTML = page();
    home();
  }
  function av(n, c) { return '<span class="l2a" style="--c:' + c + '">' + esc(String(n || '?').charAt(0).toUpperCase()) + '</span>'; }
  function page() {
    var EARN = ['StudyQuest', 'Flashcards', 'Finish a chapter'].concat(window.SFNative ? ['Focus Lock'] : [], ['5-minute study']);
    var earn = '<section class="l3e"><h2>How to win points</h2><div class="l2e">' + EARN.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div><p>1 coin is 1 point, up to 600 a day.</p></section>';
    if (!signedIn()) return '<div class="l2"><section class="l2h"><h1>Who studied the most this week?</h1><p>Play with your friends. A new race starts every Monday.</p><button type="button" class="l2y" data-lg="signin">Sign in to play</button></section>' + earn + '</div>';
    if (!B) return '<div class="l2"><section class="l2h"><h1>Weekly league</h1>' + (err ? '<p>' + esc(err) + '</p><button type="button" class="l2y" data-lg="reload">Try again</button>' : '<p>Loading your league…</p>') + '</section></div>';
    var R = B.rows, k = myRank(), me = R[k - 1] || { pts: 0, name: name() }, up = R[k - 2], C = ['#ffc83d', '#5cc8ff', '#ff9a5c', '#7fe39a', '#ff8fa3', '#c9d8ff'];
    var top = Math.max(50, R[0] ? R[0].pts * 1.12 : 0);
    var lanes = R.map(function (r, i) {
      return '<li class="' + (r.me ? 'me' : '') + '"><p><b>' + (r.me ? 'You' : esc(r.name)) + '</b><span>' + r.pts + (r.pts === 1 ? ' point' : ' points') + '</span>' + (r.code ? '<button type="button" class="l3x" data-lg="rm" data-c="' + esc(r.code) + '" data-n="' + esc(r.name) + '" aria-label="Remove ' + esc(r.name) + '">✕</button>' : '') + '</p><div class="l3t"><u style="--at:' + (Math.min(1, r.pts / top)).toFixed(3) + ';--c:' + C[i % 6] + '">' + av(r.me ? me.name || name() || 'Y' : r.name, C[i % 6]) + '</u></div></li>';
    }).join('');
    for (var e = R.length; e < 3; e++) lanes += '<li class="no"><button type="button" data-lg="copy"><i>+</i>Invite a friend</button></li>';
    var line = R.length < 2 ? 'Invite a friend and race them. Study to move ahead.' : k === 1 ? 'You’re in front. Keep going!' : (up.pts - me.pts + 1) + ' more points to pass ' + esc(up.name) + '.';
    var out = '<div class="l2"><section class="l2h l3"><div class="l2t"><h1>' + (R.length > 1 ? 'You’re number ' + k : 'This week’s race') + '</h1><span>' + left() + '</span></div><p>' + line + '</p><ol>' + lanes + '</ol><button type="button" class="l2y" data-lg="copy">Invite friends</button></section>';
    out += '<section class="l3j"><h2>Got a friend’s code?</h2><form data-lg="add"><input maxlength="6" placeholder="6 letters" aria-label="Friend’s code" autocomplete="off" autocapitalize="characters"><button type="submit"' + (busy ? ' disabled' : '') + '>Add</button></form>' + (msg ? '<p class="l2m" role="status">' + esc(msg) + '</p>' : '') + '</section>';
    if (B.lastWinner) out += '<section class="l2c l2w"><i>👑</i><div><h2>' + (B.lastWinner.me ? 'You' : esc(B.lastWinner.name)) + ' won last week</h2><p>' + B.lastWinner.pts + ' points</p></div></section>';
    return out + earn + '</div>';
  }
  function home() {
    // phone Home: a small league card under the top card; laptop Home: the League tile shows your place
    var hx = document.getElementById('sxHome');
    if (hx) {
      var c = document.getElementById('lgHome');
      if (!c) { c = document.createElement('button'); c.type = 'button'; c.id = 'lgHome'; c.className = 'lg-home'; c.setAttribute('data-lg', 'open'); var hero = hx.querySelector('.sxh-hero'); hero && hero.nextSibling ? hx.insertBefore(c, hero.nextSibling) : hx.appendChild(c); }
      var t = !signedIn() ? '<i>🏆</i><span><b>Weekly league</b><small>Compete with friends. Sign in to play.</small></span><u>›</u>'
        : B ? '<i>🏆</i><span><b>' + (B.rows.length > 1 ? 'You’re #' + myRank() + ' of ' + B.rows.length + ' this week' : 'Weekly league') + '</b><small>' + ((B.rows.filter(function (r) { return r.me; })[0] || {}).pts || 0) + ' points · ' + left() + '</small></span><u>›</u>'
        : '<i>🏆</i><span><b>Weekly league</b><small>See how you rank this week</small></span><u>›</u>';
      if (c.__t !== t) { c.innerHTML = t; c.__t = t; }
    }

  }
  /* Invite sheet: works everywhere, also where the phone's own share menu does not open */
  function words() { return 'Join my study race on StudyStarX! My friend code is ' + (B && B.code) + '. https://studystarx.app'; }
  function copy(t) {
    function old() { var i = document.createElement('textarea'); i.value = t; i.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(i); i.select(); try { document.execCommand('copy'); } catch (er) {} i.remove(); }
    try { return navigator.clipboard.writeText(t).catch(old); } catch (er) { old(); return Promise.resolve(); }
  }
  function shut() { var s = document.getElementById('l3S'); if (s) s.remove(); }
  function invite() {
    if (!B || !B.code) return; shut();
    var s = document.createElement('div'); s.id = 'l3S'; s.setAttribute('data-lg', 'ixx'); s.setAttribute('role', 'dialog'); s.setAttribute('aria-modal', 'true'); s.setAttribute('aria-label', 'Invite friends');
    s.innerHTML = '<div class="l3s" data-lg="in"><h2>Invite friends</h2><p>They type this code in Weekly league.</p><strong>' + esc(B.code) + '</strong><a href="https://wa.me/?text=' + encodeURIComponent(words()) + '" target="_blank" rel="noopener">Send on WhatsApp</a><div><button type="button" data-lg="icopy">Copy</button>' + (navigator.share ? '<button type="button" data-lg="imore">More apps</button>' : '') + '</div><button type="button" class="l3c" data-lg="ixx">Close</button></div>';
    document.body.appendChild(s); try { s.querySelector('a').focus({ preventScroll: true }); } catch (er) {}
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') shut(); });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-lg]'); if (!b || b.tagName === 'FORM') return;
    var a = b.dataset.lg;
    if (a === 'open') { try { go('league'); } catch (er) {} }
    else if (a === 'signin') { try { window.sfOpenLogin ? sfOpenLogin() : go('settings'); } catch (er) {} }
    else if (a === 'reload') load(true);
    else if (a === 'copy') invite();
    else if (a === 'ixx' || b.id === 'l3S') shut();
    else if (a === 'icopy') { var c2 = b; copy(words()).then(function () { c2.textContent = 'Copied'; setTimeout(function () { c2.textContent = 'Copy'; }, 1800); }); }
    else if (a === 'imore') { try { navigator.share({ text: words() }).catch(function () {}); } catch (er) {} }
    else if (a === 'rm') { window.sfAsk('Remove ' + b.dataset.n + ' from your league? You’ll also leave theirs.', { title: 'Remove friend?', ok: 'Yes, remove', danger: true }).then(function (ok) { if (!ok) return; api({ action: 'remove', code: b.dataset.c }).then(function (x) { if (x.ok) B = x.j; draw(); }); }); }
  });
  document.addEventListener('submit', function (e) {
    var f = e.target; if (!f.closest || !f.closest('#page-league') || f.dataset.lg !== 'add') return; e.preventDefault();
    var code = String(f.querySelector('input').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 6) { msg = 'A friend code has 6 letters and numbers.'; return draw(); }
    busy = true; msg = ''; draw();
    api({ action: 'add', code: code }).then(function (x) { busy = false; if (x.ok) { B = x.j; msg = 'Added! You’re now in each other’s league.'; } else msg = (x.j && x.j.error) || 'Could not add that friend.'; draw(); }).catch(function () { busy = false; msg = 'You’re offline. Try again.'; draw(); });
  });
  function wrapGo() {
    var g = window.go; if (typeof g != 'function' || g.__lg) return;
    var w = function (p) { var r = g.apply(this, arguments); if (p === 'league') { draw(); load(true); } return r; };
    for (var k in g) w[k] = g[k]; w.__lg = 1; window.go = w;
  }
  wrapGo(); setInterval(wrapGo, 1500);
  // Home shows the saved leaderboard; it is refreshed at most every 6 hours, or when the League page opens
  setTimeout(function () { load(); }, 2500); setInterval(function () { home(); }, 3000);
})();
