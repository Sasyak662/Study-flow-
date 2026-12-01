(function(){
  /* Daily quiz (Plus): the student picks subjects and a start/end date; each day a fresh quiz at their level is made
     when they open it (2 AI credits per subject), so skipped days cost nothing. */
  if (window.__sfDQ) return; window.__sfDQ = 1;
  var KEY = 'sf-dq-v1', open = false, busy = '';
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function plus() { try { return typeof isPlus == 'function' ? !!isPlus() : !!(window.sfAccount && sfAccount.isPlus()); } catch (e) { return false; } }
  function prof() { try { var D = typeof data !== 'undefined' ? data : window.data; return (D && D.profile) || {}; } catch (e) { return {}; } }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } }
  function save(p) { try { p ? localStorage.setItem(KEY, JSON.stringify(p)) : localStorage.removeItem(KEY); } catch (e) {} }
  function ymd(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function addDays(s, n) { var d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d); }
  function nice(s) { try { return new Date(s + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }); } catch (e) { return s; } }
  function subjects() { var s = (prof().subjects || []).filter(Boolean); return s.length ? s.slice(0, 8) : ['Mathematics', 'Science', 'English']; }
  function level() { var p = prof(); return [p.syllabus || p.board || '', p.level || p.grade || ''].filter(Boolean).join(' ') || 'secondary school'; }

  function card() {
    var p = load(), today = ymd(), h = '';
    if (!plus()) {
      return '<div class="dq-top"><i>📅</i><div><b>Daily quiz <em class="dq-plus">PLUS</em></b><span>A fresh quiz on your subjects every day.</span></div><button type="button" class="dq-x" data-dq="plus">Get Plus</button></div>';
    }
    if (!p && !open) {
      return '<div class="dq-top"><i>📅</i><div><b>Daily quiz</b><span>Pick your subjects and dates — a fresh quiz every day.</span></div><button type="button" class="dq-x" data-dq="edit">Set up</button></div>';
    }
    if (p && !open) {
      var live = today >= p.start && today <= p.end, before = today < p.start;
      h += '<div class="dq-top"><i>📅</i><div><b>Daily quiz</b><span>' + nice(p.start) + ' – ' + nice(p.end) + ' · ' + esc(p.diff) + '</span></div><button type="button" class="dq-x" data-dq="edit">Edit</button></div>';
      if (before) h += '<p class="dq-msg">Starts on ' + nice(p.start) + '. Come back then for your first quiz.</p>';
      else if (!live) h += '<p class="dq-msg">Your daily quiz plan has finished. Set up a new one any time.</p><button type="button" class="dq-b p" data-dq="new">Set up a new plan</button>';
      else {
        h += '<div class="dq-list">' + p.subjects.map(function (s) {
          var made = (p.made || {})[today + '|' + s], b = busy === s;
          return '<button type="button" class="dq-row' + (made ? ' done' : '') + '" data-dq="play" data-s="' + esc(s) + '"' + (busy ? ' disabled' : '') + '><span><b>' + esc(s) + '</b><small>' + (b ? 'Writing today’s questions…' : made ? 'Made today ✓ · play again free' : 'Today’s quiz · uses 2 AI credits') + '</small></span><u>' + (b ? '…' : '▶') + '</u></button>';
        }).join('') + '</div>';
      }
      return h;
    }
    // set-up form
    var subs = subjects(), cur = p || { subjects: subs.slice(0, 1), start: today, end: addDays(today, 29), diff: 'medium' };
    h += '<div class="dq-top"><i>📅</i><div><b>Set up your daily quiz</b><span>Pick subjects and when it should start and end.</span></div>' + '<button type="button" class="dq-x" data-dq="cancel">Cancel</button>' + '</div>';
    h += '<div class="dq-form"><div class="dq-col">';
    h += '<div class="dq-lbl">Subjects</div><div class="dq-chips">' + subs.map(function (s) { return '<label><input type="checkbox" name="dqS" value="' + esc(s) + '"' + (cur.subjects.indexOf(s) >= 0 ? ' checked' : '') + '><span>' + esc(s) + '</span></label>'; }).join('') + '</div>';
    h += '<div class="dq-lbl">Difficulty</div><div class="dq-chips">' + [['basic', '🌱 Basic'], ['medium', '🔥 Medium'], ['hard', '🚀 Hard']].map(function (d) { return '<label><input type="radio" name="dqD" value="' + d[0] + '"' + (cur.diff === d[0] ? ' checked' : '') + '><span>' + d[1] + '</span></label>'; }).join('') + '</div>';
    h += '</div><div class="dq-col">';
    h += '<div class="dq-lbl">How long?</div><div class="dq-chips dq-len">' + [[7, '1 week'], [14, '2 weeks'], [30, '1 month'], [90, '3 months']].map(function (d) { return '<label><input type="radio" name="dqL" value="' + d[0] + '"><span>' + d[1] + '</span></label>'; }).join('') + '</div>';
    h += '<div class="dq-dates"><label>Start date<input type="date" id="dqStart" value="' + cur.start + '" min="' + today + '"></label><label>End date<input type="date" id="dqEnd" value="' + cur.end + '" min="' + today + '" max="' + addDays(today, 120) + '"></label></div>';
    h += '<p class="dq-sum" id="dqSum"></p></div></div>';
    h += '<div class="dq-warn">⚠️ <b>This uses your AI usage.</b> Each subject’s daily quiz uses <b>2 AI credits</b> (the same as one marking). For example, 2 subjects = 4 credits a day. A quiz is only made when you open it, so days you skip cost nothing.</div>';
    h += '<button type="button" class="dq-b p" data-dq="start">' + (p ? 'Save changes' : 'Start daily quiz') + '</button>' + (p ? '<button type="button" class="dq-b" data-dq="stop">Stop daily quiz</button>' : '');
    return h;
  }
  function render() {
    var host = document.querySelector('#page-quiz'); if (!host) return;
    var el = document.getElementById('sfDQ');
    if (!el) {
      var gen = document.getElementById('kqGen'); if (!gen) return;
      var anchor = gen.closest('.kq-hero') || gen.closest('.kq-make') || gen.parentNode.parentNode;
      el = document.createElement('div'); el.id = 'sfDQ'; el.className = 'dq';
      anchor.parentNode.insertBefore(el, anchor.nextSibling);
    }
    var html = card(); if (el.__h !== html) { el.innerHTML = html; el.__h = html; summary(); }
  }
  function startPlan() {
    var s = [].slice.call(document.querySelectorAll('#sfDQ input[name=dqS]:checked')).map(function (x) { return x.value; });
    var d = (document.querySelector('#sfDQ input[name=dqD]:checked') || {}).value || 'medium';
    var a = (document.getElementById('dqStart') || {}).value, b = (document.getElementById('dqEnd') || {}).value, t = ymd();
    if (!s.length) return toast('Pick at least one subject.');
    if (!a || !b || b < a) return toast('Choose an end date after the start date.');
    if (a < t) a = t;
    var old = load() || {};
    save({ subjects: s, diff: d, start: a, end: b, made: old.made || {}, recent: old.recent || {} });
    open = false; render();
    toast('Daily quiz is on: ' + s.length + ' subject' + (s.length > 1 ? 's' : '') + ', ' + nice(a) + ' – ' + nice(b) + '. Each quiz uses 2 AI credits.');
  }
  function toast(m) { try { window.sfNotify ? sfNotify(m) : alert(m); } catch (e) {} }
  function play(subj) {
    var p = load(); if (!p) return; var today = ymd(), key = today + '|' + subj;
    var Q = window.StudyFlowQuiz; if (!Q || !Q.ai || !Q.choose) return toast('Quiz Studio is still loading. Try again in a moment.');
    var id = (p.made || {})[key];
    if (id) { var q = null; try { q = (window.customQuizzes || []).filter(function (x) { return x.id === id; })[0]; } catch (e) {} if (q) return Q.choose(Object.assign({ mine: true }, q)); }
    if (navigator.onLine === false) return toast('You’re offline. Connect to the internet for today’s quiz.');
    var recent = ((p.recent || {})[subj] || []).slice(-12);
    var topic = subj + ' daily practice for ' + level() + ': choose ONE syllabus topic for today' + (recent.length ? ' that is NOT one of: ' + recent.join('; ') : '') + ', and make every question about it. Put the topic name first in each explanation.';
    busy = subj; render();
    Q.ai(topic, 10, subj, p.diff).then(function (quiz) {
      busy = '';
      var tp = ''; try { tp = String((quiz.questions[0] || {}).explain || '').split(/[:.–-]/)[0].trim().slice(0, 40); } catch (e) {}
      quiz.title = '📅 ' + subj + ' · ' + nice(today) + (tp ? ' · ' + tp : '');
      quiz.topic = tp || subj; quiz.emoji = '📅'; quiz.color = '#1546d2';
      var saved = null;
      try { saved = { id: 'dq-' + Date.now().toString(36), title: quiz.title, questions: quiz.questions.map(function (x) { return { id: Math.random().toString(36).slice(2, 9), text: x.text, options: x.options.slice(), correct: x.correct, time: x.time || 20, explain: x.explain || '' }; }) }; customQuizzes.unshift(saved); saveCustomQuizzes(); } catch (e) { saved = null; }
      var p2 = load() || p; p2.made = p2.made || {}; p2.recent = p2.recent || {};
      // keep only the last 60 days of "made" records
      Object.keys(p2.made).forEach(function (k) { if (k.slice(0, 10) < addDays(today, -60)) delete p2.made[k]; });
      if (saved) p2.made[key] = saved.id;
      if (tp) { p2.recent[subj] = (p2.recent[subj] || []).concat(tp).slice(-20); }
      save(p2); render();
      try { window.sfTrack && sfTrack('daily_quiz'); } catch (e) {}
      Q.choose(saved ? Object.assign({ mine: true }, quiz, { id: saved.id }) : quiz);
    }).catch(function (e) { busy = ''; render(); if (!(e && e.limit)) toast((e && e.message) || 'Could not make today’s quiz. Try again.'); });
  }
  function days(a, b) { return Math.round((new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')) / 864e5) + 1; }
  function summary() {
    var el = document.getElementById('dqSum'); if (!el) return;
    var a = (document.getElementById('dqStart') || {}).value, b = (document.getElementById('dqEnd') || {}).value;
    var n = document.querySelectorAll('#sfDQ input[name=dqS]:checked').length;
    if (!a || !b || b < a) { el.textContent = 'Choose an end date after the start date.'; return; }
    var d = days(a, b);
    el.innerHTML = '📅 <b>' + nice(a) + ' → ' + nice(b) + '</b> · ' + d + ' day' + (d > 1 ? 's' : '') + ' · ' + n + ' subject' + (n === 1 ? '' : 's') + '<br><small>Up to ' + (d * n * 2) + ' AI credits if you play every quiz.</small>';
    document.querySelectorAll('#sfDQ input[name=dqL]').forEach(function (r) { r.checked = days(a, b) === +r.value; });
  }
  document.addEventListener('change', function (e) {
    if (!e.target.closest || !e.target.closest('#sfDQ')) return;
    if (e.target.name === 'dqL') { var a = document.getElementById('dqStart'), b = document.getElementById('dqEnd'); if (a && b) { if (!a.value || a.value < ymd()) a.value = ymd(); b.value = addDays(a.value, +e.target.value - 1); } }
    if (e.target.id === 'dqStart') { var b2 = document.getElementById('dqEnd'); if (b2 && b2.value < e.target.value) b2.value = addDays(e.target.value, 29); }
    summary();
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#sfDQ [data-dq]'); if (!b) return;
    var a = b.dataset.dq;
    if (a === 'plus') { try { go('premium'); } catch (er) {} }
    else if (a === 'edit' || a === 'new') { open = true; if (a === 'new') save(null); render(); }
    else if (a === 'cancel') { open = false; render(); }
    else if (a === 'start') startPlan();
    else if (a === 'stop') { save(null); open = false; render(); toast('Daily quiz stopped.'); }
    else if (a === 'play') play(b.dataset.s);
  });
  setInterval(render, 1500); document.addEventListener('DOMContentLoaded', render); setTimeout(render, 800);
})();
