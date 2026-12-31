/* Last step of the survey: the student's own syllabus. They take a photo of the syllabus or textbook contents page
   (StudyStarX reads it) or type the topics. StudyStarX then works out the chapters inside each topic (shared: once
   one student has a topic, the next student with the same board, year, subject and topic gets them at once) and
   keeps them in data.exCh[subject].parts = { topic: [chapters] }. Every subject needs its chapters before they continue. The chapters go
   into data.exCh[subject].list, which Exams, I'm lost and the study plan all use. Also shown once to students who
   finished the survey before this step existed. */
(function(){
  function D(){ try { return data; } catch (e) { return window.data || null; } }
  function save(){ try { persist(); } catch (e) {} }
  function tok(){ try { return localStorage.getItem('sf-session') || ''; } catch (e) { return ''; } }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function nm(s){ try { return window.sfSubjectName ? sfSubjectName(s) : s; } catch (e) { return s; } }
  function subjects(){
    var d = D() || {}, p = d.profile || {}, out = [];
    function add(x){ x = typeof x === 'string' ? x : (x && (x.name || x.title)) || ''; x = nm(String(x).trim()); if (x && out.indexOf(x) < 0) out.push(x); }
    (p.subjects || []).forEach(add);
    (d.exams || []).forEach(function(e){ if (e && e.subject) add(e.subject); });
    return out.slice(0, 12);
  }
  function chOf(s){ var d = D(); d.exCh = d.exCh || {}; return d.exCh[s] || (d.exCh[s] = { list: [], done: {}, rew: {} }); }

  var css = document.createElement('style');
  css.textContent =
    '#sfSyl{position:fixed;inset:0;z-index:2147482500;background:radial-gradient(60% 70% at 15% 10%,#1E3FA8 0%,rgba(30,63,168,0) 60%),radial-gradient(50% 60% at 90% 100%,#0F4C6E 0%,rgba(15,76,110,0) 60%),#07112E;display:flex;align-items:flex-start;justify-content:center;overflow:auto;padding:max(24px,env(safe-area-inset-top)) 16px 32px;font-family:Inter,system-ui,sans-serif;color:#0E1733}' +
    '#sfSyl .c{width:min(680px,100%);background:#fff;border-radius:28px;padding:28px;box-sizing:border-box;display:flex;flex-direction:column;gap:16px;box-shadow:0 30px 70px rgba(0,0,0,.35);margin:auto 0}' +
    '#sfSyl h2{margin:0;font:800 28px/1.15 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.4px}#sfSyl .k{font:700 13px Inter,sans-serif;color:#2456F5}' +
    '#sfSyl p.s{margin:4px 0 0;color:#4A5578;font-size:15px;line-height:1.5}' +
    '#sfSyl .big{display:flex;align-items:center;justify-content:center;gap:10px;border:2px dashed #9DB4F5;background:#F3F7FF;color:#1D3FC0;border-radius:18px;padding:20px;font:800 17px "Plus Jakarta Sans",Inter,sans-serif;cursor:pointer;text-align:center}' +
    '#sfSyl .big small{display:block;font:500 13px Inter,sans-serif;color:#4A5578;margin-top:3px}' +
    '#sfSyl .sb{border:1px solid #E3E8F2;border-radius:18px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}' +
    '#sfSyl .sb.ok{border-color:#BFE8DC;background:#F6FCFA}' +
    '#sfSyl .hd{display:flex;align-items:center;gap:10px;flex-wrap:wrap}#sfSyl .hd b{flex:1;font-size:16px;min-width:120px}' +
    '#sfSyl .st{font-size:13px;font-weight:700;color:#8A5A00}#sfSyl .sb.ok .st{color:#0A7766}' +
    '#sfSyl .bt{border:1px solid #D5DCEA;background:#fff;color:#0E1733;font:600 14px Inter,sans-serif;padding:9px 12px;border-radius:11px;cursor:pointer}' +
    '#sfSyl .bt.p{border:0;background:#2456F5;color:#fff;font-weight:700}' +
    '#sfSyl .ch{display:flex;flex-wrap:wrap;gap:6px}#sfSyl .ch span{display:inline-flex;align-items:center;gap:6px;background:#EEF3FF;color:#1D2F7A;border-radius:999px;padding:6px 6px 6px 12px;font:600 13px Inter,sans-serif}' +
    '#sfSyl .ch button{border:0;background:rgba(29,47,122,.12);color:#1D2F7A;width:20px;height:20px;border-radius:50%;cursor:pointer;font-size:12px;line-height:1}' +
    '#sfSyl .tps{display:flex;flex-direction:column;gap:6px}#sfSyl .tp{background:#F4F7FF;border-radius:12px;padding:9px 10px 9px 13px}' +
    '#sfSyl .tr{display:flex;align-items:center;gap:8px}#sfSyl .tr b{flex:1;font:700 14px Inter,sans-serif;color:#13245E}' +
    '#sfSyl .tr button{border:0;background:rgba(29,47,122,.1);color:#1D2F7A;width:22px;height:22px;border-radius:50%;cursor:pointer;font-size:12px;line-height:1;flex:none}' +
    '#sfSyl .tc{margin-top:3px;font:500 12.5px/1.45 Inter,sans-serif;color:#5B6688}#sfSyl .tc i{font-style:normal;color:#8A93AE}' +
    '#sfSyl .tc .spin{width:11px;height:11px;border-width:2px;vertical-align:-1px;margin-right:4px}' +
    '#sfSyl textarea{width:100%;box-sizing:border-box;min-height:110px;border:1px solid #D5DCEA;border-radius:12px;padding:10px 12px;font:500 14px/1.5 Inter,sans-serif;color:#0E1733;resize:vertical}' +
    '#sfSyl .add{display:flex;gap:8px}#sfSyl .add input{flex:1;min-width:0;border:1px solid #D5DCEA;border-radius:11px;padding:9px 12px;font:500 14px Inter,sans-serif}' +
    '#sfSyl .msg{font-size:13px;color:#5B6688}#sfSyl .msg.err{color:#B4441A;font-weight:600}' +
    '#sfSyl .go{border:0;background:#2456F5;color:#fff;font:800 17px "Plus Jakarta Sans",Inter,sans-serif;padding:16px;border-radius:14px;cursor:pointer}#sfSyl .go:disabled{background:#B9C6E8;cursor:not-allowed}' +
    '#sfSyl .spin{display:inline-block;width:16px;height:16px;border:2.5px solid rgba(29,63,192,.25);border-top-color:#1D3FC0;border-radius:50%;animation:sfsylr .8s linear infinite;vertical-align:-3px}@keyframes sfsylr{to{transform:rotate(360deg)}}';
  document.head.appendChild(css);

  var st = null; // { subs, lists:{s:[...]}, src:{s:'photo'|'typed'}, typing:{s:true}, busy:'all'|s|'', msg:{s:text}, done }
  function open(opts){
    if (document.getElementById('sfSyl')) return;
    var subs = subjects(); if (!subs.length) return;
    st = { subs: subs, lists: {}, src: {}, typing: {}, busy: '', msg: {}, top: '', parts: {}, pl: {}, done: opts && opts.onDone, auto: !!(opts && opts.auto) };
    subs.forEach(function(s){ var c = chOf(s); st.lists[s] = (c.list || []).slice(); st.src[s] = c.src || (c.list && c.list.length ? 'suggested' : ''); st.parts[s] = Object.assign({}, c.parts || {}); });
    var o = document.createElement('div'); o.id = 'sfSyl'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Add your syllabus');
    document.body.appendChild(o); document.body.classList.add('sf-noscroll');
    o.addEventListener('click', function(e){ if (!e.target.closest || !e.target.closest('[data-later]')) return;
      var until = Date.now() + 7 * 864e5; try { localStorage.setItem('sf-syl-later', String(until)); } catch (x) {}
      /* saved in the account too, so other devices don't ask again */
      try { var dd = D(); if (dd) { dd.profile = dd.profile || {}; dd.profile.sylLater = until; save(); } } catch (x) {}
      o.remove(); document.body.classList.remove('sf-noscroll'); st = null; });
    draw();
    subs.forEach(function(s){ if (st.lists[s].length) fill(s); });
  }
  function ready(s){ return (st.lists[s] || []).length > 0; }
  function draw(){
    var o = document.getElementById('sfSyl'); if (!o) return;
    var keepV = {}, foc = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.add : null, sy = o.scrollTop;
    o.querySelectorAll('[data-add]').forEach(function(i){ if (i.value) keepV[i.dataset.add] = i.value; });
    var missing = st.subs.filter(function(s){ return !ready(s); });
    o.innerHTML = '<div class="c">' +
      (st.auto ? '<button type="button" data-later style="align-self:flex-end;margin-bottom:-8px;border:0;background:#EEF2FF;color:#2456F5;font:700 14px Inter,sans-serif;padding:9px 14px;border-radius:999px;cursor:pointer">Do this later</button>' : '') + '<div><div class="k">' + (st.auto ? 'Your syllabus' : 'Last step · your syllabus') + '</div><h2>Add your syllabus</h2><p class="s">Take a photo of your syllabus, or type the topics for each subject. StudyStarX works out the chapters inside every topic and sets up Exams, I’m lost and your study plan.</p></div>' +
      '<label class="big">' + (st.busy === 'all' ? '<span><span class="spin"></span> Reading your photo…</span>' : '<span>📷 Take or upload a photo of your syllabus<small>One photo can cover all your subjects. Add up to 4 pages.</small></span>') +
      '<input type="file" accept="image/*" multiple hidden data-photo="*"' + (st.busy ? ' disabled' : '') + '></label>' +
      (st.top ? '<div class="msg err">' + esc(st.top) + '</div>' : '') +
      st.subs.map(function(s, i){
        var L = st.lists[s] || [], ok = ready(s), t = st.typing[s];
        var stt = st.busy === s ? '<span class="spin"></span> Reading…' : ok ? (st.src[s] === 'photo' ? '✓ ' + L.length + (L.length === 1 ? ' topic' : ' topics') + ' from your photo' : st.src[s] === 'suggested' ? '✓ ' + L.length + (L.length === 1 ? ' topic' : ' topics') + ' for your syllabus' : '✓ ' + L.length + (L.length === 1 ? ' topic' : ' topics') + '') : 'Needs topics';
        return '<div class="sb' + (ok ? ' ok' : '') + '"><div class="hd"><b>' + esc(s) + '</b><span class="st">' + stt + '</span>' +
          '<label class="bt p">📷 Photo<input type="file" accept="image/*" multiple hidden data-photo="' + i + '"' + (st.busy ? ' disabled' : '') + '></label>' +
          '<button type="button" class="bt" data-type="' + i + '">' + (t ? 'Done typing' : 'Type them') + '</button></div>' +
          (t ? '<textarea data-ta="' + i + '" placeholder="One topic on each line, for example: Algebra">' + esc(L.join('\n')) + '</textarea>'
             : (L.length ? '<div class="tps">' + L.map(function(c, j){ var P = (st.parts[s] || {})[c];
                 return '<div class="tp"><div class="tr"><b>' + esc(c) + '</b><button type="button" aria-label="Remove ' + esc(c) + '" data-rm="' + i + ':' + j + '">✕</button></div>' +
                   '<div class="tc">' + (P && P.length ? esc(P.join(' · ')) : st.pl[s] ? '<span class="spin"></span>Finding the chapters in this topic…' : '<i>Chapters will be added for this topic</i>') + '</div></div>'; }).join('') + '</div>' : '') +
               '<div class="add"><input data-add="' + i + '" placeholder="Add a topic" maxlength="70"><button type="button" class="bt" data-addb="' + i + '">Add</button></div>') +
          (st.src[s] === 'suggested' && !t ? '<div class="msg">Filled in for your syllabus. Remove any your school skips, or add missing ones.</div>' : '') +
          (st.msg[s] ? '<div class="msg' + (/^!/.test(st.msg[s]) ? ' err' : '') + '">' + esc(st.msg[s].replace(/^!/, '')) + '</div>' : '') + '</div>';
      }).join('') +
      '<button type="button" class="go"' + (missing.length || st.busy ? ' disabled' : '') + '>' + (missing.length ? 'Add topics for ' + esc(missing.slice(0, 2).join(' and ')) + (missing.length > 2 ? ' and ' + (missing.length - 2) + ' more' : '') : 'Save and continue') + '</button>' +
      '</div>';
    bind(o);
    Object.keys(keepV).forEach(function(k){ var i = o.querySelector('[data-add="' + k + '"]'); if (i) i.value = keepV[k]; });
    if (foc != null) { var fi = o.querySelector('[data-add="' + foc + '"]'); if (fi) fi.focus(); }
    o.scrollTop = sy;
  }
  /* Chapters inside each topic: asked from the server (shared between students), shown under each topic */
  function ask(subject, topics){
    var p = (D() || {}).profile || {}, h = { 'Content-Type': 'application/json' }, t = tok(); if (t) h.Authorization = 'Bearer ' + t;
    return fetch('/api/quizbank', { method: 'POST', headers: h, body: JSON.stringify({ action: 'topic_chapters', subject: subject, topics: topics, syllabus: p.curriculum || p.level || '', grade: p.grade || '' }) })
      .then(function(r){ return r.json().catch(function(){ return {}; }); }).then(function(j){ return (j && j.chapters) || {}; });
  }
  var fillT = {};
  function fill(s){
    clearTimeout(fillT[s]);
    fillT[s] = setTimeout(function(){
      if (!st) return;
      var need = (st.lists[s] || []).filter(function(x){ return !((st.parts[s] || {})[x] || []).length; });
      if (!need.length || st.pl[s]) return;
      st.pl[s] = 1; if (!st.typing[s]) draw();
      ask(s, need).then(function(m){ if (!st) return keepParts(s, m); st.pl[s] = 0; st.parts[s] = Object.assign(st.parts[s] || {}, m); if (!document.querySelector('#sfSyl textarea:focus')) draw(); })
        .catch(function(){ if (st) { st.pl[s] = 0; draw(); } });
    }, 500);
  }
  function keepParts(s, m){ var d = D(); if (!d || !m) return; var c = chOf(s); c.parts = Object.assign(c.parts || {}, m); save(); }
  /* For other pages (I'm lost): get the chapters inside a subject's topics, saving them with the subject */
  window.sfTopicChapters = function(s, topics){
    var c = chOf(s), have = c.parts || {}, need = (topics || c.list || []).filter(function(x){ return !(have[x] || []).length; });
    if (!need.length) return Promise.resolve(have);
    return ask(s, need).then(function(m){ keepParts(s, m); return chOf(s).parts || {}; });
  };
  function syncTyping(){
    document.querySelectorAll('#sfSyl [data-ta]').forEach(function(ta){
      var s = st.subs[+ta.dataset.ta];
      st.lists[s] = ta.value.split(/\n|;/).map(function(x){ return x.replace(/^\s*(chapter|unit)?\s*\d+[.):\-–]?\s*/i, '').trim(); }).filter(Boolean).slice(0, 40);
      st.src[s] = st.lists[s].length ? 'typed' : '';
    });
  }
  function bind(o){
    o.querySelectorAll('[data-photo]').forEach(function(inp){
      inp.onchange = function(){ var files = [].slice.call(inp.files || []).slice(0, 4); if (!files.length) return; var w = inp.dataset.photo; read(files, w === '*' ? st.subs.slice() : [st.subs[+w]], w === '*' ? 'all' : st.subs[+w]); };
    });
    o.querySelectorAll('[data-type]').forEach(function(b){ b.onclick = function(){ var s = st.subs[+b.dataset.type]; syncTyping(); st.typing[s] = !st.typing[s]; draw(); if (!st.typing[s]) fill(s); if (st.typing[s]) { var ta = document.querySelector('#sfSyl [data-ta="' + b.dataset.type + '"]'); if (ta) ta.focus(); } }; });
    o.querySelectorAll('[data-ta]').forEach(function(ta){ ta.oninput = function(){ syncTyping(); var go = o.querySelector('.go'); var missing = st.subs.filter(function(s){ return !ready(s); }); go.disabled = !!missing.length; go.textContent = missing.length ? 'Add topics for ' + missing.slice(0, 2).join(' and ') + (missing.length > 2 ? ' and ' + (missing.length - 2) + ' more' : '') : 'Save and continue'; }; });
    o.querySelectorAll('[data-rm]').forEach(function(b){ b.onclick = function(){ var p = b.dataset.rm.split(':'), s = st.subs[+p[0]]; st.lists[s].splice(+p[1], 1); if (!st.lists[s].length) st.src[s] = ''; draw(); }; });
    function addOne(i){ var inp = o.querySelector('[data-add="' + i + '"]'); var v = (inp.value || '').trim(); if (!v) return; var s = st.subs[+i]; (st.lists[s] = st.lists[s] || []).push(v.slice(0, 70)); if (st.src[s] !== 'photo') st.src[s] = 'typed'; draw(); fill(s); var n = document.querySelector('#sfSyl [data-add="' + i + '"]'); if (n) n.focus(); }
    o.querySelectorAll('[data-addb]').forEach(function(b){ b.onclick = function(){ addOne(b.dataset.addb); }; });
    o.querySelectorAll('[data-add]').forEach(function(inp){ inp.onkeydown = function(e){ if (e.key === 'Enter') { e.preventDefault(); addOne(inp.dataset.add); } }; });
    o.querySelectorAll('[data-keep]').forEach(function(b){ b.onclick = function(){ var s = st.subs[+b.dataset.keep]; st.src[s] = 'typed'; draw(); }; });
    o.querySelector('.go').onclick = finish;
  }
  function shrink(file){
    return new Promise(function(res, rej){
      var fr = new FileReader();
      fr.onerror = rej;
      fr.onload = function(){
        var img = new Image();
        img.onerror = function(){ rej(new Error('That file is not a photo we can read.')); };
        img.onload = function(){
          var m = 1700, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, m / Math.max(w, h));
          var c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(h * k);
          var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
          res({ mimeType: 'image/jpeg', data: c.toDataURL('image/jpeg', 0.82).split(',')[1] });
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }
  function read(files, subs, which){
    syncTyping(); st.busy = which; st.top = ''; subs.forEach(function(s){ st.msg[s] = ''; }); draw();
    Promise.all(files.map(shrink)).then(function(images){
      var h = { 'Content-Type': 'application/json' }, t = tok(); if (t) h.Authorization = 'Bearer ' + t;
      return fetch('/api/quizbank', { method: 'POST', headers: h, body: JSON.stringify({ action: 'chapters_photo', subjects: subs, images: images }) })
        .then(function(r){ return r.json().catch(function(){ return {}; }); });
    }).then(function(j){
      st.busy = '';
      if (!j || !j.subjects) { var e = (j && j.error) || 'Could not read the photo. Try again, or type the topics.'; if (which === 'all') st.top = e; else st.msg[which] = '!' + e; draw(); return; }
      if (j.notSyllabus) { var e2 = 'That photo doesn’t look like a syllabus or contents page. Try another photo, or type the topics.'; if (which === 'all') st.top = e2; else st.msg[which] = '!' + e2; draw(); return; }
      var found = 0;
      subs.forEach(function(s){
        var L = j.subjects[s] || [];
        if (L.length) { st.lists[s] = L; st.parts[s] = Object.assign({}, (j.chapters || {})[s] || {}); st.src[s] = 'photo'; st.typing[s] = false; st.msg[s] = 'Topics and chapters read from your photo. Remove any your school skips, or add missing ones.'; found++; fill(s); }
        else if (which !== 'all') st.msg[s] = '!No ' + s + ' topics found in that photo. Try a clearer photo of the syllabus, or type them.';
      });
      if (which === 'all' && !found) st.top = 'We couldn’t find topics for your subjects in that photo. Try a clearer photo, or add each subject below.';
      else if (which === 'all') { var miss = subs.filter(function(s){ return !(j.subjects[s] || []).length; }); if (miss.length) st.top = 'Found topics for ' + found + ' of ' + subs.length + ' subjects. Add a photo or type the topics for ' + miss.join(', ') + '.'; }
      draw();
    }).catch(function(e){ st.busy = ''; var m = (e && e.message) || 'Could not read the photo. Check your internet, or type the topics.'; if (which === 'all') st.top = m; else st.msg[which] = '!' + m; draw(); });
  }
  function finish(){
    syncTyping();
    if (st.subs.some(function(s){ return !ready(s); })) return draw();
    var d = D(); if (!d) return;
    st.subs.forEach(function(s){
      var c = chOf(s), seen = {};
      c.list = st.lists[s].filter(function(x){ var k = x.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 40);
      c.src = st.src[s] === 'photo' ? 'photo' : st.src[s] === 'suggested' ? 'suggested' : 'typed';
      var P = {}; c.list.forEach(function(x){ var v = (st.parts[s] || {})[x]; if (v && v.length) P[x] = v; }); c.parts = P;
      if (c.list.some(function(x){ return !P[x]; })) setTimeout(function(){ window.sfTopicChapters(s).catch(function(){}); }, 400);
      c.done = c.done || {}; c.rew = c.rew || {};
    });
    d.profile = d.profile || {}; d.profile.sylDone = Date.now();
    save();
    var o = document.getElementById('sfSyl'); if (o) o.remove(); document.body.classList.remove('sf-noscroll');
    try { if (typeof toast === 'function') toast('Your syllabus is set up'); } catch (e) {}
    var cb = st.done; st = null; if (cb) try { cb(); } catch (e) {}
  }
  window.sfSyllabus = { open: open };

  /* Show it once the survey (and the welcome screens after it) are finished, for anyone who hasn't added chapters yet */
  function due(){
    var d = D(); if (!d || !d.profile || !d.profile.onboarded || d.profile.sylDone) return false;
    if (document.body.classList.contains('sfsh-play')) return false;
    if (document.getElementById('sfOb2') || document.getElementById('sfWelF') || document.querySelector('.lg-ov,#st2Ov,#sfSyl,#sfShareLand')) return false;
    if (/[?&](noonboard|sq)=/.test(location.search)) return false;
    /* Not the first thing they see: only after a few minutes in the app, and not again for 2 days after 'Do this later' */
    if ((performance.now ? performance.now() : 0) < 180000) return false;
    try { if (+localStorage.getItem('sf-syl-later') > Date.now()) return false; } catch (e) {}
    if (+d.profile.sylLater > Date.now()) return false;
    /* not in a visit that already showed the welcome screens or the offer game */
    try { if (sessionStorage.getItem('sf-wel-seen')) return false; } catch (e) {}
    return subjects().length > 0;
  }
  setInterval(function(){ if (due()) open({ auto: true }); }, 5000);
})();
