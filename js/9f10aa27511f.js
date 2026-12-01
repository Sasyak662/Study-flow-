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
  function left() { if (!B) return ''; var ms = B.endsAt - Date.now(); if (ms <= 0) return 'Ending now'; var d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5); return d ? d + 'd ' + h + 'h left' : h + 'h left'; }
  function myRank() { if (!B) return 0; for (var i = 0; i < B.rows.length; i++) if (B.rows[i].me) return i + 1; return 0; }
  function draw() {
    var h = document.querySelector('#page-league .lg'); if (h) h.innerHTML = page();
    home();
  }
  function page() {
    var out = '<div class="lg-hero"><span class="lg-badge">🏆 Weekly league</span><h1>' + (B ? (B.rows.length > 1 ? 'You’re #' + myRank() + ' this week' : 'Your league this week') : 'Study more than your friends') + '</h1><p>Every coin you earn this week by studying is 1 point. The top score on Sunday night wins. A new week starts every Monday.</p>' +
      (B ? '<div class="lg-chips"><span>⏳ ' + left() + '</span><span>⭐ ' + ((B.rows.filter(function (r) { return r.me; })[0] || {}).pts || 0) + ' points</span></div>' : '') + '</div>';
    if (!signedIn()) return out + '<div class="lg-card lg-in"><b>Sign in to play</b><p>The league needs your free StudyStarx account, so your points and friends are saved.</p><button type="button" class="lg-b p" data-lg="signin">Sign in or create an account</button></div>';
    if (!B) return out + '<div class="lg-card">' + (err ? '<p class="lg-err">' + esc(err) + '</p><button type="button" class="lg-b" data-lg="reload">Try again</button>' : '<p class="lg-load"><i></i>Loading your league…</p>') + '</div>';
    out += '<div class="lg-grid"><div class="lg-card"><div class="lg-h"><h2>This week</h2><small>' + B.rows.length + ' player' + (B.rows.length === 1 ? '' : 's') + '</small></div><ol class="lg-rows">' + B.rows.map(function (r, i) {
      var medal = r.pts > 0 ? ['🥇', '🥈', '🥉'][i] || '' : '';
      return '<li class="' + (r.me ? 'me' : '') + '"><span class="lg-rk">' + (medal || (i + 1)) + '</span><span class="lg-av">' + esc(r.name.charAt(0).toUpperCase()) + '</span><span class="lg-nm">' + esc(r.name) + (r.me ? ' <em>you</em>' : '') + '</span><b>' + r.pts + '</b>' + (r.code ? '<button type="button" class="lg-x" data-lg="rm" data-c="' + esc(r.code) + '" data-n="' + esc(r.name) + '" aria-label="Remove ' + esc(r.name) + '">✕</button>' : '') + '</li>';
    }).join('') + '</ol>' + (B.rows.length === 1 ? '<p class="lg-empty">Add a friend with their code to start competing. Until then, try to beat your own score from last week.</p>' : '') +
      (B.lastWinner ? '<p class="lg-last">👑 Last week’s winner: <b>' + esc(B.lastWinner.me ? 'You' : B.lastWinner.name) + '</b> with ' + B.lastWinner.pts + ' points</p>' : '') + '</div>';
    out += '<div class="lg-side"><div class="lg-card"><h2>Your friend code</h2><div class="lg-code"><b>' + esc(B.code) + '</b><button type="button" class="lg-b" data-lg="copy">Copy</button></div><p class="lg-s">Send it to friends. When they add it, you’re both in each other’s league.</p></div>' +
      '<div class="lg-card"><h2>Add a friend</h2><form class="lg-add" data-lg="add"><input maxlength="6" placeholder="Their 6-letter code" aria-label="Friend code" autocomplete="off"><button type="submit" class="lg-b p"' + (busy ? ' disabled' : '') + '>Add</button></form>' + (msg ? '<p class="lg-msg">' + esc(msg) + '</p>' : '') + '</div>' +
      '<div class="lg-card"><h2>How to earn points</h2><ul class="lg-how"><li>🏝️ StudyQuest questions and boss battles</li><li>🃏 Flashcard reviews</li><li>✅ Ticking off exam chapters</li><li>🔒 Focus Lock sessions</li><li>⚡ The 5-minute starter</li></ul><p class="lg-s">Up to 600 points a day count, so studying every day beats one long day. Your points update when you close the app or open this page.</p></div></div></div>';
    return out;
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
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-lg]'); if (!b || b.tagName === 'FORM') return;
    var a = b.dataset.lg;
    if (a === 'open') { try { go('league'); } catch (er) {} }
    else if (a === 'signin') { try { window.sfOpenLogin ? sfOpenLogin() : go('settings'); } catch (er) {} }
    else if (a === 'reload') load(true);
    else if (a === 'copy') { var code = B && B.code; if (!code) return; var t = 'Join my StudyStarx league! My friend code is ' + code; (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { msg = ''; try { sfNotify('Copied. Send it to your friends.'); } catch (er) {} }).catch(function () { window.sfAskText('Copy this and send it to your friends', t, { title: 'Your friend code', readonly: true, ok: 'Done', cancel: null }); }); }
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
