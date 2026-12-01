(function(){
  /* In-app dialogs. The browser's own alert / confirm / prompt boxes ("The page at … says") are never shown. */
  if (window.sfAsk) return;
  var css = '.sfdl-bg{position:fixed;inset:0;z-index:2147483600;background:rgba(9,16,40,.48);display:flex;align-items:center;justify-content:center;padding:20px;opacity:0;transition:opacity .16s;-webkit-tap-highlight-color:transparent}' +
    '.sfdl-bg.on{opacity:1}.sfdl{width:min(380px,100%);background:#fff;border-radius:22px;padding:22px 20px 16px;box-shadow:0 30px 60px -20px rgba(5,15,60,.55);transform:translateY(10px) scale(.97);transition:transform .18s cubic-bezier(.2,.9,.3,1.2);font-family:"Plus Jakarta Sans",system-ui,sans-serif;color:#13204a}' +
    '.sfdl-bg.on .sfdl{transform:none}.sfdl-ic{width:48px;height:48px;border-radius:16px;display:grid;place-items:center;font-size:24px;background:#eef3ff;margin-bottom:12px}.sfdl.danger .sfdl-ic{background:#ffecec}' +
    '.sfdl h3{margin:0 0 6px;font-size:18px;line-height:1.3}.sfdl p{margin:0;font-size:14.5px;line-height:1.5;color:#4a5576;white-space:pre-line;word-break:break-word}' +
    '.sfdl input{width:100%;box-sizing:border-box;margin-top:14px;height:48px;border:1.5px solid #d7dfef;border-radius:14px;padding:0 13px;font:600 15px inherit;font-family:inherit;color:#13204a;background:#f7f9fd;outline:none}.sfdl input:focus{border-color:#1546d2;background:#fff}' +
    '.sfdl-acts{display:flex;gap:10px;margin-top:18px}.sfdl-acts button{flex:1;height:48px;border-radius:14px;font:800 15px inherit;font-family:inherit;cursor:pointer;border:1.5px solid #d7dfef;background:#fff;color:#13204a}' +
    '.sfdl-acts .ok{border:0;background:#1546d2;color:#fff;box-shadow:inset 0 -3px 0 #0f36a8}.sfdl.danger .sfdl-acts .ok{background:#e0483e;box-shadow:inset 0 -3px 0 #b8322a}';
  function addCss() { if (document.getElementById('sfdl-css')) return; var s = document.createElement('style'); s.id = 'sfdl-css'; s.textContent = css; (document.head || document.documentElement).appendChild(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function guessDanger(t) { return /\b(delete|remove|reset|clear|discard|quit|leave|stop)\b/i.test(t || ''); }
  function icon(o) { return o.icon || (o.input ? '✏️' : o.danger ? '🗑️' : o.cancel === null ? 'ℹ️' : '❓'); }
  var queue = Promise.resolve();
  function open(o) {
    var run = function () {
      return new Promise(function (done) {
        addCss();
        var bg = document.createElement('div'); bg.className = 'sfdl-bg'; bg.setAttribute('role', 'dialog'); bg.setAttribute('aria-modal', 'true');
        var title = o.title || (o.input ? 'Enter a value' : o.cancel === null ? 'StudyStarx' : 'Are you sure?');
        bg.innerHTML = '<div class="sfdl' + (o.danger ? ' danger' : '') + '"><div class="sfdl-ic">' + icon(o) + '</div><h3>' + esc(title) + '</h3>' + (o.text ? '<p>' + esc(o.text) + '</p>' : '') +
          (o.input ? '<input type="' + (o.type || 'text') + '" value="' + esc(o.value || '') + '" placeholder="' + esc(o.placeholder || '') + '"' + (o.readonly ? ' readonly' : '') + '>' : '') +
          '<div class="sfdl-acts">' + (o.cancel === null ? '' : '<button type="button" class="no">' + esc(o.cancel || 'Cancel') + '</button>') + '<button type="button" class="ok">' + esc(o.ok || 'OK') + '</button></div></div>';
        (document.body || document.documentElement).appendChild(bg);
        var inp = bg.querySelector('input'), prev = document.activeElement;
        requestAnimationFrame(function () { bg.classList.add('on'); try { (inp || bg.querySelector('.ok')).focus(); if (inp && !o.readonly) inp.select(); if (inp && o.readonly) inp.select(); } catch (e) {} });
        function close(v) { bg.classList.remove('on'); document.removeEventListener('keydown', key, true); setTimeout(function () { bg.remove(); try { prev && prev.focus && prev.focus(); } catch (e) {} }, 170); done(v); }
        function key(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(o.input ? null : false); } else if (e.key === 'Enter' && (inp ? document.activeElement === inp : true)) { e.preventDefault(); e.stopPropagation(); close(o.input ? inp.value : true); } }
        document.addEventListener('keydown', key, true);
        bg.addEventListener('click', function (e) {
          e.stopPropagation();
          if (e.target.closest('.ok')) close(o.input ? inp.value : true);
          else if (e.target.closest('.no') || e.target === bg) close(o.input ? null : false);
        });
      });
    };
    var p = queue.then(run, run); queue = p.catch(function () {}); return p;
  }
  // Ask a yes/no question. Resolves true/false.
  window.sfAsk = function (text, opt) { opt = opt || {}; var danger = opt.danger != null ? opt.danger : guessDanger(text); return open({ title: opt.title, text: opt.title ? text : (opt.text || text), ok: opt.ok || (danger ? 'Yes, ' + ((String(text).match(/\b(delete|remove|reset|clear|discard|quit|leave|stop)\b/i) || ['continue'])[0].toLowerCase()) : 'OK'), cancel: opt.cancel, danger: danger, icon: opt.icon }).then(function (v) { return !!v; }); };
  // Ask for some text. Resolves the text, or null when cancelled.
  window.sfAskText = function (text, value, opt) { opt = opt || {}; return open({ title: opt.title || text, text: opt.title ? text : opt.text, input: true, value: value, placeholder: opt.placeholder, type: opt.type, ok: opt.ok || 'Save', readonly: opt.readonly, cancel: opt.cancel }); };
  window.sfTell = function (text, opt) { opt = opt || {}; return open({ title: opt.title, text: text, ok: opt.ok || 'OK', cancel: null, icon: opt.icon }); };
  // Never show the browser's own boxes, even from code that still calls them.
  window.alert = function (m) { window.sfTell(String(m == null ? '' : m)); };
  // confirm/prompt must answer straight away. As a safety net: show our box, answer "no" now, and if the student
  // taps OK, repeat the same tap so the action runs with our answer.
  var chain = [], idx = 0, replaying = false, asked = false;
  function replayable() {
    var ev = window.event, t = ev && ev.target;
    if (!ev || !t || !t.isConnected || !/^(click|change|submit|input|keydown|pointerup|mouseup|touchend)$/.test(ev.type)) return null;
    var type = ev.type;
    return function () {
      replaying = true; idx = 0; asked = false;
      try { if (type === 'click' && t.click) t.click(); else t.dispatchEvent(new Event(type, { bubbles: true, cancelable: true })); }
      finally { replaying = false; if (!asked) chain = []; }
    };
  }
  function ask(kind, msg, def) {
    if (replaying && idx < chain.length) return chain[idx++];
    if (!replaying) chain = [];
    asked = true;
    var again = replayable(), copy = /copy this/i.test(msg || '');
    var done = function (v) { if (again) { chain.push(v); again(); } else chain = []; };
    if (kind === 'c') window.sfAsk(String(msg || '')).then(function (ok) { ok ? done(true) : (chain = []); });
    else window.sfAskText(String(msg || ''), def == null ? '' : String(def), { title: String(msg || ''), readonly: copy, ok: copy ? 'Done' : 'OK', cancel: copy ? null : undefined }).then(function (v) { v != null && !copy ? done(v) : (chain = []); });
    return kind === 'c' ? false : null;
  }
  window.confirm = function (m) { return ask('c', m); };
  window.prompt = function (m, d) { return ask('p', m, d); };
})();
