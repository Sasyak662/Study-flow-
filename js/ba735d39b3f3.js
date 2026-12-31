/* Reminders that keep students coming back, and tell them when an offer starts or is about to end.
   - Phone app: handed to the phone's alarm system with the timetable reminders, so they arrive even when the app is closed.
     They are worked out again every time the app is open, so today's study nudge is dropped once the student has studied.
   - Browser: sent by the server (/api/push), so they arrive when StudyStarX is closed. The app sends its list again when it changes.
   - Asks once (and again after 3 days if they skipped) to turn notifications on. */
(function(){
  if (window.sfExtraNotifs) return;
  function D(){ try { return data; } catch (e) { return window.data || null; } }
  function L(k, v){ try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function plus(){ try { return !!(window.sfAccount && sfAccount.isPlus && sfAccount.isPlus()); } catch (e) { return false; } }
  function streak(){ try { return +window.sfStreak() || 0; } catch (e) { return 0; } }
  function name(){ try { var n = (D().profile || {}).name || ''; return n ? ' ' + String(n).split(' ')[0] : ''; } catch (e) { return ''; } }
  function dayStart(t){ var x = new Date(t); x.setHours(0, 0, 0, 0); return x.getTime(); }
  function at(dayOffset, h, m){ var x = new Date(dayStart(Date.now())); x.setDate(x.getDate() + dayOffset); x.setHours(h, m || 0, 0, 0); return x.getTime(); }
  function studiedToday(){
    try { var d = D(), t0 = dayStart(Date.now());
      if ((d.events || []).some(function(e){ return e && +e.d >= t0; })) return true;
      if ((d.sessions || []).some(function(s){ return s && (+s.at || +s.d || Date.parse(s.date) || 0) >= t0; })) return true;
    } catch (e) {}
    return false;
  }
  function ymd(t){ var x = new Date(t); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); }
  function goal(){ try { return Math.max(5, +(D().profile || {}).goal || 45); } catch (e) { return 45; } }
  function minsToday(){ try { var td = ymd(Date.now()); return (D().sessions || []).reduce(function(n, s){ return n + (s && s.date === td ? (+s.minutes || 0) : 0); }, 0); } catch (e) { return 0; } }
  function exams(){ try { var t0 = dayStart(Date.now()); return (D().exams || []).map(function(e){ var p = String(e.date || '').split('-'); var t = new Date(+p[0], +p[1] - 1, +p[2]).getTime(); return { s: e.subject || 'your', t: t, days: Math.round((t - t0) / 864e5) }; }).filter(function(e){ return e.days >= 0 && e.days <= 60; }).sort(function(a, b){ return a.t - b.t; }); } catch (e) { return []; } }
  function sale(){ var s = window.sfSale; return s && s.sale && Date.now() < s.sale.endsAt ? s : null; }
  function rs(n){ return '₹' + Math.round(n).toLocaleString('en-IN'); }

  /* ---------- what the daily reminders say ----------
     A different one every day: general lines and quick facts from the student's own subjects take turns, so nothing
     comes back for about a month. The day decides which one, so opening the app again never changes it. */
  /* [title, text, page it opens, kind]. {S} subject, {N} ", name", {G} minutes. Every line opens the thing it talks about. */
  var MORN = [
    ['☀️ Pick one thing. Win the day', 'One quiz before school and you’re already ahead.', 'quizquick'],
    ['🚌 On the way to school?', 'Flip 5 flashcards before you get there.', 'review'],
    ['🎮 New day, new Study Run', 'Answer, collect XP, build your island.', 'studyrun'],
    ['🧠 Your brain is at 100% right now', 'Use it on the chapter you hate most. Start from zero.', 'lost'],
    ['⚔️ The bots are awake', 'Beat 5 of them before breakfast.', 'quiz'],
    ['🎯 Today’s mission: {G} minutes', 'Half after school, half before dinner. Easy.', 'timetable'],
    ['✨ Make a quiz on anything today', 'Football, space, or the chapter you did yesterday.', 'makequiz'],
    ['🥇 Get ahead while they sleep', 'Ten quiet minutes now, free time tonight.', 'quizquick'],
    ['🔓 Something is waiting to unlock', 'Your next StudyQuest building needs a few right answers.', 'quest'],
    ['🗂️ Turn yesterday’s class into cards', 'Pick the chapter. The cards make themselves.', 'makecards'],
    ['🧩 Got one wrong last time?', 'Fix it now and it’s yours forever.', 'mistakes'],
    ['🚀 5 minutes. That’s the whole plan', 'Tap, answer five, done.', 'quizquick']
  ];
  var NOON = [
    ['🔕 Phone keeps calling you?', 'Focus Lock closes the noisy apps. Try 25 minutes.', 'focuslock', 'focus'],
    ['🎒 Home from school? Quick win first', 'One Study Run, then relax. You earned it.', 'studyrun', 'game'],
    ['🧊 Freeze the distractions', 'Pick a time, start Focus Lock, watch your focus grow.', 'focuslock', 'focus'],
    ['💎 Professor Owl has new quests', 'They change every day. Claim yours for diamonds.', 'quest', 'game'],
    ['📸 Did a question in class today?', 'Take a photo. See the marks you’d lose.', 'mark', 'learn'],
    ['🏆 Someone is climbing the league', 'One quiz could put you back in front.', 'league', 'game'],
    ['🔒 45 minutes of real focus', 'No reels, no pings. Your future self says thanks.', 'focuslock', 'focus'],
    ['🏠 Rent day on your island', 'Study today and collect it from your buildings.', 'quest', 'game'],
    ['🧭 Lost in a chapter?', 'Start it from zero. No one will know.', 'lost', 'learn'],
    ['⏱️ Can you focus longer than yesterday?', 'Set your own time and beat it.', 'focuslock', 'focus']
  ];
  var EVE = [
    ['🎮 This isn’t homework', 'It’s a Study Run. Answer, earn, build your island.', 'studyrun', 'game'],
    ['🗂️ Make flashcards in 10 seconds', 'Pick a chapter, tap Create, start flipping.', 'makecards', 'learn'],
    ['🤖 5 bots think they’re smarter', 'Go show them.', 'quiz', 'game'],
    ['✨ Make a quiz on anything', 'Your chapter, your team, your favourite film.', 'makequiz', 'learn'],
    ['🔥 60 seconds. 5 questions', 'Bet you can’t get all five.', 'quizquick', 'learn'],
    ['🏗️ Your island misses you', 'A few answers and the next building is yours.', 'quest', 'game'],
    ['✍️ Two marks are hiding in your answer', 'Take a photo and find them.', 'mark', 'learn'],
    ['🔒 Last push of the day', '25 minutes with Focus Lock on. Then you’re free.', 'focuslock', 'focus'],
    ['🏆 The league resets soon', 'Climb one more place before it does.', 'league', 'game'],
    ['😮‍💨 Tired? Do the easy one', 'One deck of cards from your sofa.', 'review', 'learn'],
    ['🧭 That chapter you keep skipping', 'It’s easier than you think. Start from zero.', 'lost', 'learn'],
    ['🆚 You vs yesterday’s you', 'Beat your last score. Just once.', 'quizquick', 'game'],
    ['🎯 One mistake, gone forever', 'Fix one you got wrong before.', 'mistakes', 'learn'],
    ['🪙 Rent is waiting on your island', 'Study a little, then collect it.', 'quest', 'game'],
    ['📈 You’re better than last week', 'Go and see which topics got stronger.', 'progress', 'learn'],
    ['🗺️ A new area is close', 'Finish this one and unlock the next world.', 'quest', 'game'],
    ['📷 Got notes from class?', 'Take a photo of the chapter list and quiz yourself on it.', 'makequiz', 'learn'],
    ['🌙 Win before bed', 'One quiz now. Tomorrow starts easier.', 'quizquick', 'learn']
  ];
  /* {D} = days in the streak. {T} = the next number worth celebrating */
  var KEEP = [
    ['🔥 {D} days. Don’t drop it now{N}', 'One quiz keeps the fire going.', 'quizquick'],
    ['⏳ Your streak ends at midnight', 'Five questions save it. Go.', 'quizquick'],
    ['🚨 Streak in danger', 'Three minutes. That’s all it needs.', 'studyrun'],
    ['🔥 {D} days in. Who stops now?', 'Flip a few cards and make it {E}.', 'review'],
    ['👀 Forgetting something{N}?', 'Your {D}-day streak is looking at you.', 'quizquick'],
    ['🏅 {L} to go until {T} days', 'Keep it alive tonight.', 'studyrun'],
    ['🧯 Quick, save the flame', 'One tiny quiz and it’s safe.', 'quizquick'],
    ['💪 {D} days strong{N}', 'Don’t let tonight be the night it ends.', 'review'],
    ['🌙 Save your streak, then sleep', 'Five questions. Good night.', 'quizquick']
  ];
  var FRESH = [
    ['🔥 Light your first flame', 'Do one quiz today and your streak begins.', 'quizquick'],
    ['🌱 Day 1 is the hardest', 'Five questions and it’s done.', 'quizquick'],
    ['🔥 New streak? Start it now', 'It only takes one quiz.', 'studyrun']
  ];
  /* before an exam: {S} subject, {X} days left, {C} a chapter that is not done yet */
  var EXAM = [
    ['🗂️ {S} in {X} days: make flashcards', 'Pick {C} and tap Create. Best thing you can do tonight.', 'makecards'],
    ['📝 {S} in {X} days. Test yourself', 'Make a quiz on {C} and see what sticks.', 'makequiz'],
    ['🔒 {S} in {X} days. Lock in', 'One Focus Lock session on {C}.', 'focuslock'],
    ['🗺️ {S} in {X} days', 'See today’s step in your exam plan.', 'timetable'],
    ['✍️ {S} in {X} days: write one answer', 'Get it marked and find the missing marks.', 'mark']
  ];
  /* quick facts by subject: [words in the subject's name, facts] */
  var FACTS = [
    [/physic|science/i, ['Which force pulls everything towards the Earth? Gravity.', 'What is the unit of electric current? The ampere.', 'Does sound travel faster in steel or in air? Steel.', 'What do you get from mass × acceleration? Force.', 'Which colour of visible light has the longest wavelength? Red.', 'Can sound travel through empty space? No, it needs a material.']],
    [/chemi|science/i, ['What is the pH of pure water at 25 °C? 7.', 'Which gas makes up most of the air? Nitrogen.', 'What is the chemical symbol for sodium? Na.', 'Which particle has a negative charge? The electron.', 'What do an acid and a base make? Salt and water.', 'Is rusting a physical or a chemical change? Chemical.']],
    [/bio|science/i, ['Which blood vessels carry blood back to the heart? Veins.', 'Where in the cell is DNA mostly kept? In the nucleus.', 'Which cells carry oxygen in your blood? Red blood cells.', 'What is the largest organ of the body? The skin.', 'Which part of the plant takes in water? The roots.', 'How many chromosomes does a normal human body cell have? 46.']],
    [/math/i, ['What do the angles of a triangle add up to? 180°.', 'What is the only even prime number? 2.', 'What is any number (except 0) to the power of 0? 1.', 'What is 15% of 200? 30.', 'What is the square root of 144? 12.', 'What is the formula for the area of a circle? πr².']],
    [/business|commerce|enterprise/i, ['What is revenue minus total costs? Profit.', 'What is it called when revenue equals total costs? Break-even.', 'What are the 4 Ps of marketing? Product, price, place, promotion.', 'Who owns a sole trader business? One person.', 'What do we call money coming in and going out? Cash flow.', 'What does a SWOT look at? Strengths, weaknesses, opportunities, threats.']],
    [/econom/i, ['What happens to demand when price rises? It usually falls.', 'What is the next best choice you give up? Opportunity cost.', 'What is a general rise in prices called? Inflation.', 'What does GDP stand for? Gross domestic product.', 'What are the four factors of production? Land, labour, capital, enterprise.', 'What is a market with one seller called? A monopoly.']],
    [/account/i, ['Assets = ? Capital + liabilities.', 'Is a bank loan an asset or a liability? A liability.', 'Which statement shows profit for the year? The income statement.', 'What is the fall in value of an asset called? Depreciation.', 'Double entry: every debit needs a matching what? Credit.', 'Is money owed to you by customers an asset? Yes, trade receivables.']],
    [/geograph|environment/i, ['Which gas do trees take in from the air? Carbon dioxide.', 'What is the longest line of latitude? The Equator.', 'What are melted rocks above the ground called? Lava.', 'Which layer of gas blocks most harmful UV rays? The ozone layer.', 'What is the largest ocean? The Pacific.', 'Name a renewable energy source. Wind, solar or water.']],
    [/histor|social|civics/i, ['In which year did World War 2 end? 1945.', 'In which year did World War 1 begin? 1914.', 'When did the Berlin Wall fall? 1989.', 'Which treaty with Germany followed World War 1? Versailles.', 'When was the United Nations founded? 1945.', 'In which country did the Industrial Revolution begin? Britain.']],
    [/comput|ict|information|coding/i, ['How many bits are in a byte? 8.', 'What does CPU stand for? Central processing unit.', 'Does RAM keep data when the power is off? No.', 'What is 5 in binary? 101.', 'What does a loop do? It repeats steps.', 'What does LAN stand for? Local area network.']],
    [/english|literature/i, ['“As brave as a lion” is a what? A simile.', 'What does an adverb often describe? A verb.', 'What is the opposite of “scarce”? Plentiful.', 'What do we call the main character? The protagonist.', '“The wind whispered” is a what? Personification.', 'Its or it’s: which one means “it is”? It’s.']]
  ];
  var ANY = ['Which planet is the largest? Jupiter.', 'How many continents are there? Seven.', 'What is the capital of Australia? Canberra.', 'How many degrees are in a full turn? 360.', 'What is H₂O? Water.', 'Which is the fastest land animal? The cheetah.'];
  function subs(){ try { var p = D().profile || {}; return (p.subjects || []).map(function(x){ return String(x && x.name || x || ''); }).filter(Boolean); } catch (e) { return []; } }
  function dayNo(t){ var x = new Date(t); return Math.round(Date.UTC(x.getFullYear(), x.getMonth(), x.getDate()) / 864e5); }
  /* general lines and facts take turns; facts go round the student's subjects */
  function mornings(){
    var S = subs(), sets = [], used = {}, facts = [], out = [];
    S.forEach(function(n){ FACTS.forEach(function(f, i){ if (!used[i] && f[0].test(n)) { used[i] = 1; sets.push([/science/i.test(n) ? 'Science' : n, f[1]]); } }); });
    if (!sets.length) sets.push(['quick', ANY]);
    for (var i = 0; i < 6; i++) sets.forEach(function(x){ facts.push(['💬 10-second ' + x[0] + ' question', x[1][i], 'quizquick']); });
    if (facts.length > 30) facts.length = 30;
    for (var k = 0; k < Math.max(MORN.length, facts.length); k++) { if (MORN[k]) out.push(MORN[k]); if (facts[k]) out.push(facts[k]); }
    return out;
  }
  function dueBy(t){ try { return (D().flashcards || []).filter(function(c){ var x = c && c.due; x = typeof x === 'string' ? Date.parse(x) : +x; return x && x <= t; }).length; } catch (e) { return 0; } }

  /* ---------- one planner for every reminder (laptop and phone) ----------
     Each day gets at most as many nudges as the student chose (2 unless they change it, 3 at most), at least 2½ hours apart, and never
     more than one about the same thing. Their own planned sessions and tasks are extra, but ones close together are joined. */
  function many(){ var n = parseInt(L('sf-rem-n'), 10); return n >= 0 && n <= 3 ? n : 2; }
  /* kinds the student switched off, and a pause until a date */
  function offKinds(){ try { var o = JSON.parse(L('sf-rem-off') || '[]'); return Array.isArray(o) ? o : []; } catch (e) { return []; } }
  function pausedTo(){ return +L('sf-rem-pause') || 0; }
  function key(t){ return ymd(t); }
  function nudges(){
    var fl = native() ? function(){ return true; } : function(l){ return l[2] !== 'focuslock'; }, NN = NOON.filter(fl), EE = EVE.filter(fl), XX = EXAM.filter(fl); /* Focus Lock is only in the phone app */
    var out = [], st = streak(), nm = name(), G = goal(), mt = minsToday(), done = studiedToday(), M = mornings(), X = exams().filter(function(e){ return e.days > 0; })[0];
    function put(id, tm, p, l, v, kind){ var f = function(s){ return String(s).replace(/\{(\w)\}/g, function(m, k){ return v && v[k] != null ? v[k] : k === 'G' ? G : k === 'N' ? (nm ? ',' + nm : '') : ''; }); }; out.push({ id: id, at: tm, p: p, title: f(l[0]), body: f(l[1]), go: l[2] || '', k: kind || l[3] || 'learn' }); }
    for (var g = 0; g < 7; g++) {
      var noon = at(g, 12), dg = new Date(noon).getDate(), N = dayNo(noon), pl = planned(ymd(noon)), m = M[N % M.length];
      put('gm' + dg, at(g, 7, 30), N % 2 ? 2 : 2.6, pl ? [m[0], 'Today: ' + pl, 'timetable'] : m);
      if (!(g === 0 && mt >= G)) put('gn' + dg, at(g, 15, 45), N % 2 ? 2.6 : 2, NN[N % NN.length]);
      if (g === 0 && mt >= G) continue;
      var part = g === 0 && mt > 0, days = st + g, alive = st > 0 && !(g === 0 && done), left = X ? X.days - g : 0, due;
      if (part) put('ge' + dg, at(g, 18, 30), 3, [['⏱️ {L} minutes left. Finish it', '🏁 So close: {L} minutes to go', '⏱️ You started. Now win it'][N % 3], 'You’ve done {D} of {G} minutes today.', 'focuslock'], { L: G - mt, D: mt, G: G }, 'focus');
      else if (alive && N % 3 === 0) { var T = [3, 7, 14, 21, 30, 50, 75, 100, 150, 200, 365].filter(function(z){ return z > days; })[0] || days + 1; put('ge' + dg, at(g, 18, 30), 3.2, g === 0 || st > 1 ? KEEP[(N / 3) % KEEP.length] : KEEP[6], { D: g === 0 ? st : days, E: (g === 0 ? st : days) + 1, L: (T - (g === 0 ? st : days)) + (T - (g === 0 ? st : days) === 1 ? ' day' : ' days'), T: T, N: nm ? ',' + nm : '' }, 'streak'); }
      else if (left > 1 && left <= 21 && N % 3 === 1) put('ge' + dg, at(g, 18, 30), 3.1, XX[Math.floor(N / 3) % XX.length], { S: X.s, X: left, C: chapterOf(X.s, g) }, 'exam');
      else if (!st && N % 4 === 0) put('ge' + dg, at(g, 18, 30), 3, FRESH[(N / 4) % FRESH.length], null, 'streak');
      else { due = dueBy(at(g, 18, 30)); if (due > 4 && N % 5 === 2) put('ge' + dg, at(g, 18, 30), 3, ['🗂️ ' + due + ' cards are about to be forgotten', 'Two minutes now and they stay in your head.', 'review'], null, 'learn'); else put('ge' + dg, at(g, 18, 30), 3, EE[N % EE.length]); }
    }
    exams().slice(0, 4).forEach(function(e, i){
      [14, 7, 3, 1, 0].forEach(function(b){
        var dd = e.days - b; if (dd < 0) return;
        out.push({ id: 'ex' + i + 'b' + b, at: at(dd, b === 0 ? 7 : 17, b === 0 ? 0 : 45), p: b <= 3 ? 6 : 4,
          title: b === 0 ? '🍀 ' + e.s + ' today. You’ve got this!' : b === 1 ? '🚨 ' + e.s + ' is TOMORROW' : b === 3 ? '⏳ 3 days until ' + e.s : b === 7 ? '📅 One week until ' + e.s : '📅 ' + e.s + ' in 2 weeks',
          body: b === 0 ? 'A 5-minute warm-up quiz before you go?' : b === 1 ? 'Rescue mode shows what to do in the hours left.' : b === 3 ? 'Make flashcards for the chapters you’re not sure about.' : b === 7 ? 'Create flashcards now. They really help before an exam.' : 'Make your day-by-day plan. One chapter a day is enough.', go: b === 0 ? 'quizquick' : b === 1 || b === 14 ? 'timetable' : 'makecards', k: 'exam' });
      });
    });
    [9, 16, 30].forEach(function(d, i){ out.push({ id: 'cd' + d, at: at(d, 17, 15), p: 1, title: ['🏝️ Your island is very quiet', '👋 Miss us? One quiz, five questions', '🔥 Ready to start a new streak?'][i], body: ['Everything you built is still there. Come back and add to it.', 'That’s all it takes to get going again.', 'Your cards, quizzes and island are right where you left them.'][i], go: ['quest', 'quizquick', 'quizquick'][i], k: 'game' }); });
    if (!plus()) offers(dayStart(Date.now())).forEach(function(n){ n.p = /l$/.test(n.id) ? 5 : 3.5; n.k = 'offer'; out.push(n); });
    var off = offKinds(), ps = pausedTo();
    return out.filter(function(n){ return off.indexOf(n.k) < 0 && n.at > ps; });
  }
  /* a chapter that is not ticked off yet */
  function chapterOf(s, g){ try { var c = (D().exCh || {})[s], l = (c && c.list || []).filter(function(x){ return !(c.done || {})[x]; }); return l.length ? l[g % l.length] : 'your weakest chapter'; } catch (e) { return 'your weakest chapter'; } }
  function planned(day){
    try { var l = (D().timetable.plan || []).filter(function(x){ return x && x.date === day && x.start && !x.done && x.kind !== 'break'; }).sort(function(a, b){ return a.start < b.start ? -1 : 1; });
      return l.length ? l.slice(0, 3).map(function(x){ return x.start + ' ' + x.title; }).join(', ') + (l.length > 3 ? ' and ' + (l.length - 3) + ' more' : '') + '.' : ''; } catch (e) { return ''; }
  }
  function timed(){ /* planned sessions and tasks; anything within an hour of the first one is told together */
    var l = sessions().concat(tasks()).sort(function(a, b){ return a.at - b.at; }), out = [], n = {};
    l.forEach(function(x){
      var last = out[out.length - 1];
      if (last && x.at - last.at < 36e5) { last.more = (last.more || 0) + 1; return; }
      var k = key(x.at); n[k] = (n[k] || 0) + 1; if (n[k] <= 4) out.push(x);
    });
    out.forEach(function(x){ if (x.more) x.body += ' Then ' + x.more + ' more.'; });
    return out;
  }
  function tasks(){
    try { return (D().tasks || []).filter(function(x){ return x && x.reminder && !x.done && x.date && x.time; }).map(function(x){ return { id: 'tk' + String(x.id).slice(0, 30), at: new Date(x.date + 'T' + x.time).getTime(), title: '⏰ ' + x.title, body: (x.subject ? x.subject + '. ' : '') + 'It is on your list for now.', go: 'planner' }; }).filter(function(x){ return x.at > dayStart(Date.now()); }); } catch (e) { return []; }
  }
  window.sfExtraNotifs = function(from){
    var now = from || Date.now(), max = many(), T = timed(), days = {}, out = [];
    /* the whole day is planned at once, so opening the app again never adds more to a day */
    nudges().sort(function(a, b){ return b.p - a.p || a.at - b.at; }).forEach(function(n){
      var k = key(n.at), d = days[k] = days[k] || [];
      if (d.length >= max || d.some(function(o){ return Math.abs(o.at - n.at) < 2.5 * 36e5; }) || T.some(function(o){ return Math.abs(o.at - n.at) < 45 * 6e4; })) return;
      d.push(n); out.push(n);
    });
    if (now < pausedTo()) T = T.filter(function(n){ return n.at > pausedTo(); });
    out = out.concat(offKinds().indexOf('plan') < 0 ? T : []);
    if (testAt > now) out.push({ id: 'tst' + testAt, at: testAt, title: '🔔 Reminders work!', body: 'This arrived while StudyStarX was closed. You’re all set.' });
    return out.filter(function(n){ return n.at > now; }).map(function(n){ return { id: n.id, at: n.at, title: n.title, body: n.body, go: n.go || (/^of/.test(n.id) ? 'premium' : 'dashboard') }; }).sort(function(a, b){ return a.at - b.at; });
  };
  var testAt = 0, mine = null;
  function when(t){ var x = new Date(t), h = x.getHours(), m = x.getMinutes(); return x.getDate() + ' ' + ['January','February','March','April','May','June','July','August','September','October','November','December'][x.getMonth()] + ', ' + (h % 12 || 12) + ':' + String(m).padStart(2, '0') + (h < 12 ? ' am' : ' pm'); }
  /* never at night: anything between 9:30 pm and 8 am moves back to 8:30 pm the evening before */
  function polite(t){ var x = new Date(t), h = x.getHours() + x.getMinutes() / 60; if (h >= 8 && h <= 21.5) return t; if (h < 8) x.setDate(x.getDate() - 1); x.setHours(20, 30, 0, 0); return x.getTime(); }
  function offers(now){
    var out = [], I = mine && signed() ? mine : window.sfSale, seen = {};
    if (!I) return out;
    var P = I.prices, G = I.regular, S = I.sale && now < I.sale.endsAt ? I.sale : null, w = mine && signed() && mine.offer && mine.offer.active ? mine.offer : null, f = mine && signed() && mine.focus && mine.focus.active ? mine.focus : null, c = I.coming;
    function add(id, t, title, body, end){ if (t > now && (!end || t < end)) out.push({ id: 'of' + id, at: t, title: title, body: body, go: 'premium' }); }
    function all(p){ return 'Monthly ' + rs(p.monthly) + ', 3 months ' + rs(p.quarterly) + ', yearly ' + rs(p.annual) + '.'; }
    function ending(id, icon, name, p, end, after){
      var d = polite(end - 24 * 36e5), l = polite(end - 3 * 36e5), was = 'Then it goes back up to ' + rs(after) + '.';
      if (after <= p.monthly) return;
      if (l - d > 6 * 36e5) add(id + 'd', d, icon + ' ' + name + ' ends soon', 'Plus is ' + rs(p.monthly) + ' a month until ' + when(end) + '. ' + was, end);
      add(id + 'l', l, '⏰ Last hours: Plus for ' + rs(p.monthly) + ' a month', name + ' ends ' + when(end) + '. ' + all(p) + ' ' + was, end);
    }
    if (S && S.auto) ending('e', S.icon, S.name, P, S.endsAt, S.after.monthly);
    else if (S && !w) { /* won in the game */
      var e = S.endsAt, l = polite(e - 3 * 36e5), d = new Date(e); d.setHours(10, 0, 0, 0);
      add('xd', d.getTime(), S.icon + ' Last day: Plus from ' + rs(S.best.monthly) + ' a month', 'Play Find the Star to get your ' + S.name + ' price. It ends ' + when(e) + ', then Plus is ' + rs(S.after.monthly) + '.', e);
      add('xl', l, '⏰ Last hours of the ' + S.name, 'Play Find the Star for Plus from ' + rs(S.best.monthly) + ' a month. After ' + when(e) + ' it is ' + rs(S.after.monthly) + '.', e);
    }
    if (w && !(S && S.auto && S.best.monthly <= I.tiers[w.pct].monthly)) ending('w', S ? S.icon : '⭐', S ? 'Your ' + S.name : 'Your welcome offer', I.tiers[w.pct], w.endsAt, S && !S.auto ? S.after.monthly : S ? P.monthly : G.monthly);
    if (f) add('f', polite(f.endsAt - 3 * 36e5), '⏰ Your ' + rs(f.price) + ' month ends soon', 'Your Focus Lock reward: one month of Plus for ' + rs(f.price) + ' instead of ' + rs(f.regular) + '. It ends ' + when(f.endsAt) + '.', f.endsAt);
    if (c && c.startsAt > now) {
      var a = new Date(c.startsAt); a.setHours(10, 0, 0, 0);
      add('s', a.getTime(), c.icon + ' ' + c.name + ' is on: Plus ' + rs(c.prices.monthly) + ' a month', 'Normally ' + rs(c.regular.monthly) + '. ' + all(c.prices) + ' Ends ' + when(c.endsAt) + '.', c.endsAt);
      ending('c', c.icon, c.name, c.prices, c.endsAt, c.regular.monthly);
    }
    return out;
  }
  function signed(){ try { return !!(window.sfAccount && sfAccount.signedIn() && L('sf-session')); } catch (e) { return false; } }
  /* planned study sessions from the Smart Timetable, when their reminders are on */
  function sessions(){
    try {
      var tt = D().timetable, r = tt && tt.set && tt.set.remind; if (!r || !r.on) return [];
      var now = Date.now();
      return (tt.plan || []).filter(function(x){ return x && x.date && x.start && !x.done && x.kind !== 'break'; }).map(function(x){
        var d = String(x.date).split('-'), h = String(x.start).split(':');
        return { id: 'tt' + String(x.id).slice(0, 30), at: new Date(+d[0], d[1] - 1, +d[2], +h[0], +h[1]).getTime() - (+r.lead || 0) * 6e4, title: '⏰ Time for: ' + x.title, body: (x.subject ? x.subject + ' · ' : '') + x.start + '–' + x.end, go: 'timetable' };
      }).filter(function(x){ return x.at > dayStart(now); }).sort(function(a, b){ return a.at - b.at; }).slice(0, 40);
    } catch (e) { return []; }
  }

  /* ---------- browser: show them while the app is open ---------- */
  function native(){ return !!(window.SFNative && typeof SFNative.scheduleReminders === 'function'); }
  function webShow(n){
    try {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;
      var opt = { body: n.body, icon: '/icon-192.png', badge: '/icon-192.png', tag: n.id, data: { go: n.go || '' } };
      if (navigator.serviceWorker && navigator.serviceWorker.ready) navigator.serviceWorker.ready.then(function(r){ r.showNotification(n.title, opt); }).catch(function(){ new Notification(n.title, opt); });
      else new Notification(n.title, opt);
    } catch (e) {}
  }
  var fired = {}; try { fired = JSON.parse(L('sf-nudge-fired') || '{}'); } catch (e) {}
  function post(b){ return fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b) }).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ if (!r.ok) throw j; return j; }); }); }
  function canPush(){ return !native() && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
  function b64(k){ var p = k.replace(/-/g, '+').replace(/_/g, '/'), t = atob(p + '==='.slice((p.length + 3) % 4)); return Uint8Array.from(t, function(c){ return c.charCodeAt(0); }); }
  var sub = null, subBusy = null, sent = '', sentAt = 0;
  /* joins this browser to the server's reminders (only after the student allowed notifications) */
  function subscribe(){
    if (!canPush() || Notification.permission !== 'granted') return Promise.resolve(null);
    if (sub) return Promise.resolve(sub);
    if (subBusy) return subBusy;
    return subBusy = navigator.serviceWorker.ready.then(function(reg){
      return post({ action: 'key' }).then(function(k){
        var key = b64(k.key);
        return reg.pushManager.getSubscription().then(function(old){
          var same = old && old.options && old.options.applicationServerKey && String(new Uint8Array(old.options.applicationServerKey)) === String(key);
          if (same) return old;
          return (old ? old.unsubscribe().catch(function(){}) : Promise.resolve()).then(function(){ return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }); });
        });
      });
    }).then(function(x){ sub = x; subBusy = null; return x; }, function(e){ subBusy = null; throw e; });
  }
  /* gives the server the newest list of reminders */
  function sync(force){
    if (!canPush() || Notification.permission !== 'granted' || !D()) return Promise.resolve(false);
    return subscribe().then(function(x){
      if (!x) return false;
      var items = window.sfExtraNotifs().map(function(n){ return { id: n.id, at: n.at, title: n.title, body: n.body, go: n.go }; });
      var key = JSON.stringify(items.map(function(n){ return n.id + n.title + n.body + (/^(xmn|tst)/.test(n.id) ? '' : n.at); }));
      if (!force && (key === sent || Date.now() - sentAt < 60e3)) return true;
      sentAt = Date.now();
      return post({ action: 'save', sub: x.toJSON(), items: items }).then(function(){ sent = key; return true; });
    });
  }
  function tick(){
    if (native()) return;
    var now = Date.now(), due = window.sfExtraNotifs(now - 5 * 60e3).filter(function(n){ return n.at <= now && !fired[n.id + '@' + n.at]; });
    due.forEach(function(n){ fired[n.id + '@' + n.at] = now; });
    if (due.length) {
      var one = due[due.length - 1];
      if (sub && sent) { post({ action: 'run' }).then(function(j){ if (j.busy) webShow(one); }, function(){ webShow(one); }); sentAt = Date.now(); }
      else webShow(one);
    }
    Object.keys(fired).forEach(function(k){ if (now - fired[k] > 8 * 864e5) delete fired[k]; });
    L('sf-nudge-fired', JSON.stringify(fired));
    sync().then(function(ok){ if (ok) joinErr = false; }).catch(function(){ joinErr = true; });
  }
  setInterval(tick, 30e3); setTimeout(tick, 9000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', function(e){ if (e.data && e.data.type === 'sf-go') try { (window.sfOpen || go)(e.data.go); } catch (x) {} });

  /* ---------- ask to turn notifications on ---------- */
  function enabled(){
    try { if (native()) return !SFNative.notifyOn || SFNative.notifyOn(); } catch (e) {}
    return !('Notification' in window) || Notification.permission === 'granted';
  }
  function blocked(){ return !native() && 'Notification' in window && Notification.permission === 'denied'; }
  function perms(){ try { return JSON.parse(SFNative.permState() || '{}'); } catch (e) { return {}; } }
  function batteryBad(){ return native() && perms().battery === false && typeof SFNative.openPerm === 'function'; }
  /* The phone only lets the student say yes to this, so it is one button that opens the exact question. */
  var chain = 0;
  function autoLeft(){ try { return native() && !!SFNative.openAutostart && !L('sf-auto-ok') && /xiaomi|redmi|poco|oppo|realme|oneplus|vivo|iqoo|huawei|honor| (cph|rmx|v2)\d/i.test(navigator.userAgent); } catch (e) { return false; } }
  function needFix(){ return batteryBad() || autoLeft(); }
  function fix(){ try { if (batteryBad()) SFNative.openPerm('battery'); else { L('sf-auto-ok', '1'); SFNative.openAutostart(); } } catch (e) {} }
  /* just turned reminders on: ask the battery question straight away, once */
  setInterval(function(){ if (!chain) return; if (Date.now() - chain > 90e3) { chain = 0; return; } if (document.visibilityState === 'visible' && enabled()) { chain = 0; if (batteryBad()) setTimeout(fix, 500); } }, 700);
  function flReady(){ try { if (!native() || !SFNative.permState) return true; var p = JSON.parse(SFNative.permState() || '{}'); return p.ready !== false && !!(p.usage && p.overlay); } catch (e) { return true; } }
  /* One card that always shows what is really wrong, and stays until it is fixed (✕ hides it until tomorrow):
     off, blocked, allowed but not connected to the server, or a test that did not pop up. */
  var joinErr = false, step = '', mac = /Mac/.test(navigator.platform || '');
  function appWin(){ try { return matchMedia('(display-mode: standalone),(display-mode: window-controls-overlay),(display-mode: minimal-ui)').matches; } catch (e) { return false; } }
  var win = /Win/.test(navigator.platform || ''), ua = navigator.userAgent;
  var BR = /Edg\//.test(ua) ? 'Microsoft Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Google Chrome' : /Safari\//.test(ua) ? 'Safari' : 'your browser';
  /* On a Mac, "blocked" nearly always means the browser is switched off in the Mac's own settings. On other computers it is the website's own switch. */
  function first(){ return mac && BR !== 'Safari' ? 'sys' : 'app'; }
  /* ---------- picture guide: what to click, drawn like the real screen ---------- */
  function guide(kind, still){
    var old = document.getElementById('sfNG'); if (old) old.remove();
    var sys = kind === 'sys', aw = appWin(), o = document.createElement('div'); o.id = 'sfNG'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Turn on reminders');
    var ic = BR === 'Google Chrome' ? '<i class="cr"></i>' : '<i class="gl">🌐</i>', hand = '<svg class="hd" viewBox="0 0 24 24" width="30" height="30" aria-hidden="true"><path d="M8 11V4.5a1.7 1.7 0 0 1 3.4 0V10l5.7 1.1c1.4.3 2.3 1.5 2.1 2.9l-.7 4.6A4 4 0 0 1 14.600 22h-2.300a5 5 0 0 1-4-2l-3.700-5c-.6-.9-.4-2 .4-2.500.8-.5 1.800-.3 2.400.4L8 13.500z" fill="#fff" stroke="#111" stroke-width="1.400" stroke-linejoin="round"/></svg>';
    var row = function(i, n, st, on){ return '<div class="rw' + (on ? ' on' : '') + '">' + i + '<span><b>' + n + '</b><small>' + st + '</small></span><em>›</em>' + (on ? hand : '') + '</div>'; };
    var bar = '<div class="tb"><s></s><s></s><s></s>', sw = '<span class="sw"><u></u></span>', p1, p2, t1, t2, go = '';
    if (sys && mac) {
      go = '<a class="go" href="x-apple.systempreferences:com.apple.Notifications-Settings.extension">Open Mac settings</a><p class="hn">If a box asks, press <b>Open System Settings</b>.</p>';
      t1 = 'Click <b>' + BR + '</b>' + '.<small>If it is there twice, do both.' + (aw ? ' If you see StudyStarX too, do that as well.' : '') + '</small>'; t2 = 'Turn on <b>Allow notifications</b>.';
      p1 = bar + '<b>Notifications</b></div>' + row('<i class="gl">🎮</i>', 'Game Center', 'Badges, Sounds') + row(ic, BR, 'Off', 1) + row('<i class="gl">🏠</i>', 'Home', 'Badges, Sounds');
      p2 = bar + '<b>' + BR + '</b></div><div class="rw sr on"><span><b>Allow notifications</b></span>' + sw + hand + '</div>';
    } else if (sys) {
      go = '<a class="go" href="ms-settings:notifications">Open Windows settings</a><p class="hn">If a box asks, press <b>Open</b>.</p>';
      t1 = 'Turn on <b>Notifications</b> at the top.'; t2 = 'Lower down, turn on <b>' + BR + '</b>' + (aw ? ' and <b>StudyStarX</b>' : '') + '.';
      p1 = bar + '<b>Notifications</b></div><div class="rw sr on"><span><b>Notifications</b><small>From apps and other senders</small></span>' + sw + hand + '</div>';
      p2 = bar + '<b>Notifications</b></div><div class="rw sr on">' + ic + '<span><b>' + BR + '</b></span>' + sw + hand + '</div>';
    } else {
      t1 = aw ? 'Click the <b>3 dots</b> at the top right of this window, then <b>App info</b>.' : 'Click the small icon <b>left of the web address</b>.';
      t2 = 'Turn on <b>Notifications</b>.';
      p1 = aw ? '<div class="tb dk"><s></s><s></s><s></s><b>StudyStarX</b><span class="dt">⋮' + hand + '</span></div><div class="mn"><div class="on">App info</div><div>Copy link</div><div>Zoom</div></div>' : bar + '</div><div class="ad"><span class="tn">⚙' + hand + '</span>' + location.host + '</div>';
      p2 = bar + '<b>' + (aw ? 'App info' : 'This website') + '</b></div><div class="rw sr on"><i class="gl">🔔</i><span><b>Notifications</b></span>' + sw + hand + '</div>';
    }
    o.innerHTML = '<div class="bx"><button type="button" class="cl" data-g="x" aria-label="Close">✕</button><h2>' + (still ? 'One more switch to turn on' : 'Turn on reminders') + '</h2><p class="sb">' + (still ? 'Your ' + (mac ? 'Mac' : 'computer') + ' is ready. Now allow StudyStarX too.' : sys ? 'Your ' + (mac ? 'Mac' : 'computer') + ' is hiding messages from ' + BR + '. Switch them on like this:' : 'StudyStarX is switched off here. Switch it on like this:') + '</p>' + go +
      '<div class="ps"><figure><div class="sc">' + p1 + '</div><figcaption><i>1</i><span>' + t1 + '</span></figcaption></figure><figure><div class="sc">' + p2 + '</div><figcaption><i>2</i><span>' + t2 + '</span></figcaption></figure></div>' +
      '<div class="ft"><button type="button" class="go" data-g="ok">I did it, test it now</button><button type="button" class="lk" data-g="alt">Mine looks different</button></div></div>';
    document.body.appendChild(o);
    function end(){ removeEventListener('focus', back); removeEventListener('keydown', esc); o.remove(); }
    function check(quiet){
      if (Notification.permission === 'granted') { end(); return test2(); }
      if (quiet) return;
      if (Notification.permission === 'default') { end(); return act('on'); }
      L('sf-ng', kind + '|' + Date.now()); location.reload(); /* the new setting is read when the app opens */
    }
    function back(){ setTimeout(function(){ if (document.body.contains(o)) check(true); }, 600); }
    function esc(e){ if (e.key === 'Escape') end(); }
    addEventListener('focus', back); addEventListener('keydown', esc);
    o.addEventListener('click', function(e){ var g = e.target === o ? 'x' : (e.target.closest('[data-g]') || { dataset: {} }).dataset.g; if (g === 'x') end(); if (g === 'ok') check(); if (g === 'alt') { end(); guide(sys ? 'app' : 'sys'); } });
    (o.querySelector('.go') || o).focus();
  }
  /* after "test it now" the app opens again: test at once, or show the other switch */
  setTimeout(function(){
    var g = String(L('sf-ng') || '').split('|'); if (!g[1]) return; try { localStorage.removeItem('sf-ng'); } catch (e) {}
    if (Date.now() - g[1] > 120e3 || native()) return;
    if (enabled()) test2(); else guide(g[0] === 'sys' ? 'app' : 'sys', g[0] === 'sys');
  }, 5000);
  function stateNow(){
    if (native()) return !enabled() ? 'noff' : batteryBad() ? 'nbat' : !flReady() ? 'nlock' : '';
    if (step) return step;
    if (blocked()) return 'blocked';
    if (!('Notification' in window)) return '';
    if (Notification.permission !== 'granted') return 'off';
    return joinErr && canPush() ? 'join' : '';
  }
  function view(k){
    var s = sale(), of = s && !plus() ? ', plus when an offer is about to end' : '';
    if (k === 'off') return ['🔔', 'Reminders are off', 'Turn them on, then press Allow. You get your daily goal, streak and exam reminders' + of + '.', [['on', 'Turn on']]];
    if (k === 'blocked') return ['🔔', 'Want study reminders?', 'Your ' + (mac ? 'Mac' : 'computer') + ' has them switched off. It takes 2 clicks to turn them on.', [['guide', 'Show me how']]];
    if (k === 'join') return ['⚠️', 'Reminders are not connected yet', 'They are allowed, but this ' + (mac ? 'Mac' : 'computer') + ' could not join. Check your internet and try again.', [['on', 'Try again']]];
    if (k === 'busy') return ['⏳', 'Sending a test…', 'It pops up at the ' + (mac ? 'top right' : 'corner') + ' of your screen.', []];
    if (k === 'check') return ['👀', 'Did a test reminder just pop up?', 'Look at the ' + (mac ? 'top right' : 'corner') + ' of your screen.', [['yes', 'Yes'], ['no', 'No']]];
    if (k === 'done') return ['✅', 'Reminders are on', 'They arrive even when StudyStarX is closed.', []];
    return null;
  }
  function hush(days){ L('sf-nudge-ask2', String(Date.now() + days * 864e5)); }
  function shut(e){ e = e || document.getElementById('sfNudgeAsk'); if (!e) return; e.classList.remove('on'); setTimeout(function(){ e.remove(); }, 400); }
  function test2(){
    step = 'busy'; paint();
    return subscribe().then(function(x){ if (!x) throw 0; return post({ action: 'test', sub: x.toJSON() }); }).then(function(){ joinErr = false; step = 'busy'; setTimeout(function(){ step = 'check'; paint(); }, 2500); return sync(true); }).catch(function(j){ if (j && j.gone) sub = null; step = ''; joinErr = true; paint(); });
  }
  function act(a){
    if (native()) {
      try { if (a === 'n') { chain = Date.now(); SFNative.askNotify(); } if (a === 'b') SFNative.openPerm('battery'); if (a === 't') test(); } catch (x) {}
      if (a === 'f') { hush(1); shut(); try { go('focuslock'); } catch (x) {} }
      if (a === 't') { hush(30); shut(); try { toast('Close StudyStarX now. A test reminder comes in 1 minute.'); } catch (x) {} }
      return;
    }
    if (a === 'on') { if (Notification.permission === 'granted') return test2(); return Notification.requestPermission().then(function(r){ if (r === 'granted') return test2(); step = ''; paint(); }); }
    if (a === 'test') return test2();
    if (a === 'no') { step = ''; shut(); return guide(mac || win ? 'sys' : 'app'); }
    if (a === 'guide') { shut(); hush(1); return guide(first()); }
    if (a === 'yes') { step = 'done'; paint(); setTimeout(function(){ step = ''; hush(0); shut(); }, 2200); }
  }
  function paint(){
    var e = document.getElementById('sfNudgeAsk'), k = stateNow(), h;
    if (!k) { if (e && !e.dataset.keep) shut(e); return; }
    if (k.charAt(0) === 'n') {
      var row = function(ok, i, t, d, a, l){ return '<div class="row' + (ok ? ' ok' : '') + '"><span class="i">' + i + '</span><div class="t"><b>' + t + '</b><span>' + d + '</span></div>' + (ok ? '<em>✓ On</em>' : '<button type="button" class="y" data-a="' + a + '">' + l + '</button>') + '</div>'; };
      var on = enabled(), bat = !batteryBad(), s = sale();
      h = '<div class="hd"><b>Set up StudyStarX on this phone</b><button type="button" class="n" data-a="x" aria-label="Not now">✕</button></div>' +
        row(on, '🔔', 'Reminders', 'Your daily goal, streak and exams' + (s && !plus() ? ', plus offers' : '') + '.', 'n', 'Turn on') +
        row(bat, '🔋', 'Arrive on time', 'Your battery saver stops reminders. Let StudyStarX run in the background.', 'b', 'Allow') +
        (on && bat ? '<div class="row"><span class="i">🧪</span><div class="t"><b>Check it works</b><span>Get a test reminder in 1 minute.</span></div><button type="button" class="y" data-a="t">Test</button></div>' : '') +
        row(flReady(), '🔒', 'Focus Lock', 'Allow it to pause distracting apps while you study.', 'f', 'Allow');
    } else { var v = view(k); h = '<div class="i">' + v[0] + '</div><div class="t"><b>' + v[1] + '</b><span>' + v[2] + '</span></div>' + v[3].map(function(b){ return '<button type="button" class="y' + (b[0] === 'no' ? ' g' : '') + '" data-a="' + b[0] + '">' + b[1] + '</button>'; }).join('') + '<button type="button" class="n" data-a="x" aria-label="Not now">✕</button>'; }
    if (!e) {
      e = document.createElement('div'); e.id = 'sfNudgeAsk'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-label', 'Study reminders'); if (native()) e.classList.add('two');
      e.addEventListener('click', function(ev){ var b = ev.target.closest('[data-a]'); if (!b) return; if (b.dataset.a === 'x') { step = ''; hush(1); shut(e); } else act(b.dataset.a); });
      document.body.appendChild(e); requestAnimationFrame(function(){ requestAnimationFrame(function(){ e.classList.add('on'); }); });
    }
    if (e._h !== h) { e._h = h; e.innerHTML = h; }
  }
  function ask(){
    var up = document.getElementById('sfNudgeAsk');
    if (up && native() && !document.querySelector('#page-dashboard.active')) return shut(up);
    if (up && stateNow() === 'blocked' && !document.querySelector('#page-dashboard.active')) return shut(up);
    if (up || step) return paint();
    if (!stateNow() || +L('sf-nudge-ask2') > Date.now()) return;
    var pg = document.querySelector('.page.active'); if (!pg || !(native() ? /^page-dashboard$/ : /^page-(dashboard|exams|mark|progress|timetable)$/).test(pg.id)) return;
    if (document.querySelector('#sfOb2,#sfWelF,#sfSyl,.lg-ov,#st2Ov,#sfSplash,#sfNG')) return;
    if (blocked() && pg.id !== 'page-dashboard') return;
    paint();
  }
  var css = document.createElement('style');
  css.textContent = '#sfRemCard p{margin:0}#sfRemCard .rb{display:flex;flex-wrap:wrap;gap:10px;margin-top:14px}#sfRemCard .rn{margin-top:12px;font-weight:600}#sfRemCard .rx{margin-top:12px}' + '#sfNudgeAsk{position:fixed;left:50%;bottom:calc(16px + env(safe-area-inset-bottom));z-index:2147480000;transform:translate(-50%,140%);width:min(560px,calc(100% - 24px));display:flex;align-items:center;gap:12px;padding:14px 14px 14px 16px;border-radius:20px;background:#0f1f4d;color:#fff;box-shadow:0 18px 40px rgba(0,10,40,.35);transition:transform .45s cubic-bezier(.2,1.2,.3,1);font-family:Inter,system-ui,sans-serif}' +
    '#sfNudgeAsk.on{transform:translate(-50%,0)}#sfNudgeAsk .i{font-size:26px;animation:sfRing 1.6s ease-in-out infinite}#sfNudgeAsk .t{flex:1;display:flex;flex-direction:column;gap:2px;font-size:13.5px;line-height:1.35}#sfNudgeAsk .t b{font-size:15px}' +
    '#sfNudgeAsk .y{border:0;border-radius:12px;padding:10px 14px;font:700 14px Inter,sans-serif;background:#ffc21a;color:#2a1c00;cursor:pointer}#sfNudgeAsk .y.g{background:rgba(255,255,255,.16);color:#fff}#sfNudgeAsk .n{border:0;background:transparent;color:#fff;opacity:.7;font-size:18px;cursor:pointer;padding:6px}' +
    '#sfNudgeAsk.two{flex-direction:column;align-items:stretch;gap:10px;padding:14px 16px}#sfNudgeAsk .hd{display:flex;align-items:center;justify-content:space-between;font-size:15px}#sfNudgeAsk .row{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:14px;background:rgba(255,255,255,.08)}#sfNudgeAsk .row .i{font-size:22px}#sfNudgeAsk .row.ok{opacity:.75}#sfNudgeAsk .row em{font-style:normal;font:700 13px Inter,sans-serif;color:#7ee2a8;white-space:nowrap}' +
    'html:not(.lap) #sfNudgeAsk{bottom:calc(92px + env(safe-area-inset-bottom))}' +
    '@keyframes sfRing{0%,60%,100%{transform:rotate(0)}10%,30%{transform:rotate(-14deg)}20%,40%{transform:rotate(14deg)}}@media (prefers-reduced-motion:reduce){#sfNudgeAsk{transition:none}#sfNudgeAsk .i{animation:none}}';
  css.textContent += '#sfNG{position:fixed;inset:0;z-index:2147483500;background:rgba(5,10,32,.72);display:grid;place-items:center;padding:16px;overflow:auto;font-family:Inter,system-ui,sans-serif;color:#0d1b3d}#sfNG *{box-sizing:border-box}#sfNG .bx{position:relative;width:min(780px,100%);background:#fff;border-radius:26px;padding:28px 30px 26px;text-align:center}#sfNG h2{margin:0 34px 6px;font:800 28px/1.15 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.02em;color:#0d1b3d}#sfNG .sb{margin:0 0 18px;font-size:16px;line-height:1.45;color:#46547c}#sfNG .cl{position:absolute;top:18px;right:18px;width:40px;height:40px;border:0;border-radius:12px;background:#eef2fb;font-size:16px;cursor:pointer;color:#0d1b3d}' +
    '#sfNG .go{display:inline-block;border:0;border-radius:15px;padding:15px 28px;background:#1d4ed8;color:#fff;font:800 17px Inter,sans-serif;text-decoration:none;cursor:pointer}#sfNG .go:focus-visible,#sfNG .lk:focus-visible,#sfNG .cl:focus-visible{outline:3px solid #ffc21a;outline-offset:3px}#sfNG .hn{margin:8px 0 0;font-size:14px;color:#46547c}' +
    '#sfNG .ps{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin:20px 0 22px}#sfNG figure{margin:0;display:flex;flex-direction:column}#sfNG .sc{height:196px;border-radius:14px;overflow:hidden;background:#26272b;color:#f2f2f4;text-align:left;border:1px solid #c9d3ea}#sfNG .tb{display:flex;align-items:center;gap:6px;height:36px;padding:0 12px;background:#323338;font-size:13px}#sfNG .tb s{width:10px;height:10px;border-radius:50%;background:#ff5f57}#sfNG .tb s:nth-child(2){background:#febc2e}#sfNG .tb s:nth-child(3){background:#28c840}#sfNG .tb b{margin-left:8px}' +
    '#sfNG .rw{position:relative;display:flex;align-items:center;gap:10px;margin:6px 10px;padding:7px 10px;border-radius:10px;opacity:.45}#sfNG .rw.on{opacity:1;background:#3a3c44;box-shadow:0 0 0 3px #ffc21a}#sfNG .rw>i{flex:none;width:28px;height:28px;display:grid;place-items:center;font-style:normal;font-size:19px}#sfNG .cr{border-radius:50%;background:radial-gradient(circle,#4285f4 0 27%,#fff 28% 38%,transparent 39%),conic-gradient(from -60deg,#ea4335 0 120deg,#fbbc05 0 240deg,#34a853 0)}#sfNG .rw span{flex:1;min-width:0}#sfNG .rw b{display:block;font-size:14px;line-height:1.25}#sfNG .rw small{font-size:12px;color:#b9bbc4}#sfNG .rw em{font-style:normal;color:#9a9ca6;font-size:18px}#sfNG .sr{margin:44px 14px 0;padding:14px}' +
    '#sfNG .hd{position:absolute;right:16px;top:50%;filter:drop-shadow(0 3px 4px rgba(0,0,0,.5));animation:sfNGt 1.9s ease-in-out infinite}@keyframes sfNGt{0%,100%{transform:translate(8px,12px)}45%,60%{transform:translate(0,0) scale(.92)}}#sfNG .rw .sw{flex:none;width:46px;height:27px;border-radius:99px;background:#6a6c75;padding:3px;animation:sfNGs 1.9s step-end infinite}#sfNG .sw u{display:block;width:21px;height:21px;border-radius:50%;background:#fff;animation:sfNGu 1.9s ease-in-out infinite}@keyframes sfNGs{0%{background:#6a6c75}52%{background:#2f80ff}}@keyframes sfNGu{0%,48%{transform:none}60%,100%{transform:translateX(19px)}}' +
    '#sfNG .dk{background:#0b0d1c}#sfNG .dt{position:relative;margin-left:auto;padding:0 9px;font-size:20px;border-radius:8px;box-shadow:0 0 0 3px #ffc21a}#sfNG .mn{width:170px;margin:8px 12px 0 auto;padding:6px;border-radius:10px;background:#3a3c44;font-size:14px}#sfNG .mn div{padding:8px 10px;border-radius:7px;opacity:.5}#sfNG .mn .on{opacity:1;box-shadow:0 0 0 3px #ffc21a}#sfNG .ad{display:flex;align-items:center;gap:10px;margin:40px 12px 0;padding:9px 12px;border-radius:99px;background:#17181c;font-size:13px;white-space:nowrap;overflow:visible}#sfNG .tn{position:relative;padding:3px 9px;border-radius:99px;background:#3a3c44;box-shadow:0 0 0 3px #ffc21a}#sfNG .dt .hd,#sfNG .tn .hd{right:-14px}' +
    '#sfNG figcaption{display:flex;gap:10px;margin-top:12px;text-align:left;font-size:16px;line-height:1.4}#sfNG figcaption i{flex:none;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:#ffc21a;color:#2a1c00;font:800 15px Inter;font-style:normal}#sfNG figcaption small{display:block;margin-top:3px;font-size:13.5px;color:#46547c}#sfNG .ft{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 16px}#sfNG .lk{border:0;background:none;padding:12px;font:700 15px Inter;color:#1d4ed8;cursor:pointer;text-decoration:underline;text-underline-offset:4px}' +
    '@media(max-width:640px){#sfNG .ps{grid-template-columns:1fr}#sfNG .sc{height:170px}#sfNG .bx{padding:22px 18px}}@media(prefers-reduced-motion:reduce){#sfNG .hd,#sfNG .sw,#sfNG .sw u{animation:none}#sfNG .sw{background:#2f80ff!important}#sfNG .sw u{transform:translateX(19px)}}';
  css.textContent += '#sfRemCard .rq{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:14px 0 6px}#sfRemCard .rq b{flex:0 0 100%;font-size:14.5px}#sfRemCard .rq button{min-width:52px;height:42px;padding:0 14px;border-radius:12px;border:2px solid #c9d3ea;background:#fff;color:#0d1b3d;font:800 15px Inter,system-ui,sans-serif;cursor:pointer}#sfRemCard .rq button[aria-checked=true]{background:#1d4ed8;border-color:#1d4ed8;color:#fff}#sfRemCard .rq button:focus-visible{outline:3px solid #ffc21a;outline-offset:2px}';
  document.head.appendChild(css);
  setTimeout(function(){ ask(); setInterval(ask, 1500); }, 9000);

  function turnOn(){
    return Notification.requestPermission().then(function(r){
      if (r !== 'granted') return card();
      return sync(true).then(function(ok){ if (!ok) webShow({ id: 'hello', title: '🔔 Reminders are on', body: 'We’ll nudge you at study time while StudyStarX is open.' }); else return test(); }).catch(function(){ note = 'Reminders are allowed, but we could not reach the server. We will try again by ourselves.'; }).then(function(){ card(); });
    });
  }
  function test(){
    note = 'Sending…'; card();
    if (native()) { testAt = Date.now() + 60e3; try { StudyFlowReminders.sync(); } catch (e) {} note = 'Close StudyStarX now and lock your phone. A test reminder comes in 1 minute.'; card(); return Promise.resolve(); }
    return subscribe().then(function(x){ if (!x) throw 0; return post({ action: 'test', sub: x.toJSON() }); }).then(function(){ note = 'Sent! Nothing popped up? Press “Show me how”.'; nope = true; }).catch(function(j){ if (j && j.gone) sub = null; note = (j && j.error) || 'The test could not be sent. Check your internet and try again.'; }).then(card);
  }
  /* ---------- Settings: study reminders ---------- */
  var note = '', cardH = '', nope = false;
  function soon(){
    var n = window.sfExtraNotifs()[0]; if (!n) return '';
    var x = new Date(n.at), d = Math.round((dayStart(n.at) - dayStart(Date.now())) / 864e5), h = x.getHours();
    return '<p class="tiny muted rx">Next: ' + (d === 0 ? 'today' : d === 1 ? 'tomorrow' : 'on ' + x.getDate() + '/' + (x.getMonth() + 1)) + ' at ' + (h % 12 || 12) + ':' + String(x.getMinutes()).padStart(2, '0') + (h < 12 ? ' am' : ' pm') + '. A different one every day.</p>';
  }
  function card(){
    var pg = document.getElementById('page-settings'); if (!pg) return;
    var c = document.getElementById('sfRemCard'), n = native(), on = enabled(), st, btn = '';
    if (n) {
      st = !on ? 'Off. Turn them on to get your daily goal, streak and exam reminders.' : needFix() ? 'On, but your phone may delay them. One tap fixes it.' : 'On. They arrive even when the app is closed.';
      btn = (on ? '<button type="button" class="btn sm" data-r="test">Send a test</button>' : '<button type="button" class="btn sm" data-r="on">Turn on</button>') + (needFix() ? '<button type="button" class="btn sm" data-r="fix">Fix it for me</button>' : '');
    } else if (!('Notification' in window)) { st = 'This browser cannot show reminders. Try Chrome, Edge or Safari.'; }
    else if (Notification.permission === 'denied') { st = 'Off. Your ' + (mac ? 'Mac' : 'computer') + ' has them switched off.'; btn = '<button type="button" class="btn sm" data-r="guide">Show me how to turn them on</button>'; }
    else if (Notification.permission !== 'granted') { st = 'Off. Turn them on to get your daily goal, streak and exam reminders.'; btn = '<button type="button" class="btn sm" data-r="on">Turn on</button>'; }
    else { st = canPush() ? 'On. They arrive even when StudyStarX is closed, as long as your browser is running.' : 'On while StudyStarX is open.'; btn = canPush() ? '<button type="button" class="btn sm" data-r="test">Send a test</button>' + (nope ? '<button type="button" class="btn alt sm" data-r="guide">Show me how</button>' : '') : ''; }
    var h = '<p class="rs">' + st + '</p>' + (btn ? '<div class="rb">' + btn + '</div>' : '') + (on || (!n && Notification.permission === 'granted') ? '<div class="rq" role="radiogroup" aria-label="Reminders a day"><b>How many a day?</b>' + [[0, 'None'], [1, '1'], [2, '2'], [3, '3']].map(function(q){ return '<button type="button" role="radio" aria-checked="' + (many() === q[0]) + '" data-r="n' + q[0] + '">' + q[1] + '</button>'; }).join('') + '</div><div class="rb"><button type="button" class="btn alt sm" data-r="pick">🔕 Pause or choose reminders</button></div>' + (pausedTo() > Date.now() ? '<p class="tiny muted rx">Paused until ' + when(pausedTo()) + '.</p>' : soon()) : '') + (note ? '<p class="rn" role="status">' + note + '</p>' : ''); var S = document.getElementById('sxSet'); if (!c && !S) return; /* Settings builds its list of sections first */
    if (!c) { c = document.createElement('div'); c.id = 'sfRemCard'; c.className = 'card sx-card'; cardH = '';
      var sec = document.createElement('details'); sec.className = 'sx-sec'; sec.id = 'sfRemSec';
      sec.innerHTML = '<summary><span class="sx-ic">🔔</span><span class="sx-tt"><b>Study reminders</b><small class="sx-s2"></small></span><span class="sx-ch">›</span></summary><div class="sx-body sx-ext"></div>';
      sec.querySelector('.sx-body').appendChild(c);
      sec.addEventListener('toggle', function(){ if (sec.open) S.querySelectorAll('.sx-sec[open]').forEach(function(o){ if (o !== sec) o.open = false; }); });
      var top = S.querySelector('.sx-sec'); top ? top.insertAdjacentElement('afterend', sec) : S.appendChild(sec);
      c.addEventListener('click', function(e){ var b = e.target.closest('[data-r]'); if (!b) return; var a = b.dataset.r;
        if (/^n\d$/.test(a)) { L('sf-rem-n', a.charAt(1)); card(); try { native() ? StudyFlowReminders.sync() : sync(true).catch(function(){}); } catch (x) {} return; } if (a === 'pick') return window.sfRemSheet(); if (a === 'guide') guide(first()); else if (a === 'test') test(); else if (a === 'on') { if (native()) { chain = Date.now(); try { SFNative.askNotify(); } catch (x) {} } else turnOn(); } else if (a === 'fix') fix(); }); }
    if (h !== cardH) { cardH = h; c.innerHTML = h; var sm = c.closest('.sx-sec') && c.closest('.sx-sec').querySelector('.sx-s2'); if (sm) sm.textContent = /^On/.test(st) ? (/may delay/.test(st) ? 'On, needs a fix' : 'On') : st.split('.')[0]; }
  }
  setInterval(function(){ var p = document.getElementById('page-settings'); if (p && p.classList.contains('active')) card(); }, 1000);
  /* ---------- pause, or switch off only some kinds ---------- */
  var KINDS = [['streak', '🔥', 'Streak', 'Before your streak ends'], ['exam', '📅', 'Exams', 'Countdown and what to do next'], ['learn', '🎯', 'Quizzes and flashcards', 'Ideas for a quick practice'], ['game', '🎮', 'StudyQuest and league', 'Study Runs, quests and your island'], ['focus', '🔒', 'Focus Lock', 'A nudge to put the phone down'], ['plan', '⏰', 'My own plan', 'Sessions and tasks you set'], ['offer', '🎁', 'Offers', 'Before a Plus offer ends']];
  function resend(){ cardH = ''; card(); try { native() ? StudyFlowReminders.sync() : sync(true).catch(function(){}); } catch (x) {} }
  window.sfRemSheet = function(){
    var o = document.getElementById('sfRemS'); if (o) o.remove();
    if (!document.getElementById('sfRemS-css')) { var s = document.createElement('style'); s.id = 'sfRemS-css'; s.textContent = '#sfRemS{position:fixed;inset:0;z-index:2147481000;background:rgba(6,14,44,.55);display:flex;align-items:flex-end;justify-content:center;font-family:Inter,system-ui,sans-serif}#sfRemS>div{width:100%;max-width:520px;max-height:92dvh;overflow:auto;background:#fff;color:#0f1b44;border-radius:26px 26px 0 0;padding:22px 20px calc(20px + env(safe-area-inset-bottom));box-sizing:border-box}@media(min-width:720px){#sfRemS{align-items:center}#sfRemS>div{border-radius:26px;padding:26px}}#sfRemS h2{margin:0;font:800 22px/1.2 "Plus Jakarta Sans",Inter,sans-serif;color:#0f1b44}#sfRemS p{margin:6px 0 14px;font-size:14.5px;line-height:1.5;color:#55628a}#sfRemS .ps{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin-bottom:16px}#sfRemS .ps button{min-height:50px;border-radius:14px;border:1.5px solid #dbe3f5;background:#fff;color:#0f1b44;font:700 14px/1.25 Inter;cursor:pointer}#sfRemS .ps button[aria-pressed=true]{background:#eef3ff;border-color:#1546d2;color:#1546d2}#sfRemS label{display:flex;align-items:center;gap:13px;min-height:58px;border-top:1px solid #e9eef9;cursor:pointer}#sfRemS label i{font-style:normal;font-size:22px}#sfRemS label span{flex:1}#sfRemS label b{display:block;font-size:15.5px}#sfRemS label small{font-size:13px;color:#55628a}#sfRemS input{appearance:none;-webkit-appearance:none;flex:none;width:50px!important;min-width:0!important;height:30px!important;min-height:0!important;padding:0!important;border:0!important;border-radius:99px!important;background:#c5cee4;position:relative;margin:0!important;cursor:pointer;transition:background .15s}#sfRemS input::after{content:"";position:absolute;left:3px;top:3px;width:24px;height:24px;border-radius:50%;background:#fff;transition:transform .15s}#sfRemS input:checked{background:#1546d2!important}#sfRemS input:checked::after{transform:translateX(20px)}#sfRemS .ok{width:100%;min-height:54px;margin-top:16px;border:0;border-radius:16px;background:#1546d2;color:#fff;font:800 16.5px Inter;cursor:pointer}#sfRemS .of{width:100%;min-height:46px;margin-top:6px;border:0;background:none;color:#a3301c;font:700 15px Inter;cursor:pointer}#sfRemS :focus-visible{outline:3px solid #ffc21a;outline-offset:2px}@media (prefers-reduced-motion:reduce){#sfRemS *{transition:none!important}}'; document.head.appendChild(s); }
    o = document.createElement('div'); o.id = 'sfRemS'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', 'Reminders'); document.body.appendChild(o);
    function paint2(){
      var off = offKinds(), ps = pausedTo(), now = Date.now(), k = ps <= now ? '' : ps - now < 864e5 * 1.1 ? 'd' : 'w', none = many() === 0, y = (o.firstChild || {}).scrollTop || 0;
      o.innerHTML = '<div><h2>Your reminders</h2><p>' + (none ? 'All reminders are off.' : k ? 'Paused until ' + when(ps) + '.' : 'Take a break from them, or keep only the ones you like.') + '</p><div class="ps"><button data-s="go" aria-pressed="' + (!k && !none) + '">On</button><button data-s="d" aria-pressed="' + (k === 'd' && !none) + '">Pause until tomorrow</button><button data-s="w" aria-pressed="' + (k === 'w' && !none) + '">Pause for a week</button></div>' + KINDS.filter(function(x){ return x[0] !== 'focus' || native(); }).filter(function(x){ return x[0] !== 'offer' || !plus() && !window.sfPlay; }).map(function(x){ return '<label><i>' + x[1] + '</i><span><b>' + x[2] + '</b><small>' + x[3] + '</small></span><input type="checkbox" role="switch" data-k="' + x[0] + '"' + (off.indexOf(x[0]) < 0 && !none ? ' checked' : '') + '></label>'; }).join('') + '<button class="ok" data-s="ok">Done</button>' + (none ? '' : '<button class="of" data-s="none">Turn off every reminder</button>') + '</div>'; o.firstChild.scrollTop = y;
    }
    o.addEventListener('click', function(e){ if (e.target === o) return o.remove(); var b = e.target.closest('[data-s]'); if (!b) return; var a = b.dataset.s; if (a === 'ok') return o.remove(); if (a === 'none') L('sf-rem-n', '0'); else { if (many() === 0) L('sf-rem-n', '2'); L('sf-rem-pause', String(a === 'd' ? at(1, 6) : a === 'w' ? at(7, 6) : 0)); } paint2(); resend(); });
    o.addEventListener('change', function(e){ var k = e.target.dataset.k; if (!k) return; var l = offKinds().filter(function(x){ return x !== k; }); if (many() === 0) { L('sf-rem-n', '2'); l = KINDS.map(function(x){ return x[0]; }).filter(function(x){ return x !== k; }); } else if (!e.target.checked) l.push(k); L('sf-rem-off', JSON.stringify(l)); paint2(); resend(); });
    paint2(); var f = o.querySelector('button'); f && f.focus({ preventScroll: true });
  };
  window.sfReminders = { sync: sync, test: test, card: card, tick: tick };

  /* ---------- the "Try Plus" button shows the offer price ---------- */
  function chip(){
    var s = sale(); if (!s || plus()) return;
    var I = mine && signed() ? mine : s, own = I.prices.monthly < I.regular.monthly, pr = own ? I.prices.monthly : (s.sale.best || {}).monthly || I.prices.monthly, ic = s.sale.icon || '🎄', nm = s.sale.name;
    document.querySelectorAll('button').forEach(function(b){
      if (b.dataset.sfx) return;
      if (/^\s*✨\s*Try Plus\s*$/.test(b.textContent)) { b.dataset.sfx = b.textContent; b.textContent = ic + ' Plus ' + (own ? '' : 'from ') + rs(pr); b.title = nm + ': Plus ' + (own ? '' : 'from ') + rs(pr) + ' a month (normally ' + rs(I.regular.monthly) + ')'; }
    });
  }
  setInterval(chip, 3000);
  function loadSale(){
    if (window.sfSaleInfo) window.sfSaleInfo().catch(function(){}); else fetch('/api/plus', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"action":"sale"}' }).then(function(r){ return r.json(); }).then(function(j){ if (j && j.prices) window.sfSale = j; }).catch(function(){});
    if (!signed()) { mine = null; return; }
    if (!plus()) fetch('/api/plus', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + L('sf-session') }, body: '{"action":"offer"}' }).then(function(r){ return r.json(); }).then(function(j){ if (j && j.prices && j.tiers) mine = j; }).catch(function(){});
  }
  setTimeout(loadSale, 4000); setInterval(loadSale, 30 * 60e3);
  /* a game result or a purchase changes the offer straight away */
  setInterval(function(){ var i = window.sfPlusInfo; if (i && i.tiers && i !== mine && signed() && !i.out) mine = i; }, 3000);
})();
