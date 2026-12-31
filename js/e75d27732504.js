/* Big files: past papers and notes are read here, on the student's own device, so a 60 MB file never has to be uploaded.
   Short files go to the AI as they are. Longer ones become page pictures (up to 30) or, when the PDF has real text, the text itself. */
(function(){
  if (window.sfPapers) return;
  var MAX = 60e6, ROOM = 3.05e6, SMALL = 2.2e6, PICS = 30, TEXT = 120000, lib = null;
  function pdfLib(){
    return lib || (lib = new Promise(function(ok, no){
      var s = document.createElement('script'); s.src = '/js/96de323330f8.js';
      s.onload = function(){ try { pdfjsLib.GlobalWorkerOptions.workerSrc = '/js/a53a71a2a5d6.js'; ok(pdfjsLib); } catch (e) { lib = null; no(e); } };
      s.onerror = function(){ lib = null; s.remove(); no(new Error('Could not load the PDF reader. Check your internet and try again.')); };
      document.head.appendChild(s);
    }));
  }
  function isPdf(f){ return /pdf/i.test(f.type || '') || /\.pdf$/i.test(f.name || ''); }
  function check(f){ return f.size > MAX ? (f.name || 'This file') + ' is over 60 MB. Split it, or add photos of the pages you need.' : ''; }
  function b64(f){ return new Promise(function(ok, no){ var r = new FileReader(); r.onload = function(){ ok(String(r.result).split(',')[1] || ''); }; r.onerror = function(){ no(new Error('Could not read ' + (f.name || 'that file') + '.')); }; r.readAsDataURL(f); }); }
  function toJpeg(src, w, h, most){
    var c = document.createElement('canvas'), W = Math.min(1, 1500 / w), q = [.8, .65, .5, .38], d = '';
    for (var step = 0; step < 6; step++) {
      c.width = Math.max(1, Math.round(w * W)); c.height = Math.max(1, Math.round(h * W));
      var x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(src, 0, 0, c.width, c.height);
      for (var i = 0; i < q.length; i++) { d = c.toDataURL('image/jpeg', q[i]).split(',')[1]; if (d.length <= most) { c.width = c.height = 0; return d; } }
      W *= .8;
    }
    c.width = c.height = 0; return d;
  }
  function photo(f, most){
    return new Promise(function(ok, no){
      var u = URL.createObjectURL(f), im = new Image();
      im.onload = function(){ var d = toJpeg(im, im.naturalWidth, im.naturalHeight, most); URL.revokeObjectURL(u); ok(d); };
      im.onerror = function(){ URL.revokeObjectURL(u); no(new Error('Could not read ' + (f.name || 'that photo') + '.')); }; im.src = u;
    });
  }
  async function openPdf(f){
    var L = await pdfLib();
    try { return await L.getDocument({ data: await f.arrayBuffer(), isEvalSupported: false, useSystemFonts: true }).promise; }
    catch (e) { throw new Error(/password/i.test(e && (e.name + e.message)) ? f.name + ' is locked with a password. Unlock it first, or add photos of the pages.' : f.name + ' could not be opened. The file may be damaged.'); }
  }
  /* some PDFs hold text that comes out as nonsense (old Hindi or Telugu fonts, scans): those pages are looked at, not read */
  var COMMON = /^(the|of|and|a|to|in|is|for|what|find|on|are|with|an|or|be|by|de|la|el|le|les|et|en|un|une|der|die|das|und|que|y|los|con)$/;
  function readable(t){
    var all = t.replace(/\s+/g, ''); if (all.length < 200) return false;
    if ((all.match(/[\p{L}\p{M}\p{N}.,;:()'"?!%+\-=/×÷]/gu) || []).length / all.length < .8) return false;
    var w = t.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter(Boolean), lat = w.filter(function(x){ return /^[a-z]+$/.test(x); });
    return lat.length < w.length / 2 || lat.length < 60 || lat.filter(function(x){ return COMMON.test(x); }).length / lat.length > .05;
  }
  async function words(doc, most, tick){
    var out = [], len = 0, n = Math.min(doc.numPages, 400), read = 0;
    for (var i = 1; i <= n; i++) {
      var pg = await doc.getPage(i), c = await pg.getTextContent(), y = null, s = '';
      c.items.forEach(function(o){ if (typeof o.str !== 'string') return; var ny = o.transform[5]; if (y !== null && Math.abs(ny - y) > 3) s += '\n'; y = ny; s += o.str + (o.hasEOL ? '' : ' '); });
      pg.cleanup(); s = s.replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim(); tick(i, n);
      if (len + s.length > most) { if (!out.length) out.push('[Page 1]\n' + s.slice(0, most)); break; }
      out.push('[Page ' + i + ']\n' + s); len += s.length; read = i;
    }
    return { pages: out, text: out.join('\n\n'), read: Math.max(1, read) };
  }
  async function pics(doc, count, most, tick){
    var out = [];
    for (var i = 1; i <= count; i++) {
      var pg = await doc.getPage(i), v = pg.getViewport({ scale: 1 }), k = Math.min(3, 1300 / v.width, 2200 / v.height), vp = pg.getViewport({ scale: k }), c = document.createElement('canvas');
      c.width = Math.round(vp.width); c.height = Math.round(vp.height);
      await pg.render({ canvasContext: c.getContext('2d'), viewport: vp, background: '#fff' }).promise;
      out.push(toJpeg(c, c.width, c.height, most)); c.width = c.height = 0; pg.cleanup(); tick(i, count);
    }
    return out;
  }
  /* list: File objects. say(message) shows progress.
     Gives back { files:[{mimeType,data}], papers:[{name,pages,read,text,from,to}], note } */
  async function pack(list, say){
    say = say || function(){};
    var P = [], files = [], bad = list.map(check).filter(Boolean)[0]; if (bad) throw new Error(bad);
    var pdfs = list.filter(isPdf), photos = list.length - pdfs.length, small = pdfs.every(function(f){ return f.size <= SMALL; });
    if (pdfs.length && small && list.length <= 4) {
      var raw = 0; list.forEach(function(f){ raw += isPdf(f) ? f.size * 4 / 3 + 4 : 5e5; });
      if (raw <= ROOM) {
        for (var a = 0; a < list.length; a++) { var f0 = list[a]; files.push({ mimeType: isPdf(f0) ? 'application/pdf' : 'image/jpeg', data: isPdf(f0) ? await b64(f0) : await photo(f0, 5e5) }); P.push({ name: f0.name || 'Photo', pages: 0, read: 0, from: a + 1, to: a + 1 }); }
        return { files: files, papers: P, note: '' };
      }
    }
    if (photos > PICS) throw new Error('Add up to ' + PICS + ' photos at a time.');
    var docs = [], total = 0;
    try {
      for (var i = 0; i < list.length; i++) if (isPdf(list[i])) { say('Opening ' + list[i].name + '…'); docs[i] = await openPdf(list[i]); total += docs[i].numPages; }
      var plan = [], room = PICS - photos, looks = 0;
      for (i = 0; i < list.length; i++) {
        if (!docs[i]) { plan[i] = { n: 1 }; continue; }
        var name = list[i].name;
        if (total > 15 || total > room) {
          var t = await words(docs[i], TEXT, function(k, n){ if (k % 5 === 1) say('Reading ' + name + ': page ' + k + ' of ' + n); });
          if (readable(t.text)) { plan[i] = { text: t.text, list: t.pages, read: t.read }; continue; }
        }
        plan[i] = { pdf: 1, n: 0, want: docs[i].numPages }; looks++;
      }
      /* long texts share the room too: short papers keep all of theirs */
      var T = plan.filter(function(x){ return x.text; }).sort(function(a, b){ return a.text.length - b.text.length; }), left = TEXT;
      T.forEach(function(x, j){ var share = Math.floor(left / (T.length - j)); while (x.text.length > share && x.list.length > 1) { x.list.pop(); x.read = x.list.length; x.text = x.list.join('\n\n'); } x.text = x.text.slice(0, share); left -= x.text.length; });
      /* page pictures are shared out fairly between the papers */
      for (var go = 1; go && room > 0;) { go = 0; for (i = 0; i < plan.length && room > 0; i++) if (plan[i].pdf && plan[i].n < plan[i].want) { plan[i].n++; room--; go = 1; } }
      var shots = plan.reduce(function(s, x){ return s + (x.text ? 0 : x.n); }, 0), most = shots ? Math.floor(Math.min(6e5, ROOM / shots)) : 0, cut = [];
      for (i = 0; i < list.length; i++) {
        var x = plan[i], nm = list[i].name || 'Photo', from = files.length + 1;
        if (x.text) P.push({ name: nm, pages: docs[i].numPages, read: x.read, text: x.text });
        else {
          var got = x.pdf ? await pics(docs[i], x.n, most, function(k, n){ say('Reading ' + nm + ': page ' + k + ' of ' + n); }) : [await photo(list[i], most)];
          got.forEach(function(d){ files.push({ mimeType: 'image/jpeg', data: d }); });
          P.push({ name: nm, pages: x.pdf ? docs[i].numPages : 1, read: x.n, from: from, to: files.length });
        }
        var p = P[P.length - 1]; if (p.read < p.pages) cut.push('pages 1 to ' + p.read + ' of ' + p.pages + ' in ' + nm);
      }
      return { files: files, papers: P, note: cut.length ? 'We read ' + cut.join(', and ') + '. For the rest, split the file and add that part next time.' : '' };
    } finally { docs.forEach(function(d){ try { d && d.destroy(); } catch (e) {} }); }
  }
  window.sfPapers = { pack: pack, check: check, isPdf: isPdf };
})();
