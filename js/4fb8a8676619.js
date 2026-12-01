(function(){
  /* New version check. The page carries its build name (meta sf-build); if the website has a different one,
     show "Update". The service worker also says so when a saved copy opened on a slow network. */
  if (location.protocol === 'file:') return;
  var shown = false, away = false;
  function mine() { var m = document.querySelector('meta[name="sf-build"]'); return m ? m.content : ''; }
  function show() {
    if (shown || !document.body) return; shown = true;
    var t = document.createElement('div'); t.id = 'sfUpd'; t.setAttribute('data-noi18n', ''); t.setAttribute('role', 'status');
    t.innerHTML = '<span>✨ A new version of StudyStarx is ready</span><button type="button">Update</button>';
    t.querySelector('button').onclick = function () { location.reload(); };
    document.body.appendChild(t);
  }
  function check() {
    var b = mine(); if (!b) return;
    fetch('/?sfv=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.text() : null; }).then(function (t) {
      if (!t) return; var m = t.match(/<meta name="sf-build" content="([^"]+)"/); if (m && m[1] !== b) show();
    }).catch(function () {});
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', function (e) { if (e.data && e.data.type === 'sf-new-version') { if (document.body) show(); else document.addEventListener('DOMContentLoaded', show); } });
    try { navigator.serviceWorker.startMessages(); } catch (e) {}
  }
  setTimeout(check, 4000); setInterval(check, 10 * 60 * 1000);
  // coming back to the app: open the new version straight away if one is waiting, otherwise check again
  document.addEventListener('visibilitychange', function () { if (document.hidden) { away = true; return; } if (shown && away) location.reload(); else check(); });
})();