/* What a student is typing is kept until it is saved: notes and flashcard sets. Back, ✕, a refresh or a closed app no longer lose it. */
(function () {
  var K = 'sf-drafts', T = 0;
  function get() { try { return JSON.parse(localStorage.getItem(K) || '{}') || {}; } catch (e) { return {}; } }
  function put(o) { try { if (Object.keys(o).length) localStorage.setItem(K, JSON.stringify(o)); else localStorage.removeItem(K); } catch (e) {} }
  function set(k, v) { var o = get(); if (v) { v.at = Date.now(); o[k] = v; } else if (!(k in o)) return; else delete o[k]; Object.keys(o).forEach(function (x) { if (Date.now() - (o[x].at || 0) > 30 * 864e5) delete o[x]; }); put(o); }
  function q(s, r) { return (r || document).querySelector(s); }
  function all(s, r) { return [].slice.call((r || document).querySelectorAll(s)); }
  /* notes */
  function nKey() { var b = q('.nb-ov .nb-save'); return b ? 'n:' + (b.dataset.id || 'new') : ''; }
  function nVal() { return { t: q('#nbT').value, b: q('#nbB').value, s: (q('#nbS .on') || { dataset: {} }).dataset.v || '' }; }
  /* flashcards */
  function fKey() { var t = q('#fcTitle'); return t ? 'f:' + (t.defaultValue || 'new') : ''; }
  function fVal() { return { t: q('#fcTitle').value, r: all('#fcRows .fc-erow').map(function (e) { return { id: e.dataset.id || '', f: q('.fcF', e).value, b: q('.fcB', e).value }; }) }; }
  var nStart = '', fStart = '';
  function save() {
    clearTimeout(T); T = 0;
    try { var k = nKey(); if (k && q('#nbB') && !q('#nbB').__done) { var v = nVal(); set(k, JSON.stringify([v.t, v.b]) === nStart || !(v.t + v.b).trim() ? null : v); } } catch (e) {}
    try { var f = fKey(); if (f && !q('#fcTitle').__done) { var w = fVal(); set(f, JSON.stringify(w) === fStart ? null : w); } } catch (e) {}
  }
  function soon() { clearTimeout(T); T = setTimeout(save, 250); }
  document.addEventListener('input', function (e) { if (e.target.closest && e.target.closest('.nb-ov,#fcHome')) soon(); });
  addEventListener('pagehide', function () { T && save(); });
  document.addEventListener('visibilitychange', function () { document.hidden && T && save(); });
  // a second quick tap on "Save note" is ignored: the note is saved once
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('.nb-ov .nb-save'), t = b && q('#nbB', b.closest('.nb-ov')); if (t && t.__done) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  document.addEventListener('click', function (e) {
    var n = e.target.closest && e.target.closest('[data-nb]'), f = e.target.closest && e.target.closest('#fcHome [data-fc]');
    if (n) {
      if (n.dataset.nb === 'save') { var k = nKey(), ta = q('#nbB'), v = nVal(); if ((v.t + v.b).trim()) { clearTimeout(T); T = 0; ta.__done = 1; set(k, null); } }
      else if (n.dataset.nb === 'pick') soon(); else if (T) save();
    } else if (f) {
      var a = f.dataset.fc, ti = q('#fcTitle'), fk = fKey();
      if (!ti) return;
      if (a === 'cancel') { clearTimeout(T); T = 0; ti.__done = 1; set(fk, null); }
      else if (a === 'saveset') { save(); setTimeout(function () { if (!ti.isConnected) { clearTimeout(T); T = 0; set(fk, null); } }, 0); }
      else if (a === 'addrow' || a === 'delrow') soon();
    } else if (T) save();
  }, true);
  function line(where, undo) {
    var d = document.createElement('div'); d.className = 'sf-draft'; d.setAttribute('role', 'status');
    d.style.cssText = 'display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:8px 0;padding:8px 12px;border-radius:12px;background:#dff5ee;color:#0b3b30;font-size:14px';
    d.innerHTML = '<span style="flex:1">Your unsaved text is back.</span><button type="button" style="min-height:36px;padding:0 12px;border:0;border-radius:10px;background:#0b3b30;color:#fff;font-weight:600">Clear it</button>';
    d.querySelector('button').onclick = function () { undo(); d.remove(); }; where(d);
  }
  function check() {
    var b = q('.nb-ov #nbB');
    if (b && !b.__seen) {
      b.__seen = 1; var t = q('#nbT'), t0 = t.value, b0 = b.value; nStart = JSON.stringify([t0, b0]);
      var k = nKey(), d = get()[k];
      if (d) { t.value = d.t || ''; b.value = d.b || ''; if (d.s) all('#nbS button').forEach(function (x) { x.classList.toggle('on', x.dataset.v === d.s); });
        line(function (l) { t.parentNode.insertBefore(l, t); }, function () { t.value = t0; b.value = b0; set(k, null); }); }
    }
    var c = q('#fcTitle');
    if (c && !c.__seen) {
      c.__seen = 1; fStart = JSON.stringify(fVal()); var fk = fKey(), fd = get()[fk], box = q('#fcRows');
      if (fd && Array.isArray(fd.r)) {
        var old = box.innerHTML, vals = fVal(), fill = function (v) {
          var tpl = q('.fc-erow', box); if (!tpl) return; tpl = tpl.cloneNode(true); box.innerHTML = '';
          v.r.forEach(function (r, i) { var e = tpl.cloneNode(true); if (r.id) e.dataset.id = r.id; else delete e.dataset.id; q('.fcF', e).value = r.f; q('.fcB', e).value = r.b; q('.n', e).textContent = i + 1; box.appendChild(e); });
          c.value = v.t;
        };
        if (fd.r.length) { fill(fd); line(function (l) { box.parentNode.insertBefore(l, box); }, function () { fill(vals); set(fk, null); }); }
      }
    }
  }
  /* no internet: say it in plain words instead of "Failed to fetch" */
  var f0 = window.fetch;
  if (f0 && !f0.__sf) { window.fetch = function (u) { var p = f0.apply(this, arguments); return /^\/api\//.test(String((u && u.url) || u)) ? p.catch(function (e) { if (e && e.name === 'TypeError') throw new TypeError(navigator.onLine === false ? 'You are offline. Connect to the internet and try again.' : 'Could not reach StudyStarX. Check your internet and try again.'); throw e; }) : p; }; window.fetch.__sf = 1; }
  /* a new day has started while the app is open: show the new date and the new day's plan */
  var day = new Date().toDateString();
  function newDay() { var d = new Date(); if (document.hidden || d.toDateString() === day) return; day = d.toDateString(); var l = document.getElementById('dateLabel'); if (l && /\d/.test(l.textContent)) l.textContent = d.toLocaleDateString(void 0, { weekday: 'long', month: 'long', day: 'numeric' }).toUpperCase(); try { renderAll(); } catch (e) {} }
  setInterval(newDay, 20000); document.addEventListener('visibilitychange', newDay);
  function start() { new MutationObserver(check).observe(document.body, { childList: true, subtree: true }); check(); }
  if (document.body) start(); else document.addEventListener('DOMContentLoaded', start);
})();
