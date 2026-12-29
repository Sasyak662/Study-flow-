/* a language typed with a small spelling mistake, or in its own letters, gets its real name */
window.sfLang=(function(){var L=[['Telugu',/^(?:th?el+[aeiou]*g+[aeiou]*|తెలుగు)$/i],['Hindi',/^(?:hin+dh?(?:i+|ee|y|e)|हिंदी|हिन्दी)$/i],['Tamil',/^(?:th?am+(?:[ie]+(?:l+|zh+l?))|தமிழ்|தமிழ)$/i],['Kannada',/^(?:k[ae]n+a+d+h?a+m?|ಕನ್ನಡ)$/i],['Malayalam',/^(?:mal+[aei]*y+a+l+[ae]*m+|മലയാളം)$/i],['Marathi',/^(?:mar+a+t+h?(?:i+|ee|y)|मराठी)$/i],['Sanskrit',/^(?:san?[sc]+k*(?:ri+|ru|ir|r)t+h?(?:am)?|संस्कृत|संस्कृतम्)$/i],['Urdu',/^(?:u+r+d+(?:u+|oo)|اردو)$/i],['Gujarati',/^(?:gu?j+[ae]?r+[ae]*t+h?(?:i+|ee|y)|ગુજરાતી)$/i],['Punjabi',/^(?:p[aue]n+j+[aeu]+b+(?:i+|ee|y)|ਪੰਜਾਬੀ)$/i],['Bengali',/^(?:ben+g[ao]+l+(?:i+|ee|y)|বাংলা)$/i],['Odia',/^(?:od+iy?a|oriya|ଓଡ଼ିଆ|ଓଡ଼ିଆ)$/i],['Assamese',/^(?:as+h?am+(?:e+s+e|iya+)|axom+iya+|অসমীয়া|অসমীয়া)$/i],['Nepali',/^(?:nep+a+l+(?:i+|ee|y|ese)|नेपाली)$/i],['Konkani',/^(?:kon?k+a*n+(?:i+|ee|y)|कोंकणी)$/i],['Sindhi',/^(?:sin+dh?(?:i+|ee|y)|سنڌي)$/i],['Manipuri',/^(?:man+i+p+u+r+(?:i+|ee|y)|mei?t+ei(?:lon)?|ꯃꯤꯇꯩꯂꯣꯟ)$/i],['Santali',/^(?:san+t+h?a+l+(?:i+|ee|y)|ᱥᱟᱱᱛᱟᱲᱤ)$/i],['Maithili',/^(?:mai?t+h?i+l+(?:i+|ee|y)|मैथिली)$/i],['Kashmiri',/^(?:(?:k|c)as+h?m+[ie]+r+(?:i+|ee|y)|کٲشُر)$/i],['Dogri',/^(?:dog+a?r+(?:i+|ee|y)|डोगरी)$/i],['Bodo',/^(?:bodo|boro|बड़ो|बरो)$/i],['French',/^(?:fre+n+[cs]h+|franch|français)$/i],['German',/^(?:[gj]er+m[ae]n+|deutsch)$/i],['Spanish',/^(?:spa+n+i[sc]h+|espanish|español)$/i],['Japanese',/^(?:jap+[ae]n+e+a?s+e?|日本語)$/i],['Korean',/^(?:k[ou]r+[ei]+an+|한국어)$/i],['Arabic',/^(?:ar+[ae]b+i[ck]+|العربية)$/i],['Persian',/^(?:pers+[ie]an+|farsi|فارسی)$/i]];return function(x){x=String(x==null?'':x).trim().replace(/\s+/g,' ').normalize('NFC');var m=/^(.*?)( (?:language|lang|(?:1st|2nd|3rd|first|second|third) lang(?:uage)?|[ab]))?$/i.exec(x),w=m[1].toLowerCase();for(var i=0;i<L.length;i++)if(L[i][1].test(w))return L[i][0]+(m[2]||'');return ''}})();
/* One name per subject everywhere (profile, exams, chapter lists). "Business" and "Business Studies" are the same subject. No AI. */
(function () {
  'use strict';
  var GROUPS = [
    ['business', 'business', 'business studies', 'business study', 'bst', 'bs'],
    ['maths', 'maths', 'math', 'mathematics', 'mathematic', 'mathamatics', 'mathemathics'],
    ['english', 'english', 'english language', 'eng', 'english lang'],
    ['biology', 'biology', 'bio'],
    ['chemistry', 'chemistry', 'chem'],
    ['physics', 'physics', 'phy', 'phys'],
    ['cs', 'computer science', 'computers', 'computer', 'cs', 'comp sci', 'computing'],
    ['economics', 'economics', 'econ', 'eco'],
    ['geography', 'geography', 'geo'],
    ['history', 'history', 'hist'],
    ['accounting', 'accounting', 'accounts', 'accountancy'],
    ['evs', 'evs', 'environmental studies', 'environmental science', 'environment studies']
  ];
  var ACR = { evm: 'EVM', evs: 'EVS', ict: 'ICT', pe: 'PE', gp: 'GP', it: 'IT', sst: 'SST', ai: 'AI', ib: 'IB', gcse: 'GCSE', igcse: 'IGCSE', ap: 'AP', dt: 'DT', re: 'RE', rs: 'RS', bst: 'BST', cs: 'CS', tok: 'TOK', ee: 'EE' };
  var SMALL = { and: 1, of: 1, the: 1, in: 1, for: 1, to: 1 };
  function clean(s) { s = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return sfLang(s) || s; }
  function key(s) {
    var k = clean(s).toLowerCase().replace(/[.&]/g, ' ').replace(/\s+/g, ' ').trim();
    for (var i = 0; i < GROUPS.length; i++) if (GROUPS[i].indexOf(k, 1) > 0) return GROUPS[i][0];
    return k;
  }
  // Fix how a name is written: "evm" -> "EVM", "BIOLOGY" -> "Biology", keep "Computer Science"
  function pretty(s) {
    s = clean(s); if (!s) return s;
    var shouting = s === s.toUpperCase() && s.length > 4, lower = s === s.toLowerCase();
    return s.split(' ').map(function (w, i) {
      var lw = w.toLowerCase();
      if (ACR[lw]) return ACR[lw];
      if (i > 0 && SMALL[lw]) return lw;
      if (lower || shouting || /^[a-z]/.test(w) || (w.length > 1 && w.slice(1) !== w.slice(1).toLowerCase() && w === w.toUpperCase() && w.length > 4)) return lw.charAt(0).toUpperCase() + lw.slice(1);
      return w;
    }).join(' ');
  }
  // The name we keep for a subject: the first way the student wrote it in their profile
  function names(d) {
    var m = {}, p = (d && d.profile && d.profile.subjects) || [];
    p.forEach(function (s) { var k = key(s); if (k && !m[k]) m[k] = pretty(s); });
    return m;
  }
  function sfSubjectName(s) { try { var d = typeof data !== 'undefined' ? data : null, m = names(d), k = key(s); return m[k] || pretty(s); } catch (e) { return clean(s); } }
  function sfSameSubject(a, b) { return key(a) === key(b); }
  function mergeCh(a, b) {
    a = a || { list: [], done: {}, rew: {} }; b = b || {};
    var seen = {}, list = [];
    (a.list || []).concat(b.list || []).forEach(function (c) { var k = clean(c).toLowerCase(); if (k && !seen[k]) { seen[k] = 1; list.push(c); } });
    var out = {}; for (var x in a) out[x] = a[x];
    out.list = list; out.done = Object.assign({}, b.done || {}, a.done || {}); out.rew = Object.assign({}, b.rew || {}, a.rew || {});
    return out;
  }
  function tidy() {
    if (typeof data === 'undefined' || !data) return false;
    var d = data, changed = false, p = d.profile = d.profile || {};
    if (Array.isArray(p.subjects)) {
      var seen = {}, out = [];
      p.subjects.forEach(function (s) { var k = key(s); if (!k || seen[k]) { changed = true; return; } seen[k] = 1; var n = pretty(s); if (n !== s) { changed = true; if (sfLang(s) && n.toLowerCase() !== s.toLowerCase()) (window.__sfLangRedo = window.__sfLangRedo || []).push([s, n]); } out.push(n); });
      if (changed) p.subjects = out;
    }
    var m = names(d);
    try { var cq = 0; customQuizzes.forEach(function (q) { var n = q && q.starter && m[key(q.subject)]; if (n && n !== q.subject) { q.subject = n; cq = 1; } }); if (cq) { saveCustomQuizzes(); changed = true; } } catch (e) {}
    (d.exams || []).forEach(function (e) {
      if (!e || !e.subject) return; var n = m[key(e.subject)] || pretty(e.subject);
      if (n !== e.subject) { e.subject = n; changed = true; }
    });
    if (d.exCh && typeof d.exCh === 'object') {
      Object.keys(d.exCh).forEach(function (s) {
        var n = m[key(s)] || pretty(s); if (n === s) return;
        d.exCh[n] = mergeCh(d.exCh[n], d.exCh[s]); delete d.exCh[s]; changed = true;
      });
    }
    if (changed) { try { persist(); } catch (e) { try { localStorage.setItem('studyflow-data', JSON.stringify(d)); } catch (er) {} } }
    return changed;
  }
  window.sfSubjectName = sfSubjectName; window.sfSameSubject = sfSameSubject; window.sfTidySubjects = tidy;
  function run() { try { if (tidy() && window.sfExams && sfExams.render) sfExams.render(); } catch (e) {} }
  run(); document.addEventListener('DOMContentLoaded', run); setInterval(run, 4000);
})();
