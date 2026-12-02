/* Phone redesign for Practice, I'm lost, Mark my answer and Exams. Only adds classes and small pieces; the page code keeps working as before. */
(function () {
  var GR = ['#5b7cfa,#3446d4', '#2fd0c0,#119a8f', '#ffad4d,#f06b2a', '#ff6a5a,#d63a2e', '#1fc98a,#0a8a6a', '#2f8cff,#1546d2', '#ffc93c,#e89a00'];
  var SY = { maths: 'x²', mathematics: 'x²', english: 'Aa', evm: 'EV', evs: 'EV', science: 'Sc', physics: 'Ph', chemistry: 'Ch', biology: 'Bi', business: 'Bu', economics: 'Ec', history: 'Hi', geography: 'Ge', hindi: 'हि', telugu: 'తె', 'computer science': '</>', ict: 'IT' };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function subs() { try { var d = typeof data !== 'undefined' ? data : window.data; return ((d && d.profile && d.profile.subjects) || []).filter(Boolean).slice(0, 8); } catch (e) { return []; } }
  function grad(name) { var l = subs().map(function (s) { return String(s).toLowerCase(); }); var i = l.indexOf(String(name).toLowerCase()); if (i < 0) { i = 0; for (var k = 0; k < name.length; k++) i += name.charCodeAt(k); } return GR[i % GR.length]; }
  function sym(name) { var k = String(name).toLowerCase(); return SY[k] || String(name).slice(0, 2); }
  function head(page, img, title, sub) {
    if (!page || page.querySelector(':scope>.rd-head')) return;
    var h = document.createElement('div'); h.className = 'rd-head';
    h.innerHTML = (img ? '<img src="/dock/' + img + '.webp" alt="" width="64" height="64">' : '') + '<div><h1>' + esc(title) + '</h1>' + (sub ? '<p>' + esc(sub) + '</p>' : '') + '</div>';
    page.insertBefore(h, page.firstChild);
  }

  /* Practice */
  function quiz() {
    var pg = document.getElementById('page-quiz'), k = document.getElementById('kqHome'); if (!pg || !k) return;
    head(k, '', 'Practice', '');
    var hero = k.querySelector('.kq-hero');
    var row = k.querySelector(':scope>.rd-subj'), list = subs(), sig = list.join('|');
    if (list.length && (!row || row.dataset.sig !== sig)) {
      if (!row) { row = document.createElement('div'); row.className = 'rd-subj'; k.insertBefore(row, hero ? hero.nextSibling : k.firstChild); }
      row.dataset.sig = sig;
      row.innerHTML = '<div class="rd-lbl">Quick quiz on your subjects</div><div class="rd-tiles">' + list.map(function (s) {
        return '<button type="button" class="rd-st" data-rdq="' + esc(s) + '" style="--g:linear-gradient(150deg,' + grad(s) + ')"><b>' + esc(s) + '</b><i>' + esc(sym(s)) + '</i></button>';
      }).join('') + '</div>';
    }
    var feat = k.querySelector('.kqz-feat'), grid = null;
    [].forEach.call(k.children, function (c) { if (c.classList.contains('kq-grid') && c.style.order === '4') grid = c; });
    if (grid) {
      grid.classList.add('rd-play');
      var n = grid.children.length;
      if (feat) {
        var a = feat.querySelector('.rd-all');
        if (!a) { a = document.createElement('button'); a.type = 'button'; a.className = 'rd-all'; feat.appendChild(a); }
        var t = k.classList.contains('rd-open') ? 'Show less' : 'See all ' + n + ' ›';
        if (a.textContent !== t) a.textContent = t;
        a.hidden = n <= 4 && !k.classList.contains('rd-open');
      }
    }
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-rdq]');
    if (b) {
      var s = b.getAttribute('data-rdq'), inp = document.getElementById('kqTopic'), sel = document.getElementById('kqSubj'), go = document.getElementById('kqGen');
      if (inp) inp.value = s;
      if (sel) [].forEach.call(sel.options, function (o) { if (o.value && o.value.toLowerCase() === s.toLowerCase()) sel.value = o.value; });
      if (go) go.click();
      return;
    }
    var a = e.target.closest && e.target.closest('.rd-all');
    if (a) { var k = document.getElementById('kqHome'); if (k) { k.classList.toggle('rd-open'); quiz(); } return; }
    var c = e.target.closest && e.target.closest('#sfEx .ex-c.rd-mini');
    if (c && !e.target.closest('button,a,input,select')) c.classList.toggle('rd-on');
  });

  /* I'm lost */
  function lost() {
    var pg = document.getElementById('page-lost'); if (!pg) return;
    var hero = pg.querySelector('.lo-hero');
    if (hero && !hero.dataset.rd) {
      hero.dataset.rd = '1';
      hero.innerHTML = '<img src="/dock/lost.webp" alt="" width="64" height="64"><div><h1>I’m lost</h1><p>Pick a chapter. We’ll teach it from zero, step by step.</p></div>';
    }
    [].forEach.call(pg.querySelectorAll('.lo-subs button[data-s]'), function (b) {
      var s = b.getAttribute('data-s'), g = 'linear-gradient(150deg,' + grad(s) + ')';
      if (b.style.getPropertyValue('--g') !== g) b.style.setProperty('--g', g);
      if (b.dataset.rd) return; b.dataset.rd = '1';
      b.innerHTML = '<b>' + esc(b.textContent) + '</b><i>' + esc(sym(s)) + '</i>';
    });
    [].forEach.call(pg.querySelectorAll('.lo-step span'), function (sp) {
      if (sp.dataset.rd) return; sp.dataset.rd = '1';
      if (/^Pick a subject/.test(sp.textContent)) sp.textContent = 'Which subject?';
      else if (/^Which chapter/.test(sp.textContent)) sp.textContent = 'Which chapter is confusing?';
    });
  }

  /* Mark my answer */
  function mark() {
    var pg = document.getElementById('page-mark'); if (!pg) return;
    var t = pg.querySelector('.mk-hero-t');
    if (t && !t.dataset.rd) { t.dataset.rd = '1'; t.innerHTML = '<img src="/dock/mark.webp" alt="" width="64" height="64"><div><h1>Mark my answer</h1><p>Get marked like a real examiner.</p></div>'; }
    var cam = pg.querySelector('.mk-cam');
    if (cam && !cam.dataset.rd) {
      cam.dataset.rd = '1';
      var s = cam.querySelector('span'); if (s) s.innerHTML = '<b>Snap your answer</b><small>Photo of the question and your writing</small>';
    }
    var g = pg.querySelector('.mk-gal .mk-ph'); if (g && g.textContent === 'Upload photos') g.textContent = 'Upload photos instead';
    var how = pg.querySelector('.mk-how');
    if (how && !how.dataset.rd) {
      how.dataset.rd = '1';
      var bs = how.querySelectorAll('li b'), nm = ['Snap it', 'Get your mark', 'See the full-mark answer'];
      [].forEach.call(bs, function (b, i) { if (nm[i]) b.textContent = nm[i]; });
    }
  }

  /* Exams */
  function exams() {
    var pg = document.getElementById('page-timetable'), x = document.getElementById('sfEx'); if (!pg || !x) return;
    head(x, 'timetable', 'Exams', 'Your countdown and what to study today.');
    var tabs = pg.querySelector(':scope>.sfm-tabs'); if (tabs) tabs.classList.toggle('rd-one', tabs.children.length < 2);
    var cards = x.querySelectorAll('.ex-c'), nx = null;
    try { nx = window.sfExams && sfExams.next(); } catch (e) {}
    [].forEach.call(cards, function (c, i) {
      c.classList.toggle('rd-first', i === 0);
      c.classList.toggle('rd-mini', i > 0);
      var bar = c.querySelector('.ex-bar i'), p = bar ? parseFloat(bar.style.width) || 0 : 0;
      c.style.setProperty('--p', p + '%');
      var td = c.querySelector('.rd-today');
      if (i === 0 && nx && nx.id === c.getAttribute('data-id')) {
        var html = '<div class="rd-today" data-exid="' + esc(nx.id) + '" role="button" tabindex="0"><i>' + (nx.done ? '✅' : '📖') + '</i><div><b>' + esc(nx.t) + '</b><span>' + esc(nx.s) + '</span></div><u>' + (nx.done ? 'Open' : 'Start') + '</u></div>';
        if (!td) { var st = c.querySelector('.ex-stat'); var w = document.createElement('div'); w.innerHTML = html; (st || c.lastChild).insertAdjacentElement('afterend', w.firstChild); }
        else if (td.outerHTML !== html) td.outerHTML = html;
      } else if (td) td.remove();
    });
  }

  var busy = false;
  function run() { if (busy || document.documentElement.classList.contains('lap')) return; busy = true; try { quiz(); lost(); mark(); exams(); } catch (e) {} busy = false; }
  var q = 0; function soon() { if (q) return; q = requestAnimationFrame(function () { q = 0; run(); }); }
  function start() {
    run();
    try { new MutationObserver(function (m) { for (var i = 0; i < m.length; i++) { var t = m[i].target; if (t.closest && t.closest('.rd-head,.rd-subj,.rd-today,.rd-all')) continue; soon(); return; } }).observe(document.body, { childList: true, subtree: true }); } catch (e) {}
    document.addEventListener('click', function () { setTimeout(soon, 60); setTimeout(soon, 400); }, true);
    setInterval(function () { if (!document.hidden) soon(); }, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
