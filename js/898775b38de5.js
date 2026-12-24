/* Account state the student can always see.
   - Signed out: a clear strip with a Sign in button, instead of the app quietly acting like the free plan.
   - Owner: a crown by the picture; everything is unlocked. */
(function(){
  function A(){ return window.sfAccount; }
  function L(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function signed(){ try { return !!A().signedIn(); } catch (e) { return true; } }
  function info(){ try { return A().info() || {}; } catch (e) { return {}; } }
  var css = document.createElement('style');
  css.textContent =
    '#sfOutBar{display:flex;align-items:center;gap:14px;max-width:1080px;margin:0 auto 16px;padding:14px 16px 14px 18px;border-radius:18px;background:#fff7e0;border:2px solid #ffc21a;color:#2a1c00;font:500 14px/1.4 Inter,system-ui,sans-serif;box-shadow:0 14px 30px -20px rgba(0,0,0,.5);box-sizing:border-box}' +
    '#sfOutBar .i{font-size:24px}#sfOutBar .t{flex:1;min-width:0}#sfOutBar b{display:block;font-size:15.5px}#sfOutBar .sgo{border:0;border-radius:12px;padding:11px 18px;background:#1d4ed8;color:#fff;font:800 14px Inter,sans-serif;cursor:pointer;white-space:nowrap}#sfOutBar .x{border:0;background:none;color:#6b5a2a;font-size:17px;cursor:pointer;padding:8px}' +
    'html:not(.lap) #sfOutBar{margin:0 0 14px;gap:10px;padding:12px}#pp2>#sfOutBar{width:100%;margin:0}' +
    'header.top .avatar{background:#1d4ed8}' +
    'body.sf-own #avatar,body.sf-own .sf-crown{position:relative;background:linear-gradient(135deg,#ffd34d,#f2a100)!important;color:#2a1c00!important}body.sf-own #avatar::after{content:"👑";position:absolute;top:-13px;left:50%;transform:translateX(-50%) rotate(-8deg);font-size:17px;line-height:1}';
  document.head.appendChild(css);
  var mac = /Mac|iPhone|iPad/.test(navigator.platform || '');
  if (mac) document.querySelectorAll('.sf-pk').forEach(function(e){ e.textContent = '⌘V'; });
  function tick(){
    var out = !signed(), i = info(), pg = document.querySelector('.page.active'), bar = document.getElementById('sfOutBar');
    document.body.classList.toggle('sf-own', !!i.owner);
    if (i.owner) document.querySelectorAll('#lapLobby .lb-top button').forEach(function(b){ if (/Plus member/.test(b.textContent)) { b.textContent = '👑 Owner'; b.title = 'Owner plan: everything unlocked, no daily limits, forever'; } });
    var show = out && location.protocol !== 'file:' && pg && (pg.id === 'page-premium' || (/^page-(dashboard|mark|exams)$/.test(pg.id) && +L('sf-out-hide') < Date.now())) && !document.querySelector('#sfOb2,#sfWelF,#sfSyl,#sfSplash,.lg-ov');
    if (!show) { if (bar) bar.remove(); return; }
    /* the page's own box: Home and Plus hide everything outside theirs. On a laptop, Home is the lobby and its bar goes under the top row. */
    var top = null, box = pg;
    if (pg.id === 'page-premium') box = document.getElementById('pp2') || pg;
    if (pg.id === 'page-dashboard') { top = document.documentElement.classList.contains('lap') && document.querySelector('#lapLobby .lb-top'); box = top ? top.parentNode : document.getElementById('sxHome') || pg; }
    if (bar && bar.parentNode === box) return;
    if (bar) bar.remove();
    bar = document.createElement('div'); bar.id = 'sfOutBar'; bar.setAttribute('role', 'status');
    bar.innerHTML = '<span class="i">🔑</span><span class="t"><b>You are signed out</b>Sign in to use your Plus and keep your work safe.</span><button type="button" class="sgo">Sign in</button>' + (pg.id === 'page-premium' ? '' : '<button type="button" class="x" aria-label="Hide until tomorrow">✕</button>');
    bar.querySelector('.sgo').onclick = function(){ try { window.sfOpenLogin(); } catch (e) { try { go('settings'); } catch (x) {} } };
    var x = bar.querySelector('.x'); if (x) x.onclick = function(){ L('sf-out-hide', String(Date.now() + 864e5)); bar.remove(); };
    box.insertBefore(bar, top ? top.nextSibling : box.firstChild);
  }
  /* not on file, and not before the app has had time to sign this device back in from its cookie */
  setTimeout(function(){ A() && A().configured && A().configured().then(function(on){ if (on) { tick(); setInterval(tick, 1200); } }); }, 6000);
})();
