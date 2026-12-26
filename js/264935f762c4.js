/* Signing in.
   Google can open in two ways: its own small window, or Chrome's built-in account box (no window at all). If one does not
   open or does not finish, the other is used for the next press and the student is told, never left with a silent button.
   "Email me a code" needs neither. */
(function(){
  var HAS = 'IdentityCredential' in window && !!(navigator.credentials && navigator.credentials.get);
  function LS(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function app(){ try { return matchMedia('(display-mode: standalone),(display-mode: window-controls-overlay),(display-mode: minimal-ui)').matches; } catch (e) { return false; } }
  var way = LS('sf-gway') || (app() ? 'box' : 'win'); if (!HAS) way = 'win';
  var ID = '', inited = '', T = [], cur = null, busy = false, win = null, winAt = 0, press = 0, ask = false, timer = 0;
  function live(){ T = T.filter(function(x){ return document.body.contains(x.t); }); return T; }
  function say(x, m){ if (!x) return; var p = x.c.parentNode && x.c.parentNode.querySelector('.sf-gmsg'); if (!p && m) { p = document.createElement('p'); p.className = 'sf-gmsg'; p.setAttribute('role', 'status'); x.c.insertAdjacentElement('beforebegin', p); } if (p) { p.textContent = m || ''; p.hidden = !m; } }
  function got(i){
    var x = cur && document.body.contains(cur.t) ? cur : live().filter(function(y){ return y.t.offsetParent; }).pop() || T[T.length - 1];
    stop(); LS('sf-gway', way); if (!x) return; busy = true; say(x, 'Signing you in…'); x.t.style.opacity = '.5'; x.t.style.pointerEvents = 'none';
    function off(){ busy = false; x.t.style.opacity = ''; x.t.style.pointerEvents = ''; }
    sfAccount.google(i.credential).then(function(a){ off(); say(x, ''); x.e && x.e(a); var o = document.getElementById('lgOv'); if (o) o.remove(); }, function(er){ off(); say(x, ''); x.n && x.n(er); });
  }
  function init(){ if (inited === way) return; inited = way; google.accounts.id.initialize({ client_id: ID, ux_mode: 'popup', auto_select: false, cancel_on_tap_outside: true, use_fedcm_for_button: way === 'box', callback: got }); }
  function draw(x, force){
    if (!document.body.contains(x.t)) return;
    var i = x.t.parentNode, a = 0; while (i && i.nodeType === 1 && !(a = i.clientWidth)) i = i.parentNode;
    a = a || Math.min(360, innerWidth - 64); a = Math.max(200, Math.min(380, Math.floor(a) - 4, innerWidth - 80));
    if (!force && Math.abs(a - (x.w || 0)) < 8) return; x.w = a; x.t.innerHTML = '';
    google.accounts.id.renderButton(x.t, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', logo_alignment: 'center', width: a, click_listener: function(){ start(x); } });
  }
  function stop(){ clearInterval(timer); timer = 0; win = null; ask = false; press = 0; }
  function start(x){
    cur = x; say(x, ''); clearInterval(timer); press = Date.now(); if (!win || Date.now() - winAt > 1500) win = null;
    var back = 0;
    timer = setInterval(function(){
      if (busy) return stop();
      if (ask) { back = 0; return; } /* Chrome's own box is open */
      var open = false; try { open = !!(win && !win.closed); } catch (e) { open = !!win; }
      if (open || !document.hasFocus()) { back = 0; return; }
      back += 500; if (back >= (win ? 3000 : 7000)) fail(win ? 'closed' : 'nothing');
    }, 500);
  }
  function fail(why){
    if (busy) return; var x = cur; stop(); if (HAS) way = way === 'box' ? 'win' : 'box'; init(); live().forEach(function(y){ draw(y, true); });
    say(x, (why === 'closed' ? 'Google did not finish signing you in.' : 'Google’s sign-in did not open.') + (HAS ? ' Press the button again: it now opens a different way.' : ' Allow pop-ups for this site, then press it again.') + ' Or press “Email me a code”.');
  }
  /* these two only watch Google's own sign-in; everything else passes straight through */
  var wo = window.open; window.open = function(u){ var w = wo.apply(window, arguments); if (/^https:\/\/accounts\.google\.com\//.test(String(u || ''))) { win = w; winAt = Date.now(); if (!w && !fail.t) fail.t = setTimeout(function(){ fail.t = 0; if (!win) fail('blocked'); }, 600); } return w; };
  if (HAS) try { var cg = navigator.credentials.get; navigator.credentials.get = function(o){ var r = cg.apply(navigator.credentials, arguments); if (o && o.identity && o.identity.providers) { ask = true; r.then(function(){ ask = false; }, function(){ ask = false; setTimeout(function(){ if (press && !win) fail('closed'); }, 300); }); } return r; }; } catch (e) {}
  addEventListener('resize', function(){ if (window.google && inited) live().forEach(function(x){ draw(x); }); });
  window.sfGWeb = function(id, t, c, e, n){
    ID = id; live(); T = T.filter(function(x){ return x.t !== t; }); var x = { t: t, c: c, e: e, n: n, w: 0 }; T.push(x);
    init(); c.hidden = false; draw(x, true); requestAnimationFrame(function(){ draw(x); }); setTimeout(function(){ draw(x); }, 450);
  };

  /* ---------- sign in with a code sent by email ---------- */
  function askEmail(first){ return new Promise(function(ok, no){
    var o = document.createElement('div'); o.className = 'sf-sec'; o.id = 'sfMailAsk'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Sign in with a code');
    o.innerHTML = '<div class="ca-card"><h2>Sign in with a code</h2><p>We send 6 numbers to your email. No password needed. Use the same email as before to get your Plus and your work back.</p><label>Email<input type="email" autocomplete="email" placeholder="you@example.com"></label><p class="ca-msg" role="alert"></p><div class="ca-row"><button type="button" class="ca-go">Send my code</button><button type="button" class="ca-link">Cancel</button></div></div>';
    document.body.appendChild(o); var i = o.querySelector('input'), m = o.querySelector('.ca-msg'), b = o.querySelector('.ca-go'); i.value = first || ''; i.focus();
    function send(){ var v = i.value.trim(); if (!/^\S+@\S+\.\S+$/.test(v)) { m.textContent = 'Type a valid email address.'; return; } b.disabled = true; b.textContent = 'Sending…'; m.textContent = '';
      sfAccount.codeRequest(v).then(function(r){ o.remove(); ok({ email: v, r: r }); }, function(er){ b.disabled = false; b.textContent = 'Send my code'; m.textContent = er && er.message || 'Could not send the code. Check your internet and try again.'; }); }
    b.onclick = send; i.onkeydown = function(ev){ if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); send(); } };
    o.querySelector('.ca-link').onclick = function(){ o.remove(); no(null); };
  }); }
  function enter(em, r, msg){
    return sfAskCode(em, r && r.testCode, function(){ return sfAccount.codeRequest(em); }, { text: msg || 'Type it here to sign in.', go: 'Sign in', no: ' ' }).then(function(code){
      return sfAccount.codeLogin(em, code).catch(function(er){ var b = er && er.body || {}; if (b.badCode) return enter(em, null, er.message); throw er; });
    });
  }
  window.sfMailSignIn = function(first){ return askEmail(first).then(function(x){ return enter(x.email, x.r); }); };
  window.sfMailBtn = function(t, c, e, n){
    if (t.id === 'sfAppG' || !window.sfAccount || !sfAccount.codeRequest || !window.sfAskCode) return;
    var P = c.parentNode; if (!P || P.querySelector(':scope > .sf-mailc')) return;
    var b = document.createElement('button'); b.type = 'button'; b.className = 'sf-mailc'; b.innerHTML = '<span aria-hidden="true">✉️</span> Email me a code'; c.insertAdjacentElement('afterend', b);
    b.onclick = function(){ var f = P.querySelector('input[type=email]'); sfMailSignIn(f && f.value.trim()).then(function(a){ e && e(a); var o = document.getElementById('lgOv'); if (o) o.remove(); try { window.sfToast ? sfToast('Signed in ✓') : toast('Signed in ✓'); } catch (x) {} }, function(er){ if (er && er.message && er.message.trim()) n && n(er); }); };
  };
  var st = document.createElement('style'); st.textContent = '.sf-gmsg{margin:12px 0 0!important;padding:10px 12px;border-radius:12px;background:#fff4d6!important;color:#4a2a00!important;font:600 13.5px/1.45 Inter,system-ui,sans-serif!important;text-align:left}.sf-gmsg[hidden]{display:none!important}.sf-mailc{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;box-sizing:border-box;margin:10px 0 14px;padding:12px 14px;border-radius:14px;border:2px solid #1d4ed8;background:#fff;color:#1d4ed8;font:800 15px Inter,system-ui,sans-serif;cursor:pointer}.sf-mailc:hover{background:#eef3ff}.sf-mailc:focus-visible{outline:3px solid #ffc21a;outline-offset:2px}'; document.head.appendChild(st);
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {} /* keeps the sign-in when the disk is nearly full */
})();
(function(){function WEB(id,t,c,e,n){sfGWeb(id,t,c,e,n)}function MAIL(t,c,e,n){try{sfMailBtn(t,c,e,n)}catch(x){}}var f=null,d=null;function l(){return f||(f=(window.sfAccount&&sfAccount.googleId?sfAccount.googleId():Promise.resolve("")).then(function(t){return t||(f=null),t})),f}function g(){return d||(d=new Promise(function(t,e){if(window.google&&google.accounts&&google.accounts.id)return t();var n=document.createElement("script");n.src="https://accounts.google.com/gsi/client",n.async=!0,n.onload=function(){t()},n.onerror=function(){d=null,e(new Error("Could not load Google sign-in."))},document.head.appendChild(n)}),d)}window.sfGoogleButton=function(t,e,n){if(t){var c=t.closest(".sf-gwrap")||t;if(/[?&]appgoogle=1/.test(location.search)&&!window.SFNative&&t.id!=="sfAppG"){c.hidden=!0;return}MAIL(t,c,e,n);var NA=window.SFNative||window.SFDesktop;if(NA&&typeof NA.canGoogle=="function"){c.hidden=!1,window._sfGDone=e,window._sfGErr=n,t.innerHTML='<button type="button" class="sf-gapp"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg><span>Continue with Google</span></button>',t.querySelector("button").onclick=function(){var b=this;function web(){b.disabled=!1;try{NA.googleSignIn()}catch(s){n&&n(s)}}if(!NA.googleNative||!window.sfAccount||!sfAccount.google)return web();b.disabled=!0;l().then(function(id){if(!id)return web();window.sfGoogleNative=function(tok){sfAccount.google(tok).then(function(a){b.disabled=!1;e&&e(a);try{var d=document.createElement("div");d.className="sf-gtoast",d.textContent="\u2713 Signed in with Google",document.body.appendChild(d),setTimeout(function(){d.remove()},2600)}catch(x){}}).catch(function(x){b.disabled=!1;n&&n(x)})};window.sfGoogleNativeFail=function(why){if(why==="cancel"){b.disabled=!1;return}web()};try{SFNative.googleNative(id)}catch(x){web()}}).catch(web)};return}if(window.SFNative||!window.sfAccount||!sfAccount.google){c.hidden=!0;return}l().then(function(id){if(!id){c.hidden=!0;return}return g().then(function(){WEB(id,t,c,e,n)})}).catch(function(){c.hidden=!0})}},window.sfAppAuth=function(t){!window.sfAccount||!sfAccount.appRedeem||sfAccount.appRedeem(t).then(function(e){try{window._sfGDone&&window._sfGDone(e)}catch{}try{var n=document.createElement("div");n.className="sf-gtoast",n.textContent="✓ Signed in with Google",document.body.appendChild(n),setTimeout(function(){n.remove()},2600)}catch{}}).catch(function(e){try{window._sfGErr&&window._sfGErr(e)}catch{}alert(e&&e.message||"Google sign-in did not finish. Please try again.")})},function(){if(!/[?&]appgoogle=1/.test(location.search)||window.SFNative)return;function t(){if(!document.body)return setTimeout(t,50);var e=document.createElement("div");e.className="sf-appg",e.innerHTML='<div class="sf-appg-c"><div class="sf-appg-logo">✦</div><h1>Sign in to the StudyStarX app</h1><p>Choose your Google account. You will go straight back to the app.</p><div class="sf-gwrap"><div id="sfAppG"></div></div><p class="sf-appg-msg" id="sfAppGMsg"></p></div>',document.body.appendChild(e),document.documentElement.style.overflow="hidden";var n=document.getElementById("sfAppGMsg");function c(u){var o="intent://auth?code="+u+"#Intent;scheme=studystarx;package=app.studyflow.android;end";n.innerHTML='<b style="display:block;color:#0f7a4d;font-size:16px;margin:6px 0 12px">✓ Signed in</b><a class="sf-appg-open" href="'+o+'" style="display:block;padding:16px;border-radius:16px;background:#2459e0;color:#fff;font-weight:800;font-size:17px;text-decoration:none;text-align:center">Open the StudyStarX app</a><small style="display:block;margin-top:10px;color:#64748b">If the app does not open by itself, tap the blue button.</small>';try{var gb=document.getElementById('sfAppG');if(gb)gb.style.display='none'}catch{}try{location.href=o}catch{}}var s=0;(function u(){if(!window.sfGoogleButton||!window.sfAccount)return s++<100?setTimeout(u,100):void 0;sfGoogleButton(document.getElementById("sfAppG"),function(){n.textContent="Signing you in…",sfAccount.appCode().then(function(o){c(o.code)}).catch(function(o){n.textContent=o&&o.message||"Something went wrong. Try again."})},function(o){n.textContent=o&&o.message||"Google sign-in did not finish. Try again."})})()}t()}()})();
