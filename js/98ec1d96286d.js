(function(){
  if (window.__sfMark) return; window.__sfMark = 1;
  var $ = function (s) { return document.querySelector(s); };
  var HKEY = 'sf-marks-v1', photos = [], busy = false, last = null;
  function mkScroll(el) { try { var hd = document.querySelector('header.top'), off = (hd ? hd.getBoundingClientRect().height : 64) + 12; window.scrollTo({ top: Math.max(0, el.getBoundingClientRect().top + window.scrollY - off), behavior: 'smooth' }); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/(^|[\s("'“:>])\*\*?(?=\S)([^*\n]*[^\s*])\*\*?(?![\w(])/g, '$1$2').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plus() { try { return typeof isPlus == 'function' ? !!isPlus() : !!(window.sfAccount && sfAccount.isPlus()); } catch (e) { return false; } }
  function prof() { try { var D = typeof data !== 'undefined' ? data : window.data; return (D && D.profile) || {}; } catch (e) { return {}; } }
  function hist() { try { var h = JSON.parse(localStorage.getItem(HKEY) || '[]'); return Array.isArray(h) ? h : []; } catch (e) { return []; } }
  function saveHist(h) { try { localStorage.setItem(HKEY, JSON.stringify(h.slice(0, 20))); } catch (e) {} }

  function left() {
    var el = $('#mkLeft'); if (!el) return;
    el.innerHTML = window.sfAccount && sfAccount.info && (sfAccount.info() || {}).owner ? '👑 Owner · no daily limit' : plus() ? '✨ Plus · up to 12 markings a day' : '🎁 1 free marking a day <button type="button" data-mk="plus">Plus: 12 a day</button>';
  }
  function fillFields() {
    var p = prof(), sel = $('#mkSubject'); if (!sel) return;
    if (sel.dataset.done) { var b0 = $('#mkBoard'); if (b0 && !b0.value && !b0.dataset.touched) b0.value = [p.syllabus || p.board || '', p.level || p.grade || ''].filter(Boolean).join(' ').slice(0, 60); return; }
    var subs = (p.subjects || []).filter(Boolean);
    sel.innerHTML = '<option value="">Read from photo</option>' + subs.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '<option value="Other">Other</option>';
    if (subs.length) sel.dataset.done = 1;
    var b = $('#mkBoard'); if (b && !b.value && !b.dataset.touched) b.value = [p.syllabus || p.board || '', p.level || p.grade || ''].filter(Boolean).join(' ').slice(0, 60);
  }
  function thumbs() {
    var t = $('#mkThumbs'); if (!t) return;
    t.innerHTML = photos.map(function (p, i) { return '<div class="mk-th"><img alt="Photo ' + (i + 1) + '" src="data:image/jpeg;base64,' + p.data + '"><button type="button" aria-label="Remove photo" data-mk="rm" data-i="' + i + '">×</button></div>'; }).join('');
    var go = $('#mkGo'); if (go) go.disabled = busy || !photos.length;
    var picks = document.querySelectorAll('#page-mark .mk-pick'); picks.forEach(function (x) { x.style.display = photos.length >= 3 ? 'none' : ''; });
  }
  // Shrink each photo (longest side 1600px, JPEG) so it uploads fast and stays clear enough to read handwriting.
  function shrink(file) {
    return new Promise(function (ok, bad) {
      if (!file || !/^image\//.test(file.type || 'image/')) return bad(new Error('That is not a photo.'));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        try {
          var m = 1600, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, m / Math.max(w, h));
          var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
          var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
          var d = c.toDataURL('image/jpeg', 0.82); URL.revokeObjectURL(url);
          ok({ mimeType: 'image/jpeg', data: d.slice(d.indexOf(',') + 1) });
        } catch (e) { bad(e); }
      };
      img.onerror = function () { URL.revokeObjectURL(url); bad(new Error('Could not open that photo. Try another one.')); };
      img.src = url;
    });
  }
  function addFiles(list) {
    var files = [].slice.call(list || []).slice(0, 3 - photos.length); if (!files.length) return;
    status('Adding photo…');
    Promise.all(files.map(shrink)).then(function (out) { photos = photos.concat(out).slice(0, 3); status(''); thumbs(); })
      .catch(function (e) { status(e.message || 'Could not add that photo.'); thumbs(); });
  }
  function status(t, spin) { var s = $('#mkStatus'); if (s) { s.textContent = t || ''; s.className = 'mk-status' + (spin ? ' mk-busy' : ''); } }
  function parse(text) {
    var t = String(text || '').replace(/```(?:json)?/gi, ''), a = t.indexOf('{'), b = t.lastIndexOf('}');
    if (a < 0 || b <= a) throw new Error('bad');
    return JSON.parse(t.slice(a, b + 1));
  }
  function list(arr) { arr = (Array.isArray(arr) ? arr : []).map(String).filter(function (x) { return x.trim(); }); return arr.length ? '<ul>' + arr.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p class="mk-empty">Nothing here.</p>'; }

  function showResult(r, fromHist) {
    var box = $('#mkResult'); if (!box) return; last = r;
    var tot = Math.max(1, parseInt(r.total, 10) || 1), aw = Math.max(0, Math.min(tot, parseInt(r.awarded, 10) || 0));
    var lo = Math.max(0, Math.min(aw, parseInt(r.low, 10))), hi = Math.min(tot, Math.max(aw, parseInt(r.high, 10)));
    if (isNaN(lo)) lo = aw; if (isNaN(hi)) hi = aw;
    var pc = Math.round(aw / tot * 100), col = pc >= 70 ? '#14a35a' : pc >= 40 ? '#f0a400' : '#e0483e';
    var head = pc >= 85 ? 'Excellent answer!' : pc >= 60 ? 'Good answer — a few marks to win' : pc >= 35 ? 'Getting there' : 'Let’s fix this together';
    box.innerHTML = '<div class="mk-card mk-res">' +
      '<div class="mk-score"><div class="mk-ring" style="--p:' + pc + ';--c:' + col + '"><div><span><b>' + aw + '/' + tot + '</b><small>marks</small></span></div></div>' +
      '<div><h2>' + esc(head) + '</h2><p>' + esc([r.subject, r.topic].filter(Boolean).join(' · ')) + '</p><span class="mk-est">AI estimate' + (lo !== hi ? ' · likely ' + lo + '–' + hi : '') + '</span></div></div>' +
      (r.question ? '<div class="mk-q"><b>Question:</b> ' + esc(r.question) + '</div>' : '') +
      '<div class="mk-sec mk-ok"><h3>✅ What earned marks</h3>' + list(r.earned) + '</div>' +
      '<div class="mk-sec mk-no"><h3>❌ Where you lost marks</h3>' + list(r.lost) + '</div>' +
      '<div class="mk-sec mk-imp"><h3>💡 How to improve</h3>' + list(r.improve) + '</div>' +
      (r.modelAnswer ? '<details class="mk-model"><summary>⭐ See a full-mark answer</summary><div>' + esc(r.modelAnswer) + '</div></details>' : '') +
      (r.tip ? '<div class="mk-tip">🎯 <b>Examiner tip:</b> ' + esc(r.tip) + '</div>' : '') +
      '<div class="mk-acts"><button type="button" class="p" data-mk="again">Mark another answer</button></div></div>';
    if (!fromHist) {
      var h = hist(); h.unshift({ d: Date.now(), r: r }); saveHist(h); renderHist();
      try { window.sfTrack && sfTrack('mark_done'); } catch (e) {}
    }
    setTimeout(function () { mkScroll(box); }, 60);
  }
  function showError(icon, title, msg, btns) {
    var box = $('#mkResult'); if (!box) return;
    box.innerHTML = '<div class="mk-card mk-err"><i>' + icon + '</i><h2>' + esc(title) + '</h2><p>' + esc(msg) + '</p><div class="mk-acts">' + (btns || '') + '</div></div>';
    setTimeout(function () { mkScroll(box); }, 60);
  }
  function renderHist() {
    var el = $('#mkHist'), n = $('#mkHistN'); if (!el) return; var h = hist();
    if (n) n.textContent = h.length;
    el.innerHTML = h.length ? h.map(function (x, i) {
      var r = x.r || {}, d = new Date(x.d);
      return '<button type="button" class="mk-hi" data-mk="open" data-i="' + i + '"><b>' + (parseInt(r.awarded, 10) || 0) + '/' + (parseInt(r.total, 10) || 0) + '</b><span>' + esc(r.topic || r.question || 'Marked answer') + '<small>' + esc((r.subject || '') + (r.subject ? ' · ' : '') + d.toLocaleDateString()) + '</small></span></button>';
    }).join('') : '<p class="mk-empty">Your marked answers will appear here.</p>';
  }
  function markIt() {
    if (busy || !photos.length) return;
    if (navigator.onLine === false) { status('You’re offline. Connect to the internet to get your answer marked.'); return; }
    busy = true; thumbs(); status('Reading your answer and marking it… this takes about 10–20 seconds', true);
    $('#mkResult').innerHTML = '';
    var body = { purpose: 'mark', files: photos, subject: ($('#mkSubject') || {}).value || '', board: ($('#mkBoard') || {}).value || '', total: ($('#mkTotal') || {}).value || '' };
    fetch('/api/ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      .then(function (res) { return res.json().catch(function () { return {}; }).then(function (j) { return { res: res, j: j }; }); })
      .then(function (o) {
        busy = false; status(''); thumbs();
        if (!o.res.ok) {
          if (o.res.status === 429 && o.j.limit) {
            var p = plus();
            return showError('⏳', p ? 'That’s today’s markings' : 'You’ve used today’s free marking', o.j.error || 'Come back tomorrow.',
              (p ? '' : '<button type="button" class="p" data-mk="plus">Get Plus — 12 a day</button>') + '<button type="button" data-mk="credits">Buy credits</button>');
          }
          return showError('⚠️', 'Couldn’t mark that', o.j.error || 'Something went wrong. Please try again.', '<button type="button" class="p" data-mk="retry">Try again</button>');
        }
        var r; try { r = parse(o.j.text); } catch (e) { return showError('⚠️', 'Couldn’t read the marking', 'Please try again — this didn’t use your marking.', '<button type="button" class="p" data-mk="retry">Try again</button>'); }
        if (r.readable === false) return showError('📷', 'We couldn’t read that clearly', (r.problem ? r.problem + ' ' : '') + 'Take a clearer photo of the question and your answer. This didn’t use your marking.', '<button type="button" class="p" data-mk="again">Take a new photo</button>');
        showResult(r);
        photos = []; thumbs(); left();
      })
      .catch(function () { busy = false; thumbs(); status(''); showError('📶', 'Connection problem', 'Check your internet and try again.', '<button type="button" class="p" data-mk="retry">Try again</button>'); });
  }
  function reset() { photos = []; last = null; thumbs(); status(''); var r = $('#mkResult'); if (r) r.innerHTML = ''; var u = $('#page-mark .mk-up'); u && mkScroll(u); }

  document.addEventListener('input', function (e) { if (e.target && e.target.id === 'mkBoard') e.target.dataset.touched = 1; });
  document.addEventListener('change', function (e) {
    if (e.target && (e.target.id === 'mkCam' || e.target.id === 'mkGal')) { addFiles(e.target.files); e.target.value = ''; }
  });
  // laptop: the Mark page gets the same theme background as Home and Exams
  (function lapMk() { var root = document.documentElement, p = document.getElementById('page-mark'); if (!p) return setTimeout(lapMk, 500);
    function sync() { var on = root.classList.contains('lap') && (p.classList.contains('active') || !!document.querySelector('#page-lost.active,#page-league.active')); if (root.classList.contains('lap-mk') !== on) root.classList.toggle('lap-mk', on); }
    new MutationObserver(sync).observe(p, { attributes: true, attributeFilter: ['class'] }); ['page-lost', 'page-league'].forEach(function (id) { var lp = document.getElementById(id); lp && new MutationObserver(sync).observe(lp, { attributes: true, attributeFilter: ['class'] }); }); new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] }); sync(); })();
  // laptop: drag photos onto the page, or paste a screenshot
  function markOn() { var p = document.getElementById('page-mark'); return p && p.classList.contains('active') ? p : null; }
  function imgs(list) { return [].slice.call(list || []).filter(function (f) { return f && /^image\//.test(f.type); }); }
  document.addEventListener('dragover', function (e) { var p = markOn(); if (!p || !e.dataTransfer || [].indexOf.call(e.dataTransfer.types || [], 'Files') < 0) return; e.preventDefault(); p.classList.add('mk-drag'); });
  document.addEventListener('dragleave', function (e) { var p = markOn(); if (p && (!e.relatedTarget || !p.contains(e.relatedTarget))) p.classList.remove('mk-drag'); });
  document.addEventListener('drop', function (e) { var p = markOn(); if (!p || !e.dataTransfer) return; e.preventDefault(); p.classList.remove('mk-drag'); var f = imgs(e.dataTransfer.files); if (f.length) addFiles(f); else status('Only photos can be added (JPG, PNG or a screenshot).'); });
  document.addEventListener('paste', function (e) { var p = markOn(); if (!p || !e.clipboardData) return; var t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return; var f = imgs([].map.call(e.clipboardData.items || [], function (it) { return it.kind === 'file' ? it.getAsFile() : null; })); if (f.length) { e.preventDefault(); addFiles(f); } });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#page-mark [data-mk],#mkGo'); if (!b) return;
    if (b.id === 'mkGo') return markIt();
    var a = b.dataset.mk;
    if (a === 'rm') { photos.splice(+b.dataset.i, 1); thumbs(); }
    else if (a === 'again') reset();
    else if (a === 'retry') markIt();
    else if (a === 'open') { var x = hist()[+b.dataset.i]; x && showResult(x.r, true); }
    else if (a === 'plus' || a === 'credits') { try { go('premium'); if (a === 'credits') setTimeout(function () { var c = document.getElementById('sfCredits'); c && c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 350); } catch (er) {} }
  });
  function init() { if (!$('#page-mark')) return; fillFields(); left(); thumbs(); renderHist(); }
  // The old chat coach (and the old Exam Examiner page) now open "Mark my answer".
  function wrapGo() {
    var g = window.go; if (typeof g != 'function' || g.__mk) return;
    var w = function (p) { if (p === 'coach' || p === 'examiner') p = 'mark'; var r = g.apply(this, [p].concat([].slice.call(arguments, 1))); if (p === 'mark') setTimeout(init, 0); return r; };
    for (var k in g) w[k] = g[k]; w.__mk = 1; window.go = w;
  }
  wrapGo(); setInterval(wrapGo, 1500);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  setTimeout(init, 1500);
})();
