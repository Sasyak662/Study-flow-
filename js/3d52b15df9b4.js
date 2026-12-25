/* I'm lost: diagrams for the steps that are easier to SEE.
   A lesson shows "Show diagrams · 1 credit". After that, the steps that need a picture get "🎬 Show me";
   tapping it plays that step's animated flow diagram right under it (any other open diagram closes).
   Diagrams are kept with the saved lesson, so reopening it is free. The credit is used even if drawing fails. Uses window.sfViz (1c1256748d23.js). */
(function(){
  if (window.__sfLViz) return; window.__sfLViz = 1;
  var KEY = 'sf-lost-v1';
  function saved(){ try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; } }
  // diagrams are kept in their own small store too (the lesson list can be full), and the server remembers who paid
  var VK = 'sf-lviz-v1';
  function vizStore(){ try { return JSON.parse(localStorage.getItem(VK) || '{}'); } catch (e) { return {}; } }
  function keepViz(s, c, v){
    try { var m = vizStore(); m[s + '|' + c] = v; var ks = Object.keys(m); if (ks.length > 30) delete m[ks[0]]; localStorage.setItem(VK, JSON.stringify(m)); } catch (e) {}
    try { var l = saved(); l.forEach(function(x){ if (x.s === s && x.c === c) x.viz = v; }); localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {}
  }
  function prof(){ try { return (data && data.profile) || {}; } catch (e) { return {}; } }
  function say(m){ try { window.sfNotify ? sfNotify(m) : toast(m); } catch (e) {} }
  var css = document.createElement('style');
  css.textContent =
    '#page-lost .lv-bar{display:flex;align-items:center;gap:12px;background:#0F1C46;color:#fff;border-radius:18px;padding:13px 16px;margin:14px 0}' +
    '#page-lost .lv-bar span{flex:1;font:600 14.5px/1.4 Inter,system-ui,sans-serif;color:#DCE6FF}#page-lost .lv-bar span b{color:#fff}' +
    '#page-lost .lv-go{border:0;background:#FFD34D;color:#3A2A00;font:800 13.5px Inter,system-ui,sans-serif;padding:10px 14px;border-radius:999px;cursor:pointer;flex:none}#page-lost .lv-go:disabled{opacity:.7;cursor:wait}' +
    '#page-lost .lv-show{display:inline-flex;align-items:center;gap:6px;margin-top:10px;border:0;background:#0F1C46;color:#fff;font:700 13.5px Inter,system-ui,sans-serif;padding:9px 14px;border-radius:999px;cursor:pointer}' +
    '#page-lost .lv-show.on{background:#E6ECFB;color:#13245E}#page-lost .lv-box{margin-top:12px;width:100%}#page-lost .lo-steps li>div{flex:1 1 auto!important;min-width:0}' +
    '#page-lost .lv-spin{display:inline-block;width:14px;height:14px;border:2.5px solid rgba(58,42,0,.25);border-top-color:#3A2A00;border-radius:50%;animation:lvr .8s linear infinite;vertical-align:-2px;margin-right:6px}@keyframes lvr{to{transform:rotate(360deg)}}';
  document.head.appendChild(css);

  function current(){
    var h = document.querySelector('#page-lost .lo-lh h1'), bd = document.querySelector('#page-lost .lo-lh .lo-badge');
    if (!h) return null;
    var t = h.textContent.trim(), s = bd ? bd.textContent.trim() : '';
    var it = saved().filter(function(x){ return x.s === s && ((x.l && x.l.title) === t || x.c === t); })[0] || null;
    if (it && !it.viz) { var v = vizStore()[it.s + '|' + it.c]; if (v) it.viz = v; }
    return it;
  }
  function decorate(ol, it){
    var V = it.viz && it.viz.steps || [];
    [].slice.call(ol.children).forEach(function(li, i){
      if (li.querySelector('.lv-show')) return;
      var d = V[i]; if (!d) return;
      var host = li.querySelector('div') || li;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'lv-show'; b.textContent = '🎬 Show me';
      var box = document.createElement('div'); box.className = 'lv-box'; box.hidden = true;
      b.onclick = function(e){
        e.stopPropagation();
        var open = !box.hidden;
        ol.querySelectorAll('.lv-box').forEach(function(x){ x.hidden = true; x.innerHTML = ''; });
        ol.querySelectorAll('.lv-show').forEach(function(x){ x.classList.remove('on'); x.textContent = '🎬 Show me'; });
        if (open) return;
        box.hidden = false; b.classList.add('on'); b.textContent = '✕ Hide diagram';
        if (window.sfViz) sfViz.mount(box, d);
        setTimeout(function(){ var r = box.getBoundingClientRect(); if (r.bottom > innerHeight) box.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
      };
      host.appendChild(b); host.appendChild(box);
    });
  }
  function bar(ol, it){
    var b = document.querySelector('#page-lost .lv-bar');
    var has = it.viz && it.viz.steps, n = has ? it.viz.steps.filter(Boolean).length : 0;
    if (!b) { b = document.createElement('div'); b.className = 'lv-bar'; ol.parentNode.insertBefore(b, ol); }
    if (has) {
      b.innerHTML = n ? '<span>🎬 <b>' + n + ' ' + (n === 1 ? 'step has' : 'steps have') + ' a diagram.</b> Tap “Show me” on a step to see it.</span>' : '<span>This chapter is clearer as text, so it has no diagrams.</span>';
      return;
    }
    b.innerHTML = '<span>🎬 <b>Stuck on a step?</b> See the hard steps as short animated diagrams.</span><button type="button" class="lv-go">Show diagrams · 1 credit</button>';
    b.querySelector('.lv-go').onclick = function(){ make(this, it); };
  }
  // already paid for this chapter (on any device)? the server sends it back free; it never charges or draws here
  function req(it, extra){
    var p = prof(), L = it.l || {};
    return fetch('/api/ai', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ purpose: 'lessonviz', user: 'Diagrams', subject: it.s, chapter: it.c, syllabus: p.curriculum || p.level || '', grade: p.grade || '', steps: (L.steps || []).map(function(x){ return { h: x.h, t: x.t }; }) }, extra || {})) });
  }
  function peek(it){
    if (navigator.onLine === false) return;
    req(it, { peek: true }).then(function(r){ return r.json(); }).then(function(j){
      if (!j || !j.paid || !j.text) return;
      var v = null; try { v = JSON.parse(j.text); } catch (e) {}
      if (!v || !Array.isArray(v.steps)) return;
      it.viz = v; keepViz(it.s, it.c, v);
      var ol = document.querySelector('#page-lost .lo-steps'); if (ol) { bar(ol, it); decorate(ol, it); }
    }).catch(function(){});
  }
  function make(btn, it){
    if (navigator.onLine === false) return say('You’re offline. Connect to the internet to see diagrams.');
    btn.disabled = true; btn.innerHTML = '<span class="lv-spin"></span>Drawing…';
    req(it)
      .then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ return { ok: r.ok, j: j }; }); })
      .then(function(x){
        if (!x.ok) { btn.disabled = false; btn.textContent = 'Show diagrams · 1 credit'; if (x.j && x.j.limit && window.sfLimitModal) { try { sfLimitModal(x.j); } catch (e) {} } return say((x.j && x.j.error) || 'Could not draw the diagrams. Try again.'); }
        var v = null; try { v = JSON.parse(x.j.text); } catch (e) {}
        if (!v || !Array.isArray(v.steps)) { btn.disabled = false; btn.textContent = 'Show diagrams · 1 credit'; return say('Could not draw the diagrams. Try again.'); }
        it.viz = v; keepViz(it.s, it.c, v);
        var ol = document.querySelector('#page-lost .lo-steps'); if (ol) { bar(ol, it); decorate(ol, it); }
        try { window.sfTrack && sfTrack('lost_viz'); } catch (e) {}
      })
      .catch(function(){ btn.disabled = false; btn.textContent = 'Show diagrams · 1 credit'; say('Could not draw the diagrams. Check your internet.'); });
  }
  function setup(){
    var ol = document.querySelector('#page-lost .lo-steps'); if (!ol || ol.dataset.lv) return;
    var it = current(); if (!it) return;
    if (it.viz && it.viz.v !== 2) delete it.viz; // older diagrams (before Venn diagrams) are drawn again
    ol.dataset.lv = '1'; bar(ol, it); if (it.viz) decorate(ol, it);
    else peek(it);
  }
  new MutationObserver(function(){ setup(); }).observe(document.body, { childList: true, subtree: true });
})();
