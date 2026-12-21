/* Share a quiz: a "Share" button in the quiz's play menu makes a short link; whoever opens it gets the quiz
   straight away (no account needed) and can play it. */
(function(){
  var SITE = location.origin;
  function tok(){ try { return localStorage.getItem('sf-session') || ''; } catch (e) { return ''; } }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function api(body){
    var h = {'Content-Type':'application/json'}, t = tok(); if (t) h.Authorization = 'Bearer ' + t;
    return fetch('/api/quizbank', {method:'POST', headers:h, body:JSON.stringify(body)}).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ j.__status = r.status; return j; }); });
  }
  function myName(){ try { return String(((window.data || {}).profile || {}).name || '').trim().split(/\s+/)[0]; } catch (e) { try { return String(data.profile.name || '').trim().split(/\s+/)[0]; } catch (x) { return ''; } } }
  function toastMsg(m){ try { if (typeof toast === 'function') return toast(m); } catch (e) {} }

  var css = document.createElement('style');
  css.textContent =
    '.sfsh-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;margin-top:12px;border:1.5px solid #d5dcea;background:#fff;color:#0e1733;font:700 15px/1 inherit;padding:13px;border-radius:14px;cursor:pointer}' +
    '.sfsh-btn:hover{border-color:#2456f5;color:#2456f5}' +
    '#sfShare{position:fixed;inset:0;z-index:2147483300;background:rgba(14,23,51,.55);display:grid;place-items:center;padding:16px}' +
    '#sfShare .sb{width:min(520px,100%);background:#fff;color:#0e1733;border-radius:24px;padding:26px;box-sizing:border-box;display:flex;flex-direction:column;gap:16px;font-family:Inter,system-ui,sans-serif;box-shadow:0 24px 60px rgba(8,16,48,.35)}' +
    '#sfShare h3{margin:0;font:800 22px "Plus Jakarta Sans",Inter,sans-serif}#sfShare p{margin:4px 0 0;color:#5b6688;font-size:14px}' +
    '#sfShare .hd{display:flex;gap:12px;align-items:flex-start}#sfShare .x{margin-left:auto;border:0;background:#f1f4fa;width:36px;height:36px;border-radius:50%;cursor:pointer;font-size:16px;color:#0e1733;flex:none}' +
    '#sfShare .qc{background:#0b1a4a;color:#fff;border-radius:16px;padding:16px 18px;display:flex;flex-direction:column;gap:4px}#sfShare .qc small{color:#9fb4f2;font-weight:700;font-size:12px;letter-spacing:.3px}#sfShare .qc b{font:800 20px "Plus Jakarta Sans",Inter,sans-serif}' +
    '#sfShare .ln{display:flex;gap:8px;align-items:center;border:1px solid #d5dcea;border-radius:14px;padding:6px 6px 6px 14px}#sfShare .ln input{flex:1;min-width:0;border:0;outline:0;font:500 14px Inter,sans-serif;color:#3a4466;background:transparent}' +
    '#sfShare .cp{border:0;background:#2456f5;color:#fff;font:700 14px Inter,sans-serif;padding:11px 16px;border-radius:10px;cursor:pointer;white-space:nowrap}' +
    '#sfShare .ways{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}#sfShare .ways a,#sfShare .ways button{border:1px solid #e3e8f2;background:#fff;border-radius:14px;padding:13px 6px;display:flex;flex-direction:column;align-items:center;gap:7px;font:600 13px Inter,sans-serif;color:#0e1733;text-decoration:none;cursor:pointer}' +
    '#sfShare .ways i{width:38px;height:38px;border-radius:50%;display:grid;place-items:center;font-style:normal;color:#fff;font-size:17px}' +
    '#sfShare .busy{color:#5b6688;font-size:14px;text-align:center;padding:18px 0}' +
    '#sfShareLand{position:fixed;inset:0;z-index:2147483400;background:#f3f5fa;display:flex;align-items:center;justify-content:center;padding:24px;box-sizing:border-box;font-family:Inter,system-ui,sans-serif;color:#0e1733;overflow:auto}' +
    '#sfShareLand .in{width:min(620px,100%);display:flex;flex-direction:column;gap:18px}#sfShareLand .tag{align-self:flex-start;background:#fff1d6;color:#7a4f00;font-weight:700;font-size:13px;padding:7px 12px;border-radius:999px}' +
    '#sfShareLand h1{margin:0;font:800 clamp(34px,6vw,56px)/1.04 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.5px}#sfShareLand p{margin:0;color:#4a5578;font-size:17px;line-height:1.5}' +
    '#sfShareLand .go{align-self:flex-start;border:0;background:#2456f5;color:#fff;font:800 18px "Plus Jakarta Sans",Inter,sans-serif;padding:17px 32px;border-radius:16px;cursor:pointer}#sfShareLand .sm{font-size:14px;color:#5b6688}' +
    'body.sfsh-play #st2Ov,body.sfsh-play #sfOb2,body.sfsh-play .lg-ov,body.sfsh-play #sfOnb,body.sfsh-play .sf-onb{display:none!important}';
  document.head.appendChild(css);

  /* ---- the Share button in the play menu ---- */
  function addButton(){
    var box = document.querySelector('#kqModal .kq-mbody');
    if (!box || box.querySelector('.sfsh-btn')) return;
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'sfsh-btn';
    b.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14"/></svg>Share this quiz';
    b.onclick = function(){ share(window.__kqCur); };
    box.appendChild(b);
  }
  new MutationObserver(function(){ addButton(); }).observe(document.body, {childList:true, subtree:true});

  function close(){ var o = document.getElementById('sfShare'); if (o) o.remove(); }
  function sheet(html){
    close();
    var o = document.createElement('div'); o.id = 'sfShare';
    o.innerHTML = '<div class="sb" role="dialog" aria-label="Share this quiz">' + html + '</div>';
    o.addEventListener('click', function(e){ if (e.target === o || e.target.closest('.x')) close(); });
    document.body.appendChild(o);
    return o;
  }
  function head(q){
    return '<div class="hd"><div><h3>Share this quiz</h3><p>Anyone with the link can play it, even without an account.</p></div><button class="x" type="button" aria-label="Close">✕</button></div>' +
      '<div class="qc"><small>' + esc(((q.subject || 'QUIZ') + ' · ' + q.questions.length + ' QUESTIONS').toUpperCase()) + '</small><b>' + esc(q.title || 'Quiz') + '</b></div>';
  }
  function share(q){
    if (!q || !q.questions || !q.questions.length) return toastMsg('Open a quiz first');
    if (!tok()) { toastMsg('Sign in to share quizzes'); try { window.sfAccount && sfAccount.start && sfAccount.start(); } catch (e) {} return; }
    var o = sheet(head(q) + '<div class="busy">Making your link…</div>');
    var quiz = { title: q.title, subject: q.subject || '', questions: q.questions.map(function(x){ return { text: x.text, options: x.options, correct: x.correct, explain: x.explain || '', time: x.time || 20 }; }) };
    api({ action: 'share_put', quiz: quiz, by: myName() }).then(function(j){
      if (!document.body.contains(o)) return;
      if (!j.id) { o.querySelector('.busy').textContent = j.error || 'Could not make a link. Check your internet and try again.'; return; }
      var url = SITE + '/?sq=' + j.id;
      var msg = (myName() ? myName() + ' sent you' : 'Try') + ' a quiz on StudyStarx: ' + (q.title || 'Quiz') + ' (' + q.questions.length + ' questions). Can you beat my score? ' + url;
      var more = navigator.share ? '<button type="button" data-more><i style="background:#0e1733">⋯</i>More apps</button>' : '<button type="button" data-copy2><i style="background:#0e1733">⧉</i>Copy message</button>';
      o.querySelector('.sb').innerHTML = head(q) +
        '<div class="ln"><input readonly aria-label="Quiz link" value="' + esc(url) + '"><button class="cp" type="button">Copy link</button></div>' +
        '<div class="ways"><a target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(msg) + '"><i style="background:#1faf5a">✆</i>WhatsApp</a>' +
        '<a href="mailto:?subject=' + encodeURIComponent('A quiz for you: ' + (q.title || 'Quiz')) + '&body=' + encodeURIComponent(msg) + '"><i style="background:#2456f5">✉</i>Email</a>' + more + '</div>';
      var inp = o.querySelector('input');
      function copy(t, btn, done){ (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(function(){ inp.select(); try { document.execCommand('copy'); } catch (e) {} }).then(function(){ if (btn) { var o2 = btn.innerHTML; btn.textContent = done; setTimeout(function(){ btn.innerHTML = o2; }, 1600); } }); }
      o.querySelector('.cp').onclick = function(){ copy(url, this, 'Copied!'); };
      var m = o.querySelector('[data-more]'); if (m) m.onclick = function(){ navigator.share({ title: q.title, text: msg.replace(url, '').trim(), url: url }).catch(function(){}); };
      var c2 = o.querySelector('[data-copy2]'); if (c2) c2.onclick = function(){ copy(msg, this, 'Copied!'); };
    }).catch(function(){ var bz = o.querySelector('.busy'); if (bz) bz.textContent = 'Could not make a link. Check your internet and try again.'; });
  }
  window.sfShareQuiz = share;

  /* ---- opening a shared link: ?sq=CODE ---- */
  var code = (location.search.match(/[?&]sq=([A-Za-z0-9]{4,12})/) || [])[1];
  if (!code) return;
  document.body.classList.add('sfsh-play');
  var land = document.createElement('div'); land.id = 'sfShareLand';
  land.innerHTML = '<div class="in"><p class="sm">Loading the quiz…</p></div>';
  document.body.appendChild(land);
  function done(){ try { history.replaceState(null, '', location.pathname); } catch (e) {} }
  api({ action: 'share_get', id: code }).then(function(j){
    var q = j && j.quiz;
    if (!q) { land.querySelector('.in').innerHTML = '<h1>This quiz link doesn’t work</h1><p>' + esc((j && j.error) || 'It may have expired.') + '</p><button class="go" type="button">Open StudyStarx</button>'; land.querySelector('.go').onclick = function(){ land.remove(); document.body.classList.remove('sfsh-play'); done(); }; return; }
    land.querySelector('.in').innerHTML =
      '<span class="tag">' + esc(q.by ? q.by + ' shared a quiz with you' : 'A quiz was shared with you') + '</span>' +
      '<h1>' + esc(q.title || 'Quiz') + '</h1>' +
      '<p>' + q.questions.length + ' questions' + (q.subject ? ' · ' + esc(q.subject) : '') + '. Answer fast: quicker answers score more.</p>' +
      '<button class="go" type="button">Start the quiz</button>' +
      '<span class="sm">No account needed to play.</span>';
    land.querySelector('.go').onclick = function(){
      var tries = 0;
      (function start(){
        if (!(window.StudyFlowQuiz && StudyFlowQuiz.play)) { if (++tries < 40) return setTimeout(start, 250); return; }
        land.remove(); done();
        try { if (typeof go === 'function') go('quiz'); } catch (e) {}
        var quiz = { id: 'shared-' + code, title: q.title, subject: q.subject, emoji: '🎯', color: '#2456f5', questions: q.questions };
        StudyFlowQuiz.play(quiz, { mode: 'solo', onEnd: function(){ setTimeout(function(){ document.body.classList.remove('sfsh-play'); }, 1500); } });
      })();
    };
  }).catch(function(){ land.querySelector('.in').innerHTML = '<h1>Couldn’t load the quiz</h1><p>Check your internet and open the link again.</p>'; });
})();
