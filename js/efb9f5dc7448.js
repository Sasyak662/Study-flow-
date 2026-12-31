/* The Plus page. Uses the real prices from /api/plus and
   the existing buy buttons, so paying works exactly as before. */
(function(){
  try { localStorage.removeItem('sf-pp2'); } catch (e) {}
  document.documentElement.classList.add('pp2');
  var $ = function(s, r){ return (r || document).querySelector(s); };
  function rs(n){ return '₹' + Math.round(n).toLocaleString('en-IN'); }
  function plus(){ try { return !!(window.sfAccount && sfAccount.isPlus && sfAccount.isPlus()); } catch (e) { return false; } }
  var DEF = { prices: { monthly: 350, quarterly: 899, annual: 3999 }, regular: { monthly: 350, quarterly: 899, annual: 3999 } };
  function info(){ return window.sfPlusInfo || window.sfSale || DEF; }
  var sel = 'annual';
  var PLANS = [
    { k: 'monthly', name: 'Monthly', btn: 'premiumMonthly' },
    { k: 'quarterly', name: '3 Months', btn: 'premiumQuarterly' },
    { k: 'annual', name: 'Yearly', btn: 'premiumAnnual' }
  ];
  /* in the phone apps nothing is said about how the website takes payments */
  var WEB = !window.SFNative && !window.SFiOS;
  /* picture, what it is, Free, Plus */
  var ROWS = [
    ['✍️', 'Answers marked', '1 a day', '12 a day'],
    ['🎯', 'AI quizzes', '1 in your first week', 'Any time'],
    ['🗂️', 'AI flashcards', '1 in your first week', 'Any time'],
    ['📤', 'Upload & study', '1 to try', 'Any time, big files too'],
    ['🔮', 'Predicted papers', '', 'For every exam'],
    ['🏝️', 'StudyQuest worlds', '5 worlds', 'All 10 worlds'],
    ['🔒', 'Focus Lock', 'Yes', 'Plus schedules'],
    ['🧭', 'Lessons, quizzes, exam plan', 'Yes', 'Yes']
  ];
  var FAQ = [
    ['🔁', 'It never renews by itself', 'You pay once. When it ends, you decide.'],
    ['💾', 'You keep everything', 'Notes, decks, progress and your island stay yours.'],
    ['🎒', 'Free stays free', 'Quizzes, flashcards, lessons and 5 worlds, always.']
  ].concat(WEB ? [['🛡️', 'Paying is safe', 'Razorpay’s secure page takes the payment. We never see your card or UPI.']] : [['📅', 'Yearly has no daily limit', 'Mark 2 answers one day and 30 the next.']]);
  /* what each plan gives. mo = months, d = days */
  var ADV = {
    monthly: { mo: 1, d: 31, l: ['12 answers marked every day', 'AI quizzes and predicted papers', 'Big past papers and notes', 'StudyQuest worlds 6–10'] },
    quarterly: { mo: 3, d: 93, l: ['Everything in Monthly', '12 answers marked every day for 93 days', 'One payment covers an exam season'] },
    annual: { mo: 12, d: 366, l: ['Everything in Monthly', 'No daily limit: mark 2 one day and 30 the next', 'About 5,400 answers marked in the year'] }
  };
  function dt(t){ var x = new Date(t), h = x.getHours(), M = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], D = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']; return D[x.getDay()] + ' ' + x.getDate() + ' ' + M[x.getMonth()] + ', ' + (h % 12 || 12) + ':' + String(x.getMinutes()).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); }
  /* the offer this student has right now: the one that decides the monthly price, or one they could still get */
  function live(I){
    var now = Date.now(), P = I.prices, G = I.regular, S = I.sale && now < I.sale.endsAt ? I.sale : null, w = I.offer && I.offer.active && now < I.offer.endsAt ? I.offer : null, f = I.focus && I.focus.active && now < I.focus.endsAt ? I.focus : null;
    var y = (I.why && I.why.monthly && I.why.monthly.from) || (w ? 'welcome' : S && S.auto ? 'event' : 'regular');
    if (y === 'focus' && f) return { kind: 'focus', icon: '🔒', name: 'Focus Lock reward', end: f.endsAt, have: true, why: 'you finished your first 45-minute focus session', after: G.monthly };
    if (y === 'welcome' && w) return { kind: 'welcome', icon: S && !S.auto ? S.icon || '🎄' : '⭐', name: S && !S.auto ? S.name : 'Your welcome offer', end: w.endsAt, have: true, why: w.pct === 800 ? 'you found the star' : 'you played Find the Star', after: S && !S.auto ? S.after.monthly : S ? S.best.monthly : G.monthly };
    if (S && S.auto) return { kind: 'event', icon: S.icon, name: S.name, end: S.endsAt, have: true, why: 'the ' + S.name + ' is on for everyone', after: S.after.monthly };
    if (S) return { kind: 'play', icon: S.icon || '🎄', name: S.name, end: S.endsAt, have: false, from: S.best.monthly, after: S.after.monthly };
    if (I.canPlay || !I.offer) return { kind: 'play', icon: '⭐', name: 'Welcome offer', end: 0, have: false, from: ((I.tiers || {})[800] || {}).monthly || 0, after: G.monthly };
    return null;
  }
  /* one clear number: days, then hours, then minutes and seconds */
  function left(ms){ var s = Math.floor(ms / 1e3), d = Math.floor(s / 86400), h = Math.floor(s / 3600), m = Math.floor(s / 60); return d >= 1 ? [d, d === 1 ? 'day left' : 'days left'] : h >= 1 ? [h, h === 1 ? 'hour left' : 'hours left'] : m >= 1 ? [m + ':' + String(s % 60).padStart(2, '0'), 'minutes left'] : [s, 'seconds left']; }

  /* ---------- the exam answer that gets marked ---------- */
  var QA = {
    q: 'Explain how the small intestine is adapted for absorbing food.', of: 4,
    a: [['The small intestine has villi, which give it a large surface area.', 1], ['The walls are one cell thick.', 1]],
    fix: ['The thin walls mean food molecules only diffuse a short distance.', 'Lots of capillaries carry the food away and keep the concentration gradient steep.'],
    why: ['Says why thin walls help', 'Links blood supply to the gradient']
  };
  function paper(){
    return '<div class="pap" id="pp2pap" data-s="0"><div class="pq"><span>' + QA.q + '</span><b>[4]</b></div><div class="hwa">' +
      QA.a.map(function(x, i){ return '<p class="hwl" style="--d:' + (i * .5) + 's">' + x[0] + '<i class="hwt">✓</i></p>'; }).join('') +
      QA.fix.map(function(x, i){ return '<p class="hwl hwx" style="--d:' + (i * .7) + 's"><span>' + x + '</span><i class="hwt">✓</i><em>' + QA.why[i] + ' <b>+1</b></em></p>'; }).join('') +
      '</div><div class="sc" aria-live="polite"><b id="pp2sc">?</b><small>/4</small></div></div>';
  }
  function setPaper(n){
    var p = $('#pp2pap'), b = $('#pp2mark'), t = $('#pp2say'); if (!p) return;
    p.dataset.s = n;
    if (n === 1) { setTimeout(function(){ if (p.dataset.s === '1') $('#pp2sc').textContent = '2'; }, 1100); b.textContent = 'Show me the missing 2 marks'; t.textContent = 'Good answer, but it only gets half the marks.'; }
    if (n === 2) { setTimeout(function(){ if (p.dataset.s === '2') $('#pp2sc').textContent = '3'; }, 700); setTimeout(function(){ if (p.dataset.s === '2') $('#pp2sc').textContent = '4'; }, 1500); b.textContent = 'Now do this with my answers'; t.textContent = 'Two sentences were worth 2 marks. That is what Plus finds in your own work, 12 times a day.'; }
  }
  /* ---------- days until the exam ---------- */
  var days = 0, exName = '';
  function nextExam(){
    try { var D = window.data || data, t0 = new Date(); t0.setHours(0, 0, 0, 0);
      return (D.exams || []).map(function(e){ var p = String(e.date || '').split('-'); return { s: e.subject || '', n: Math.round((new Date(+p[0], +p[1] - 1, +p[2]) - t0) / 864e5) }; }).filter(function(e){ return e.n > 0 && e.n <= 365; }).sort(function(a, b){ return a.n - b.n; })[0] || null; } catch (e) { return null; }
  }
  function fit(n){ return n <= 31 ? 'monthly' : n <= 93 ? 'quarterly' : 'annual'; }
  function stack(n){ var h = '', k = Math.max(1, Math.min(40, n)); for (var i = 0; i < k; i++) h += '<i style="--r:' + ((i * 37 % 7) - 3) * .5 + 'deg;--x:' + ((i * 53 % 9) - 4) + 'px"></i>'; return h; }
  function plan(){
    var P = (info().prices || DEF.prices), k = fit(days), a = ADV[k], nm = PLANS.filter(function(x){ return x.k === k; })[0].name, per = P[k] / a.d;
    var f = days, p = k === 'annual' ? Math.min(5400, days * 15) : days * 12;
    if (k === 'annual') p = 5400;
    $('#pp2d').textContent = days; $('#pp2dl').textContent = days === 1 ? 'day' : 'days';
    $('#pp2f').textContent = f.toLocaleString('en-IN'); $('#pp2p').textContent = (k === 'annual' ? 'about ' : '') + p.toLocaleString('en-IN');
    var sf = $('#pp2sf'), sp = $('#pp2sp'), nf = Math.max(1, Math.round(days / 30)), np = Math.max(6, Math.min(40, Math.round((k === 'annual' ? 40 : days * 12 / 28))));
    if (sf.childElementCount !== nf) sf.innerHTML = stack(nf); if (sp.childElementCount !== np) sp.innerHTML = stack(np);
    $('#pp2fit').innerHTML = '<b>' + nm + ' covers it.</b> ' + rs(P[k]) + ' once, which is about ' + rs(per) + ' a day.';
  }
  var WORLDS = [['volcano', 'Volcano Forge', 6], ['sky', 'Sky Citadel', 7], ['coral', 'Coral Kingdom', 8], ['neon', 'Neon Metro', 9], ['galaxy', 'Galaxy Station', 10]];
  var peek = false, OS = null, osAt = 0;
  function owner(){ try { return !!(sfAccount.info() || {}).owner; } catch (e) { return false; } }

  function build(){
    var pg = document.getElementById('page-premium'); if (!pg || $('#pp2', pg)) return;
    var ex = nextExam(); days = ex ? ex.n : 60; exName = ex ? ex.s : ''; sel = fit(days);
    var w = document.createElement('div'); w.id = 'pp2';
    w.innerHTML =
      '<section class="own" id="pp2own" hidden></section>' +
      '<section class="h" id="pp2h"><div class="ht"><h1>There are 2 marks hiding in this answer.</h1><p id="pp2say">Plus reads your handwritten answers like an examiner and shows you the exact words that win the missing marks.</p><div class="hb"><button type="button" class="go" id="pp2mark">Mark this answer</button><button type="button" class="lk" data-to="pp2pl">See the plans</button></div></div>' + paper() + '</section>' +
      '<section class="x" id="pp2x" hidden></section>' +
      '<section class="done" id="pp2done" hidden><b>✓ Plus is active</b><span>Everything below is unlocked for you. Thank you for supporting StudyStarX.</span></section>' +
      '<section class="dy" id="pp2dy"><div class="dl"><h2>' + (exName ? 'Your ' + String(exName).replace(/[<>&"]/g, '') + ' exam is in' : 'My exam is in') + ' <span class="dn"><b id="pp2d"></b> <span id="pp2dl"></span></span></h2><input type="range" id="pp2r" min="1" max="365" step="1" aria-label="Days until your exam"><p class="ft" id="pp2fit" aria-live="polite"></p></div>' +
        '<div class="ps"><div class="pc"><div class="stk" id="pp2sf"></div><b id="pp2f"></b><span>answers marked on Free</span></div><div class="pc g"><div class="stk" id="pp2sp"></div><b id="pp2p"></b><span>answers marked with Plus</span></div></div></section>' +
      '<section class="pl" id="pp2pl"><h2>Pick how long you want it</h2><div class="cards" role="radiogroup" aria-label="Plans">' +
        PLANS.map(function(p){ return '<button type="button" class="c' + (p.best ? ' best' : '') + '" role="radio" data-k="' + p.k + '"><span class="bd" data-bd></span><span class="n">' + p.name + '</span><span class="pr"><b data-p></b><s data-r></s></span><span class="pe" data-pe></span><ul>' + ADV[p.k].l.map(function(x){ return '<li>' + x + '</li>'; }).join('') + '</ul><i class="dot" aria-hidden="true"></i></button>'; }).join('') +
      '</div><div class="cta"><button type="button" class="go" id="pp2go"></button><p class="sec">' + (WEB ? '🔒 One payment by UPI, card or net banking, on Razorpay. It never renews by itself.' : 'One payment. It never renews by itself.') + '</p></div></section>' +
      '<section class="wd"><h2>Five more worlds in StudyQuest</h2><p class="sb">Free stops at world 5. Plus opens the rest, and new questions keep coming.</p><div class="wg">' + WORLDS.map(function(x){ return '<figure class="w-' + x[0] + '"><img src="/js/world-' + x[0] + '.webp" alt="" loading="lazy"><figcaption><small>World ' + x[2] + '</small>' + x[1] + '</figcaption></figure>'; }).join('') + '</div></section>' +
      '<section class="t"><h2>What changes with Plus</h2><div class="vs"><div class="vh" aria-hidden="true"><span></span><b>Free</b><b class="p">Plus</b></div>' +
        ROWS.map(function(r){ return '<div class="vr"><span class="vi" aria-hidden="true">' + r[0] + '</span><b>' + r[1] + '</b><span class="vf' + (r[2] ? '' : ' no') + '">' + (r[2] || 'Not included') + '</span><span class="vp">' + r[3] + '</span></div>'; }).join('') + '</div></section>' +
      '<section class="cr" id="pp2cr"><h2>Not ready for Plus? Get credits</h2><p>2 credits mark an answer, or make a quiz or a flashcard set. They never run out of time.</p><div class="crg">' +
        [['buyCredits500', '500', '250 answers, quizzes or decks', '₹199', 3], ['buyCredits1500', '1,500', '750 answers, quizzes or decks', '₹499', 6]].map(function(c, i){ return '<button type="button" data-b="' + c[0] + '" class="k' + i + '"><span class="coins" aria-hidden="true">' + new Array(c[4] + 1).join('<i></i>') + '</span><b>' + c[1] + '<small>credits</small></b><span class="cw2">' + c[2] + '</span><em>' + c[3] + '</em>' + (i ? '<u>Best value</u>' : '') + '</button>'; }).join('') + '</div></section>' +
      '<section class="q"><h2>Good to know</h2><div class="qg">' + FAQ.map(function(f){ return '<div><i aria-hidden="true">' + f[0] + '</i><b>' + f[1] + '</b><p>' + f[2] + '</p></div>'; }).join('') + '</div></section>' +
      '<p class="fine">Prices include GST where applicable. Yearly: 10,950 AI credits, about 5,400 markings. AI quizzes and flashcards use 2 credits and predicted papers 3 to 5.</p>';
    pg.insertBefore(w, pg.firstChild);
    /* the bar sits directly on the window: inside the page it scrolled away with the text */
    var st = document.createElement('div'); st.className = 'pp2bar'; st.id = 'pp2st'; st.hidden = true; st.innerHTML = '<span id="pp2stt"></span><button type="button" class="go" data-buy></button>';
    document.body.appendChild(st); st.addEventListener('click', function(e){ if (e.target.closest('[data-buy]')) buy(); });

    function buy(){ var p = PLANS.filter(function(x){ return x.k === sel; })[0], b = document.getElementById(p.btn); if (b) b.click(); }
    function to(id){ var e = document.getElementById(id); if (e) e.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', block: 'center' }); }
    w.addEventListener('click', function(e){
      var c = e.target.closest('.c[data-k]'); if (c) { sel = c.dataset.k; render(true); return; }
      if (e.target.closest('#pp2go')) return buy();
      if (e.target.closest('#pp2mark')) { var s = +$('#pp2pap').dataset.s; if (s < 2) return setPaper(s + 1); try { go('coach'); } catch (x) {} return; }
      var t = e.target.closest('[data-to]'); if (t) return to(t.dataset.to);
      if (e.target.closest('[data-peek]')) { peek = !peek; render(true); return; }
      if (e.target.closest('[data-dash]')) { try { go('settings'); } catch (x) {} return; }
      var cb = e.target.closest('[data-b]'); if (cb) { var bb = document.getElementById(cb.dataset.b); if (bb) bb.click(); }
    });
    var r = $('#pp2r'); r.value = days; function bar(){ r.style.setProperty('--v', (r.value - 1) / 364 * 100 + '%'); }
    r.addEventListener('input', function(){ days = +r.value; bar(); sel = fit(days); render(true); }); bar();
    render(true);
  }
  function ownerBox(){
    var o = $('#pp2own'), n = OS || {}, a = n.accounts || {}, v = n.visits || {}, ac = n.active || {}, s = n.sales || {};
    if (Date.now() - osAt > 6e4) { osAt = Date.now(); fetch('/api/account', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"action":"ownerstats"}' }).then(function(r){ return r.ok ? r.json() : null; }).then(function(j){ if (j) { OS = j; render(true); } }).catch(function(){}); }
    function N(x){ return x == null ? '–' : (+x).toLocaleString('en-IN'); }
    var h = '<div class="oh"><span class="cw">👑</span><div><h1>You own this.</h1><p>Owner plan: every feature, every world and every theme, with no daily limits. It never ends.</p></div></div>' +
      '<div class="os"><div><b>∞</b><span>markings a day</span></div><div><b>' + N(a.plus) + '</b><span>Plus members</span></div><div><b>' + N(ac.today) + '</b><span>studied today</span></div><div><b>' + N(v.today) + '</b><span>visitors today</span></div><div><b>' + (s.ok ? N(s.books) : '–') + '</b><span>books sold</span></div></div>' +
      '<div class="ob"><button type="button" class="go" data-dash>Open my dashboard</button><button type="button" class="lk" data-peek>' + (peek ? 'Hide what students see' : 'Show what students see') + '</button></div>';
    if (o._h !== h) { o._h = h; o.innerHTML = h; }
  }
  var last = '';
  function render(force){
    var w = document.getElementById('pp2'); if (!w) return;
    var I = info(), P = I.prices || DEF.prices, G = I.regular || DEF.regular, S = I.sale && Date.now() < I.sale.endsAt ? I.sale : null, own = owner(), isP = plus() && !(own && peek);
    var key = JSON.stringify([P, G, !!S, sel, isP, own, peek, I.offer && I.offer.active, I.focus && I.focus.active, I.canPlay]);
    if (own) ownerBox();
    if (force || key !== last) {
      last = key;
      $('#pp2own').hidden = !own; w.classList.toggle('owned', own && !peek);
      w.querySelectorAll('.c[data-k]').forEach(function(c){
        var k = c.dataset.k, p = P[k], g = G[k], m = ADV[k].mo, sv = P.monthly * m - p, bd = $('[data-bd]', c);
        $('[data-p]', c).textContent = rs(p);
        var r = $('[data-r]', c); r.textContent = g > p ? rs(g) : ''; r.hidden = !(g > p);
        $('[data-pe]', c).textContent = m > 1 ? rs(p / m) + ' a month' + (sv > 0 ? ', ' + rs(sv) + ' less than paying monthly' : '') : '31 days, one payment';
        var t = k === fit(days) ? 'Covers your exam' : ''; bd.textContent = t; bd.hidden = !t;
        c.setAttribute('aria-checked', String(k === sel)); c.classList.toggle('sel', k === sel);
      });
      var pl = PLANS.filter(function(x){ return x.k === sel; })[0], lab = 'Get ' + pl.name + ' Plus <span>' + rs(P[sel]) + '</span>';
      $('#pp2go').innerHTML = lab; $('#pp2st [data-buy]').innerHTML = 'Get Plus <span>' + rs(P[sel]) + '</span>'; $('#pp2stt').innerHTML = '<b>' + pl.name + '</b>' + (sel === 'monthly' ? '31 days' : rs(P[sel] / ADV[sel].mo) + ' a month');
      plan();
      $('#pp2pl').hidden = $('#pp2dy').hidden = isP; $('#pp2h').hidden = own && !peek; $('#pp2done').hidden = !isP || own;
    }
    var x = $('#pp2x'), o = isP ? null : live(I);
    if (o && !(o.kind === 'play' && !o.from)) {
      var xc = 'x k-' + (o.icon === '🎄' ? 'xmas' : o.kind); if (x.className !== xc) x.className = xc;
      var lapse = o.end ? 'It ends ' + dt(o.end) + '. ' : '';
      var html = '<div class="xl"><span class="xk">' + o.icon + ' ' + o.name + '</span>' + (o.have ?
          '<b>Plus is ' + rs(P.monthly) + ' a month for you</b><span class="xs">Normally ' + rs(G.monthly) + '. ' + lapse + 'Then it goes up to ' + rs(o.after) + '.</span>' :
          '<b>Play Find the Star for Plus from ' + rs(o.from) + ' a month</b><span class="xs">' + (I.canPlay ? 'One go for each account. The star card gets the best price. ' : 'Sign in, then play once. ') + (o.end ? lapse + 'Then Plus is ' + rs(o.after) + '.' : 'Your price lasts 48 hours.') + '</span>' + (I.canPlay ? '<button type="button" id="sfOfferPlay" class="xp">🎁 Play Find the Star</button>' : '')) + '</div>';
      if (o.end) html += '<div class="cd" role="timer"><b></b><small></small></div>';
      if (x._h !== html) { x._h = html; x.innerHTML = html; } if (x.hidden) x.hidden = false;
      if (o.end) { var T = left(Math.max(0, o.end - Date.now())), c1 = $('.cd b', x), c2 = $('.cd small', x); if (c1.textContent !== String(T[0])) c1.textContent = T[0]; if (c2.textContent !== T[1]) c2.textContent = T[1]; }
    } else if (!x.hidden) x.hidden = true;
  }
  /* the buy bar appears once the plans have been scrolled past. Watched by the browser, so scrolling itself does no work */
  var past = false, io = null;
  function open(){ return document.body.dataset.sfpage === 'premium'; }
  function stick(){
    var s = $('#pp2st'), p = $('#pp2pl'); if (!s || !p) return;
    if (!io && window.IntersectionObserver) { io = new IntersectionObserver(function(e){ e = e[e.length - 1]; past = !e.isIntersecting && e.boundingClientRect.bottom < 60 && e.boundingClientRect.height > 0; stick(); }, { rootMargin: '-60px 0px 0px 0px' }); io.observe(p); }
    var off = !(past && open() && !p.hidden); if (s.hidden !== off) { s.hidden = off; $('#pp2').classList.toggle('barred', !off); }
  }
  var css = document.createElement('style'); css.id = 'pp2-css';
  css.textContent =
  '@font-face{font-family:"SF Hand";src:url(/fonts/kalam-latin-400-normal.woff2) format("woff2");font-display:swap}' +
  'html.pp2 #page-premium>:not(#pp2){display:none!important}#pp2 [hidden]{display:none!important}' +
  '#pp2st{--gd:#d99200;font-family:Inter,system-ui,sans-serif}#pp2{--n:#0b1b4d;--b:#1d4ed8;--g:#ffc21a;--gd:#d99200;--t:#0d1b3d;--m:#55628a;max-width:1080px;margin:0 auto;padding:4px 0 40px;font-family:Inter,system-ui,sans-serif;color:var(--t);display:flex;flex-direction:column;gap:44px}' +
  '#pp2 h1,#pp2 h2{font-family:"Plus Jakarta Sans",Inter,sans-serif;font-weight:800;letter-spacing:-.025em;text-wrap:balance}#pp2 h2{margin:0 0 16px;font-size:28px;line-height:1.15}#pp2 .sb{margin:-8px 0 18px;font-size:15.5px;color:#c9d6ff}' +
  ':is(#pp2,#pp2st) .go{all:unset;box-sizing:border-box;cursor:pointer;text-align:center;padding:16px 24px;border-radius:16px;font:800 16.5px Inter;color:#2a1c00;background:linear-gradient(180deg,#ffd24a,#ffb300);box-shadow:0 5px 0 var(--gd),0 16px 30px -14px rgba(255,180,0,.7);transition:transform .1s,box-shadow .1s}:is(#pp2,#pp2st) .go:hover{filter:brightness(1.05)}:is(#pp2,#pp2st) .go:active{transform:translateY(4px);box-shadow:0 1px 0 var(--gd)}:is(#pp2,#pp2st) .go:focus-visible,#pp2 .lk:focus-visible{outline:3px solid #fff;outline-offset:3px}:is(#pp2,#pp2st) .go span{margin-left:8px;padding:4px 9px;border-radius:9px;background:rgba(0,0,0,.11)}' +
  '#pp2 .lk{all:unset;cursor:pointer;padding:14px 12px;font:700 15px Inter;color:#fff;text-decoration:underline;text-underline-offset:5px;text-decoration-color:rgba(255,255,255,.4)}' +
  /* hero + paper */
  '#pp2 .h{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);gap:48px;align-items:center;padding:26px 0 10px;color:#fff}#pp2 .h h1{margin:0 0 16px;font-size:clamp(32px,4.4vw,52px);line-height:1.04}#pp2 .ht p{margin:0;font-size:17px;line-height:1.55;color:#d5e1ff;max-width:44ch;min-height:4.7em}#pp2 .hb{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;margin-top:20px}' +
  '#pp2 .pap{position:relative;padding:26px 28px 30px 64px;min-height:380px;box-sizing:border-box;border-radius:6px;color:#1b2a55;background:linear-gradient(90deg,transparent 47px,#f3a7a0 47px 48.5px,transparent 48.5px),repeating-linear-gradient(180deg,transparent 0 33px,#cfdcf2 33px 34px),#fffef9;background-position:0 0,0 14px,0 0;box-shadow:0 40px 70px -30px rgba(0,0,0,.75),0 2px 0 #e6e2d3;transform:rotate(1.6deg);transition:transform .5s cubic-bezier(.2,1.3,.4,1)}#pp2 .pap[data-s="1"]{transform:rotate(-.6deg)}#pp2 .pap[data-s="2"]{transform:rotate(.4deg)}' +
  '#pp2 .pq{display:flex;gap:12px;justify-content:space-between;font:700 15px/1.45 Inter;padding-right:78px;min-height:52px}#pp2 .pq b{white-space:nowrap}#pp2 .hwa{display:block;padding-top:14px}#pp2 p.hwl{display:block;position:relative;margin:0 0 6px;text-align:left;max-width:none;font:400 20px/34px "SF Hand",cursive;color:#1e3a9c;padding-right:34px}#pp2 .hwt{position:absolute;right:0;bottom:0;font:800 26px/34px Inter;font-style:normal;color:#0f9a55;opacity:0;transform:scale(2.4) rotate(-14deg)}' +
  '#pp2 .pap[data-s="1"] .hwt,#pp2 .pap[data-s="2"] .hwt{opacity:1;transform:none;transition:all .3s cubic-bezier(.3,1.6,.5,1) calc(.25s + var(--d))}#pp2 p.hwl.hwx{color:#0b7a45;max-height:0;opacity:0;margin:0;overflow:hidden}#pp2 .hwx .hwt{opacity:0!important}#pp2 .hwx span{background:linear-gradient(transparent 55%,rgba(255,206,60,.65) 55% 92%,transparent 92%) no-repeat 0 0/0 100%}#pp2 .hwx em{display:block;font:700 12.5px/22px Inter;font-style:normal;color:#8a5a00}#pp2 .hwx em b{color:#0f9a55}' +
  '#pp2 .pap[data-s="2"] p.hwl.hwx{max-height:130px;opacity:1;margin:0 0 6px;transition:max-height .5s var(--d),opacity .4s var(--d)}#pp2 .pap[data-s="2"] .hwx span{background-size:100% 100%;transition:background-size .9s ease-out calc(.35s + var(--d))}#pp2 .pap[data-s="2"] .hwx .hwt{opacity:1!important;bottom:auto;top:0}' +
  '#pp2 .sc{position:absolute;top:16px;right:18px;width:74px;height:74px;border-radius:50%;border:3px solid #d63a2e;color:#d63a2e;display:flex;align-items:baseline;justify-content:center;padding-top:17px;box-sizing:border-box;transform:rotate(-9deg);font-family:"SF Hand",cursive;background:rgba(255,254,249,.8);transition:border-color .3s,color .3s}#pp2 .sc b{font-size:34px;line-height:1;font-weight:400}#pp2 .sc small{font-size:20px}#pp2 .pap[data-s="2"] .sc{border-color:#0f9a55;color:#0f9a55}' +
  /* offer strip */
  '#pp2 .x{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px 20px;padding:18px 22px;border-radius:18px;background:linear-gradient(120deg,#12389f,#1d5be0);color:#fff}#pp2 .x.k-xmas{background:linear-gradient(120deg,#0b5a32,#13874a)}#pp2 .x.k-event{background:linear-gradient(120deg,#b45309,#d97706)}#pp2 .xl{display:flex;flex-direction:column;gap:4px}#pp2 .xk{font:800 14px Inter;color:var(--g)}#pp2 .k-event .xk{color:#fff}#pp2 .xl b{font:800 20px/1.2 "Plus Jakarta Sans",Inter,sans-serif}#pp2 .xs{font-size:14px;color:#eef4ff}#pp2 .xp{margin-top:8px;align-self:flex-start;padding:10px 17px;border-radius:12px;border:0;background:#fff;color:#0b3a7a;font:800 14px Inter;cursor:pointer}' +
  '#pp2 .cd{display:grid;justify-items:center;min-width:118px;padding:12px 18px;border-radius:18px;background:#fff;color:#0d1b3d}#pp2 .cd b{font:800 40px/1 "Plus Jakarta Sans",Inter;letter-spacing:-.03em;font-variant-numeric:tabular-nums}#pp2 .cd small{font:700 14px Inter;margin-top:3px;color:#55628a}' +
  '#pp2 .done{padding:18px 22px;border-radius:18px;background:#e6f8ee;border:1px solid #9fdfb9;display:flex;flex-direction:column;gap:4px;color:#0b5a32}#pp2 .done b{font-size:17px}' +
  /* days slider + stacks */
  '#pp2 .dy{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:40px;align-items:end;padding:32px 34px 30px;border-radius:26px;color:#fff;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14)}#pp2 .dy h2{font-size:26px;margin-bottom:26px}#pp2 .dn{display:block;color:var(--g);font-size:26px}#pp2 .dn b{font-size:76px;line-height:1.05;letter-spacing:-.05em;font-variant-numeric:tabular-nums}' +
  '#pp2 input[type=range]{-webkit-appearance:none;appearance:none;width:100%;height:14px!important;min-height:0!important;padding:0!important;border:0!important;margin:12px 0;border-radius:9px;cursor:pointer;background:linear-gradient(90deg,var(--g) var(--v,20%),rgba(255,255,255,.2) var(--v,20%))}#pp2 input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:36px;height:36px;border-radius:50%;background:#fff;border:7px solid var(--g);box-shadow:0 6px 16px rgba(0,0,0,.4);box-sizing:border-box}#pp2 input[type=range]::-moz-range-thumb{width:36px;height:36px;border-radius:50%;background:#fff;border:7px solid var(--g);box-sizing:border-box}#pp2 input[type=range]:focus-visible{outline:3px solid #fff;outline-offset:8px}#pp2 .ft{display:block;max-width:none;margin:22px 0 0;font-size:16px;line-height:1.5;color:#dbe6ff}#pp2 .ft b{color:#fff}' +
  '#pp2 .ps{display:grid;grid-template-columns:1fr 1fr;gap:18px;align-items:end;text-align:center}#pp2 .pc b{display:block;margin-top:16px;font:800 30px/1.1 "Plus Jakarta Sans",Inter;letter-spacing:-.03em;font-variant-numeric:tabular-nums}#pp2 .pc.g b{color:var(--g)}#pp2 .pc>span{font-size:14px;color:#c9d6ff}#pp2 .stk{display:flex;flex-direction:column-reverse;align-items:center;min-height:6px}#pp2 .stk i{display:block;width:104px;height:7px;margin-top:-1.5px;border-radius:2px;background:#fffef9;border-bottom:1.5px solid #b9c6de;box-sizing:border-box;transform:translateX(var(--x)) rotate(var(--r))}#pp2 .g .stk i:nth-child(6n){background:#ffe08a}' +
  /* plans */
  '#pp2 .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;align-items:stretch}#pp2 .c{all:unset;box-sizing:border-box;position:relative;cursor:pointer;display:flex;flex-direction:column;padding:26px 22px 22px;border-radius:20px;background:#fff;border:3px solid transparent;color:var(--t);transition:transform .18s,border-color .18s}#pp2 .c:hover{transform:translateY(-3px)}#pp2 .c:focus-visible{outline:3px solid #fff;outline-offset:3px}#pp2 .c.sel{border-color:var(--g);box-shadow:0 0 0 5px rgba(255,194,26,.25)}' +
  '#pp2 .bd{position:absolute;top:-15px;left:18px;font:800 12.5px/1 Inter;color:#2a1c00;background:var(--g);padding:8px 12px;border-radius:9px}#pp2 .n{font:700 16px Inter;color:var(--m)}#pp2 .pr{display:flex;align-items:baseline;gap:9px;margin-top:6px}#pp2 .pr b{font:800 40px/1.05 "Plus Jakarta Sans",Inter;letter-spacing:-.035em}#pp2 .pr s{font:600 16px Inter;color:#76819f}#pp2 .pe{margin-top:4px;font-size:14px;color:#0b7a45;font-weight:600}#pp2 .c ul{list-style:none;margin:16px 0 0;padding:15px 0 0;border-top:1px solid #e6ebf6;display:grid;gap:9px}#pp2 .c li{position:relative;padding-left:25px;font-size:14.5px;line-height:1.4}#pp2 .c li::before{content:"✓";position:absolute;left:2px;color:#0f9a55;font-weight:900}#pp2 .dot{position:absolute;top:24px;right:20px;width:22px;height:22px;border-radius:50%;border:2px solid #b9c4dd;box-sizing:border-box}#pp2 .c.sel .dot{border:7px solid var(--b)}' +
  '#pp2 .cta{display:flex;flex-direction:column;align-items:center;gap:14px;margin-top:26px}#pp2 .cta .go{width:min(460px,100%);padding:19px 24px;font-size:18px}#pp2 .sec{margin:0;font-size:14px;text-align:center;color:#c9d6ff}' +
  /* worlds */
  '#pp2 .wg{display:grid;grid-template-columns:repeat(5,1fr);gap:12px}#pp2 figure{position:relative;margin:0;height:270px;border-radius:18px;overflow:hidden;display:flex;justify-content:center;align-items:flex-end;padding-bottom:62px;box-sizing:border-box}#pp2 figure img{height:176px;width:auto;max-width:92%;object-fit:contain;transition:transform .35s cubic-bezier(.2,1.4,.4,1);filter:drop-shadow(0 14px 12px rgba(0,0,0,.35))}#pp2 figure:hover img{transform:translateY(-8px) scale(1.05)}#pp2 figcaption{position:absolute;left:0;right:0;bottom:0;padding:10px 14px 13px;font:800 15px/1.25 "Plus Jakarta Sans",Inter;color:#fff;background:rgba(4,12,38,.62)}#pp2 figcaption small{display:block;font:600 12.5px Inter;color:#dfe8ff}' +
  '#pp2 .w-volcano{background:radial-gradient(90% 60% at 50% 85%,#ff8b3d,transparent 70%),linear-gradient(#2a0d0a,#8e2413)}#pp2 .w-sky{background:radial-gradient(70% 40% at 50% 80%,#fff,transparent 72%),linear-gradient(#2f7fd6,#a9dcff)}#pp2 .w-coral{background:radial-gradient(90% 60% at 50% 0,#7ff0e4,transparent 70%),linear-gradient(#0f9fae,#053e63)}#pp2 .w-neon{background:radial-gradient(80% 50% at 50% 80%,#19d3ff,transparent 72%),linear-gradient(#050d26,#0b3a6b)}#pp2 .w-galaxy{background:radial-gradient(1.5px 1.5px at 20% 20%,#fff,transparent),radial-gradient(1.5px 1.5px at 70% 12%,#fff,transparent),radial-gradient(1.5px 1.5px at 85% 40%,#fff,transparent),radial-gradient(1.5px 1.5px at 35% 45%,#fff,transparent),radial-gradient(80% 50% at 50% 90%,#2f6bff,transparent 70%),#050a24}' +
  /* free and plus, credits, good to know */
  '#pp2 .t h2,#pp2 .cr h2,#pp2 .q h2,#pp2 .wd h2{font-size:clamp(28px,4vw,38px)}' +
  '#pp2 .vs{display:grid;gap:10px}#pp2 .vh,#pp2 .vr{display:grid;grid-template-columns:52px minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr);gap:10px;align-items:center}#pp2 .vh{color:#dfe8ff;padding:0 12px;text-align:center;font-size:17px}#pp2 .vh span{grid-column:1/3}#pp2 .vh .p{color:#ffd24a}#pp2 .vr{background:#fff;border-radius:20px;padding:10px 12px}#pp2 .vi{font-size:30px;text-align:center}#pp2 .vr>b{font:800 17px/1.25 "Plus Jakarta Sans",Inter}#pp2 .vf,#pp2 .vp{display:grid;place-items:center;min-height:52px;padding:7px 8px;border-radius:14px;text-align:center;font-weight:700;font-size:15px;line-height:1.25}#pp2 .vf{background:#eef2fa;color:#41507a}#pp2 .vf.no{background:none;color:#7b87a5;font-weight:600}#pp2 .vp{background:#ffc83d;color:#2e2100}' +
  '#pp2 .cr>p{margin:-6px 0 20px;font-size:16.5px;color:#dfe8ff}#pp2 .crg{display:grid;grid-template-columns:1fr 1fr;gap:16px}#pp2 .crg button{all:unset;box-sizing:border-box;cursor:pointer;position:relative;display:grid;justify-items:center;text-align:center;gap:4px;padding:26px 16px 20px;border-radius:26px;background:#fff;border-bottom:7px solid #b7c9f5;transition:transform .15s}#pp2 .crg button:hover{transform:translateY(-4px)}#pp2 .crg button:active{transform:translateY(3px)}#pp2 .crg button:focus-visible{outline:3px solid #ffc83d;outline-offset:4px}#pp2 .crg .k1{background:#fff3cc;border-color:#e8a90c}' +
  '#pp2 .coins{display:flex;justify-content:center;height:48px}#pp2 .coins i{width:44px;height:44px;margin-left:-20px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe58a,#ffc83d 60%,#e39b00);box-shadow:inset 0 0 0 4px #ffd96a,0 3px 0 #b87a00}#pp2 .coins i:first-child{margin-left:0}#pp2 .crg b{font:800 44px/1.1 "Plus Jakarta Sans",Inter;letter-spacing:-.04em}#pp2 .crg b small{display:inline;font-size:17px;letter-spacing:0;margin-left:7px}#pp2 .cw2{font-size:14.5px;color:#41507a;font-weight:600}#pp2 .crg em{margin-top:10px;padding:11px 26px;border-radius:14px;background:#1d4ed8;color:#fff;font:800 19px Inter;font-style:normal}#pp2 .crg u{position:absolute;top:-13px;text-decoration:none;background:#0d1b3d;color:#fff;font:800 13px Inter;border-radius:99px;padding:7px 14px}' +
  '#pp2 .qg{display:grid;grid-template-columns:1fr 1fr;gap:12px}#pp2 .qg div{display:grid;grid-template-columns:56px minmax(0,1fr);gap:2px 12px;align-items:center;padding:18px 18px;border-radius:22px;background:#ffffff1c;color:#fff}#pp2 .qg i{grid-row:1/3;font-style:normal;font-size:38px;text-align:center}#pp2 .qg b{font:800 18px/1.2 "Plus Jakarta Sans",Inter;align-self:end}#pp2 .qg p{margin:0;font-size:15px;line-height:1.4;color:#dfe8ff;align-self:start;max-width:none}#pp2 .fine{margin:0;font-size:13px;text-align:center}#pp2.barred .fine{padding-bottom:78px}' +
  /* owner */
  '#pp2 .own{padding:30px 32px;border-radius:26px;color:#fff;background:radial-gradient(70% 120% at 100% 0,rgba(255,194,26,.42),transparent 62%),linear-gradient(130deg,#0a1a4a,#13348f);border:2px solid #ffc21a}#pp2 .oh{display:flex;gap:20px;align-items:center}#pp2 .cw{font-size:58px;line-height:1}#pp2 .own h1{margin:0 0 6px;font-size:clamp(28px,4vw,42px);line-height:1.05}#pp2 .own p{margin:0;font-size:16px;line-height:1.5;color:#dbe6ff;max-width:56ch}#pp2 .os{display:grid;grid-template-columns:repeat(5,1fr);margin:26px 0 24px;border-top:1px solid rgba(255,255,255,.18);border-bottom:1px solid rgba(255,255,255,.18)}#pp2 .os div{padding:16px 6px 16px 0}#pp2 .os b{display:block;font:800 32px/1.1 "Plus Jakarta Sans",Inter;color:#ffd34d}#pp2 .os span{font-size:14px;color:#dbe6ff}#pp2 .ob{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center}' +
  /* buy bar */
  '#pp2st[hidden]{display:none!important}#pp2st{position:fixed;left:50%;bottom:16px;transform:translateX(-50%);z-index:60;display:flex;align-items:center;gap:26px;padding:11px 12px 13px 22px;border-radius:20px;background:#0b1b4d;border:1px solid rgba(255,255,255,.2);color:#c9d6ff;font-size:14px;box-shadow:0 20px 44px rgba(0,0,0,.5)}#pp2st>span b{display:block;font-size:16px;color:#fff}#pp2st .go{padding:12px 20px;font-size:15.5px;white-space:nowrap}' +
  '@media (max-width:860px){#pp2{gap:34px}#pp2 h2{font-size:24px}#pp2 .h{grid-template-columns:minmax(0,1fr);gap:28px;padding-top:8px}#pp2 .ht p{min-height:0;font-size:16px}#pp2 .hb .go{flex:1 1 100%}#pp2 .hb{justify-content:center}#pp2 .pap{padding:20px 18px 24px 44px;min-height:330px;background-image:linear-gradient(90deg,transparent 31px,#f3a7a0 31px 32.5px,transparent 32.5px),repeating-linear-gradient(180deg,transparent 0 33px,#cfdcf2 33px 34px)}#pp2 p.hwl{font-size:18px}#pp2 .dy{grid-template-columns:minmax(0,1fr);padding:24px 20px;gap:30px}#pp2 .cards{grid-template-columns:minmax(0,1fr);gap:22px}#pp2 .wg{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;margin:0 -4px;padding:0 4px 6px}#pp2 figure{flex:0 0 46%;scroll-snap-align:start}#pp2 table{min-width:0;font-size:13px}#pp2 tbody th{font-size:13px}#pp2 th,#pp2 td{padding:12px 7px}#pp2 td span{font-size:12.5px}#pp2 .crw{grid-template-columns:minmax(0,1fr);padding:18px;gap:18px}#pp2 .crg{grid-template-columns:minmax(0,1fr)}#pp2 .cd{width:100%}#pp2 .cd span{flex:1;min-width:0}#pp2 .own{padding:24px 20px}#pp2 .os{grid-template-columns:1fr 1fr}#pp2 .oh{align-items:flex-start;gap:14px}#pp2 .cw{font-size:42px}#pp2st{left:12px;right:12px;transform:none;justify-content:space-between;gap:10px;bottom:calc(92px + env(safe-area-inset-bottom))}}' +
  '@media (max-width:860px){#pp2 figure{flex:0 0 64%;height:300px}#pp2 figure img{height:206px}#pp2 .vh{display:none}#pp2 .vr{grid-template-columns:44px minmax(0,1fr) minmax(0,1fr);gap:8px 10px;padding:13px 12px}#pp2 .vr>b{grid-column:2/4;align-self:center;font-size:18px}#pp2 .vi{grid-row:1}#pp2 .vf{grid-column:1/3;grid-row:2;position:relative;padding-top:23px}#pp2 .vp{grid-column:3;grid-row:2;position:relative;padding-top:23px}#pp2 .vf::before,#pp2 .vp::before{position:absolute;top:6px;content:"Free";font-size:12.5px;font-weight:700;opacity:.75}#pp2 .vp::before{content:"Plus"}#pp2 .vf.no{background:#f6f8fc}#pp2 .crg{grid-template-columns:1fr 1fr;gap:12px}#pp2 .crg button{padding:24px 8px 18px}#pp2 .crg b{font-size:36px}#pp2 .crg b small{display:block;margin:0;font-size:15px}#pp2 .coins i{width:36px;height:36px;margin-left:-21px}#pp2 .cd{width:auto;flex:1 1 100%;grid-template-columns:auto auto;justify-content:center;align-items:baseline;gap:9px}#pp2 .qg{grid-template-columns:minmax(0,1fr)}}' +
  '@media (prefers-reduced-motion:reduce){#pp2 *{animation:none!important;transition:none!important}}';
  document.head.appendChild(css);

  /* ---------- new backgrounds (preview) ---------- */
  var bgc = document.createElement('style'); bgc.id = 'pp2-bg';
  var stars = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320'%3E%3Cg fill='%23fff'%3E%3Ccircle cx='20' cy='30' r='1.2' opacity='.8'/%3E%3Ccircle cx='90' cy='140' r='.8' opacity='.6'/%3E%3Ccircle cx='160' cy='60' r='1.4' opacity='.9'/%3E%3Ccircle cx='250' cy='200' r='1' opacity='.7'/%3E%3Ccircle cx='300' cy='40' r='.7' opacity='.5'/%3E%3Ccircle cx='60' cy='260' r='1.1' opacity='.7'/%3E%3Ccircle cx='200' cy='290' r='.8' opacity='.6'/%3E%3Ccircle cx='130' cy='220' r='.6' opacity='.5'/%3E%3Ccircle cx='280' cy='120' r='1.3' opacity='.8'/%3E%3C/g%3E%3C/svg%3E\")";
  var dots = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='26' height='26'%3E%3Ccircle cx='2' cy='2' r='1.3' fill='%231d4ed8' opacity='.10'/%3E%3C/svg%3E\")";
  bgc.textContent =
    /* Plus: deep night blue with stars and a gold glow */
    'html.pp2 body[data-sfpage="premium"]{background:' + stars + ' 0 0/320px 320px,radial-gradient(900px 520px at 85% -5%,rgba(255,194,26,.30),transparent 60%),radial-gradient(800px 600px at 0% 30%,rgba(37,99,235,.45),transparent 60%),radial-gradient(700px 500px at 100% 100%,rgba(20,184,166,.25),transparent 60%),linear-gradient(180deg,#071334,#0a1c4d 50%,#081638)!important;background-attachment:fixed!important;background-color:#071334!important}' +
    'html.pp2 body[data-sfpage="premium"] #pp2>section>h2,html.pp2 body[data-sfpage="premium"] #pp2 .fine{color:#fff}html.pp2 body[data-sfpage="premium"] #pp2 .cr>p,html.pp2 body[data-sfpage="premium"] #pp2 .sec{color:#c9d6ff}' +
    'html.pp2 body[data-sfpage="premium"] #dateLabel{color:#ffd24a!important}' +
    /* Quizzes: light blue and gold with a dot pattern */
    'html.pp2 body[data-sfpage="quiz"]{background:' + dots + ' 0 0/26px 26px,radial-gradient(700px 480px at 92% 8%,rgba(255,194,26,.28),transparent 62%),radial-gradient(760px 560px at 0% 0%,rgba(59,130,246,.30),transparent 60%),radial-gradient(640px 520px at 70% 100%,rgba(14,165,233,.22),transparent 60%),linear-gradient(180deg,#eef4ff,#f6f9ff)!important;background-attachment:fixed!important;background-color:#eef4ff!important}' +
    /* Flashcards: fresh mint and teal */
    'html.pp2 body[data-sfpage="flashcards"]{background:' + dots.replace('%231d4ed8', '%230d9488') + ' 0 0/26px 26px,radial-gradient(700px 480px at 95% 5%,rgba(255,194,26,.22),transparent 62%),radial-gradient(760px 560px at 0% 0%,rgba(16,185,129,.28),transparent 60%),radial-gradient(640px 520px at 60% 100%,rgba(13,148,136,.22),transparent 60%),linear-gradient(180deg,#ecfbf6,#f5fdfa)!important;background-attachment:fixed!important;background-color:#ecfbf6!important}' +
    /* floating study doodles behind the page */
    '#pp2bg{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;display:none}html.pp2 body[data-sfpage="quiz"] #pp2bg,html.pp2 body[data-sfpage="flashcards"] #pp2bg,html.pp2 body[data-sfpage="premium"] #pp2bg{display:block}' +
    '#pp2bg i{position:absolute;font-style:normal;opacity:.16;animation:ppFl 16s ease-in-out infinite;will-change:transform}html.pp2 body[data-sfpage="premium"] #pp2bg i{opacity:.12}' +
    'html.pp2 body[data-sfpage="premium"] #pp2bg{display:none!important}@keyframes ppFl{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-26px) rotate(8deg)}}@media (prefers-reduced-motion:reduce){#pp2bg i{animation:none}}';
  document.head.appendChild(bgc);
  function doodles(){
    if (document.getElementById('pp2bg') || !document.body) return;
    var d = document.createElement('div'); d.id = 'pp2bg'; d.setAttribute('aria-hidden', 'true');
    var E = ['📚','✏️','⭐','🧠','🎯','📐','💡','🏆','🔬','📝','🌍','➗'], h = '';
    for (var i = 0; i < 14; i++) h += '<i style="left:' + ((i * 37 + 7) % 96) + '%;top:' + (15 + (i * 53 + 11) % 77) + '%;font-size:' + (26 + (i * 7) % 26) + 'px;animation-delay:-' + (i * 1.3).toFixed(1) + 's;animation-duration:' + (14 + i % 5 * 2) + 's">' + E[i % E.length] + '</i>';
    d.innerHTML = h; var L = document.getElementById('sfBgLayer'); document.body.insertBefore(d, L ? L.nextSibling : document.body.firstChild);
  }
  setInterval(function(){ doodles(); build(); if (!open()) return stick(); $('#pp2') && $('#pp2').querySelectorAll('img[loading]').forEach(function(m){ m.removeAttribute('loading'); }); render(false); stick(); }, 1000);
})();
