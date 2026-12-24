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
    { k: 'quarterly', name: '3 Months', per: '3 months', btn: 'premiumQuarterly', note: 'One exam season' },
    { k: 'annual', name: 'Yearly', per: 'year', btn: 'premiumAnnual', note: 'The whole school year', best: true },
    { k: 'monthly', name: 'Monthly', per: 'month', btn: 'premiumMonthly', note: 'No automatic renewal' }
  ];
  var FEAT = [
    ['✍️', 'Exam-style marking', 'Up to 12 answers marked a day, with the marks you missed and how to win them.'],
    ['🤖', 'AI Quiz Builder', 'Describe any topic and get a full quiz in seconds.'],
    ['🏝️', 'StudyQuest worlds 6–10', 'Premium worlds, characters and pets to unlock as you study.'],
    ['🔒', 'Focus Lock schedules', 'Distracting sites lock themselves on the days and times you pick.'],
    ['📄', 'Bigger uploads', 'Larger notes, PDFs and photos turned into lessons and quizzes.'],
    ['🎨', '12 quiz-game themes', 'Premium looks for every quiz game you play.']
  ];
  var ROWS = [
    ['Answers marked', '1 a day', '12 a day', 'About 5,400 a year'],
    ['Quiz Studio, flashcards, StudyQuest', true, true, true],
    ['Exam countdown and I’m lost lessons', true, true, true],
    ['AI Quiz Builder', false, true, true],
    ['StudyQuest worlds 6–10', false, true, true],
    ['Focus Lock schedules', false, true, true],
    ['Larger uploads and analysis', false, true, true],
    ['Adaptive study plans and mistake patterns', false, false, true]
  ];
  var FAQ = [
    ['What stays free?', 'Quizzes, flashcards, StudyQuest worlds 1–5, the exam countdown, I’m lost lessons, Focus Lock and one marked answer a day. Free stays free.'],
    ['Is paying safe?', 'Payment happens on Razorpay’s secure page. StudyStarx never sees your card or UPI details.'],
    ['What happens when Plus ends?', 'You go back to the free plan. Your notes, decks, progress and StudyQuest island are all kept.'],
    ['What if I run out of markings?', 'Top up with AI credits at any time. Credits never expire and work on any plan.']
  ];
  /* what each plan gives, in plain words. d = days, m = answers marked over the whole plan */
  var ADV = [
    { k: 'monthly', n: 'Monthly', who: 'Best for trying Plus, or the weeks before a test.', mo: 1, l: ['12 answers marked every day', 'AI Quiz Builder and StudyQuest worlds 6–10', 'Smallest amount to pay at once'] },
    { k: 'quarterly', n: '3 Months', who: 'Best for one exam season.', mo: 3, l: ['Everything in Monthly, for 93 days', 'Costs less a month than Monthly', 'One payment covers the whole season'] },
    { k: 'annual', n: 'Yearly', who: 'Best for the whole school year.', mo: 12, l: ['No daily limit: about 5,400 answers marked, whenever you like', 'Everything in Monthly', 'Adaptive study plans and mistake patterns'] }
  ];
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
  function how(I){
    var P = I.prices, G = I.regular, o = live(I), T = I.tiers || {}, S = I.sale && Date.now() < I.sale.endsAt ? I.sale : null, xm = S && !S.auto;
    var after = xm ? S.after : G, now;
    if (o && o.have) now = '<p class="hn"><b>You pay ' + rs(P.monthly) + ' a month instead of ' + rs(G.monthly) + '</b> because ' + o.why + '. This price ends <b>' + dt(o.end) + '</b>. After that, Monthly is ' + rs(o.after) + '.</p>';
    else now = '<p class="hn"><b>You pay the normal price today: ' + rs(G.monthly) + ' a month.</b> ' + (o && o.from && I.canPlay !== false ? 'Play Find the Star once to get it from ' + rs(o.from) + ' a month.' : 'We send you a reminder when the next offer starts.') + '</p>';
    var t8 = T[800], t3 = T[300];
    return now + '<ol class="hs">' +
      '<li><i>🏷️</i><div><b>Normal price</b><p>What Plus costs on an ordinary day' + (xm ? ' after ' + dt(S.endsAt) : '') + ': ' + rs(after.monthly) + ' a month, ' + rs(after.quarterly) + ' for 3 months or ' + rs(after.annual) + ' for a year.</p></div></li>' +
      '<li><i>🎉</i><div><b>Event offers</b><p>A lower price for a few days on days like New Year, Holi, exam season and Diwali. Everyone gets it by itself: no code, no game. Some offers are bigger than others.</p></div></li>' +
      '<li><i>⭐</i><div><b>Find the Star</b><p>One go for each account. ' + (t8 ? 'The star card gives ' + rs(t8.monthly) + ' a month' + (t3 ? ' and the other cards ' + rs(T[500].monthly) + ' or ' + rs(t3.monthly) : '') + '. ' : '') + (xm ? 'Your price lasts until the offer ends.' : 'Your price lasts 48 hours.') + '</p></div></li></ol>' +
      '<ul class="hr"><li><b>You always get your lowest price.</b> If two offers are on, we use the cheaper one. They don’t add up.</li><li><b>When the timer ends, the price goes back up.</b> We remind you the day before and again in the last hours, if reminders are on.</li><li><b>You pay once.</b> Plus does not renew by itself, and a price change never affects time you already paid for.</li></ul>';
  }
  function adv(I){
    var P = I.prices;
    return ADV.map(function(a){
      var pm = P[a.k] / a.mo, sv = a.mo > 1 ? P.monthly * a.mo - P[a.k] : 0;
      return '<div class="av' + (a.k === 'annual' ? ' avb' : '') + '"><h3>' + a.n + '</h3><p class="aw">' + a.who + '</p><p class="ap"><b>' + rs(P[a.k]) + '</b> ' + (a.mo > 1 ? 'works out at ' + rs(pm) + ' a month' : 'for one month') + '</p>' + (sv > 0 ? '<p class="as">' + rs(sv) + ' less than paying monthly ' + a.mo + ' times</p>' : '') + '<ul>' + a.l.map(function(x){ return '<li>' + x + '</li>'; }).join('') + '</ul></div>';
    }).join('');
  }
  function cell(v){ return v === true ? '<i class="ok" aria-label="Included">✓</i>' : v === false ? '<i class="no" aria-label="Not included">—</i>' : '<span>' + v + '</span>'; }

  function build(){
    var pg = document.getElementById('page-premium'); if (!pg || $('#pp2', pg)) return;
    var w = document.createElement('div'); w.id = 'pp2';
    w.innerHTML =
      '<section class="h"><div class="ht"><span class="k">StudyStarx Plus</span><h1>Study smarter.<br>Score higher.</h1><p>Exam-style marking, AI quizzes and premium StudyQuest worlds — built around your syllabus. Free stays free.</p><div class="hc"><span>✍️ 12 markings a day</span><span>🤖 AI Quiz Builder</span><span>🏝️ Worlds 6–10</span></div></div><div class="hg" aria-hidden="true"><i class="r1"></i><i class="r2"></i><b>💎</b></div></section>' +
      '<section class="x" id="pp2x" hidden></section>' +
      '<section class="done" id="pp2done" hidden><b>✓ Plus is active</b><span>Thank you for supporting StudyStarx. Everything below is unlocked for you.</span></section>' +
      '<section class="pl" id="pp2pl"><h2>Choose your plan</h2><div class="cards" role="radiogroup" aria-label="Plans">' +
        PLANS.map(function(p){ return '<button type="button" class="c' + (p.best ? ' best' : '') + '" role="radio" data-k="' + p.k + '">' + (p.best ? '<span class="bd">⭐ Best value</span>' : '') + '<span class="n">' + p.name + '</span><span class="pr"><b data-p></b><s data-r></s></span><span class="pe" data-pe></span><span class="nt">' + p.note + '</span><i class="dot" aria-hidden="true"></i></button>'; }).join('') +
      '</div><div class="cta"><button type="button" class="go" id="pp2go"></button><p class="sec">🔒 Secure payment by Razorpay · UPI, cards and net banking</p></div></section>' +
      '<section class="a"><h2>Which plan is right for you?</h2><div class="ag" id="pp2adv"></div></section>' +
      '<section class="w"><h2>How the price works</h2><div class="wb" id="pp2how"></div></section>' +
      '<section class="f"><h2>Everything you get</h2><div class="fg">' + FEAT.map(function(f, i){ return '<div class="ft" style="--i:' + i + '"><span class="e">' + f[0] + '</span><b>' + f[1] + '</b><p>' + f[2] + '</p></div>'; }).join('') + '</div></section>' +
      '<section class="t"><h2>Free vs Plus</h2><div class="tw"><table><thead><tr><th></th><th>Free</th><th>Plus</th><th class="y">Plus Yearly</th></tr></thead><tbody>' +
        ROWS.map(function(r){ return '<tr><th scope="row">' + r[0] + '</th><td>' + cell(r[1]) + '</td><td>' + cell(r[2]) + '</td><td class="y">' + cell(r[3]) + '</td></tr>'; }).join('') +
      '</tbody></table></div></section>' +
      '<section class="cr"><h2>Need more markings?</h2><p>Each marking uses 2 credits. Credits never expire and work on any plan.</p><div class="crg"><button type="button" data-b="buyCredits500"><b>500 credits</b><span>250 markings</span><em>₹199</em></button><button type="button" data-b="buyCredits1500" class="bv"><b>1,500 credits</b><span>750 markings</span><em>₹499</em><i>Best value</i></button></div></section>' +
      '<section class="q"><h2>Questions</h2>' + FAQ.map(function(f){ return '<details><summary>' + f[0] + '</summary><p>' + f[1] + '</p></details>'; }).join('') + '</section>' +
      '<p class="fine">Prices include GST where applicable. Yearly includes 10,950 AI credits (about 5,400 markings) with no daily limit.</p>';
    pg.insertBefore(w, pg.firstChild);

    w.addEventListener('click', function(e){
      var c = e.target.closest('.c[data-k]'); if (c) { sel = c.dataset.k; render(true); return; }
      if (e.target.closest('#pp2go')) { var p = PLANS.filter(function(x){ return x.k === sel; })[0], b = document.getElementById(p.btn); if (b) b.click(); return; }
      var cb = e.target.closest('[data-b]'); if (cb) { var bb = document.getElementById(cb.dataset.b); if (bb) bb.click(); }
    });
    render(true);
  }
  var last = '';
  function render(force){
    var w = document.getElementById('pp2'); if (!w) return;
    var I = info(), P = I.prices || DEF.prices, G = I.regular || DEF.regular, S = I.sale && Date.now() < I.sale.endsAt ? I.sale : null, isP = plus();
    var key = JSON.stringify([P, G, !!S, sel, isP, I.offer && I.offer.active, I.focus && I.focus.active, I.canPlay]);
    if (force || key !== last) {
      last = key;
      w.querySelectorAll('.c[data-k]').forEach(function(c){
        var k = c.dataset.k, p = P[k], g = G[k];
        $('[data-p]', c).textContent = rs(p);
        var r = $('[data-r]', c); r.textContent = g > p ? rs(g) : ''; r.hidden = !(g > p);
        $('[data-pe]', c).textContent = k === 'annual' ? rs(p / 12) + ' a month · one payment' : k === 'quarterly' ? rs(p / 3) + ' a month · one payment' : 'one payment, 31 days';
        c.setAttribute('aria-checked', String(k === sel)); c.classList.toggle('sel', k === sel);
      });
      var pl = PLANS.filter(function(x){ return x.k === sel; })[0];
      $('#pp2go').innerHTML = 'Get Plus ' + pl.name + ' <span>' + rs(P[sel]) + '</span>';
      $('#pp2pl').hidden = isP; $('#pp2done').hidden = !isP; $('#pp2how').innerHTML = how(I); $('#pp2adv').innerHTML = adv(I); $('#pp2 .w').hidden = $('#pp2 .a').hidden = isP;
    }
    var x = $('#pp2x'), o = isP ? null : live(I);
    if (o && !(o.kind === 'play' && !o.from)) {
      x.className = 'x k-' + (o.icon === '🎄' ? 'xmas' : o.kind);
      var lapse = o.end ? 'It ends ' + dt(o.end) + '. ' : '';
      var html = '<div class="xl"><span class="xk">' + o.icon + ' ' + o.name + '</span>' + (o.have ?
          '<b>Plus is ' + rs(P.monthly) + ' a month for you</b><span class="xs">Normally ' + rs(G.monthly) + '. ' + lapse + 'Then it goes up to ' + rs(o.after) + '.</span>' :
          '<b>Play Find the Star for Plus from ' + rs(o.from) + ' a month</b><span class="xs">' + (I.canPlay ? 'One go for each account. The star card gets the best price. ' : 'Sign in, then play once. ') + (o.end ? lapse + 'Then Plus is ' + rs(o.after) + '.' : 'Your price lasts 48 hours.') + '</span>' + (I.canPlay ? '<button type="button" id="sfOfferPlay" class="xp">🎁 Play Find the Star</button>' : '')) + '</div>';
      if (o.end) { var ms = Math.max(0, o.end - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5), m = Math.floor(ms % 36e5 / 6e4), sc = Math.floor(ms % 6e4 / 1e3);
        html += '<div class="cd" role="timer" aria-label="Offer ends in">' + [[d, 'days'], [h, 'hrs'], [m, 'min'], [sc, 'sec']].map(function(t){ return '<span><b>' + String(t[0]).padStart(2, '0') + '</b><small>' + t[1] + '</small></span>'; }).join('') + '</div>'; }
      if (x._h !== html) { x._h = html; x.innerHTML = html; } x.hidden = false;
    } else x.hidden = true;
  }
  var css = document.createElement('style'); css.id = 'pp2-css';
  css.textContent =
  'html.pp2 #page-premium>:not(#pp2){display:none!important}' +
  '#pp2x .xp{margin-top:8px;align-self:flex-start;padding:9px 16px;border-radius:999px;border:0;background:#fff;color:#0b5132;font-weight:800;font-size:14px;cursor:pointer}' +
  '#pp2{--n:#0b1b4d;--b:#1d4ed8;--g:#ffc21a;--gd:#e09a00;--t:#0d1b3d;--m:#5a6788;max-width:1080px;margin:0 auto;padding:4px 0 40px;font-family:Inter,system-ui,sans-serif;color:var(--t);display:flex;flex-direction:column;gap:22px}' +
  '#pp2 h2{margin:0 0 12px;font:800 22px/1.2 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.02em}' +
  '#pp2 .h{position:relative;overflow:hidden;display:flex;align-items:center;gap:20px;padding:30px 30px;border-radius:28px;background:radial-gradient(120% 140% at 100% 0,#2a62ff 0,rgba(42,98,255,0) 55%),linear-gradient(135deg,#0a1a4a,#13348f);color:#fff;box-shadow:0 24px 50px -24px rgba(10,30,90,.6)}' +
  '#pp2 .ht{flex:1;min-width:0;position:relative;z-index:1}#pp2 .k{display:inline-block;font:800 12px/1 Inter;letter-spacing:.02em;color:#1b1400;background:var(--g);padding:7px 11px;border-radius:999px}' +
  '#pp2 h1{margin:14px 0 10px;font:800 clamp(30px,5vw,46px)/1.05 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.03em}#pp2 .ht p{margin:0;max-width:46ch;font-size:15px;line-height:1.55;color:#d5e1ff}' +
  '#pp2 .hc{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}#pp2 .hc span{font:700 13px Inter;padding:8px 12px;border-radius:12px;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.16)}' +
  '#pp2 .hg{position:relative;width:170px;height:170px;flex:none;display:grid;place-items:center}#pp2 .hg b{font-size:84px;filter:drop-shadow(0 16px 24px rgba(0,0,0,.35));animation:ppF 4s ease-in-out infinite}' +
  '#pp2 .hg i{position:absolute;inset:0;border-radius:50%;border:2px dashed rgba(255,194,26,.55);animation:ppS 18s linear infinite}#pp2 .hg .r2{inset:22px;border:2px solid rgba(255,255,255,.18);animation-duration:26s;animation-direction:reverse}' +
  '@keyframes ppF{50%{transform:translateY(-10px) rotate(4deg)}}@keyframes ppS{to{transform:rotate(360deg)}}' +
  '#pp2 .x{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:14px 20px;padding:18px 22px;border-radius:22px;background:linear-gradient(120deg,#0b5a32,#13874a);color:#fff;box-shadow:0 16px 34px -20px rgba(8,80,40,.7)}#pp2 .x[hidden]{display:none}' +
  '#pp2 .xl{display:flex;flex-direction:column;gap:4px}#pp2 .xk{font:800 13px Inter;color:var(--g)}#pp2 .xl b{font:800 20px/1.2 "Plus Jakarta Sans",Inter,sans-serif}#pp2 .xs{font-size:13.5px;color:#d6f5e2}' +
  '#pp2 .cd{display:flex;gap:8px}#pp2 .cd span{min-width:58px;padding:8px 6px;border-radius:14px;background:rgba(0,0,0,.22);text-align:center;display:flex;flex-direction:column}#pp2 .cd b{font:800 24px/1 "Plus Jakarta Sans",Inter;font-variant-numeric:tabular-nums}#pp2 .cd small{font:700 11px Inter;opacity:.8;margin-top:3px}' +
  '#pp2 .done{padding:18px 22px;border-radius:20px;background:#e6f8ee;border:1px solid #9fdfb9;display:flex;flex-direction:column;gap:4px;color:#0b5a32}#pp2 .done[hidden],#pp2 .pl[hidden]{display:none}#pp2 .done b{font-size:17px}' +
  '#pp2 .cards{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}' +
  '#pp2 .c{all:unset;box-sizing:border-box;position:relative;cursor:pointer;display:flex;flex-direction:column;gap:6px;padding:22px 20px 18px;border-radius:22px;background:#fff;border:2px solid #e3e9f6;box-shadow:0 10px 24px -18px rgba(10,30,90,.4);transition:transform .2s,border-color .2s,box-shadow .2s}' +
  '#pp2 .c:hover{transform:translateY(-3px)}#pp2 .c:focus-visible{outline:3px solid var(--b);outline-offset:3px}#pp2 .c.sel{border-color:var(--b);box-shadow:0 0 0 4px rgba(29,78,216,.14),0 18px 34px -20px rgba(29,78,216,.6)}' +
  '#pp2 .c.best{background:linear-gradient(180deg,#fffaf0,#fff)}#pp2 .bd{position:absolute;top:-12px;left:18px;font:800 12px/1 Inter;color:#2a1c00;background:var(--g);padding:7px 10px;border-radius:999px;box-shadow:0 6px 14px -6px rgba(224,154,0,.8)}' +
  '#pp2 .n{font:800 15px Inter;color:var(--m)}#pp2 .pr{display:flex;align-items:baseline;gap:8px}#pp2 .pr b{font:800 34px/1 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.02em}#pp2 .pr s{font:600 15px Inter;color:#8a94ad}' +
  '#pp2 .pe{font-size:13px;color:var(--m)}#pp2 .nt{margin-top:6px;font:700 13px Inter;color:var(--b)}' +
  '#pp2 .dot{position:absolute;top:20px;right:18px;width:20px;height:20px;border-radius:50%;border:2px solid #c9d3ea}#pp2 .c.sel .dot{border-color:var(--b);background:radial-gradient(circle,var(--b) 0 5px,#fff 6px)}' +
  '#pp2 .cta{display:flex;flex-direction:column;align-items:center;gap:8px;margin-top:16px}' +
  '#pp2 .go{all:unset;box-sizing:border-box;cursor:pointer;width:min(440px,100%);text-align:center;padding:17px 22px;border-radius:18px;font:800 17px Inter;color:#2a1c00;background:linear-gradient(180deg,#ffd24a,#ffb300);box-shadow:0 6px 0 var(--gd),0 16px 30px -12px rgba(224,154,0,.8);position:relative;overflow:hidden;transition:transform .1s}' +
  '#pp2 .go span{margin-left:6px;padding:4px 9px;border-radius:10px;background:rgba(0,0,0,.1)}#pp2 .go:active{transform:translateY(4px);box-shadow:0 2px 0 var(--gd)}#pp2 .go:focus-visible{outline:3px solid var(--b);outline-offset:3px}' +
  '#pp2 .go::after{content:"";position:absolute;top:0;bottom:0;width:40%;left:-60%;background:linear-gradient(100deg,transparent,rgba(255,255,255,.6),transparent);animation:ppSh 3.2s ease-in-out infinite}@keyframes ppSh{0%,60%{left:-60%}100%{left:130%}}' +
  '#pp2 .sec{margin:0;font-size:12.5px;color:var(--m)}' +
  '#pp2 .x.k-event{background:linear-gradient(120deg,#b45309,#d97706)}#pp2 .x.k-event .xk{color:#fff}#pp2 .x.k-event .xs{color:#fff3dc}#pp2 .x.k-welcome,#pp2 .x.k-focus,#pp2 .x.k-play{background:linear-gradient(120deg,#12389f,#1d5be0)}#pp2 .x.k-welcome .xs,#pp2 .x.k-focus .xs,#pp2 .x.k-play .xs{color:#dbe6ff}' +
  '#pp2 .a[hidden],#pp2 .w[hidden]{display:none}#pp2 .ag{display:grid;grid-template-columns:repeat(3,1fr);gap:14px}#pp2 .av{padding:20px;border-radius:20px;background:#fff;border:1px solid #e3e9f6;display:flex;flex-direction:column}#pp2 .av.avb{border:2px solid var(--g);background:linear-gradient(180deg,#fffaf0,#fff)}#pp2 .av h3{margin:0;font:800 18px "Plus Jakarta Sans",Inter,sans-serif}#pp2 .av p{margin:0}#pp2 .aw{margin-top:3px!important;font-size:14px;color:var(--m);line-height:1.4}#pp2 .ap{margin-top:12px!important;font-size:14px;color:var(--m)}#pp2 .ap b{font:800 20px "Plus Jakarta Sans",Inter;color:var(--t)}#pp2 .as{margin-top:4px!important;font:700 13px Inter;color:#0b7a45}#pp2 .av ul{list-style:none;margin:14px 0 0;padding:12px 0 0;border-top:1px solid #edf1fa;display:grid;gap:8px}#pp2 .av li{position:relative;padding-left:24px;font-size:14px;line-height:1.4}#pp2 .av li::before{content:"✓";position:absolute;left:2px;color:#0f9a55;font-weight:900}' +
  '#pp2 .wb{padding:22px;border-radius:22px;background:#fff;border:1px solid #e3e9f6}#pp2 .hn{margin:0;padding:14px 16px;border-radius:14px;background:#eef3ff;font-size:15px;line-height:1.5}#pp2 .hs{list-style:none;margin:18px 0 0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:18px}#pp2 .hs li{display:flex;gap:12px}#pp2 .hs i{flex:none;display:grid;place-items:center;width:40px;height:40px;border-radius:13px;background:#eef3ff;font-size:20px;font-style:normal}#pp2 .hs b{font:800 15px Inter}#pp2 .hs p{margin:3px 0 0;font-size:14px;line-height:1.5;color:var(--m)}#pp2 .hr{list-style:none;margin:18px 0 0;padding:16px 0 0;border-top:1px solid #edf1fa;display:grid;gap:9px;font-size:14px;line-height:1.5;color:var(--m)}#pp2 .hr b{color:var(--t)}@media (max-width:760px){#pp2 .ag,#pp2 .hs{grid-template-columns:1fr}#pp2 .av.avb{order:-1}#pp2 .wb{padding:18px}}' +
  '#pp2 .fg{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}#pp2 .ft{padding:18px;border-radius:20px;background:#fff;border:1px solid #e3e9f6}#pp2 .ft .e{display:grid;place-items:center;width:42px;height:42px;border-radius:14px;background:#eef3ff;font-size:22px;margin-bottom:10px}#pp2 .ft b{display:block;font:800 15px Inter;margin-bottom:4px}#pp2 .ft p{margin:0;font-size:13.5px;line-height:1.45;color:var(--m)}' +
'#pp2 .th>p{margin:-6px 0 12px;color:var(--m);font-size:14px}#pp2 .tg{display:grid;grid-template-columns:repeat(6,1fr);gap:12px}#pp2 .tc b{display:block;margin-top:7px;font:700 13px Inter;text-align:center}#pp2 .tv{position:relative;aspect-ratio:4/3;border-radius:16px;overflow:hidden;box-shadow:0 10px 22px -14px rgba(10,30,90,.6);display:flex;flex-direction:column;justify-content:flex-end;padding:9px;transition:transform .25s}#pp2 .tc:hover .tv{transform:translateY(-4px) scale(1.03)}#pp2 .tq{position:absolute;top:9px;left:9px;font:800 10px Inter;color:#fff;background:rgba(0,0,0,.25);padding:3px 6px;border-radius:6px}#pp2 .ta{display:grid;grid-template-columns:1fr 1fr;gap:4px}#pp2 .ta i{font:800 10px Inter;font-style:normal;color:#fff;background:rgba(255,255,255,.2);border:1px solid rgba(255,255,255,.3);border-radius:6px;padding:3px 0;text-align:center}#pp2 .tl,#pp2 .tf{position:absolute;top:8px;right:8px;font:800 10px Inter;padding:3px 7px;border-radius:999px;background:var(--g);color:#2a1c00}#pp2 .tf{background:#fff;color:#0b5a32}' +
    '#pp2 .tw{overflow-x:auto;border-radius:20px;border:1px solid #e3e9f6;background:#fff}#pp2 table{width:100%;border-collapse:collapse;font-size:14px;min-width:520px}#pp2 th,#pp2 td{padding:13px 14px;text-align:center;border-bottom:1px solid #eef2fa}#pp2 tbody th{text-align:left;font-weight:600}#pp2 thead th{font:800 13px Inter;color:var(--m);background:#f6f8fd}#pp2 tr:last-child>*{border-bottom:0}' +
  '#pp2 .y{background:#fffaf0}#pp2 thead .y{background:#fff1cc;color:#7a5200}#pp2 .ok{font-style:normal;color:#0f9a55;font-weight:900;font-size:16px}#pp2 .no{font-style:normal;color:#b3bccf}#pp2 td span{font-weight:700;font-size:13px}' +
  '#pp2 .cr>p{margin:-6px 0 12px;color:var(--m);font-size:14px}#pp2 .crg{display:grid;grid-template-columns:1fr 1fr;gap:12px}#pp2 .crg button{all:unset;box-sizing:border-box;cursor:pointer;position:relative;display:grid;grid-template-columns:1fr auto;gap:2px 10px;padding:16px 18px;border-radius:18px;background:#fff;border:2px solid #e3e9f6}#pp2 .crg button:hover{border-color:var(--b)}#pp2 .crg b{font:800 16px Inter}#pp2 .crg span{grid-column:1;font-size:13px;color:var(--m)}#pp2 .crg em{grid-column:2;grid-row:1/3;align-self:center;font:800 18px Inter;font-style:normal;color:var(--b)}#pp2 .crg i{position:absolute;top:-10px;right:14px;font:800 11px Inter;font-style:normal;background:var(--g);color:#2a1c00;padding:5px 8px;border-radius:999px}' +
  '#pp2 details{background:#fff;border:1px solid #e3e9f6;border-radius:16px;padding:0 16px;margin-bottom:8px}#pp2 summary{cursor:pointer;padding:15px 0;font-weight:700;list-style:none;display:flex;justify-content:space-between}#pp2 summary::after{content:"+";font-weight:800;color:var(--b);transition:transform .2s}#pp2 details[open] summary::after{transform:rotate(45deg)}#pp2 details p{margin:0 0 15px;color:var(--m);font-size:14px;line-height:1.5}' +
  '#pp2 .fine{margin:0;font-size:12px;color:var(--m);text-align:center}' +
  '@media (max-width:1000px){#pp2 .tg{grid-template-columns:repeat(4,1fr)}}@media (max-width:760px){#pp2 .tg{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;padding-bottom:6px;margin:0 -4px}#pp2 .tc{flex:0 0 42%;scroll-snap-align:start;padding:0 4px}#pp2{gap:18px}#pp2 .h{padding:24px 20px;border-radius:24px}#pp2 .hg{position:absolute;right:-24px;top:-18px;opacity:.5;width:140px;height:140px}#pp2 .hg b{font-size:60px}#pp2 .cards{grid-template-columns:1fr;gap:16px}#pp2 .c.best{order:-1}#pp2 .fg{grid-template-columns:1fr 1fr}#pp2 .x{padding:16px}#pp2 .cd span{min-width:52px}#pp2 .cta{margin-top:18px}#pp2 table{min-width:0;font-size:12.5px}#pp2 th,#pp2 td{padding:11px 8px}#pp2 tbody th{font-size:12.5px}}' +
  '@media (max-width:420px){#pp2 .fg{grid-template-columns:1fr}#pp2 .crg{grid-template-columns:1fr}}' +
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
    'html.pp2 body[data-sfpage="premium"] #pp2 .h{border:1px solid rgba(255,255,255,.12)}html.pp2 body[data-sfpage="premium"] #dateLabel{color:#ffd24a!important}' +
    /* Quizzes: light blue and gold with a dot pattern */
    'html.pp2 body[data-sfpage="quiz"]{background:' + dots + ' 0 0/26px 26px,radial-gradient(700px 480px at 92% 8%,rgba(255,194,26,.28),transparent 62%),radial-gradient(760px 560px at 0% 0%,rgba(59,130,246,.30),transparent 60%),radial-gradient(640px 520px at 70% 100%,rgba(14,165,233,.22),transparent 60%),linear-gradient(180deg,#eef4ff,#f6f9ff)!important;background-attachment:fixed!important;background-color:#eef4ff!important}' +
    /* Flashcards: fresh mint and teal */
    'html.pp2 body[data-sfpage="flashcards"]{background:' + dots.replace('%231d4ed8', '%230d9488') + ' 0 0/26px 26px,radial-gradient(700px 480px at 95% 5%,rgba(255,194,26,.22),transparent 62%),radial-gradient(760px 560px at 0% 0%,rgba(16,185,129,.28),transparent 60%),radial-gradient(640px 520px at 60% 100%,rgba(13,148,136,.22),transparent 60%),linear-gradient(180deg,#ecfbf6,#f5fdfa)!important;background-attachment:fixed!important;background-color:#ecfbf6!important}' +
    /* floating study doodles behind the page */
    '#pp2bg{position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden;display:none}html.pp2 body[data-sfpage="quiz"] #pp2bg,html.pp2 body[data-sfpage="flashcards"] #pp2bg,html.pp2 body[data-sfpage="premium"] #pp2bg{display:block}' +
    '#pp2bg i{position:absolute;font-style:normal;opacity:.16;animation:ppFl 16s ease-in-out infinite;will-change:transform}html.pp2 body[data-sfpage="premium"] #pp2bg i{opacity:.12}' +
    '@keyframes ppFl{0%,100%{transform:translateY(0) rotate(-6deg)}50%{transform:translateY(-26px) rotate(8deg)}}@media (prefers-reduced-motion:reduce){#pp2bg i{animation:none}}';
  document.head.appendChild(bgc);
  function doodles(){
    if (document.getElementById('pp2bg') || !document.body) return;
    var d = document.createElement('div'); d.id = 'pp2bg'; d.setAttribute('aria-hidden', 'true');
    var E = ['📚','✏️','⭐','🧠','🎯','📐','💡','🏆','🔬','📝','🌍','➗'], h = '';
    for (var i = 0; i < 14; i++) h += '<i style="left:' + ((i * 37 + 7) % 96) + '%;top:' + (15 + (i * 53 + 11) % 77) + '%;font-size:' + (26 + (i * 7) % 26) + 'px;animation-delay:-' + (i * 1.3).toFixed(1) + 's;animation-duration:' + (14 + i % 5 * 2) + 's">' + E[i % E.length] + '</i>';
    d.innerHTML = h; var L = document.getElementById('sfBgLayer'); document.body.insertBefore(d, L ? L.nextSibling : document.body.firstChild);
  }
  setInterval(function(){ doodles(); build(); render(false); }, 1000);
})();
