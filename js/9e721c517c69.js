/* A reminder opens the thing it talks about: "make flashcards" opens Create flashcards with the button glowing, "5 questions" starts a
   quiz, "Study Run" starts one. Used by phone and laptop notifications, and by links such as /?go=makecards */
(function(){
  function D(){ try { return data; } catch (e) { return window.data || {}; } }
  function later(f, ok, n){ n = n || 0; if (ok()) return f(); if (n < 40) setTimeout(function(){ later(f, ok, n + 1); }, 250); }
  function page(p){ if (!document.getElementById('page-' + p)) p = p === 'exams' ? 'timetable' : 'dashboard'; try { go(p); } catch (e) {} }
  function mineQ(){ try { return (customQuizzes || []).filter(function(q){ return q.questions && q.questions.length >= 4; }); } catch (e) { return []; } }
  /* one of their own quizzes, a different one each day; the making of the first ones can take a few seconds */
  function quick(){
    page('quiz'); var t0 = Date.now();
    later(function(){
      var l = mineQ(); if (!l.length) { l = StudyFlowQuiz.lib(); return StudyFlowQuiz.choose(l[new Date().getDate() % l.length]); }
      var x = l[new Date().getDate() % l.length]; StudyFlowQuiz.choose({ id: x.id, title: x.title, subject: x.subject || '', topic: x.topic || x.title, emoji: x.emoji || '🎯', color: '#1546d2', mine: true, questions: x.questions });
    }, function(){ return window.StudyFlowQuiz && StudyFlowQuiz.choose && (mineQ().length || Date.now() - t0 > 7000); });
  }
  var T = {
    makequiz: function(){ page('quiz'); later(function(){ sfMake.open('quiz', { hint: true }); }, function(){ return window.sfMake; }); },
    makeany: function(){ page('quiz'); later(function(){ sfMake.open('quiz', { any: '' }); }, function(){ return window.sfMake; }); },
    makecards: function(){ page('flashcards'); later(function(){ sfMake.open('cards', { hint: true }); }, function(){ return window.sfMake; }); },
    review: function(){ page('flashcards'); later(function(){ if (((D() || {}).flashcards || []).length) StudyFlowCards.review(); else sfMake.open('cards', { hint: true }); }, function(){ return window.StudyFlowCards && window.sfMake; }); },
    quizquick: quick,
    studyrun: function(){ page('quest'); later(function(){ document.getElementById('sqRunBtn').click(); }, function(){ var b = document.getElementById('sqRunBtn'); return b && b.offsetWidth; }); },
    focuslock: function(){ page(window.SFNative ? 'focuslock' : 'dashboard'); },
    focus: function(){ page(window.SFNative ? 'focuslock' : 'dashboard'); }
  };
  /* wait until the student is signed in and the survey is done */
  function free(){ return typeof window.go === 'function' && !document.querySelector('#sfSv,#sfOb2,#sfJoin,#sfHold') && !document.documentElement.classList.contains('sf-setup') && D() && D().profile; }
  /* whatever is still open on top (a Study Run, the welcome tour, a quiz window) closes first, so the right page is really seen */
  function clear(){
    try { window.sfMake && sfMake.close(); } catch (e) {}
    try { D().profile.ptour = 1; } catch (e) {}
    var m = document.getElementById('kqModal'); if (m && !m.hidden) m.hidden = true;
    for (var i = 0; i < 5; i++) {
      var e = document.elementFromPoint(innerWidth / 2, innerHeight / 2), o = null;
      for (; e && e !== document.body; e = e.parentElement) if (getComputedStyle(e).position === 'fixed' && e.offsetWidth > innerWidth * .9 && e.offsetHeight > innerHeight * .85) o = e;
      if (!o || (o.id || '').indexOf('page-') === 0 || o.querySelector('[id^=page-]')) break;
      var x = [].filter.call(o.querySelectorAll('button'), function(b){ return b.offsetWidth && (/^(close|exit|skip|back|leave)/i.test(b.getAttribute('aria-label') || '') || /^(✕|×|✖|skip|exit)/i.test(b.textContent.trim()) || /exit$/i.test(b.textContent.trim())); })[0];
      if (!x) break; try { x.click(); } catch (z) { break; }
    }
  }
  window.sfOpen = function(t){ t = String(t || '').replace(/[^a-z]/g, ''); if (!t) return; later(function(){ clear(); setTimeout(function(){ (T[t] || function(){ page(t); })(); }, 320); }, free); };
})();
