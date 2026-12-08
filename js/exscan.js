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
  var SKIP = /^(foreword|rationali[sz]ation|s[il1]\.?\s*no|name of the (chapter|lesson|unit|topic)s?|chapters?\s*:?$|max(imum)?\.?\s*marks|how to use|about (this|the) book|exam(ination)? (tips|skills|practice)|practice (paper|test)s?|contents?|table of contents|index|page|pages|preface|foreword|introduction to the book|acknowledg|glossary|answers?|appendix|bibliography|references|syllabus|portion|chapter|unit|topic|sl\.?\s*no|s\.?\s*no|name of the chapter|chapters?\s*name|marks?|periods?|weightage|total|term\s*\d|paper\s*\d*$|exam(ination)?s?$)\b/i;
  function clean(l) {
    l = l.replace(/[|_~•●▪►«»"“”*]+/g, ' ').replace(/\s+/g, ' ').trim();
    l = l.replace(/(\w)\s+[“”"]\s+(\w)/g, '$1 – $2');
    l = l.replace(/\bQur\b/g, 'Our').replace(/\b0f\b/g, 'of').replace(/\b0n\b/g, 'on');
    l = l.replace(/(\s*\.\s*){2,}.*$/, '');                                       // dotted leaders ". . . . 12"
    l = l.replace(/\s*[-–—:]?\s*(p\.?|pg\.?|page)?\s*\d{1,3}(\s*[-–]\s*\d{1,3})?\s*$/i, ''); // page number / range at the end
    l = l.replace(/^\s*(chapter|ch\.?|unit|lesson|topic|module|part|section|theme)\s*[-–:.]?\s*([0-9]{1,2}|[ivxlc]{1,5})\b\s*[-–:.)]?\s*/i, '');
    l = l.replace(/^\s*([0-9]{1,2}|[ivxlc]{1,5}|[a-h])\s*[.):\-–]\s*/i, '');      // "3." "iv)" "b)"
    l = l.replace(/^\s*[0-9]{1,2}\s+(?=[A-Za-z])/, '');                         // "3 Water"
    l = l.replace(/^[^A-Za-z(]+/, '').replace(/[\s,;:\-–.]+$/, '').trim();
    for (var g = 0; g < 2; g++) l = l.replace(/\s+(?!(?:a|i|ii|iv|vi|of|in|to|on|or|an|as|at|by|is|it|up)\b)[A-Za-z]{1,2}$/i, '').replace(/[\s,;:\-–.]+$/, '');
    return l;
  }
  function chapters(text) {
    var out = [], seen = {}, mark = {};
    var MARK = /^\s*((chapter|unit|lesson|ch\.?|topic)\s*\d+|\d{1,2}\s*[.):]?\s+[A-Za-z]|[ivx]{1,4}\s*[.)]\s*[A-Za-z])/i;
    String(text || '').split(/\n+/).forEach(function (raw) {
      if (/^\s*\d+\.\d+/.test(raw)) return;                                      // sub-sections like "3.2 ..."
      var l = clean(raw);
      if (l.length < 3 || l.length > 70) return;
      var letters = (l.match(/[A-Za-z]/g) || []).length;
      if (letters < 3 || letters / l.length < 0.6) return;                       // mostly symbols / OCR noise
      if (/\b(class|subject|grade|std|standard|section|date|time|duration|roll no|max(imum)? marks)\s*:/i.test(l)) return;   // "Class: X  Subject: Maths"
      if (/^(foreword|preface|rationali[sz]ation|name of the (chapter|lesson|unit|topic)s?\b|s[il1]\.?\s*no\b|contents\b)/i.test(l)) return;
      if (/\b(school|academy|vidyalaya|college|examination|assessment|semester|worksheet|syllabus|portion|session \d|half[- ]?yearly|annual exam|mid[- ]?term|unit test|periodic test|pre[- ]?board|term[- ]?end)/i.test(l) && !/^\s*(\d|[ivx]+[.)])/i.test(raw)) return;
      var toks = l.split(/\s+/), good = toks.filter(function (t) { return t.replace(/[^A-Za-z]/g, '').length >= 4 && /[aeiouy]/i.test(t); }).length;
      if (!good) return;
      var tiny = toks.filter(function (t) { var a = t.replace(/[^A-Za-z]/g, ''); return a.length <= 2 && !/^(a|an|as|at|by|in|is|it|of|on|or|to|up|i|ii|iv|vi)$/i.test(a); }).length;
      if (toks.length >= 4 && tiny / toks.length >= 0.5) return;               // "Ss a Net C Effects Ee"
      if (/^name$/i.test(l)) return;
      if (/^(note|nb|n\.b|important|instructions?|remarks?)\s*[:.]/i.test(l) || /^note\s+(that|practicals?|map|the|all|students?)\b/i.test(l)) return; // a note under the list, not "Note-making"
      if (/^chapters?\s+(to|for)\s+(study|exam|revision|the exam)/i.test(l)) return;
      if (/\bclass\b/i.test(l) && /\b(subject|marks|section|roll)\b/i.test(l)) return;   // "Class VII Subject English Marks" (colons lost)
      if (/\bpart\s*[-–“”"]?\s*(i{1,3}|iv|[1-4])$/i.test(l) && !/^\s*(\d|chapter|unit)/i.test(raw) && l.split(/\s+/).length <= 4) return; // book title "Accountancy – Part I"                                                         // "Fe Tt Ee" - dotted leaders read as letters
      if (SKIP.test(l) && (l.split(" ").length <= 3 || /^(how to use|about (this|the) book)/i.test(l))) return;
      if (/^[a-z]/.test(l) && l.split(' ').length > 6) return;                   // a broken sentence, not a heading
      if (l === l.toUpperCase() && l.length > 3) l = l.toLowerCase().replace(/\b\w/g, function (c) { return c.toUpperCase(); }).replace(/\b(And|Of|The|In|On|To|For|A|An|With)\b/g, function (w) { return w.toLowerCase(); }).replace(/^\w/, function (c) { return c.toUpperCase(); });
      var k = l.toLowerCase(); if (seen[k]) return; seen[k] = 1; out.push(l); mark[l] = MARK.test(raw);
    });
    // a numbered list with other text around it (a page of notes, a sticky note): keep only the numbered lines
    var nm = out.filter(function (l) { return mark[l]; }).length;
    if (nm >= 3 && nm >= out.length * 0.5) out = out.filter(function (l) { return mark[l]; });
    return out.slice(0, 30);
  }
  // ---------- fix what the reader got wrong, using an English word list (+ school subject words) ----------
  // "Metalsand Non-metals" -> "Metals and Non-metals", "Oceans and fsheries" -> "Oceans and fisheries".
  var DICT = null, dictP = null, BYLEN = {}, SURE = {};   // SURE: words the reader was very sure of - never "fixed"
  window.sfSure = function () { return SURE; };
  function loadDict() {
    if (dictP) return dictP;
    dictP = fetch(OCR + 'words.txt').then(function (r) { return r.text(); }).then(function (t) {
      DICT = new Map();
      t.split('\n').forEach(function (line, tier) { line.split(' ').forEach(function (w) { if (w && !DICT.has(w)) { DICT.set(w, tier); (BYLEN[w.length] || (BYLEN[w.length] = [])).push(w); } }); });
      ['a', 'i', 'an', 'as', 'at', 'by', 'in', 'is', 'it', 'of', 'on', 'or', 'to', 'up', 'we', 'vs'].forEach(function (w) { DICT.set(w, 0); });
      return DICT;
    }).catch(function () { DICT = null; dictP = null; return null; });
    return dictP;
  }
  // letters the reader often mixes up cost less to swap
  var LOOK = { rn: 'm', cl: 'd', vv: 'w', ii: 'u' }, CHEAP = 'il1|ec|oa|oe|uv|nh|nm|ce|hb|ft|tf|qo|qg|sz|ao|ri|ij|lt|ct';
  function cost(a, b) { if (a === b) return 0; return CHEAP.indexOf(a + b) >= 0 || CHEAP.indexOf(b + a) >= 0 ? 0.5 : 1; }
  function dist(a, b, max) {
    var m = a.length, n = b.length; if (Math.abs(m - n) > max) return 99;
    var prev = [], cur = [], i, j; for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) { cur = [i]; var lo = 99; for (j = 1; j <= n; j++) { cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost(a[i - 1], b[j - 1])); if (cur[j] < lo) lo = cur[j]; } if (lo > max) return 99; prev = cur; }
    return prev[n];
  }
  function known(w) { return DICT && DICT.has(w); }
  function closest(w) {
    var max = w.length >= 11 ? 3 : w.length >= 9 ? 2.5 : w.length >= 6 ? 2 : w.length >= 4 ? 1 : 0; if (!max) return null;
    var best = null, bd = 99, bt = 99, L;
    for (L = w.length - Math.floor(max); L <= w.length + Math.floor(max); L++) (BYLEN[L] || []).forEach(function (c) {
      var d = dist(w, c, max); if (d > max) return; var t = DICT.get(c) + (c[0] === w[0] ? 0 : 2);
      if (d < bd || (d === bd && t < bt)) { best = c; bd = d; bt = t; }
    });
    return best;
  }
  // split glued words: "carbonandits" -> carbon and its (fewest pieces, common words first)
  function split(w) {
    var n = w.length, best = [{ c: 0, p: [] }], i, j;
    for (i = 1; i <= n; i++) { best[i] = null; for (j = Math.max(0, i - 20); j < i; j++) { if (!best[j]) continue; var piece = w.slice(j, i); if (!known(piece) || (piece.length < 3 && ['a', 'an', 'as', 'at', 'by', 'in', 'is', 'it', 'of', 'on', 'or', 'to'].indexOf(piece) < 0)) continue; var c = best[j].c + 1 + DICT.get(piece) * 0.05 - (/^(and|of|the|in|its|to|for|with|on|a|an)$/.test(piece) ? 0.3 : 0); if (!best[i] || c < best[i].c) best[i] = { c: c, p: best[j].p.concat(piece) }; } }
    return best[n] && best[n].p.length <= 4 ? best[n].p : null;
  }
  function caseLike(src, w) { return /^[A-Z][a-z]/.test(src) || (/^[A-Z]+$/.test(src) && src.length > 1) || /^[A-Z]/.test(src) ? w.charAt(0).toUpperCase() + w.slice(1) : w; }
  function fixWord(tok, first) {
    var m = tok.match(/^([^A-Za-z]*)([A-Za-z][A-Za-z'’-]*[A-Za-z]|[A-Za-z])([^A-Za-z]*)$/); if (!m) return tok;
    var core = m[2], lw = core.toLowerCase().replace(/[’']/g, "'");
    for (var k in LOOK) if (!known(lw) && lw.indexOf(k) >= 0 && known(lw.split(k).join(LOOK[k]))) lw = lw.split(k).join(LOOK[k]);
    var out = lw;
    if (SURE[lw] && !known(lw)) return tok;                                     // a real word we don't know (Charminar), read clearly
    if (/-/.test(lw)) out = lw.split('-').map(function (p) { return known(p) || /^(electro|non|self|co|re|anti|bio|sub|inter|multi|semi|micro|macro|photo|thermo|hydro|geo|socio|eco|pre|post|mid|over|under|counter|extra|ultra|tri|bi|mono|poly|neo|pseudo|quasi|trans)$/.test(p) ? p : (closest(p) || p); }).join('-');
    else if (!known(lw) && !/'/.test(lw)) {
      var sp = lw.length >= 6 ? split(lw) : null, tail = !sp && lw.match(/^([a-z]{4,})(and|of|the|in)$/);
      out = sp ? sp.join(' ') : tail && closest(tail[1]) ? closest(tail[1]) + ' ' + tail[2] : (closest(lw) || lw);
    }
    var small = /^(a|an|and|as|at|by|for|in|into|is|its|of|on|or|the|to|with|from)$/.test(out);
    var cased = first ? out.charAt(0).toUpperCase() + out.slice(1) : small ? out : caseLike(core, out);
    if (/ /.test(out)) cased = out.split(' ').map(function (p, i) { return i === 0 ? (first ? p.charAt(0).toUpperCase() + p.slice(1) : caseLike(core, p)) : (/^(a|an|and|as|at|by|for|in|is|its|of|on|or|the|to|with)$/.test(p) ? p : (/^[A-Z]/.test(core) && !/^[A-Z][a-z]/.test(core) ? p.charAt(0).toUpperCase() + p.slice(1) : p)); }).join(' ');
    return m[1] + cased + m[3];
  }
  var SMALL = /^(a|an|and|as|at|by|for|in|into|is|its|of|on|or|the|to|with|from)$/i;
  function fixLine(l) {
    if (!DICT) return l;
    l = l.replace(/([a-z]{2,})([A-Z][a-z]{2,})/g, '$1 $2')            // "ElectricCurrent" -> "Electric Current"
         .replace(/^(?![AI]\s)[A-Z]\s+(?=[A-Z])/, '');                 // stray letter left from a number: "S Oceans"
    var caps = l === l.toUpperCase(), ws = l.split(/\s+/), big = ws.filter(function (w) { return !SMALL.test(w) && /^[A-Za-z]/.test(w); });
    var title = !caps && big.length >= 2 && big.filter(function (w) { return /^[A-Z]/.test(w); }).length / big.length >= 0.6;
    var out = ws.map(function (t, i) { return fixWord(caps ? t.charAt(0) + t.slice(1).toLowerCase() : t, i === 0); }).join(' ').replace(/\s+/g, ' ').trim();
    if (title) out = out.split(' ').map(function (w, i) { return i && SMALL.test(w) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1); }).join(' ');
    return out;
  }
  // Known chapter names (NCERT / CBSE, Cambridge, IB and every Book Store unit). A badly read line that is very
  // close to a real chapter name becomes that name: "Cath on and its Compounds" -> "Carbon and its Compounds".
  var CAT = null, catP = null;
  function loadCat() {
    if (catP) return catP;
    catP = fetch(OCR + 'chapters.txt').then(function (r) { return r.text(); }).then(function (t) {
      CAT = t.split('\n').filter(Boolean).map(function (n) { return { n: n, k: n.toLowerCase().replace(/[^a-z]/g, '') }; });
    }).catch(function () { CAT = null; catP = null; });
    return catP;
  }
  function snap(c) {
    if (!CAT) return c;
    var k = c.toLowerCase().replace(/[^a-z]/g, ''); if (k.length < 4) return c;
    var best = null, bs = 0;
    for (var i = 0; i < CAT.length; i++) {
      var e = CAT[i]; if (Math.abs(e.k.length - k.length) > k.length * 0.35) continue;
      if (e.k === k) return e.n.length === c.length ? c : e.n;
      var max = Math.floor(Math.max(k.length, e.k.length) * 0.25), d = dist(k, e.k, max); if (d > max) continue;
      var v = 1 - d / Math.max(k.length, e.k.length); if (v > bs) { bs = v; best = e.n; }
    }
    // a line cut off at the end ("Our Environ"): the one chapter that starts with it
    if (!best && k.length >= 8) { var pre = CAT.filter(function (e) { return e.k.indexOf(k) === 0 && e.k.length <= k.length * 1.8; }); if (pre.length === 1) { var cw = c.toLowerCase().match(/[a-z]+/g) || [], ew = pre[0].n.toLowerCase().match(/[a-z]+/g) || [], lw = cw[cw.length - 1], ec = ew[cw.length - 1]; if (lw && ec && ec !== lw && ec.indexOf(lw) === 0) return pre[0].n; } }
    if (!best) return c;
    var unsure = quality(c) < 1;
    if (bs >= (k.length < 8 ? 0.9 : 0.86) || (unsure && bs >= 0.78 && k.length >= 8)) return best;
    return c;
  }
  function fixAll(list) { return Promise.all([loadDict(), loadCat()]).then(function () { var seen = {}; var out = list.map(fixLine).map(snap).filter(function (c) { var k = c.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; });
    // a broken piece of another chapter ("Spheres and" next to "Spheres and Circles") is not a chapter of its own
    var W = function (c) { return ' ' + c.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim() + ' '; };
    return out.filter(function (c, i) { var wc = W(c); if (!/ (and|of|the|in|its|to|for|with|on|a|an|or) $/.test(wc)) return true; return !out.some(function (o, j) { return j !== i && o.length > c.length && W(o).indexOf(wc) === 0; }); }); }); }
  window.sfFixLine = function (l) { return loadDict().then(function () { return fixLine(l); }); };
  window.sfChaptersFromText = chapters;
  window.sfScanRaw = function (file) { return read(file, function () {}).then(function (l) { return l.join('\n'); }); };
  window.sfPrep = prep;
  window.sfUnsure = function (l) { return unsure(l); };
  window.sfScanImage = function (file) { return read(file, function () {}).then(fixAll); };

  // ---------- photo -> text, on the device ----------
  // Clean the photo like a scanner would: right size, black text on white (adaptive threshold, so shadows and
  // dim light don't matter), and table borders / underlines removed, because they confuse the reader.
  function binar(x, W, H) {
    var id = x.getImageData(0, 0, W, H), d = id.data, g = new Float32Array(W * H), i, j, y, xx;
    for (i = 0, j = 0; i < d.length; i += 4, j++) g[j] = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    var I = new Float64Array((W + 1) * (H + 1));
    for (y = 0; y < H; y++) { var row = 0; for (xx = 0; xx < W; xx++) { row += g[y * W + xx]; I[(y + 1) * (W + 1) + xx + 1] = I[y * (W + 1) + xx + 1] + row; } }
    var r = Math.max(8, Math.round(Math.max(W, H) / 40)), b = new Uint8Array(W * H);
    for (y = 0; y < H; y++) { var y1 = Math.max(0, y - r), y2 = Math.min(H - 1, y + r); for (xx = 0; xx < W; xx++) {
      var x1 = Math.max(0, xx - r), x2 = Math.min(W - 1, xx + r), n = (x2 - x1 + 1) * (y2 - y1 + 1);
      var sum = I[(y2 + 1) * (W + 1) + x2 + 1] - I[y1 * (W + 1) + x2 + 1] - I[(y2 + 1) * (W + 1) + x1] + I[y1 * (W + 1) + x1];
      b[y * W + xx] = g[y * W + xx] * n < sum * (window.sfOcrT || 0.78) ? 1 : 0; } }
    return { b: b, id: id };
  }
  // How tilted is the page? Try small angles and keep the one where the text lines line up best.
  function skew(b, W, H) {
    var st = Math.max(1, Math.round(W / 500)), pts = [], y, x;
    for (y = 0; y < H; y += st) for (x = 0; x < W; x += st) if (b[y * W + x]) pts.push(x, y);
    if (pts.length < 200) return 0;
    var best = 0, bv = -1, a;
    for (a = -15; a <= 15.01; a += 0.5) {
      var t = a * Math.PI / 180, sn = Math.sin(t), cs = Math.cos(t), bins = {}, k;
      for (k = 0; k < pts.length; k += 2) { var yy = Math.round((-pts[k] * sn + pts[k + 1] * cs) / st); bins[yy] = (bins[yy] || 0) + 1; }
      var v = 0; for (k in bins) v += bins[k] * bins[k];
      if (v > bv) { bv = v; best = a; }
    }
    return best;
  }
  function prep(file) {
    return new Promise(function (ok) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () {
        var w0 = img.naturalWidth, h0 = img.naturalHeight, s = Math.min(2600 / Math.max(w0, h0), Math.max(1, 1800 / w0), 4);
        var W = Math.round(w0 * s), H = Math.round(h0 * s);
        var c = document.createElement('canvas'); c.width = W; c.height = H;
        var x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
        x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0, W, H);
        try {
          var r = binar(x, W, H), ang = skew(r.b, W, H);
          if (Math.abs(ang) >= 0.5) {            // straighten the page, then clean it again
            x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2, H / 2); x.rotate(-ang * Math.PI / 180); x.drawImage(img, -W / 2, -H / 2, W, H); x.restore();
            r = binar(x, W, H);
          }
          var b = r.b, d = r.id.data, y, xx, k, run, i, j;
          // remove long straight lines (table borders, underlines): a long, dense run of ink in one row/column,
          // allowing small breaks and 1px of wobble. Text rows are never that dense for that long.
          var G = Math.max(4, Math.round(W / 300)), wiped = new Uint8Array(W * H);
          function wipeRows(L) {
            for (y = 1; y < H - 1; y++) {
              var st = -1, last = -1, cnt = 0;
              for (xx = 0; xx <= W; xx++) {
                var on = xx < W && (b[y * W + xx] || b[(y - 1) * W + xx] || b[(y + 1) * W + xx]);
                if (on) { if (st < 0) st = xx; last = xx; cnt++; }
                else if (st >= 0 && (xx - last > G || xx === W)) {
                  if (last - st > L && cnt / (last - st + 1) > 0.7) for (k = st; k <= last; k++) { b[y * W + k] = 0; b[(y - 1) * W + k] = 0; b[(y + 1) * W + k] = 0; wiped[y * W + k] = wiped[(y - 1) * W + k] = wiped[(y + 1) * W + k] = 1; }
                  st = -1; cnt = 0;
                }
              }
            }
          }
          function wipeCols(L) {
            for (xx = 1; xx < W - 1; xx++) {
              var st = -1, last = -1, cnt = 0;
              for (y = 0; y <= H; y++) {
                var on = y < H && (b[y * W + xx] || b[y * W + xx - 1] || b[y * W + xx + 1]);
                if (on) { if (st < 0) st = y; last = y; cnt++; }
                else if (st >= 0 && (y - last > G || y === H)) {
                  if (last - st > L && cnt / (last - st + 1) > 0.7) for (k = st; k <= last; k++) { b[k * W + xx] = 0; b[k * W + xx - 1] = 0; b[k * W + xx + 1] = 0; wiped[k * W + xx] = wiped[k * W + xx - 1] = wiped[k * W + xx + 1] = 1; }
                  st = -1; cnt = 0;
                }
              }
            }
          }
          wipeRows(Math.round(W * 0.1)); wipeCols(Math.round(H * 0.05));
          // give the reader the (straightened) greyscale photo, with the removed lines painted white
          if (window.sfOcrMode !== 'gray') { for (i = 0, j = 0; j < b.length; i += 4, j++) { var v = b[j] ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } } else for (i = 0, j = 0; j < b.length; i += 4, j++) { if (wiped[j]) { d[i] = d[i + 1] = d[i + 2] = 255; } else { var gv = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114; d[i] = d[i + 1] = d[i + 2] = gv; } d[i + 3] = 255; }
          x.putImageData(r.id, 0, 0);
        } catch (e) {}
        URL.revokeObjectURL(u); ok(c);
      };
      img.onerror = function () { URL.revokeObjectURL(u); ok(file); };
      img.src = u;
    });
  }
  function getWorker(onPct) {
    return load(OCR + 'tesseract.min.js').then(function () {
      if (worker) return worker;
      return (worker = Tesseract.createWorker('eng', 1, {
        workerPath: OCR + 'worker.min.js', corePath: OCR + 'core', langPath: OCR + 'lang',
        logger: function (m) { if (!m || typeof m.progress !== 'number') return; if (m.status === 'recognizing text') onPct(40 + m.progress * 60, 1); else onPct(m.progress * 40, 0); }
      }));
    });
  }
  // the photo, only resized and made grey (no cleaning) - the best input for some clean, printed pages
  function plain(file) {
    return new Promise(function (ok) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () { var s = Math.min(2200 / Math.max(img.naturalWidth, img.naturalHeight), 2); var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s); var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.filter = 'grayscale(1)'; x.drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c); };
      img.onerror = function () { URL.revokeObjectURL(u); ok(file); };
      img.src = u;
    });
  }
  // One reading: rebuild each line from the words Tesseract is sure about, and stop at the dotted leader / page
  // number, which it otherwise turns into junk letters ("Energy and the enVIFOMMENt ———").
  function pass(w, img, psm) {
    return w.setParameters({ tessedit_pageseg_mode: String(psm) }).then(function () { return w.recognize(img); }).then(function (r) {
      var d = r && r.data; if (!d) return { text: '', conf: 0 };
      var lines = d.lines || [], cs = 0, cn = 0, rows = [];
      var text = lines.map(function (ln) {
        var ws = ln.words || [], out = [], ls = 0, lc = 0;
        for (var i = 0; i < ws.length; i++) {
          var w = String(ws[i].text || ''), cf = +ws[i].confidence || 0;
          if (/[—–_.·…-]{2,}/.test(w) || /^[.·…]+$/.test(w)) break;               // dotted / dashed leader
          if (out.length && /^\d{1,3}$/.test(w) && i >= ws.length - 2) break;       // page number at the end
          if (/^[–—-]$/.test(w) && out.length && ws[i + 1] && /^([A-Za-z]|\|$)/.test(ws[i + 1].text || '')) { out.push('–'); continue; }
          if (/^[|]$/.test(w) && out.length && /^(–|part|book|unit|volume|vol\.?)$/i.test(out[out.length - 1])) { out.push('I'); continue; } // Roman I read as | // "Light – Reflection"
          if (/^[^A-Za-z0-9]+$/.test(w)) { if (out.length) break; continue; }       // lone dots / symbols
          var bare = w.replace(/^[('"‘“]+|[)'"’”,;:.!?]+$/g, '');
          if (cf < 30 && out.length >= 2 && !/^([A-Z][a-z]+|[a-z]+|[A-Z]+|[A-Z][a-z]*-[A-Za-z]+)$/.test(bare)) break; // junk after the title
          out.push(w);
          if (cf >= 88 && /^[A-Za-z]{4,}$/.test(bare)) SURE[bare.toLowerCase()] = 1;
          if (/[A-Za-z]{3,}/.test(w)) { cs += cf * w.length; cn += w.length; ls += cf * w.length; lc += w.length; }
        }
        var t = out.join(' ');
        if (t) rows.push({ t: t, c: lc ? ls / lc : 0 });
        return t;
      }).join('\n');
      if (!lines.length) { text = d.text || ''; rows = text.split('\n').map(function (t) { return { t: t, c: 60 }; }); }
      return { text: text, conf: cn ? cs / cn : 0, rows: rows };
    });
  }
  // Read the photo two ways (cleaned like a scan, and untouched) and keep the
  // reading that gives the most, most confident chapters. Stops early when the first reading is already clear.
  function sim(a, b) {
    a = a.toLowerCase().replace(/[^a-z]/g, ''); b = b.toLowerCase().replace(/[^a-z]/g, '');
    if (!a || !b) return 0; var d = dist(a, b, Math.max(a.length, b.length)); return 1 - d / Math.max(a.length, b.length);
  }
  function quality(name) {
    var ws = fixLine(name).split(/\s+/).map(function (w) { return w.replace(/[^A-Za-z]/g, '').toLowerCase(); }).filter(function (w) { return w.length >= 3; });
    return ws.length ? ws.filter(function (w) { return known(w) || SURE[w]; }).length / ws.length : 0;
  }
  // Read the photo two ways (cleaned like a scan, and untouched). The surer reading is the base; the other one
  // then fills in chapters the base missed and replaces lines it read worse ("Our Enviro" -> "Our Environment").
  function read(file, onPct) {
    var step = 0, steps = (window.sfPlan || 'ab').length; SURE = {};
    function pct(p, rec) { onPct(Math.round(rec ? 40 + (step + (p - 40) / 60) * 60 / steps : p)); }
    return getWorker(pct).then(function (w) {
      return Promise.all([prep(file), plain(file), loadDict()]).then(function (im) {
        var all = { a: [im[0], 11], b: [im[1], 6], c: [im[1], 11], d: [im[0], 6], e: [im[0], 3] };
        var plan = (window.sfPlan || 'ab').split('').map(function (k) { return all[k]; }), runs = [];
        function score(r) {
          var sc = 0, keep = [], conf = {};
          r.rows.forEach(function (row) { var nm = chapters(row.t)[0]; if (nm) { sc += Math.pow(row.c / 100, 3); if (row.c >= 50) { keep.push(row.t); conf[nm.toLowerCase()] = row.c; } } });
          r.list = chapters(keep.join('\n')); r.conf1 = conf; return sc;
        }
        function next(i) {
          if (i >= plan.length) return runs;
          step = i;
          return pass(w, plan[i][0], plan[i][1]).then(function (r) {
            r.score = score(r); r.psm = plan[i][1] + (i === 1 ? 'p' : ''); runs.push(r);
            if (window.sfOcrDebug) window.sfOcrDebug.push({ psm: plan[i][1], conf: Math.round(r.conf), score: +r.score.toFixed(2), ch: r.list });
            return next(i + 1);
          });
        }
        return next(0);
      });
    }).then(function (runs) {
      if (!runs || !runs.length) return [];
      runs.sort(function (x, y) { return y.score - x.score; });
      var base = runs[0].list.slice();
      runs.slice(1).forEach(function (run) { var last = -1; if (DICT) run.list.forEach(function (b) {
        var bi = -1, bs = 0; base.forEach(function (a, i) { var v = sim(a, b); if (v > bs) { bs = v; bi = i; } });
        var wc = function (x) { return x.split(/\s+/).length; };
        if (bs >= 0.6) {
          var qa = quality(base[bi]), qb = quality(b);
          if (bs >= 0.7 && qb > qa + 0.01 && !/\d/.test(b) && wc(b) <= wc(base[bi]) + 1) base[bi] = b;
          last = bi;
        } else {
          var bw = b.split(/\s+/).filter(function (x) { return x.replace(/[^A-Za-z]/g, '').length >= 3; });
          // With 3+ readings, a line only the one reading saw is usually noise: ask another reading to agree.
          var seen = runs.length < 3 || runs.some(function (o) { return o !== run && o !== runs[0] && o.list.some(function (x) { return sim(x, b) >= 0.8; }); });
          if (seen && quality(b) >= 0.9 && (run.conf1[b.toLowerCase()] || 0) >= 75 && base.length >= 2 && !/\d/.test(b) && (bw.length >= 2 || (bw[0] || '').length >= 6)) { base.splice(last + 1, 0, b); last++; }
        }
      }); });
      if (window.sfOcrDebug) window.sfOcrDebug.push({ won: runs[0].psm });
      lastConf = runs[0].conf || 0;
      return base;
    });
  }



  // ---------- the sheet ----------
  var sheet = null, cur = null, lastConf = 100, src = 'phone', lastFile = null;
  // Is the on-device reading good enough, or should the AI read the photo too?
  function unsure(list) {
    if (list.length < 3 || lastConf < 72) return true;
    var bad = list.filter(function (c) { return quality(c) < 1; }).length;
    return bad / list.length > 0.25;
  }
  // a smaller JPEG of the photo (max 1600px) for the AI
  function small(file) {
    return new Promise(function (ok, no) {
      var img = new Image(), u = URL.createObjectURL(file);
      img.onload = function () { var s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.85).split(',')[1]); };
      img.onerror = function () { URL.revokeObjectURL(u); no(new Error('img')); };
      img.src = u;
    });
  }
  // The AI reads the photo (counts as one AI question). Resolves to a list, or rejects with a message to show.
  function aiRead(file) {
    if (navigator.onLine === false) return Promise.reject(new Error('You’re offline, so the AI can’t check this photo.'));
    return small(file).then(function (data) {
      return fetch('/api/ai', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ purpose: 'chapscan', files: [{ mimeType: 'image/jpeg', data: data }] }) });
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { if (!r.ok) throw new Error(j.error || 'The AI couldn’t read it right now.'); return j; }); })
      .then(function (j) {
        var o = {}; try { o = JSON.parse(String(j.text || '').replace(/^```(json)?|```$/g, '').trim()); } catch (e) {}
        if (o.readable === false) throw new Error('The AI couldn’t find chapters in that photo either.');
        var seen = {}, out = (Array.isArray(o.chapters) ? o.chapters : []).map(function (c) { return String(c || '').replace(/\s+/g, ' ').trim().slice(0, 70); })
          .filter(function (c) { var k = c.toLowerCase(); if (!c || seen[k]) return false; seen[k] = 1; return true; }).slice(0, 30);
        if (!out.length) throw new Error('The AI couldn’t find chapters in that photo either.');
        return out;
      });
  }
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
    lastFile = file; busy = true; loadDict(); loadCat();
    open('<div class="xs-hero">📷</div><h3>Reading your photo…</h3><p>Your phone reads it first, for free.</p><div class="xs-bar"><i style="width:4%"></i></div><small class="xs-pct">Getting ready</small>');
    read(file, function (p) { if (!sheet) return; var b = sheet.querySelector('.xs-bar i'), t = sheet.querySelector('.xs-pct'); if (b) b.style.width = Math.max(4, p) + '%'; if (t) t.textContent = p < 40 ? 'Getting ready' : 'Reading the chapters ' + p + '%'; })
      .then(fixAll).then(function (list) {
        src = 'phone';
        if (!unsure(list)) return review(list);
        // the photo was hard to read: let the AI read it too, and use its list
        open('<div class="xs-hero">✨</div><h3>Checking with AI…</h3><p>That photo was hard to read, so the AI is reading it to make sure every chapter is right.</p><div class="xs-bar"><i style="width:70%"></i></div>');
        return aiRead(file).then(function (ai) { src = 'ai'; review(ai); }, function (er) { review(list, er.message); });
      })
      .catch(function () { open('<div class="xs-hero">😕</div><h3>Couldn’t read that photo</h3><p>Check your internet the first time (the reader downloads once), then try again.</p><div class="xs-acts"><button type="button" class="xs-b" data-xs="cancel">Close</button><button type="button" class="xs-b p" data-xs="again">Try again</button></div>'); });
  }
  function review(list, note) {
    if (!list.length) {
      open('<div class="xs-hero">🔍</div><h3>No chapters found</h3><p>Take the photo straight on, in good light, with only the contents page or portion list in it.</p>' + (note ? '<p class="xs-note">' + esc(note) + '</p>' : '') + (src !== 'ai' && lastFile ? '<button type="button" class="xs-ai" data-xs="ai">✨ Read it with AI</button>' : '') + '<div class="xs-acts"><button type="button" class="xs-b" data-xs="cancel">Close</button><button type="button" class="xs-b p" data-xs="again">Take another photo</button></div>');
      return;
    }
    var have = (D().exCh && D().exCh[String(cur.subject).trim()] && D().exCh[String(cur.subject).trim()].list) || [];
    var tag = src === 'ai' ? '<span class="xs-tag">✨ Read by AI</span>' : '';
    open('<h3>We found ' + list.length + ' chapter' + (list.length === 1 ? '' : 's') + tag + '</h3><p>Untick anything that isn’t a chapter. Tap a name to fix a spelling.</p>' + (note ? '<p class="xs-note">' + esc(note) + '</p>' : '') + '<ul class="xs-list">' +
      list.map(function (c) { var dup = have.indexOf(c) >= 0; return '<li><input type="checkbox"' + (dup ? ' disabled' : ' checked') + ' aria-label="Keep this chapter"><input type="text" maxlength="70" value="' + esc(c) + '"' + (dup ? ' disabled' : '') + '>' + (dup ? '<em>already added</em>' : '') + '</li>'; }).join('') +
      '</ul>' + (src !== 'ai' ? '<button type="button" class="xs-ai" data-xs="ai">✨ Not right? Read it with AI</button>' : '') + '<div class="xs-acts"><button type="button" class="xs-b" data-xs="again">Scan another photo</button><button type="button" class="xs-b p" data-xs="add">Add chapters</button></div><button type="button" class="xs-x" data-xs="cancel" aria-label="Close">✕</button>');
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
    else if (a === 'ai' && lastFile && !t.disabled) {
      t.disabled = true; t.textContent = '✨ The AI is reading your photo…';
      aiRead(lastFile).then(function (ai) { src = 'ai'; review(ai); }, function (er) { t.disabled = false; t.textContent = '✨ Read it with AI'; var n = sheet.querySelector('.xs-note'); if (!n) { n = document.createElement('p'); n.className = 'xs-note'; t.parentNode.insertBefore(n, t); } n.textContent = er.message; });
    }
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
    '.xs-tag{display:inline-block;vertical-align:middle;margin-left:8px;padding:3px 9px;border-radius:999px;background:#E8F0FF;color:#2F6BFF;font-size:12px;font-weight:700}.xs-note{background:#FFF6E0;color:#7A5200!important;border-radius:12px;padding:8px 12px;font-size:13.5px!important}' +
    '.xs-ai{display:block;width:100%;margin:0 0 12px;height:46px;border-radius:14px;border:1px dashed #2F6BFF88;background:#F4F8FF;color:#2F6BFF;font:inherit;font-weight:700;font-size:14.5px;cursor:pointer}.xs-ai:disabled{opacity:.7}' +
    '.xs-cam{flex:none;width:46px;border-radius:12px;border:1px solid #E1E6F0;background:#fff;font-size:18px;cursor:pointer;margin-right:8px}';
  document.head.appendChild(css);
})();
