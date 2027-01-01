/* Create page for quizzes and flashcards. It opens as its own page with a back button, not further down the page.
   Subject, then topics, then the chapters inside each topic (one, some, or "pick all"). A typed topic comes from the Quiz page. Upload & study opens its own page.
   Phone: one column with the button fixed at the bottom. iPad: topics in two columns. Laptop: subjects, topics, and your picks side by side.
   The server makes each set once for a course and shares it with students who pick the same topics (api/_make.js). */
(function(){
  if (window.sfMake) return;
  var $ = function(s, r){ return (r || document).querySelector(s); }, X = null, root = null;
  function D(){ try { return data; } catch (e) { return window.data || {}; } }
  function save(){ try { persist(); } catch (e) {} }
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function prof(){ return (D() || {}).profile || {}; }
  function subs(){ return (prof().subjects || []).map(function(x){ return String(x && x.name || x || ''); }).filter(Boolean); }
  function chOf(s){ var d = D(); d.exCh = d.exCh || {}; return d.exCh[s] || (d.exCh[s] = { list: [], done: {}, rew: {} }); }
  function plus(){ try { return !!sfAccount.isPlus(); } catch (e) { return false; } }
  function owner(){ try { return !!(sfAccount.info() || {}).owner; } catch (e) { return false; } }
  function used(k){ try { return +localStorage.getItem(k === 'cards' ? 'sf-fc-aitrial' : 'sf-kq-aitrial') > 0; } catch (e) { return false; } }
  function setUsed(k){ try { localStorage.setItem(k === 'cards' ? 'sf-fc-aitrial' : 'sf-kq-aitrial', '1'); } catch (e) {} }
  function tok(){ try { return localStorage.getItem('sf-session') || ''; } catch (e) { return ''; } }
  function post(u, b){ var h = { 'Content-Type': 'application/json' }, t = tok(); if (t) h.Authorization = 'Bearer ' + t; return fetch(u, { method: 'POST', credentials: 'include', headers: h, body: JSON.stringify(b) }).then(function(r){ return r.json().catch(function(){ return {}; }).then(function(j){ j.__ok = r.ok; return j; }); }); }
  var EMO = [[/math|algebra/i, '📐'], [/physic/i, '⚡'], [/chem/i, '🧪'], [/bio/i, '🧬'], [/social|civic|politic/i, '🏛️'], [/science/i, '🔬'], [/english|liter/i, '📖'], [/hist/i, '🏛️'], [/geo/i, '🌍'], [/econ/i, '📈'], [/business|commerce/i, '💼'], [/account/i, '🧾'], [/comput|ict|code/i, '💻'], [/hindi|telugu|tamil|sanskrit|kannada|french|spanish|german|urdu/i, '🗣️'], [/art|draw/i, '🎨'], [/music/i, '🎵'], [/psych/i, '🧠'], [/sport|physical/i, '🏅']];
  function emo(s){ for (var i = 0; i < EMO.length; i++) if (EMO[i][0].test(s)) return EMO[i][1]; return '📘'; }
  function tint(s){ var c = window.sfArtBg ? sfArtBg(s, 0) : ['#fff', '#1b1147']; return ' style="--c:' + c[0] + ';--i:' + c[1] + '"'; }
  var IDEAS = [['⚽', 'Football'], ['🏏', 'Cricket'], ['🚀', 'Space'], ['🌍', 'Countries and capitals'], ['🦖', 'Dinosaurs'], ['🎬', 'Movies'], ['🎮', 'Video games'], ['🍕', 'Food around the world']];

  var css = document.createElement('style'); css.id = 'sf-mk-css';
  css.textContent = [
    'html body #page-quiz#page-quiz #kqHome #sfKqOpt#sfKqOpt,html body #page-quiz#page-quiz #kqHome #kqGenMsg#kqGenMsg{display:none!important}body.sfmk-on{overflow:hidden!important}body.kq-create #page-quiz#page-quiz#page-quiz#page-quiz>#kqHome#kqHome{display:none!important}',
    '#sfMk{--a:#1546d2;--ad:#0b2a86;--soft:#eef3ff;--line:#dbe3f5;--ink:#0f1b44;--mut:#5a678c;--tint:#f5f8ff;position:fixed;inset:0;z-index:2147480000;background:var(--tint);color:var(--ink);font-family:Inter,system-ui,sans-serif;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}',
    '#sfMk.cards{--a:#0b7a6e;--ad:#053f3a;--soft:#e4f6f2;--line:#cfe6e1;--ink:#0b2a2a;--mut:#51706c;--tint:#f2faf8}',
    '#sfMk *{box-sizing:border-box}#sfMk button{font-family:inherit;cursor:pointer}#sfMk :focus-visible{outline:3px solid #ffc21a;outline-offset:2px}',
    '#sfMk .mkt{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:12px;padding:calc(12px + var(--sat,env(safe-area-inset-top))) 18px 12px;background:var(--ad);color:#fff}',
    '#sfMk .bk{flex:none;width:44px;height:44px;border:0;border-radius:14px;background:rgba(255,255,255,.14);color:#fff;font-size:22px;line-height:1;display:grid;place-items:center}#sfMk .bk:hover{background:rgba(255,255,255,.24)}',
    '#sfMk .mkt h1{flex:1;margin:0;font:800 20px/1.2 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.02em;color:#fff}#sfMk .pill{flex:none;font:700 13px Inter;background:#ffd76a;color:#3a2800;border-radius:99px;padding:7px 12px}',
    '#sfMk .wrap{max-width:1240px;margin:0 auto;padding:18px 18px 150px;display:grid;grid-template-columns:minmax(0,1fr);gap:18px}#sfMk .wrap>*{min-width:0}#sfMk .c3{display:grid;gap:12px}',
    '#sfMk h2{margin:0;font:800 18px/1.25 "Plus Jakarta Sans",Inter,sans-serif;letter-spacing:-.01em;color:var(--ink)}#sfMk .hd{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 10px}',
    '#sfMk .seg{display:grid;grid-template-columns:1fr 1fr;gap:4px;padding:4px;border-radius:16px;background:#fff;border:1px solid var(--line)}#sfMk .seg button{border:0;border-radius:12px;background:none;min-height:46px;font-weight:700;font-size:15px;color:var(--mut)}#sfMk .seg button[aria-pressed=true]{background:var(--a);color:#fff}',
    '#sfMk .sj{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:0 -18px;padding:2px 18px}#sfMk .sj::-webkit-scrollbar{display:none}#sfMk .sj button{flex:none;display:flex;align-items:center;gap:8px;min-height:48px;padding:0 16px;border-radius:14px;border:1.5px solid var(--line);background:#fff;color:var(--ink);font-weight:700;font-size:15px}#sfMk .sj button i{font-style:normal;font-size:19px}#sfMk .sj button[aria-pressed=true]{border-color:var(--a);background:var(--soft);color:var(--a)}#sfMk .sj em{font-style:normal;font-size:12px;background:var(--a);color:#fff;border-radius:99px;padding:2px 7px}',
    '#sfMk .lk{border:0;background:none;color:var(--a);font-weight:700;font-size:14.5px;min-height:44px;padding:0 4px;text-align:right}#sfMk .lk:hover{text-decoration:underline}',
    '#sfMk .tl{display:grid;gap:10px;align-items:start}#sfMk .t{background:#fff;border:1.5px solid var(--line);border-radius:18px;overflow:hidden;transition:border-color .15s}#sfMk .t.some{border-color:var(--a)}',
    '#sfMk .th{display:flex;align-items:stretch}#sfMk .ck{flex:none;width:56px;border:0;background:none;display:grid;place-items:center;padding:0}#sfMk .bx{width:26px;height:26px;border-radius:8px;border:2px solid #aab6d6;background:#fff;display:grid;place-items:center;color:#fff;font:900 15px/1 Inter;transition:background .12s,border-color .12s}#sfMk.cards .bx{border-color:#9fc3bc}#sfMk [aria-checked=true]>.bx,#sfMk [aria-checked=mixed]>.bx{background:var(--a);border-color:var(--a)}',
    '#sfMk .tn{flex:1;min-width:0;border:0;background:none;text-align:left;display:flex;align-items:center;gap:10px;padding:13px 16px 13px 0;min-height:62px;color:var(--ink)}#sfMk .tn span{flex:1;min-width:0}#sfMk .tn b{display:block;font-weight:700;font-size:16px;line-height:1.3}#sfMk .tn small{display:block;margin-top:2px;font-size:13px;color:var(--mut)}#sfMk .tn small.on{color:var(--a);font-weight:700}#sfMk .cv{flex:none;color:var(--mut);transition:transform .18s}#sfMk .t.open .cv{transform:rotate(180deg)}',
    '#sfMk .cl{border-top:1px solid var(--line);background:var(--tint);padding:4px 0 8px}#sfMk .cl button{width:100%;border:0;background:none;display:flex;align-items:center;gap:0;text-align:left;min-height:46px;color:var(--ink);font-size:15px;line-height:1.35;padding:0 14px 0 0}#sfMk .cl button .bw{flex:none;width:56px;display:grid;place-items:center}#sfMk .cl button .bx{width:22px;height:22px;border-radius:7px;font-size:13px}#sfMk .cl .all{color:var(--a);font-weight:700;padding-left:17px}#sfMk .cl p{margin:0;padding:12px 17px;font-size:14px;color:var(--mut)}',
    '#sfMk .box{background:#fff;border:1.5px solid var(--line);border-radius:20px;padding:18px}#sfMk .op{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 16px}#sfMk .op:last-child{margin-bottom:0}#sfMk .op button{flex:1;min-width:58px;min-height:48px;border-radius:13px;border:1.5px solid var(--line);background:#fff;color:var(--ink);font-weight:700;font-size:15px}#sfMk .op button[aria-pressed=true]{border-color:var(--a);background:var(--soft);color:var(--a)}#sfMk .lb{font-weight:700;font-size:14.5px}',
    '#sfMk .any input{width:100%;height:58px;border-radius:16px;border:2px solid var(--line);padding:0 16px;font:500 17px Inter;color:var(--ink);background:#fff}#sfMk .any input:focus{border-color:var(--a);outline:0}#sfMk .id{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:14px}#sfMk .id button{display:flex;align-items:center;gap:10px;min-height:56px;padding:0 14px;border-radius:16px;border:1.5px solid var(--line);background:#fff;color:var(--ink);font-weight:700;font-size:14.5px;text-align:left}#sfMk .id i{font-style:normal;font-size:23px}#sfMk .id button:hover{border-color:var(--a)}',
    '#sfMk .mkb{position:fixed;left:0;right:0;bottom:0;z-index:6;background:#fff;border-top:1px solid var(--line);padding:12px 18px calc(12px + env(safe-area-inset-bottom))}#sfMk .mkb p{margin:0 0 8px;font-size:14px;color:var(--mut);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#sfMk .mkb p b{color:var(--ink)}',
    '#sfMk .go{position:relative;width:100%;min-height:56px;border:0;border-radius:17px;background:linear-gradient(180deg,#ffd95f,#f8b62d);color:#2b1d00;font:800 17px Inter;box-shadow:0 4px 0 #cf8f10}#sfMk .go:active{transform:translateY(3px);box-shadow:0 1px 0 #cf8f10}#sfMk .go:disabled{background:#e4e9f4;color:#66718f;box-shadow:none;cursor:default}#sfMk .go small{font-weight:600;font-size:13px;opacity:.85;margin-left:6px}',
    '#sfMk .go.hint:not(:disabled)::after{content:"";position:absolute;inset:-5px;border-radius:22px;border:3px solid #ffb300;animation:mkP 1.3s ease-out infinite}@keyframes mkP{0%{opacity:.95;transform:scale(1)}100%{opacity:0;transform:scale(1.07,1.32)}}#sfMk .hnd{position:absolute;right:22px;top:-34px;font-size:34px;line-height:1;animation:mkH 1.1s ease-in-out infinite;pointer-events:none}@keyframes mkH{50%{transform:translateY(12px)}}#sfMk .go:disabled .hnd{display:none}',
    '#sfMk .pk{display:none}#sfMk .er{background:#fff3f0;border:1.5px solid #ffc9bd;color:#8c2310;border-radius:16px;padding:14px 16px;font-size:15px;line-height:1.5}#sfMk .er .rw{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#sfMk .er button{min-height:46px;border:0;border-radius:13px;padding:0 16px;font-weight:700;font-size:15px;background:#1546d2;color:#fff}#sfMk .er button.w{background:#fff;color:#1546d2;border:1.5px solid #c9d6f7}',
    '#sfMk .own{display:grid;gap:8px}#sfMk .own button{display:flex;align-items:center;gap:12px;min-height:56px;padding:0 16px;border-radius:16px;border:1.5px dashed #b6c3e4;background:none;color:var(--ink);font-weight:700;font-size:15px;text-align:left}#sfMk .own i{font-style:normal;font-size:21px}',
    '#sfMk .emp{text-align:center;padding:26px 18px;background:#fff;border:1.5px dashed #b6c3e4;border-radius:20px}#sfMk .emp p{margin:6px auto 14px;max-width:40ch;color:var(--mut);font-size:15px;line-height:1.5}#sfMk .emp .rw{display:flex;gap:10px;justify-content:center;flex-wrap:wrap}#sfMk .b2{min-height:48px;border-radius:14px;padding:0 18px;font-weight:700;font-size:15px;border:1.5px solid var(--a);background:#fff;color:var(--a)}#sfMk .b2.p{background:var(--a);color:#fff}',
    '#sfMk .sp{width:26px;height:26px;border-radius:50%;border:3px solid var(--line);border-top-color:var(--a);animation:mkS .8s linear infinite;display:inline-block}@keyframes mkS{to{transform:rotate(360deg)}}',
    /* making + ready */
    '#sfMk .full{min-height:calc(100dvh - 70px);display:grid;place-items:center;padding:24px 20px 60px;text-align:center}#sfMk .full>div{width:100%;max-width:520px}#sfMk .full h2{font-size:27px;margin-top:26px}#sfMk .full p{font-size:16px;line-height:1.55;color:var(--mut);margin:8px 0 0}',
    '#sfMk .dk{position:relative;height:190px;width:210px;margin:0 auto}#sfMk .dk i{position:absolute;inset:0 32px;border-radius:20px;background:#fff;border:1.5px solid var(--line);box-shadow:0 18px 30px -20px rgba(10,30,90,.6);display:grid;place-items:center;font:800 54px "Plus Jakarta Sans",Inter;font-style:normal;color:var(--a);animation:mkD 2.4s cubic-bezier(.5,0,.2,1) infinite}#sfMk .dk i:nth-child(2){animation-delay:-.8s;background:var(--a);color:#fff}#sfMk .dk i:nth-child(3){animation-delay:-1.6s;background:#ffd76a;color:#3a2800}@keyframes mkD{0%{transform:translateX(0) rotate(-3deg);z-index:3}33%{transform:translateX(74px) rotate(12deg);z-index:3}40%{z-index:1}66%{transform:translateX(0) rotate(4deg);z-index:1}100%{transform:translateX(0) rotate(-3deg);z-index:2}}',
    '#sfMk .pg{height:10px;border-radius:9px;background:#fff;border:1px solid var(--line);overflow:hidden;margin:22px auto 0;max-width:320px}#sfMk .pg b{display:block;height:100%;width:8%;border-radius:9px;background:var(--a);transition:width 1.2s ease-out}',
    '#sfMk .rd{font-size:66px;line-height:1}#sfMk .sm{margin:20px 0;text-align:left;display:grid;gap:8px}#sfMk .sm div{background:#fff;border:1.5px solid var(--line);border-radius:14px;padding:12px 15px;font-size:15px;line-height:1.4}#sfMk .sm b{display:block}#sfMk .sm span{color:var(--mut)}#sfMk .full .b2{width:100%;margin-top:12px;min-height:54px}',
    '@media (min-width:720px){#sfMk .wrap{padding:26px 28px 150px;gap:22px}#sfMk .sj{margin:0;padding:0;flex-wrap:wrap;overflow:visible}#sfMk .tl{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}#sfMk .opts{display:grid;grid-template-columns:1fr 1fr;gap:0 26px}#sfMk .opts .op{margin-bottom:0}#sfMk .seg{max-width:460px}#sfMk .id{grid-template-columns:repeat(4,minmax(0,1fr))}#sfMk .mkb{display:flex;align-items:center;gap:20px;padding:14px 28px}#sfMk .mkb p{flex:1;margin:0;text-align:left;font-size:15.5px}#sfMk .mkb .go{width:320px}#sfMk .mkt{padding-left:28px;padding-right:28px}#sfMk .mkt h1{font-size:23px}#sfMk .own{grid-template-columns:1fr 1fr}}',
    '@media (min-width:1080px){#sfMk .wrap{grid-template-columns:210px minmax(0,1fr) 316px;gap:26px;padding-bottom:50px;align-items:start}#sfMk .wrap>.er{grid-column:1/-1}#sfMk .c1{position:sticky;top:94px}#sfMk .sj{flex-direction:column;gap:6px}#sfMk .sj button{width:100%}#sfMk .sj button b{flex:1;text-align:left}#sfMk .c3{position:sticky;top:94px;display:grid;gap:14px}#sfMk .pk{display:block}#sfMk .pk ul{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:7px;max-height:210px;overflow:auto}#sfMk .pk li{font-size:14px;line-height:1.35;color:var(--mut)}#sfMk .pk li b{color:var(--ink);display:block}#sfMk .opts{display:block}#sfMk .opts .op{margin-bottom:16px}#sfMk .op button{min-width:52px}#sfMk .mkb{position:static;border:0;background:none;padding:0;display:block}#sfMk .mkb p{display:none}#sfMk .mkb .go{width:100%}#sfMk .own{grid-template-columns:1fr}#sfMk .id{grid-template-columns:repeat(2,minmax(0,1fr))}#sfMk .any{max-width:620px}}',
    '@media (prefers-reduced-motion:reduce){#sfMk *,#sfMk *::after{animation:none!important;transition:none!important}}',
    /* buttons on the Quiz Studio and Flashcards pages */
    '.mk-in{position:relative;display:inline-flex;align-items:center;gap:10px;margin-top:14px;min-height:52px;padding:0 20px;border-radius:16px;border:1.5px solid rgba(255,255,255,.35);background:rgba(255,255,255,.14);color:#fff;font:800 15.5px Inter,system-ui,sans-serif;cursor:pointer}.mk-in:hover{background:rgba(255,255,255,.24)}.mk-in em{font-style:normal;font-size:12px;background:#ffd76a;color:#3a2800;border-radius:99px;padding:3px 9px}@media (max-width:719px){.mk-in{width:100%;justify-content:center}}'
    ,'#fcHome :has(>#fxTopic){display:none!important}'
    /* the same evening look as the rest of the app: one list, no boxes in boxes */
    ,'#sfMk,#sfMk.cards{--a:#e8583a;--soft:#fff0e8;--line:#e6e1f2;--ink:#1b1147;--mut:#5b5680;--tint:#fff;--bar:var(--rl,#0a1f66);background:var(--sky,#0e2a86) linear-gradient(transparent 30%,#8e3a7259 78%,#f0784a59) fixed}#sfMk.cards{--a:#0b7a6e;--soft:#e4f6f2}html.lap:not(.h2tab) #sfMk{background:#0b2c86 linear-gradient(#081c63,#1746c9) fixed}html.lap:not(.h2tab) #sfMk:not(.cards){--a:#1546d2;--soft:#eaf0ff}',
    '#sfMk .mkt{background:var(--bar)}#sfMk .mkt h1{font-size:22px}#sfMk .c2 .hd h2,#sfMk .any .hd h2{color:#fff;font-size:21px}#sfMk .hd small{display:flex;align-items:center;gap:8px;margin-top:5px;color:#fff;font:600 15px Inter}#sfMk .hd small .sp{width:16px;height:16px;border-width:2.5px;border-color:#ffffff59;border-top-color:#fff}#sfMk .lk{color:#fff;font-size:16px;text-decoration:underline;text-underline-offset:4px;flex:none}',
    '#sfMk .seg{background:#ffffff24;border:0;border-radius:20px}#sfMk .seg button{border-radius:16px;min-height:50px;color:#fff;font-size:16.5px}#sfMk .seg button[aria-pressed=true]{background:#fff;color:var(--ink)}',
    '#sfMk .sj{gap:10px}#sfMk .sj button{position:relative;flex-direction:column;justify-content:center;gap:5px;width:104px;min-height:112px;padding:8px 6px 10px;border:0;border-radius:24px;background:#ffffff21;color:#fff;font-size:15px;line-height:1.15}#sfMk .sj button i{height:56px}#sfMk .sj svg{display:block;width:56px;height:56px}#sfMk .sj button b{display:grid;place-items:center;min-height:2.3em;font-weight:700}#sfMk .sj button[aria-pressed=true]{background:var(--c);color:var(--i);box-shadow:inset 0 0 0 3px #fff}#sfMk .sj em{position:absolute;right:7px;top:7px;min-width:24px;padding:4px 7px;background:#fff;color:#1b1147;font-weight:800}',
    '#sfMk .tl{gap:0;overflow:hidden;border-radius:28px;background:#fff}#sfMk .t,#sfMk .t.some{border:0;border-radius:0}#sfMk .t+.t{border-top:1px solid var(--line)}#sfMk .t.some{background:var(--soft)}#sfMk .tn{min-height:66px}#sfMk .tn b{font-size:17px}#sfMk .tn small{font-size:14.5px}#sfMk .bx{border-radius:50%;width:28px;height:28px}#sfMk .cl{background:#fff}#sfMk .cl button{min-height:50px;font-size:16px}#sfMk .cl button .bx{border-radius:50%;width:24px;height:24px}#sfMk .cl .all{font-size:15.5px}',
    '#sfMk .box{border:0;border-radius:28px}#sfMk .lb{font-size:16.5px;font-weight:800}#sfMk .opts>div+div{margin-top:16px}#sfMk .op{margin-bottom:0;gap:6px;padding:5px;border-radius:18px;background:#f1eef8}#sfMk .op button{border:0;background:none;border-radius:14px;font-size:16.5px}#sfMk .op button[aria-pressed=true]{background:var(--a);color:#fff}#sfMk .own button{justify-content:center;border:0;background:#ffffff21;color:#fff;border-radius:20px;font-size:16px}#sfMk .own i{display:none}#sfMk .any input{border:0;border-radius:22px;height:64px;font-weight:600}#sfMk .id button{border:0;border-radius:20px;background:#ffffff21;color:#fff;font-size:16px;min-height:60px}#sfMk .emp{border:0;border-radius:28px}#sfMk .emp p{font-size:16.5px}',
    '#sfMk .mkb{background:var(--bar);border:0}#sfMk .mkb p,#sfMk .mkb p b{color:#fff;font-size:15.5px}#sfMk .go{border-radius:20px;min-height:58px;font-size:18px}#sfMk .go small{font-size:14.5px;opacity:1}#sfMk .go:disabled{background:#ffffff2e;color:#fff}#sfMk .full :is(h2,p){color:#fff}#sfMk .sm div{border:0;border-radius:20px}#sfMk .full .b2{background:#ffffff21;border:0;color:#fff;border-radius:20px;font-size:17px}#sfMk .pg{background:#ffffff33;border:0}#sfMk .pg b{background:#ffc83d}',
    '@media (min-width:720px){#sfMk .tl{grid-template-columns:repeat(2,minmax(0,1fr));gap:0}#sfMk .t:nth-child(2){border-top:0}#sfMk .t:nth-child(even){border-left:1px solid var(--line)}#sfMk .tl{align-items:stretch}#sfMk .t:last-child:nth-child(odd){grid-column:1/-1}#sfMk .sj button{width:118px}}@media (min-width:1080px){#sfMk .sj button{flex-direction:row;width:100%;min-height:66px;justify-content:flex-start;gap:12px;padding:6px 14px}#sfMk .sj button i,#sfMk .sj svg{width:46px;height:46px}#sfMk .sj button b{place-items:center start;min-height:0;font-size:16px}#sfMk .sj em{position:static}#sfMk .mkb{background:none}#sfMk .seg{grid-template-columns:1fr}}'
  ].join('\n');
  document.head.appendChild(css);

  /* ---------- picks ---------- */
  function P(s){ return X.pick[s] || (X.pick[s] = {}); }                 /* pick[subject][topic] = {all:true} or {c:{chapter:1}} */
  function parts(s, t){ return ((chOf(s).parts || {})[t] || []); }
  function count(s, t){ var p = P(s)[t], l = parts(s, t); if (!p) return 0; if (p.all) return l.length || 1; return Object.keys(p.c || {}).length; }
  function full(s, t){ var l = parts(s, t); return !!P(s)[t] && (!!P(s)[t].all || (l.length > 0 && count(s, t) === l.length)); }
  function tidy(s, t){ if (!count(s, t)) delete P(s)[t]; else if (full(s, t)) P(s)[t] = { all: true }; }
  function chosen(){ var o = []; (chOf(X.s).list || []).forEach(function(t){ if (!count(X.s, t)) return; var p = P(X.s)[t], l = parts(X.s, t); o.push({ t: t, all: full(X.s, t), c: p.all ? l.slice() : l.filter(function(c){ return p.c[c]; }) }); }); return o; }
  function nPicked(s){ return (chOf(s).list || []).filter(function(t){ return count(s, t); }).length; }

  /* ---------- drawing ---------- */
  function box(on, cls){ return '<span class="bx" aria-hidden="true">' + (on === 'mixed' ? '–' : on ? '✓' : '') + '</span>'; }
  function costText(){ if (owner()) return ''; if (plus()) return 'uses 2 credits'; return used(X.k) ? 'uses 2 credits' : '1 free this week'; }
  function noun(){ return X.k === 'cards' ? 'flashcards' : 'quiz'; }
  function topicsHtml(){
    var s = X.s, c = chOf(s), l = c.list || [];
    if (!s) return '<div class="emp"><h2>Add a subject first</h2><p>Your subjects come from your profile. ' + (X.k === 'cards' ? '</p><div class="rw"><button class="b2 p" data-m="prof">Add my subjects</button></div></div>' : 'You can also upload a page.</p><div class="rw"><button class="b2 p" data-m="prof">Add my subjects</button><button class="b2" data-m="upl">Upload &amp; study</button></div></div>');
    if (X.load[s]) return '<div class="emp" role="status"><span class="sp"></span><p>Getting the topics for ' + esc(s) + '…</p></div>';
    if (!l.length) return '<div class="emp"><h2>No topics for ' + esc(s) + ' yet</h2><p>Get the usual topics for your board and class, or take a photo of your own syllabus.</p><div class="rw"><button class="b2 p" data-m="fetch">Get my topics</button><button class="b2" data-m="syl">📷 Photo of my syllabus</button></div></div>';
    var all = l.every(function(t){ return full(s, t); });
    return '<div class="hd"><div><h2>Pick your topics</h2>' + (X.pl[s] ? '<small role="status"><span class="sp"></span>Finding the chapters inside them</small>' : '') + '</div><button class="lk" data-m="allt">' + (all ? 'Clear all' : 'Pick all topics') + '</button></div><div class="tl">' + l.map(function(t, i){
      var p = parts(s, t), n = count(s, t), f = full(s, t), op = !!X.open[s + '|' + t], st = f ? 'true' : n ? 'mixed' : 'false';
      return '<div class="t' + (n ? ' some' : '') + (op ? ' open' : '') + '"><div class="th"><button class="ck" role="checkbox" aria-checked="' + st + '" aria-label="Pick all of ' + esc(t) + '" data-m="t" data-i="' + i + '">' + box(f ? true : n ? 'mixed' : false) + '</button><button class="tn" aria-expanded="' + op + '" data-m="open" data-i="' + i + '"><span><b>' + esc(t) + '</b><small' + (n ? ' class="on"' : '') + '>' + (f ? (p.length ? 'All ' + p.length + ' chapters picked' : 'Whole topic picked') : n ? n + ' of ' + p.length + ' chapters picked' : p.length ? p.length + ' chapters' : X.pl[s] ? '' : 'Whole topic') + '</small></span>' + (p.length ? '<svg class="cv" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>' : '') + '</button></div>' +
        (op && p.length ? '<div class="cl"><button class="all" data-m="t" data-i="' + i + '">' + (f ? 'Clear these chapters' : 'Pick all ' + p.length + ' chapters') + '</button>' + p.map(function(c, j){ var on = !!P(s)[t] && (P(s)[t].all || (P(s)[t].c || {})[c]); return '<button role="checkbox" aria-checked="' + !!on + '" data-m="c" data-i="' + i + '" data-j="' + j + '"><span class="bw">' + box(on).replace('class="bx"', 'class="bx"' + (on ? ' style="background:var(--a);border-color:var(--a)"' : '')) + '</span><span>' + esc(c) + '</span></button>'; }).join('') + '</div>' : '') + '</div>';
    }).join('') + '</div>';
  }
  /* "Anything" quizzes are for fun: three a day, and every study quiz earns one more */
  function fun(){ var d = D(), k = new Date().toDateString(); if (!d.mkFun || d.mkFun.d !== k) d.mkFun = { d: k, n: 0, s: 0 }; return d.mkFun; }
  function funLeft(){ var f = fun(); return Math.max(0, 3 + f.s - f.n); }
  function funDone(){ return '<div class="emp"><div style="font-size:64px;line-height:1" aria-hidden="true">🥳</div><h2 style="margin-top:12px">You had great fun today!</h2><p>Now let’s win at school too. Make one quiz from your own topics and you get another fun one.</p><div class="rw"><button class="b2 p" data-m="tab" data-v="mine">Pick my topics</button></div></div>'; }
  function anyHtml(){ if (X.k === 'quiz' && !funLeft()) return funDone(); return '<div class="any"><div class="hd"><h2>What should it be about?</h2></div><input id="mkAny" maxlength="100" placeholder="' + (X.k === 'cards' ? 'For example: Parts of a cell' : 'For example: Football') + '" value="' + esc(X.any) + '" aria-label="Topic"><div class="id">' + IDEAS.map(function(x){ return '<button data-m="idea" data-v="' + x[1] + '"><i>' + x[0] + '</i>' + x[1] + '</button>'; }).join('') + '</div></div>'; }
  function summary(){
    if (X.tab === 'any') return X.any.trim() ? '<b>' + esc(X.any.trim()) + '</b>' : 'Type a topic or tap an idea';
    var l = chosen(), n = l.reduce(function(a, x){ return a + (x.c.length || 1); }, 0);
    return l.length ? '<b>' + l.length + (l.length === 1 ? ' topic' : ' topics') + ', ' + n + (n === 1 ? ' chapter' : ' chapters') + '</b> from ' + esc(X.s) : 'Pick a topic or a few chapters';
  }
  function ready(){ return X.tab === 'any' ? (X.k === 'cards' || funLeft() > 0) && X.any.trim().length > 1 : chosen().length > 0; }
  function goBtn(){ var c = costText(); return '<button class="go' + (X.hint ? ' hint' : '') + '" data-m="make"' + (ready() ? '' : ' disabled') + '>' + (X.hint ? '<span class="hnd" aria-hidden="true">👇</span>' : '') + (X.k === 'cards' ? 'Create flashcards' : 'Create quiz') + (c ? '<small>' + c + '</small>' : '') + '</button>'; }
  function draw(){
    if (!root) return; var y = root.scrollTop, sj = $('.sj', root), sx = sj ? sj.scrollLeft : 0, foc = document.activeElement && root.contains(document.activeElement) ? document.activeElement : null, fk = foc && foc.dataset ? [foc.dataset.m, foc.dataset.i, foc.dataset.j, foc.dataset.v].join('|') : '';
    root.className = X.k; var cards = X.k === 'cards', S = subs(), head = '<div class="mkt"><button class="bk" data-m="back" aria-label="Back">←</button><h1>' + (cards ? 'Create flashcards' : 'Create a quiz') + '</h1></div>';
    if (X.st === 'making') { root.innerHTML = head + '<div class="full" role="status"><div><div class="dk" aria-hidden="true"><i>' + (cards ? 'A' : '?') + '</i><i>' + (cards ? 'B' : 'A') + '</i><i>✓</i></div><h2>' + (cards ? 'Writing your flashcards' : 'Writing your quiz') + '</h2><p id="mkSay">Reading the chapters you picked…</p><div class="pg"><b></b></div></div></div>'; return; }
    if (X.st === 'ready') { root.innerHTML = head + readyHtml(); return; }
    root.innerHTML = head + '<div class="wrap">' + (X.err ? '<div class="er" role="alert">' + esc(X.err) + (X.need ? '<div class="rw"><button data-m="plus">See Plus</button><button class="w" data-m="buy">Buy credits</button></div>' : '') + '</div>' : '') +
      '<div class="c1">' + (X.tab === 'any' ? '' : '<div class="seg" style="margin-bottom:14px"><button aria-pressed="true" data-m="tab" data-v="mine">My topics</button><button data-m="upl">Upload &amp; study</button></div>') + (X.tab === 'mine' && S.length ? '<div class="sj">' + S.map(function(s){ var n = nPicked(s); return '<button aria-pressed="' + (s === X.s) + '" data-m="s" data-v="' + esc(s) + '"' + tint(s) + '><i>' + (window.sfArt ? sfArt(s) : emo(s)) + '</i><b>' + esc(s) + '</b>' + (n ? '<em>' + n + '</em>' : '') + '</button>'; }).join('') + '</div>' : '') + '</div>' +
      '<div class="c2">' + (X.tab === 'any' ? anyHtml() : topicsHtml()) + '</div>' +
      '<div class="c3"><div class="box"><div class="pk" style="margin-bottom:16px"><h2>Your picks</h2>' + (X.tab === 'mine' && chosen().length ? '<ul>' + chosen().map(function(x){ return '<li><b>' + esc(x.t) + '</b>' + (x.all ? 'All chapters' : esc(x.c.join(', '))) + '</li>'; }).join('') + '</ul>' : '<p style="margin:8px 0 0;font-size:14px;color:var(--mut)">' + summary() + '</p>') + '</div><div class="opts"><div><span class="lb">' + (cards ? 'How many cards?' : 'How many questions?') + '</span><div class="op">' + (cards ? [10, 15, 20, 30] : [5, 10, 15, 20]).map(function(n){ return '<button aria-pressed="' + (X.n === n) + '" data-m="n" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div></div>' +
        (cards ? '' : '<div><span class="lb">How hard?</span><div class="op">' + [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']].map(function(d){ return '<button aria-pressed="' + (X.diff === d[0]) + '" data-m="d" data-v="' + d[0] + '">' + d[1] + '</button>'; }).join('') + '</div></div>') + '</div></div>' +
        '<div class="own"><button data-m="own"><i>✏️</i>' + (cards ? 'Write my own cards' : 'Write my own questions') + '</button>' + (X.tab === 'mine' ? '<button data-m="syl"><i>📷</i>Change my topics with a photo</button>' : '') + '</div>' +
        '<div class="mkb"><p>' + summary() + '</p>' + goBtn() + '</div></div></div>';
    root.scrollTop = y; var s2 = $('.sj', root); if (s2) s2.scrollLeft = sx;
    if (fk && fk !== '|||') { var el = [].slice.call(root.querySelectorAll('[data-m]')).filter(function(e){ return [e.dataset.m, e.dataset.i, e.dataset.j, e.dataset.v].join('|') === fk; })[0]; if (el) el.focus({ preventScroll: true }); }
    var a = $('#mkAny', root); if (a) { a.oninput = function(){ X.any = a.value; var b = $('.mkb', root); b.innerHTML = '<p>' + summary() + '</p>' + goBtn(); var q = $('.pk p', root); if (q) q.innerHTML = summary(); }; a.onkeydown = function(e){ if (e.key === 'Enter' && ready()) make(); }; }
  }
  function readyHtml(){
    var r = X.res, cards = X.k === 'cards';
    return '<div class="full"><div><div class="rd" aria-hidden="true">' + (cards ? '🗂️' : '🎯') + '</div><h2 style="margin-top:14px">' + (cards ? r.list.length + ' flashcards are ready' : 'Your quiz is ready') + '</h2><p>' + esc(r.title) + (cards ? '' : ', ' + r.list.length + ' questions') + '. Saved for you.' + (r.shared ? ' Another student on your course already made this one, so it came straight away.' : '') + '</p>' + (!cards && X.tab === 'any' && funLeft() < 2 ? '<p><b>' + (funLeft() ? 'One more fun quiz today, then let’s study together!' : 'That was your last fun one for today. Your own topics are next!') + '</b></p>' : '') + '<div class="sm">' + r.list.slice(0, 2).map(function(q){ return '<div><b>' + esc(q.front || q.question) + '</b>' + (cards ? '<span>' + esc(q.back) + '</span>' : '') + '</div>'; }).join('') + '</div><button class="go" data-m="play">' + (cards ? 'Study them now' : 'Play now') + '</button><button class="b2" data-m="more">Make another one</button></div></div>';
  }

  /* ---------- topics and chapters ---------- */
  function load(s){
    if (!s) return; var c = chOf(s);
    if (!(c.list || []).length) {
      if (X.load[s]) return; X.load[s] = 1; draw(); var p = prof();
      return post('/api/quizbank', { action: 'chapters', subject: s, syllabus: p.curriculum || p.level || '', grade: p.grade || '' }).then(function(j){ if (j.__ok && Array.isArray(j.chapters)) { c.list = j.chapters.slice(0, 30); c.src = 'suggested'; save(); } }).catch(function(){}).then(function(){ if (!X) return; X.load[s] = 0; if (!(c.list || []).length) X.err = 'Could not get the topics for ' + s + '. Check your internet, or try again in a minute.'; draw(); if ((c.list || []).length) load(s); });
    }
    if (c.list.some(function(t){ return !parts(s, t).length; }) && !X.pl[s] && window.sfTopicChapters) { X.pl[s] = 1; draw(); sfTopicChapters(s).catch(function(){}).then(function(){ if (!X) return; X.pl[s] = 0; X.plDone = X.plDone || {}; if (!X.st) draw(); }); }
  }

  /* ---------- make ---------- */
  var SAY = ['Reading the chapters you picked…', 'Choosing the ideas that come up in exams…', 'Writing the questions…', 'Checking every answer…', 'Nearly there…'], sayT = 0;
  function make(){
    if (!ready() || X.st) return;
    var p = prof(), d = D(), have = (d.mkHave || []), me = X;
    var pick = { board: p.curriculum || p.board || p.syllabus || '', grade: p.grade || p.level || '', count: X.n, diff: X.diff, have: have.slice(-60) };
    if (X.tab === 'any') pick.any = X.any.trim(); else { pick.subject = X.s; pick.topics = chosen().map(function(x){ return { t: x.t, c: x.c }; }); }
    X.st = 'making'; X.err = ''; X.need = false; X.hint = false; draw(); root.scrollTop = 0;
    var n = 0; clearInterval(sayT); function tick(){ var a = $('#mkSay', root), b = $('.pg b', root); if (a) a.textContent = SAY[Math.min(n, SAY.length - 1)].replace('questions', me.k === 'cards' ? 'cards' : 'questions'); if (b) b.style.width = Math.min(94, 12 + n * 19) + '%'; n++; } setTimeout(tick, 60); sayT = setInterval(tick, 3600);
    post('/api/ai', { purpose: X.k === 'cards' ? 'aicards' : 'aiquiz', pick: pick }).then(function(j){
      clearInterval(sayT); if (X !== me) return;
      if (!j.__ok || !Array.isArray(j.list)) { X.st = ''; X.need = !!(j.plus || j.credits || j.limit); if (j.aiquizUsed) setUsed(X.k); X.err = j.error || 'Could not make it this time. Try again.'; draw(); root.scrollTop = 0; return; }
      if (!plus()) setUsed(X.k);
      if (X.k === 'quiz') { var F = fun(); if (pick.any) F.n++; else F.s++; }
      d.mkHave = have.concat(j.id).slice(-80);
      X.res = j; keep(j, pick); X.st = 'ready'; draw(); root.scrollTop = 0;
      try { window.sfTrack && sfTrack(X.k === 'cards' ? 'made_cards' : 'made_quiz'); } catch (e) {}
    }).catch(function(){ clearInterval(sayT); if (X !== me) return; X.st = ''; X.err = navigator.onLine === false ? 'You’re offline. Connect to the internet and try again.' : 'Could not make it this time. Check your internet and try again.'; draw(); });
  }
  function id(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function keep(j, pick){
    var d = D(), title = j.title || pick.any || X.s;
    if (X.k === 'cards') {
      d.flashcards = d.flashcards || []; d.fcmeta = d.fcmeta && typeof d.fcmeta === 'object' ? d.fcmeta : {}; var name = title, k = 2; while (d.fcmeta[name]) name = title + ' ' + k++;
      j.list.forEach(function(c){ d.flashcards.push({ id: id(), front: c.front, back: c.back, learned: false, lv: 0, set: name }); });
      d.fcmeta[name] = { emoji: pick.subject ? emo(pick.subject) : '✨', color: '#0d9488', created: Date.now(), last: Date.now(), keep: true, subject: pick.subject || '' }; X.set = name; save();
      try { StudyFlowCards.refresh(); } catch (e) {}
    } else {
      var q = { id: id(), title: title, subject: pick.subject || '', topic: title, difficulty: X.diff, emoji: pick.subject ? emo(pick.subject) : '✨', color: '#1546d2', created: Date.now(), questions: j.list.map(function(x){ return { id: id(), text: x.question, options: x.options, correct: x.correctIndex, time: x.seconds || 25, explain: x.explanation || '' }; }) };
      try { customQuizzes.unshift(q); saveCustomQuizzes(); } catch (e) {}
      X.quiz = Object.assign({ mine: true, ai: true }, q); try { window.dispatchEvent(new Event('kq:home')); } catch (e) {}
    }
  }

  /* ---------- open and close ---------- */
  function open(kind, o){
    o = o || {}; if (root) shut(true);
    if (o.any === '') { try { go('quiz'); } catch (x) {} setTimeout(function(){ var a = $('#kqTopic'); if (a) { a.scrollIntoView({ block: 'center' }); a.focus({ preventScroll: true }); } }, 350); return; } /* any topic at all is typed on the Quiz page */
    kind = kind === 'cards' ? 'cards' : 'quiz'; var S = subs();
    X = { k: kind, tab: kind === 'cards' ? 'mine' : o.any != null ? 'any' : 'mine', s: o.subject && S.indexOf(o.subject) >= 0 ? o.subject : nextSub(S), any: o.any || '', pick: {}, open: {}, load: {}, pl: {}, n: kind === 'cards' ? 15 : 10, diff: 'medium', st: '', err: '', hint: !!o.hint };
    root = document.createElement('div'); root.id = 'sfMk'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', kind === 'cards' ? 'Create flashcards' : 'Create a quiz');
    root.addEventListener('click', click); document.body.appendChild(root); document.body.classList.add('sfmk-on');
    try { history.pushState({ sfmk: 1 }, ''); } catch (e) {}
    draw(); if (X.tab === 'mine') { load(X.s); if (o.hint) { var l = chOf(X.s).list || [], t = l.filter(function(x){ return !(chOf(X.s).done || {})[x]; })[0] || l[0]; if (t) { P(X.s)[t] = { all: true }; X.open[X.s + '|' + t] = 1; draw(); } } }
    if (o.go && ready()) make();
  }
  /* the subject of the nearest exam first */
  function nextSub(S){ try { var t = new Date().toISOString().slice(0, 10), e = (D().exams || []).filter(function(x){ return x.date >= t && S.indexOf(x.subject) >= 0; }).sort(function(a, b){ return a.date < b.date ? -1 : 1; })[0]; return e ? e.subject : S[0] || ''; } catch (e) { return S[0] || ''; } }
  function shut(quiet){ clearInterval(sayT); if (root) root.remove(); root = null; X = null; document.body.classList.remove('sfmk-on'); if (!quiet && history.state && history.state.sfmk) try { history.back(); } catch (e) {} }
  addEventListener('popstate', function(){ if (root) shut(true); });
  addEventListener('keydown', function(e){ if (e.key === 'Escape' && root && !X.st) { e.stopPropagation(); shut(); } }, true);
  function click(e){
    var b = e.target.closest('[data-m]'); if (!b || !X) return; var m = b.dataset.m, v = b.dataset.v, t = b.dataset.i != null ? (chOf(X.s).list || [])[+b.dataset.i] : null;
    if (m === 'back') { if (X.st === 'ready') { X.st = ''; X.pick = {}; return draw(); } return shut(); }
    if (m === 'tab') { X.tab = v; X.err = ''; draw(); if (v === 'mine') load(X.s); else if (innerWidth >= 720) { var a = $('#mkAny', root); a && a.focus(); } return; }
    if (m === 's') { X.s = v; X.err = ''; draw(); return load(v); }
    if (m === 'prof') { shut(); return setTimeout(function(){ try { go('settings'); } catch (x) {} }, 120); }
    if (m === 'upl') { shut(); return setTimeout(function(){ try { go('upload'); scrollTo(0, 0); } catch (x) {} }, 120); }
    if (m === 'fetch') return load(X.s);
    if (m === 'syl') { shut(); return setTimeout(function(){ try { sfSyllabus.open(); } catch (x) {} }, 120); }
    if (m === 'open') { var k = X.s + '|' + t; if (!parts(X.s, t).length) { if (count(X.s, t)) delete P(X.s)[t]; else P(X.s)[t] = { all: true }; } else X.open[k] = !X.open[k]; return draw(); }
    if (m === 't') { if (full(X.s, t)) delete P(X.s)[t]; else { P(X.s)[t] = { all: true }; if (b.classList.contains('ck') && parts(X.s, t).length && innerWidth >= 720) X.open[X.s + '|' + t] = X.open[X.s + '|' + t]; } return draw(); }
    if (m === 'c') { var c = parts(X.s, t)[+b.dataset.j], p = P(X.s)[t]; if (!p) p = P(X.s)[t] = { c: {} }; if (p.all) { p = P(X.s)[t] = { c: {} }; parts(X.s, t).forEach(function(x){ p.c[x] = 1; }); } if (p.c[c]) delete p.c[c]; else p.c[c] = 1; tidy(X.s, t); return draw(); }
    if (m === 'allt') { var l = chOf(X.s).list || [], all = l.every(function(x){ return full(X.s, x); }); X.pick[X.s] = {}; if (!all) l.forEach(function(x){ P(X.s)[x] = { all: true }; }); return draw(); }
    if (m === 'n') { X.n = +v; return draw(); } if (m === 'd') { X.diff = v; return draw(); }
    if (m === 'idea') { X.any = v; return draw(); }
    if (m === 'make') return make();
    if (m === 'more') { X.st = ''; X.res = null; X.pick = {}; X.any = ''; return draw(); }
    if (m === 'plus' || m === 'buy') { shut(); return setTimeout(function(){ try { go('premium'); } catch (x) {} if (m === 'buy') setTimeout(function(){ var c = document.getElementById('pp2cr'); c && c.scrollIntoView({ block: 'center' }); }, 1300); }, 120); }
    if (m === 'own') { var ck = X.k === 'cards'; shut(); return setTimeout(function(){ try { if (ck) { go('flashcards'); var n = document.querySelector('#fcHome [data-fc="new"]'); n && n.click(); } else { go('quiz'); StudyFlowQuizEditor.open(null); } window.scrollTo(0, 0); } catch (x) {} }, 120); }
    if (m === 'play') { var q = X.quiz, set = X.set, cd = X.k === 'cards'; shut(); return setTimeout(function(){ try { go(cd ? 'flashcards' : 'quiz'); if (cd) StudyFlowCards.learn(set); else StudyFlowQuiz.choose(q); } catch (x) {} }, 150); }
  }

  /* ---------- the way in: every "create" button in the app opens this page ---------- */
  document.addEventListener('click', function(e){
    var t = e.target.closest && e.target.closest('[data-qm="create"],#kqGen,[data-fc="aimake"],[data-fc="ai"],[data-mk-open]'); if (!t || root && root.contains(t)) return;
    e.preventDefault(); e.stopImmediatePropagation(); var a = $('#kqTopic'), f = $('#fxTopic'), v;
    if (t.id === 'kqGen') { v = a && a.value.trim(); open('quiz', v ? { any: v, go: true } : {}); if (a) a.value = ''; }
    else if (t.dataset.fc) { v = f && t.dataset.fc === 'aimake' && f.value.trim(); open('cards', v ? { any: v, go: true } : {}); if (f) f.value = ''; }
    else open(t.dataset.mkOpen || 'quiz');
  }, true);
  document.addEventListener('keydown', function(e){ if (e.key === 'Enter' && e.target && e.target.id === 'kqTopic') { e.preventDefault(); e.stopImmediatePropagation(); var g = document.getElementById('kqGen'); g && g.click(); } }, true);
  function buttons(){
    [['#kqHome .qa-hero', 'quiz', '🗂️ Create from my chapters'], ['#fcHome .fx-hero .fx-l', 'cards', '🗂️ Create from my chapters']].forEach(function(x){
      var h = document.querySelector(x[0]); if (!h) return; var b = h.querySelector('.mk-in');
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = 'mk-in'; b.dataset.mkOpen = x[1]; b.innerHTML = '<span>' + x[2] + '</span><em></em>'; h.appendChild(b); }
      var tx = owner() || plus() ? '' : used(x[1]) ? '' : '1 free', em = b.querySelector('em'); if (em.textContent !== tx) em.textContent = tx; em.hidden = !tx;
    });
  }
  setInterval(buttons, 700); if (document.readyState !== 'loading') buttons(); else document.addEventListener('DOMContentLoaded', buttons);
  window.sfMake = { open: open, close: function(){ if (root) shut(); }, isOpen: function(){ return !!root; } };
})();
