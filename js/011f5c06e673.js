/* The Google Play version of the phone app. Google allows nothing to be sold there outside its own payment system, so
   inside that app StudyStarX shows no prices, no offers, no Book Store and no buttons that lead to buying. A student whose
   account already has Plus keeps everything. Every other place (website, laptop app, older phone app) is unchanged. */
(function () {
  var N = window.SFNative, play = false;
  try { play = !!(N && N.store && N.store() === 'play') || /StudyStarXPlay\//.test(navigator.userAgent); } catch (e) {}
  if (!play) return;
  var D = document, H = D.documentElement; H.classList.add('sf-play'); window.sfPlay = true;

  /* ---------- no payment and no price ever leaves or enters the page ---------- */
  var Z = { monthly: 0, quarter: 0, quarterly: 0, annual: 0 }, real = window.fetch.bind(window);
  function answer(o, s) { return Promise.resolve(new Response(JSON.stringify(o), { status: s || 200, headers: { 'Content-Type': 'application/json' } })); }
  window.fetch = function (u, o) {
    var p = ''; try { p = new URL(typeof u === 'string' ? u : u.url || String(u), location.href).pathname; } catch (e) {}
    if (p === '/api/plus') {
      var a = ''; try { a = JSON.parse(o && o.body || '{}').action || ''; } catch (e) {}
      if (a === 'sale') return answer({ regular: Z, prices: Z, best: null, sale: null, coming: null });
      if (a === 'offer' || a === 'claim' || a === 'focusreward') return answer({ offer: null, prices: Z, regular: Z, why: {}, sale: null, coming: null, floor: 0, tiers: {}, focus: null, canFocusReward: false, fresh: false, canPlay: false });
      if (a !== 'verify') return answer({ error: 'This is not available in the app.' }, 403);
    }
    if (p === '/api/checkout') return answer({ error: 'This is not available in the app.' }, 403);
    return real(u, o);
  };
  /* the welcome game gives a price offer: not here */
  try { if (localStorage.getItem('sf-inst') === 'new') localStorage.setItem('sf-inst', 'done'); } catch (e) {}

  /* ---------- the message shown instead of a price page ---------- */
  function sheet(title, text) {
    var o = D.getElementById('sfPlayS'); if (o) o.remove();
    o = D.createElement('div'); o.id = 'sfPlayS'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = '<div><b></b><p></p><button type="button">OK</button></div>';
    o.querySelector('b').textContent = title; o.querySelector('p').textContent = text;
    o.onclick = function (e) { if (e.target === o || e.target.tagName === 'BUTTON') o.remove(); };
    (D.body || H).appendChild(o); o.querySelector('button').focus();
  }
  var gate = function (t) {
    t = String(t || '').replace(/\s+(is|are) (a|part of) (StudyStarX )?Plus.*$/i, '').trim();
    sheet(t && t.length < 60 ? t : 'Not on your plan', 'This is not included in your plan. Everything else in StudyStarX still works.');
  };
  try { Object.defineProperty(window, 'sfPlusGate', { configurable: true, get: function () { return gate; }, set: function () {} }); } catch (e) {}

  var css = D.createElement('style'); css.id = 'sf-play-css';
  css.textContent =
    '.sf-play :is([data-page=premium],[data-page=resources],[data-page=cart],[data-goto=premium],[data-goto=resources],[data-goto=cart],[data-pmgo=premium],[data-pmgo=resources],[data-sfmgo=premium],[data-sfmgo=resources],[data-lb=premium],[data-go=premium],[data-go=resources],[data-mk=plus],[data-mk=credits],[data-dq=plus],[data-ke=plans],[data-g=store],[data-pp],.sx-up,.pm-plus,.sfm-plus,.ppg-go,#pmPlus,#sqLockPlus,[data-x=plus],[data-buy],#sfPlusBar,#ppPerks,#ppSched,#sfCredits,#sfCartFab,.sfcart-count,#fzStrict,#fzGuard,#flStrict,a[href*="pricing"],a[href*="refunds"],a[href$=".apk"],[onclick*="go(\'premium\')"],[onclick*="go(\'resources\')"],[onclick*="go(\'cart\')"]):not(section){display:none!important}' +
    '.sf-play :is(#page-premium,#page-resources,#page-cart)>*:not(.sfpl){display:none!important}' +
    'html.sf-play #page-premium#page-premium#page-premium>.sfpl,html.sf-play body #page-resources>.sfpl.sfpl,html.sf-play body #page-cart>.sfpl.sfpl{display:block!important;visibility:visible!important;opacity:1!important;position:relative;z-index:2}.sfpl{max-width:460px;margin:24px auto;padding:28px 22px;border-radius:24px;background:#fff;color:#0d1c5c;text-align:center;box-shadow:0 14px 40px -18px rgba(8,28,99,.45)}.sfpl svg{width:64px;height:64px}.sfpl h1{font-size:24px;margin:12px 0 8px;color:#0d1c5c}.sfpl p{font-size:16px;line-height:1.5;color:#41507c;margin:0 0 18px}' +
    '.sfpl button,#sfPlayS button{width:100%;min-height:52px;border:0;border-radius:16px;background:#1d4ed8;color:#fff;font-family:inherit;font-size:17px;font-weight:700}' +
    '#sfPlayS{position:fixed;inset:0;z-index:2147483600;background:rgba(5,14,48,.6);display:flex;align-items:center;justify-content:center;padding:20px}#sfPlayS>div{width:100%;max-width:380px;background:#fff;color:#0d1c5c;border-radius:24px;padding:26px 20px 20px;text-align:center}.sfpl,#sfPlayS{font-family:Inter,system-ui,-apple-system,Roboto,sans-serif}#sfPlayS b{display:block}#sfPlayS b{font-size:20px;line-height:1.3}#sfPlayS p{font-size:16px;line-height:1.5;color:#41507c;margin:10px 0 20px}';
  (D.head || H).appendChild(css);

  function plus() { try { return !!(window.sfAccount && sfAccount.isPlus && sfAccount.isPlus()); } catch (e) { return false; } }
  function panels() {
    ['premium', 'resources', 'cart'].forEach(function (k) {
      var pg = D.getElementById('page-' + k); if (!pg) return;
      var b = pg.querySelector(':scope>.sfpl'), t = plus() ? 'Your account has Plus' : 'You are on the free plan', x = plus() ? 'Everything in StudyStarX is open for you.' : 'Lessons, quizzes, flashcards, StudyQuest and your plan are all here for you.';
      if (!b) { b = D.createElement('div'); b.className = 'sfpl'; b.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><path fill="#ffcf57" d="M50 2 62 38 98 50 62 62 50 98 38 62 2 50 38 38z"/></svg><h1></h1><p></p><button type="button">Back to Home</button>'; b.querySelector('button').onclick = function () { go('dashboard'); }; pg.appendChild(b); }
      var h = b.querySelector('h1'), q = b.querySelector('p'); if (h.textContent !== t) h.textContent = t; if (q.textContent !== x) q.textContent = x;
    });
  }

  /* nothing leads to a price page: straight after the setup it is Home, anywhere else a short message */
  var tries = 0, w8 = setInterval(function () {
    if (typeof window.go !== 'function') { if (++tries > 600) clearInterval(w8); return; }
    clearInterval(w8); var g = window.go, born = Date.now();
    window.go = function (p) {
      if (p !== 'premium' && p !== 'resources' && p !== 'cart') return g.apply(this, arguments);
      var cur = D.querySelector('.page.active');
      if (!setupDone || Date.now() - setupDone < 15000 || !cur) return g.call(this, 'dashboard');
      gate('');
    };
  }, 50), setupDone = 0;
  setInterval(function () { var up = H.classList.contains('sf-setup') || D.getElementById('sfOb2') || D.getElementById('sfJoin') || D.getElementById('sfHold'); if (up) setupDone = 0; else if (!setupDone) setupDone = Date.now(); }, 300);

  /* ---------- buttons and lines written by the rest of the app ---------- */
  var BTN = /^\W*(get|see|try|buy|unlock|upgrade|go|join|new ai quizzes with|renew)\b.{0,40}\b(plus|credits?|plans?|book store|books?)\b|^\W*(plus|book store|books? & (plus|premium)|studystarx plus|upgrade)\W*$|₹\s?\d+.{0,14}(month|year|off|a book)/i;
  var LINE = /strict (mode|lock)|uninstall protection|can.t (delete|be uninstalled)|(app|you) can.t (be )?(uninstall|delet)|stop you deleting/i;
  /* a sentence that sells Plus, credits or books is left out; the rest of the line stays */
  var SELL = /StudyStarX Plus|\b(with|on|get|see|try|need|needs|is|are|of|or|and) (a )?Plus\b|\bPlus (gives|keeps|plans?|member|feature|unlocks?|to|has|is|adds|students?|users?)\b|^\W*Plus:|\b(buy|get) [^.]{0,20}credits|\b(buy|get) [^.]{0,12}books?\b|book store/i;
  function clean(v) {
    if (/^Rules, Plus, books and refunds$/.test(v)) return 'The rules for using StudyStarX';
    if (/^Books? & (Plus|Premium)$/i.test(v)) return 'Library';
    if (!SELL.test(v)) return v;
    var pre = /^\s/.test(v) ? ' ' : '', post = /\s$/.test(v) ? ' ' : '';
    var k = v.split(/(?<=[.!?])\s+/).filter(function (x) { return !SELL.test(x); }).join(' ').trim();
    return pre + (k || (v.trim().length > 14 ? 'This is not available right now.' : '')) + post;
  }
  function text(e) { return (e.textContent || '').replace(/\s+/g, ' ').trim(); }
  function off(e) { e.style.setProperty('display', 'none', 'important'); }
  function study(e) { return e.closest('.kq-play,.qz-play,#sqOv,.fc-card,.lesson,[data-answer],.iq-opt,.opt'); }
  function sweep() {
    panels();
    D.querySelectorAll('button,a,[role=button],summary').forEach(function (e) { if (e.closest('.sfpl,#sfPlayS')) return; var t = text(e); if (t && t.length < 130 && BTN.test(t) && !study(e)) off(e); });
    var w = D.createTreeWalker(D.body, NodeFilter.SHOW_TEXT), n, l = [];
    while ((n = w.nextNode())) { var v = n.nodeValue; if (v.length > 5 && /plus\b|credits|premium|book|strict|uninstall|delet/i.test(v)) l.push(n); }
    l.forEach(function (n) {
      var e = n.parentElement; if (!e || /^(SCRIPT|STYLE|TEXTAREA)$/.test(e.tagName) || study(e)) return;
      var v = n.nodeValue;
      if (LINE.test(v)) { var r = e.closest('label,li,button,.fz-row,.fl-opt,.fz-set,.feature-tile'); if (r) off(r); return; }
      if (plus() || e.closest('.sfpl')) return;
      var x = clean(v); if (x !== v) n.nodeValue = x;
    });
  }
  var t = 0; function later() { if (t) return; t = setTimeout(function () { t = 0; try { sweep(); } catch (e) {} }, 60); }
  function start() { later(); new MutationObserver(later).observe(D.body, { childList: true, subtree: true, characterData: true }); }
  if (D.body) start(); else D.addEventListener('DOMContentLoaded', start);
})();
