(function(){
  /* "Don't feel like studying?" — a tiny 5-minute start on Home. Uses only the student's own flashcards,
     saved quiz questions and chapters, so it never uses AI. */
  if (window.__sf5) return; window.__sf5 = 1;
  var LEN = 300, st = null, tm = null;
  function D() { try { return typeof data !== 'undefined' ? data : window.data; } catch (e) { return window.data; } }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function quizzes() { try { if (typeof customQuizzes !== 'undefined' && Array.isArray(customQuizzes)) return customQuizzes; } catch (e) {} return window.customQuizzes || []; }
  function pool() {
    var d = D() || {}, out = [];
    var fc = (d.flashcards || []).filter(function (c) { return c && c.front && c.back; });
    var fresh = fc.filter(function (c) { return !c.learned; }), old = fc.filter(function (c) { return c.learned; });
    shuffle(fresh).concat(shuffle(old)).slice(0, 12).forEach(function (c) { out.push({ t: 'card', f: c.front, b: c.back }); });
    var qs = []; quizzes().forEach(function (q) { (q.questions || []).forEach(function (x) { if (x && x.text && Array.isArray(x.options) && x.options.length >= 2 && x.options[x.correct] != null) qs.push({ t: 'mcq', q: x.text, o: x.options, c: x.correct, e: x.explain || '' }); }); });
    shuffle(qs).slice(0, 12).forEach(function (x) { out.push(x); });
    // mix: card, card, question, card, question...
    var cards = out.filter(function (x) { return x.t === 'card'; }), mcq = out.filter(function (x) { return x.t === 'mcq'; }), mix = [];
    while (cards.length || mcq.length) { if (cards.length) mix.push(cards.shift()); if (cards.length && mix.length % 3 === 1) mix.push(cards.shift()); if (mcq.length) mix.push(mcq.shift()); }
    // something to remember, from their exams or subjects
    var chs = [];
    try { var ex = (d.exams || []).slice().sort(function (a, b) { return String(a.date).localeCompare(String(b.date)); }); ex.forEach(function (e) { var c = (d.exCh || {})[e.subject]; if (c) c.list.forEach(function (ch) { if (!c.done[ch]) chs.push(ch + ' (' + e.subject + ')'); }); }); } catch (e) {}
    if (!chs.length) chs = ((d.profile || {}).subjects || ['your favourite subject']).map(function (s) { return 'one topic in ' + s; });
    shuffle(chs).slice(0, 6).forEach(function (ch, i) { mix.splice(Math.min(mix.length, 3 + i * 4), 0, { t: 'recall', ch: ch }); });
    return mix;
  }
  function el() {
    var bg = document.getElementById('sf5');
    if (!bg) {
      bg = document.createElement('div'); bg.id = 'sf5'; bg.className = 'g5-bg'; bg.hidden = true; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true'); bg.setAttribute('aria-label', 'Just 5 minutes');
      bg.innerHTML = '<div class="g5"></div>'; document.body.appendChild(bg);
      bg.addEventListener('click', click);
    }
    return bg;
  }
  function open() {
    st = { view: 'intro', q: [], i: 0, did: 0, left: LEN, end: 0, flip: false, pick: null, rounds: 0, logged: 0 };
    var bg = el(); bg.hidden = false; document.documentElement.classList.add('g5-open'); requestAnimationFrame(function () { bg.classList.add('on'); }); draw();
  }
  function close() {
    logTime(); clearInterval(tm); tm = null; st = null;
    var bg = el(); bg.classList.remove('on'); document.documentElement.classList.remove('g5-open'); setTimeout(function () { bg.hidden = true; }, 200);
  }
  function logTime() {
    if (!st || !st.end) return;
    var used = LEN * (st.rounds + 1) - Math.max(0, st.left), mins = Math.floor(used / 60) - st.logged;
    if (mins < 1) return; st.logged += mins;
    try { var d = D(); d.sessions = d.sessions || []; d.sessions.push({ date: typeof today === 'function' ? today() : new Date().toISOString().slice(0, 10), minutes: mins, mode: 'starter' }); persist(); } catch (e) {}
  }
  function start() {
    st.view = 'go'; st.end = Date.now() + LEN * 1000; st.left = LEN;
    if (!st.q.length || st.i >= st.q.length) { st.q = pool(); st.i = 0; }
    clearInterval(tm); tm = setInterval(tick, 250); draw();
  }
  function tick() {
    if (!st) return clearInterval(tm);
    var l = Math.max(0, Math.ceil((st.end - Date.now()) / 1000)); if (l === st.left) return; st.left = l;
    var r = document.querySelector('#sf5 .g5-ring'); if (r) ring(r);
    if (l <= 0) { clearInterval(tm); tm = null; st.view = 'done'; logTime(); try { window.dispatchEvent(new CustomEvent('sf:reward', { detail: { coins: 5, src: 'review' } })); } catch (e) {} draw(); }
  }
  function ring(r) { var p = st.left / LEN, m = Math.floor(st.left / 60), s = st.left % 60; r.style.setProperty('--p', (p * 100).toFixed(2)); r.querySelector('b').textContent = m + ':' + String(s).padStart(2, '0'); }
  function item() { if (st.i >= st.q.length) { st.q = st.q.concat(pool()); } return st.q[st.i]; }
  function draw() {
    var box = document.querySelector('#sf5 .g5'); if (!box || !st) return; var h = '';
    if (st.view === 'intro') {
      h = '<button type="button" class="g5-x" data-g5="close" aria-label="Close">✕</button><div class="g5-hi"><div class="g5-em">🫠</div><h2>Don’t feel like studying?</h2><p>That’s normal. Just do <b>5 minutes</b>: a few flashcards and quick questions. Starting is the hardest part.</p>' +
        '<button type="button" class="g5-go" data-g5="start">Start 5 minutes</button><button type="button" class="g5-no" data-g5="close">Not now</button><small>Free. Uses no AI.</small></div>';
    } else if (st.view === 'done') {
      h = '<div class="g5-hi"><div class="g5-em">🎉</div><h2>5 minutes done!</h2><p>You did <b>' + st.did + '</b> thing' + (st.did === 1 ? '' : 's') + ' and earned <b>+5 coins</b>. That counts as studying.</p>' +
        '<button type="button" class="g5-go" data-g5="more">5 more minutes</button><button type="button" class="g5-no" data-g5="close">I’m done for now</button></div>';
    } else {
      var it = item(), m = Math.floor(st.left / 60), s = st.left % 60;
      h = '<div class="g5-top"><div class="g5-ring" style="--p:' + (st.left / LEN * 100) + '"><b>' + m + ':' + String(s).padStart(2, '0') + '</b></div><div><b>Just 5 minutes</b><small>' + st.did + ' done</small></div><button type="button" class="g5-x" data-g5="close" aria-label="Stop">✕</button></div>';
      if (it.t === 'card') {
        h += '<div class="g5-k">Flashcard</div><button type="button" class="g5-card' + (st.flip ? ' flip' : '') + '" data-g5="flip"><span>' + esc(st.flip ? it.b : it.f) + '</span><small>' + (st.flip ? 'Answer' : 'Tap to see the answer') + '</small></button>' +
          (st.flip ? '<div class="g5-two"><button type="button" class="g5-no" data-g5="next">Not yet</button><button type="button" class="g5-go" data-g5="next">I knew it</button></div>' : '');
      } else if (it.t === 'mcq') {
        h += '<div class="g5-k">Quick question</div><p class="g5-q">' + esc(it.q) + '</p><div class="g5-opts">' + it.o.map(function (o, i) {
          var c = st.pick == null ? '' : i === it.c ? ' ok' : i === st.pick ? ' bad' : ' dim';
          return '<button type="button" class="g5-o' + c + '" data-g5="pick" data-i="' + i + '"' + (st.pick != null ? ' disabled' : '') + '>' + esc(o) + '</button>';
        }).join('') + '</div>' + (st.pick != null ? (it.e ? '<p class="g5-e">' + esc(it.e) + '</p>' : '') + '<button type="button" class="g5-go" data-g5="next">Next</button>' : '');
      } else {
        h += '<div class="g5-k">Remember</div><p class="g5-q">Write 3 things you remember about <b>' + esc(it.ch) + '</b>. Don’t look at your notes.</p><textarea rows="4" placeholder="Anything you remember counts"></textarea><button type="button" class="g5-go" data-g5="next">Done</button>';
      }
    }
    box.innerHTML = h;
  }
  function click(ev) {
    var b = ev.target.closest('[data-g5]'); if (!b || !st) { if (ev.target.id === 'sf5' && st && st.view !== 'go') close(); return; }
    var a = b.dataset.g5;
    if (a === 'close') close();
    else if (a === 'start') start();
    else if (a === 'more') { st.rounds++; start(); }
    else if (a === 'flip') { st.flip = !st.flip; draw(); }
    else if (a === 'pick') { st.pick = +b.dataset.i; draw(); }
    else if (a === 'next') { st.i++; st.did++; st.flip = false; st.pick = null; draw(); }
  }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && st && !document.querySelector('.sfdl-bg')) close(); });
  // Home: the "Continue" focus button and the minutes ring open this instead of the focus timer.
  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('#sxHome .sxh-ring, .zh-hp .zgo, [data-sf5]'); if (!t) return;
    e.preventDefault(); e.stopPropagation(); open();
  }, true);
  function label() {
    var b = document.querySelector('.zh-hp .zgo'); if (b && !b.__g5) { b.__g5 = 1; b.lastChild && b.lastChild.nodeType === 3 ? (b.lastChild.textContent = 'Just 5 min') : b.appendChild(document.createTextNode('Just 5 min')); b.setAttribute('aria-label', 'Don’t feel like studying? Start with just 5 minutes'); }
    var r = document.querySelector('#sxHome .sxh-ring'); if (r && !r.__g5) { r.__g5 = 1; r.setAttribute('aria-label', 'Don’t feel like studying? Start with just 5 minutes'); }
  }
  setInterval(label, 1500); setTimeout(label, 600);
  document.addEventListener('visibilitychange', function () { if (!document.hidden && st && st.view === 'go') tick(); });
  window.sfJust5 = open;
})();
