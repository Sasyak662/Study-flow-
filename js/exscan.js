/* Exams: "Scan my chapter list". The student takes a photo of the textbook contents page or the school's portion list,
   and the app reads the chapter names itself, on the device (Tesseract OCR, no AI, no cost). They check the list, then add it. */
(function () {
  var OCR = '/ocr/', worker = null, busy = false;
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function D() { try { return window.data || (typeof data !== 'undefined' ? data : {}) || {}; } catch (e) { return {}; } }
  function save() { try { persist(); } catch (e) { try { localStorage.setItem('studyflow-data', JSON.stringify(D())); } catch (er) {} } }
  function examById(id) { return (D().exams || []).filter(function (e) { return e.id === id; })[0]; }
  function load(src) { return new Promise(function (ok, no) { if (window.Tesseract) return ok(); var s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }

  // ---------- turn the text of a contents page / portion list into chapter names ----------
  var SKIP = /^(how to use|about (this|the) book|exam(ination)? (tips|skills|practice)|practice (paper|test)s?|contents?|table of contents|index|page|pages|preface|foreword|introduction to the book|acknowledg|glossary|answers?|appendix|bibliography|references|syllabus|portion|chapter|unit|topic|sl\.?\s*no|s\.?\s*no|name of the chapter|chapters?\s*name|marks?|periods?|weightage|total|term\s*\d|paper\s*\d*$|exam(ination)?s?$)\b/i;
  function clean(l) {
    l = l.replace(/[|_~•●▪►«»"“”*]+/g, ' ').replace(/\s+/g, ' ').trim();
    l = l.replace(/(\s*\.\s*){2,}.*$/, '');                                       // dotted leaders ". . . . 12"
    l = l.replace(/\s*[-–—:]?\s*(p\.?|pg\.?|page)?\s*\d{1,3}(\s*[-–]\s*\d{1,3})?\s*$/i, ''); // page number / range at the end
    l = l.replace(/^\s*(chapter|ch\.?|unit|lesson|topic|module|part|section|theme)\s*[-–:.]?\s*([0-9]{1,2}|[ivxlc]{1,5})\b\s*[-–:.)]?\s*/i, '');
    l = l.replace(/^\s*([0-9]{1,2}|[ivxlc]{1,5}|[a-h])\s*[.):\-–]\s*/i, '');      // "3." "iv)" "b)"
    l = l.replace(/^\s*[0-9]{1,2}\s+(?=[A-Za-z])/, '');                         // "3 Water"
    l = l.replace(/^[^A-Za-z(]+/, '').replace(/[\s,;:\-–.]+$/, '').trim();
    return l;
  }
  function chapters(text) {
    var out = [], seen = {};
    String(text || '').split(/\n+/).forEach(function (raw) {
      if (/^\s*\d+\.\d+/.test(raw)) return;                                      // sub-sections like "3.2 ..."
      var l = clean(raw);
      if (l.length < 3 || l.length > 70) return;
      var letters = (l.match(/[A-Za-z]/g) || []).length;
      if (letters < 3 || letters / l.length < 0.6) return;                       // mostly symbols / OCR noise
      if (SKIP.test(l) && (l.split(" ").length <= 3 || /^(how to use|about (this|the) book)/i.test(l))) return;
      if (/^[a-z]/.test(l) && l.split(' ').length > 6) return;                   // a broken sentence, not a heading
      if (l === l.toUpperCase() && l.length > 3) l = l.toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); }).replace(/\b(And|Of|The|In|On|To|For|A|An|With)\b/g, function (w) { return w.toLowerCase(); }).replace(/^\w/, function (c) { return c.toUpperCase(); });
      var k = l.toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push(l);
    });
    return out.slice(0, 30);
  }
  window.sfChaptersFromText = chapters;

  // ---------- photo -> text, on the device ----------
  function shrink(file) {
    return new Promise(function (ok) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var m = 2200, w = img.naturalWidth, h = img.naturalHeight, s = Math.min(1, m / Math.max(w, h));
        var c = document.createElement('canvas'); c.width = Math.round(w * s); c.height = Math.round(h * s);
        var x = c.getContext('2d'); x.filter = 'grayscale(1) contrast(1.25)'; x.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); ok(c);
      };
      img.onerror = function () { URL.revokeObjectURL(u); ok(file); };
      img.src = u;
    });
  }
  function read(file, onPct) {
    return load(OCR + 'tesseract.min.js').then(function () {
      if (worker) return worker;
      return (worker = Tesseract.createWorker('eng', 1, {
        workerPath: OCR + 'worker.min.js', corePath: OCR + 'core', langPath: OCR + 'lang',
        logger: function (m) { if (m && m.status === 'recognizing text') onPct(Math.round(40 + m.progress * 60)); else if (m && typeof m.progress === 'number') onPct(Math.round(m.progress * 40)); }
      }));
    }).then(function (w) { return shrink(file).then(function (img) { return w.recognize(img); }); })
      .then(function (r) {
        // Rebuild each line from the words Tesseract is sure about, and stop at the dotted leader / page number,
        // which it otherwise turns into junk letters ("Energy and the enVIFOMMENt ———").
        var d = r && r.data; if (!d) return '';
        var lines = d.lines || [];
        if (!lines.length) return d.text || '';
        return lines.map(function (ln) {
          var ws = ln.words || [], out = [];
          for (var i = 0; i < ws.length; i++) {
            var w = String(ws[i].text || ''), cf = +ws[i].confidence || 0;
            if (/[—–_.·…-]{2,}/.test(w) || /^[.·…]+$/.test(w)) break;               // dotted / dashed leader
            if (out.length && /^\d{1,3}$/.test(w) && i >= ws.length - 2) break;       // page number at the end
            if (/^[^A-Za-z0-9]+$/.test(w)) { if (out.length) break; continue; }       // lone dots / symbols
            if (cf < 30 && out.length >= 2 && !/^[A-Za-z][a-z]+$/.test(w)) break;      // junk after the title
            out.push(w);
          }
          return out.join(' ');
        }).join('\n');
      });
  }

  // ---------- the sheet ----------
  var sheet = null, cur = null;
  function open(html) {
    if (!sheet) { sheet = document.createElement('div'); sheet.className = 'xs-wrap'; sheet.setAttribute('role', 'dialog'); sheet.setAttribute('aria-modal', 'true'); document.body.appendChild(sheet); }
    sheet.innerHTML = '<div class="xs-card">' + html + '</div>'; sheet.classList.add('on');
  }
  function close() { if (sheet) sheet.classList.remove('on'); busy = false; }
  function pick(e) {
    cur = e;
    var i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.style.display = 'none';
    i.onchange = function () { var f = i.files && i.files[0]; i.remove(); if (f) scan(f); };
    document.body.appendChild(i); i.click();
  }
  function scan(file) {
    busy = true;
    open('<div class="xs-hero">📷</div><h3>Reading your photo…</h3><p>This happens on your device, so it’s free and private.</p><div class="xs-bar"><i style="width:4%"></i></div><small class="xs-pct">Getting ready</small>');
    read(file, function (p) { if (!sheet) return; var b = sheet.querySelector('.xs-bar i'), t = sheet.querySelector('.xs-pct'); if (b) b.style.width = Math.max(4, p) + '%'; if (t) t.textContent = p < 40 ? 'Getting ready' : 'Reading the chapters ' + p + '%'; })
      .then(function (text) { review(chapters(text)); })
      .catch(function () { open('<div class="xs-hero">😕</div><h3>Couldn’t read that photo</h3><p>Check your internet the first time (the reader downloads once), then try again.</p><div class="xs-acts"><button type="button" class="xs-b" data-xs="cancel">Close</button><button type="button" class="xs-b p" data-xs="again">Try again</button></div>'); });
  }
  function review(list) {
    if (!list.length) {
      open('<div class="xs-hero">🔍</div><h3>No chapters found</h3><p>Take the photo straight on, in good light, with only the contents page or portion list in it.</p><div class="xs-acts"><button type="button" class="xs-b" data-xs="cancel">Close</button><button type="button" class="xs-b p" data-xs="again">Take another photo</button></div>');
      return;
    }
    var have = (D().exCh && D().exCh[String(cur.subject).trim()] && D().exCh[String(cur.subject).trim()].list) || [];
    open('<h3>We found ' + list.length + ' chapter' + (list.length === 1 ? '' : 's') + '</h3><p>Untick anything that isn’t a chapter. Tap a name to fix a spelling.</p><ul class="xs-list">' +
      list.map(function (c) { var dup = have.indexOf(c) >= 0; return '<li><input type="checkbox"' + (dup ? ' disabled' : ' checked') + ' aria-label="Keep this chapter"><input type="text" maxlength="70" value="' + esc(c) + '"' + (dup ? ' disabled' : '') + '>' + (dup ? '<em>already added</em>' : '') + '</li>'; }).join('') +
      '</ul><div class="xs-acts"><button type="button" class="xs-b" data-xs="again">Scan another photo</button><button type="button" class="xs-b p" data-xs="add">Add chapters</button></div><button type="button" class="xs-x" data-xs="cancel" aria-label="Close">✕</button>');
    count();
  }
  function count() { if (!sheet) return; var n = sheet.querySelectorAll('.xs-list li input[type=checkbox]:checked').length, b = sheet.querySelector('[data-xs="add"]'); if (b) { b.textContent = n ? 'Add ' + n + ' chapter' + (n === 1 ? '' : 's') : 'Add chapters'; b.disabled = !n; } }
  function add() {
    var d = D(); d.exCh = d.exCh || {}; var k = String(cur.subject || '').trim(), c = d.exCh[k] || (d.exCh[k] = { list: [], done: {}, rew: {} }), n = 0;
    sheet.querySelectorAll('.xs-list li').forEach(function (li) { var cb = li.querySelector('input[type=checkbox]'), t = li.querySelector('input[type=text]'); var v = String(t.value || '').trim().slice(0, 70); if (cb.checked && v && c.list.indexOf(v) < 0) { c.list.push(v); n++; } });
    save(); close();
    try { window.sfExams && window.sfExams.render(); } catch (e) {}
    var card = document.querySelector('#sfEx .ex-c[data-id="' + cur.id + '"]'); var tg = card && card.querySelector('[data-ex="toggle"]'); if (tg && !card.querySelector('.ex-chs')) tg.click();
    try { window.sfToast ? sfToast(n + ' chapters added') : 0; } catch (e) {}
  }
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest && ev.target.closest('[data-xs]'); if (!t) return;
    var a = t.dataset.xs;
    if (a === 'scan') { var card = t.closest('[data-id]'), e = card && examById(card.dataset.id); if (e) pick(e); }
    else if (a === 'again') { close(); pick(cur); }
    else if (a === 'add') add();
    else if (a === 'cancel') close();
  });
  document.addEventListener('change', function (ev) { if (ev.target.closest && ev.target.closest('.xs-list')) count(); });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape' && sheet && sheet.classList.contains('on') && !busy) close(); });

  // ---------- put the "Scan" buttons on each exam card ----------
  function deco() {
    var root = document.getElementById('sfEx'); if (!root) return;
    root.querySelectorAll('.ex-empty .ex-row').forEach(function (r) {
      if (r.querySelector('[data-xs="scan"]')) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'ex-b p'; b.dataset.xs = 'scan'; b.innerHTML = '📷 Scan my chapter list';
      r.insertBefore(b, r.firstChild);
      var f = r.querySelector('[data-ex="fetch"]'); if (f) { f.classList.remove('p'); f.textContent = /try again/i.test(f.textContent) ? 'Try online again' : 'Find it online'; }
      var p = r.parentNode.querySelector('p'); if (p && !p.dataset.xs) { p.dataset.xs = 1; p.innerHTML = 'Take a photo of your textbook’s contents page or your school’s portion list, and the app reads the chapters for you.'; }
    });
    root.querySelectorAll('.ex-addch').forEach(function (f) {
      if (f.querySelector('[data-xs="scan"]')) return;
      var b = document.createElement('button'); b.type = 'button'; b.className = 'xs-cam'; b.dataset.xs = 'scan'; b.title = 'Scan chapters from a photo'; b.setAttribute('aria-label', 'Scan chapters from a photo'); b.textContent = '📷';
      f.insertBefore(b, f.querySelector('button[type=submit]'));
    });
  }
  new MutationObserver(deco).observe(document.documentElement, { childList: true, subtree: true });
  setTimeout(deco, 800);

  var css = document.createElement('style');
  css.textContent = '.xs-wrap{position:fixed;inset:0;z-index:2147483000;display:none;align-items:flex-end;justify-content:center;background:#0b102266;backdrop-filter:blur(3px)}.xs-wrap.on{display:flex}' +
    '.xs-card{position:relative;width:100%;max-width:520px;max-height:88vh;overflow:auto;background:#fff;color:#0E1733;border-radius:26px 26px 0 0;padding:24px 20px calc(18px + env(safe-area-inset-bottom));box-shadow:0 -20px 50px #0b102240;font-family:Inter,system-ui,-apple-system,sans-serif}' +
    '@media(min-width:700px){.xs-wrap{align-items:center}.xs-card{border-radius:26px}}' +
    '.xs-card h3{margin:0 0 6px;font-size:21px;font-weight:800}.xs-card p{margin:0 0 14px;color:#5B6687;font-size:14.5px;line-height:1.45}.xs-hero{font-size:40px;margin-bottom:8px}' +
    '.xs-bar{height:10px;border-radius:10px;background:#EEF2FA;overflow:hidden;margin:8px 0 6px}.xs-bar i{display:block;height:100%;background:linear-gradient(90deg,#2F6BFF,#2BD4E8);border-radius:10px;transition:width .3s}.xs-pct{color:#5B6687;font-size:13px}' +
    '.xs-list{list-style:none;margin:0 0 14px;padding:0;display:flex;flex-direction:column;gap:8px}.xs-list li{display:flex;align-items:center;gap:10px;background:#F6F8FC;border:1px solid #E5E9F3;border-radius:14px;padding:6px 10px}' +
    '.xs-list input[type=checkbox]{width:20px;height:20px;flex:none;accent-color:#2F6BFF}.xs-list input[type=text]{flex:1;min-width:0;border:0;background:transparent;font:inherit;font-size:15px;color:#0E1733;padding:8px 2px}.xs-list input[type=text]:focus{outline:2px solid #2F6BFF55;border-radius:8px}.xs-list em{font-style:normal;font-size:12px;color:#8A94B0;white-space:nowrap}.xs-list li:has(input[type=checkbox]:not(:checked)) input[type=text]{color:#9AA3BC;text-decoration:line-through}' +
    '.xs-acts{display:flex;gap:10px;position:sticky;bottom:-18px;background:#fff;padding-top:6px}.xs-b{flex:1;height:50px;border-radius:15px;border:1px solid #E1E6F0;background:#fff;color:#0E1733;font:inherit;font-weight:700;font-size:15px;cursor:pointer}.xs-b.p{background:#2F6BFF;border-color:#2F6BFF;color:#fff}.xs-b:disabled{opacity:.5}' +
    '.xs-x{position:absolute;right:12px;top:12px;width:38px;height:38px;border-radius:12px;border:0;background:#F1F4FA;font-size:16px;cursor:pointer}' +
    '.xs-cam{flex:none;width:46px;border-radius:12px;border:1px solid #E1E6F0;background:#fff;font-size:18px;cursor:pointer;margin-right:8px}';
  document.head.appendChild(css);
})();
