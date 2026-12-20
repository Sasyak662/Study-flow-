/* Quiz Studio (design A) and Flashcards (green design).
   Quiz Studio: rearranges the existing #kqHome pieces into the new layout; every button keeps its own code.
   Flashcards: the home screen of #fcHome is drawn by the flashcards script; this file only styles it. */
(function () {
  if (window.__studio2) return; window.__studio2 = 1;
  var css = document.createElement('style'); css.id = 'sf-studio2-css';
  css.textContent = [
    /* tabs: laptop only */
    'html:not(.lap) body #page-quiz#page-quiz#page-quiz#page-quiz#page-quiz>.sfm-tabs,html:not(.lap) body #page-flashcards#page-flashcards#page-flashcards#page-flashcards#page-flashcards>.sfm-tabs{display:none!important}',
    'html.lap body :is(#page-quiz,#page-flashcards)>.sfm-tabs.sfm-tabs{max-width:440px!important;margin:0 0 16px!important;background:#e8edf7!important;border-radius:16px!important;padding:5px!important;gap:6px!important;border:0!important;box-shadow:none!important}',
    'html.lap :is(#page-quiz,#page-flashcards)>.sfm-tabs button{border-radius:12px;font:800 15px Inter,system-ui,sans-serif;padding:10px;color:#4b5878;background:transparent;box-shadow:none}',
    'html.lap #page-quiz>.sfm-tabs button.on{background:#fff;color:#1546d2;box-shadow:0 6px 14px -8px rgba(15,30,80,.45)}',
    'html.lap #page-flashcards>.sfm-tabs button.on{background:#fff;color:#0b6b61;box-shadow:0 6px 14px -8px rgba(5,60,55,.45)}',

    /* ---------- Quiz Studio ---------- */
    'html body #page-quiz>#kqHome.qa.kqz{--qa-ink:#0f1b44!important}',
    'html body #page-quiz>#kqHome.qa.kqz>.rd-head,html body #page-quiz>#kqHome.qa.kqz>.kq-hero,html body #page-quiz>#kqHome.qa.kqz>#sfDQ,html body #page-quiz>#kqHome.qa.kqz>.rd-subj,html body #page-quiz>#kqHome.qa.kqz .rd-play>.kqz-mode,html body #page-quiz>#kqHome.qa.kqz .rd-all{display:none!important}',
    'html body #page-quiz>#kqHome.qa.kqz>.qa-hero{order:0!important;position:relative!important;overflow:hidden!important;color:#fff!important;border-radius:28px!important;padding:22px 22px 26px!important;margin:0 0 6px!important;background:radial-gradient(60% 90% at 100% 0%,rgba(255,215,106,.42),transparent 60%),linear-gradient(155deg,#0b2a86 0%,#1546d2 55%,#2f7bff 100%)!important;box-shadow:0 22px 44px -26px rgba(12,40,140,.8)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-ring{position:absolute!important;left:-60px!important;bottom:-110px!important;width:240px!important;height:240px!important;border-radius:50%!important;border:30px solid rgba(255,255,255,.06)!important;pointer-events:none!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-art{position:absolute!important;right:18px!important;top:16px!important;width:120px!important;height:110px!important;pointer-events:none!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-art i{position:absolute!important;width:70px!important;height:88px!important;border-radius:14px!important;display:grid!important;place-items:center!important;font:800 28px Inter,system-ui,sans-serif!important;font-style:normal!important;box-shadow:0 14px 24px -10px rgba(0,0,0,.45)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-art .a{right:30px!important;top:14px!important;background:#ffd76a!important;color:#5a3d00!important;transform:rotate(-12deg)!important}html body #page-quiz>#kqHome.qa.kqz .qa-art .b{right:0!important;top:2px!important;background:#fff!important;color:#1546d2!important;transform:rotate(9deg)!important}',
    '@media (prefers-reduced-motion:no-preference){#kqHome.qa .qa-art .b{animation:qaBob 4.5s ease-in-out infinite}}@keyframes qaBob{50%{transform:rotate(6deg) translateY(-5px)}}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-k{position:relative!important;display:block!important;font:700 13px Inter,system-ui,sans-serif!important;color:#bcd0ff!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-h{position:relative!important;margin:4px 0 0!important;font:800 32px/1.06 "Plus Jakarta Sans",Inter,system-ui,sans-serif!important;letter-spacing:-1px!important;color:#fff!important;max-width:75%!important}html body #page-quiz>#kqHome.qa.kqz .qa-h span{color:#ffd76a!important}',
    /* the topic box (existing .kq-ai, moved here) */
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero .kq-ai{position:relative!important;margin:18px 0 0!important;padding:0!important;background:none!important;border:0!important;box-shadow:none!important;display:grid!important;grid-template-columns:minmax(0,1fr) auto!important;gap:8px 0!important;align-items:center!important;max-width:640px!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero .kq-ai>*{grid-column:1/-1!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero #kqTopic{grid-column:1!important;grid-row:1!important;margin:0!important;height:56px!important;border:0!important;border-radius:18px 0 0 18px!important;padding:0 6px 0 18px!important;font:500 16px Inter,system-ui,sans-serif!important;color:#0f1b44!important;background:#fff!important;box-shadow:none!important;outline:0!important;width:100%!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero #kqGen{grid-column:2!important;grid-row:1!important;margin:0!important;height:56px!important;width:auto!important;border-radius:0 18px 18px 0!important;padding:0 8px 0 0!important;background:#fff!important;box-shadow:none!important;border:0!important;font-size:0!important;color:transparent!important;min-width:0!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero #kqGen::after{content:"Play ▶"!important;display:inline-block!important;font:800 15.5px Inter,system-ui,sans-serif!important;color:#2e2100!important;background:linear-gradient(180deg,#ffe07a,#f6b93b)!important;padding:12px 20px!important;border-radius:14px!important;box-shadow:inset 0 -3px 0 rgba(0,0,0,.1)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero #kqGen:disabled::after{content:"Making…"!important;filter:saturate(.6)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero .kq-ai:focus-within #kqTopic,html body #page-quiz>#kqHome.qa.kqz .qa-hero .kq-ai:focus-within #kqGen{box-shadow:0 0 0 0 transparent!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero .kq-ai::before{content:""!important;grid-column:1/-1!important;grid-row:1!important;height:56px!important;border-radius:18px!important;box-shadow:0 18px 36px -16px rgba(5,20,80,.75)!important;pointer-events:none!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero .kq-ai:focus-within::before{box-shadow:0 0 0 4px rgba(255,215,106,.55),0 18px 36px -16px rgba(5,20,80,.75)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero #sfKqOpt{justify-self:start!important;color:#dbe6ff!important;font:700 13.5px Inter,system-ui,sans-serif!important;background:rgba(255,255,255,.12)!important;border:1px solid rgba(255,255,255,.2)!important;border-radius:99px!important;padding:6px 13px!important;margin:4px 0 0!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero #kqGenMsg{color:#c3d3ff!important;font:500 12.5px Inter,system-ui,sans-serif!important;text-align:left!important;margin:0!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-hero .kq-ai :is(label,.field,select,.kq-opt,.sf-kqo){color:#fff!important}',
    /* section headings */
    'html body #page-quiz>#kqHome.qa.kqz .qa-sec{order:1!important;display:flex!important;align-items:baseline!important;justify-content:space-between!important;margin:20px 0 10px!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-sec h3,html body #page-quiz>#kqHome.qa.kqz>.kq-sec h3{font:800 18px "Plus Jakarta Sans",Inter,system-ui,sans-serif!important;color:var(--qa-ink)!important;margin:0!important}',
    'html body #page-quiz>#kqHome.qa.kqz>.kq-sec.kqz-feat{margin-top:20px!important}',
    /* mode tiles */
    'html body #page-quiz>#kqHome.qa.kqz>.qa-modes{order:1!important;display:grid!important;grid-template-columns:repeat(2,minmax(0,1fr))!important;gap:11px!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-mode{position:relative!important;overflow:hidden!important;border:0!important;border-radius:24px!important;padding:14px!important;height:132px!important;color:#fff!important;text-align:left!important;cursor:pointer!important;display:flex!important;flex-direction:column!important;justify-content:flex-end!important;box-shadow:0 14px 26px -16px rgba(10,20,60,.7)!important;transition:transform .15s,box-shadow .15s!important;font-family:Inter,system-ui,sans-serif!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-mode:hover{transform:translateY(-2px)!important;box-shadow:0 18px 30px -16px rgba(10,20,60,.75)!important}html body #page-quiz>#kqHome.qa.kqz .qa-mode:active{transform:scale(.98)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-mode .big{position:absolute!important;right:-4px!important;top:-2px!important;font-size:56px!important;line-height:1!important;filter:drop-shadow(0 8px 10px rgba(0,0,0,.25))!important;transform:rotate(8deg)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-mode .pill{position:absolute!important;left:12px!important;top:12px!important;background:rgba(255,255,255,.22)!important;border-radius:99px!important;padding:3px 9px!important;font:800 11px Inter,system-ui,sans-serif!important}html body #page-quiz>#kqHome.qa.kqz .qa-mode .pill.g{background:#ffd34d!important;color:#3a2a00!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-mode b{font:800 17px Inter,system-ui,sans-serif!important;position:relative!important}html body #page-quiz>#kqHome.qa.kqz .qa-mode small{font:600 12.5px Inter,system-ui,sans-serif!important;opacity:.9!important;position:relative!important}',
    'html body #page-quiz>#kqHome.qa.kqz .qa-m1{background:linear-gradient(150deg,#1546d2,#3b8cf0)!important}html body #page-quiz>#kqHome.qa.kqz .qa-m2{background:linear-gradient(150deg,#c2410c,#f97316)!important}html body #page-quiz>#kqHome.qa.kqz .qa-m3{background:linear-gradient(150deg,#0f766e,#14b8a6)!important}html body #page-quiz>#kqHome.qa.kqz .qa-m4{background:linear-gradient(150deg,#a16207,#eab308)!important}',
    'html body #page-quiz>#kqHome.qa.kqz>.qa-subj{order:1!important;display:none!important;flex-wrap:wrap!important;gap:8px!important;margin-top:10px!important}html body #page-quiz>#kqHome.qa.kqz>.qa-subj.on{display:flex!important}',
    'html body #page-quiz>#kqHome.qa.kqz>.qa-subj button{border:0!important;border-radius:14px!important;padding:11px 15px!important;background:#fff!important;color:#0f1b44!important;font:800 14px Inter,system-ui,sans-serif!important;box-shadow:0 6px 16px -12px rgba(26,43,107,.6)!important;cursor:pointer!important}html body #page-quiz>#kqHome.qa.kqz>.qa-subj button:hover{background:#eef3ff!important}',
    /* search for existing quizzes */
    'html body #page-quiz>#kqHome.qa.kqz>#sfFind{order:2!important;margin:20px 0 0!important}',
    /* popular quizzes: picture cards */
    'html body #page-quiz>#kqHome.qa.kqz .rd-play{gap:11px!important}',
        'html body #page-quiz>#kqHome.qa.kqz .rd-play>.kq-card:hover{transform:translateY(-2px)!important}',
        'html body #page-quiz>#kqHome.qa.kqz .rd-play>.kq-card:nth-of-type(6n+1) .kq-cover{background:linear-gradient(150deg,#1e3a8a,#3b82f6)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .rd-play>.kq-card:nth-of-type(6n+2) .kq-cover{background:linear-gradient(150deg,#b91c1c,#f97316)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .rd-play>.kq-card:nth-of-type(6n+3) .kq-cover{background:linear-gradient(150deg,#15803d,#4ade80)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .rd-play>.kq-card:nth-of-type(6n+4) .kq-cover{background:linear-gradient(150deg,#0e7490,#22d3ee)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .rd-play>.kq-card:nth-of-type(6n+5) .kq-cover{background:linear-gradient(150deg,#c2410c,#f59e0b)!important}',
    'html body #page-quiz>#kqHome.qa.kqz .rd-play>.kq-card:nth-of-type(6n) .kq-cover{background:linear-gradient(150deg,#0f766e,#2dd4bf)!important}',
        /* phone: popular quizzes scroll sideways */
    'html:not(.lap) body #page-quiz>#kqHome.qa.kqz .rd-play{display:flex!important;overflow-x:auto!important;scroll-snap-type:x mandatory!important;scroll-padding-left:16px!important;margin:0 -16px!important;padding:2px 16px 12px!important;scrollbar-width:none!important}',
    'html:not(.lap) body #page-quiz>#kqHome.qa.kqz .rd-play::-webkit-scrollbar{display:none!important}',
    'html:not(.lap) body #page-quiz>#kqHome.qa.kqz .rd-play>.kq-card{flex:0 0 150px!important;scroll-snap-align:start!important;display:block!important}',
    /* laptop layout: main column + side column */
    'html.lap body #page-quiz>#kqHome.qa.kqz{display:grid!important;grid-template-columns:minmax(0,1fr) 340px!important;column-gap:26px!important;align-items:start!important}',
    'html.lap body #page-quiz>#kqHome.qa.kqz>*{grid-column:1!important}',
    'html.lap body #page-quiz>#kqHome.qa.kqz>.qa-hero{grid-column:1/-1!important;padding:28px 34px 34px!important;margin-bottom:8px!important}',
    'html.lap body #page-quiz>#kqHome.qa.kqz .qa-h{font-size:46px!important;max-width:none!important}',
    'html.lap body #page-quiz>#kqHome.qa.kqz .qa-art{right:90px!important;top:40px!important;transform:scale(1.25)!important;transform-origin:right top!important}',
    'html.lap body #page-quiz>#kqHome.qa.kqz>.qa-modes{grid-template-columns:repeat(4,minmax(0,1fr))!important}',
    'html.lap body #page-quiz>#kqHome.qa.kqz .qa-mode{height:148px!important}',
    'html.lap body #page-quiz>#kqHome.qa.kqz .rd-play{display:grid!important;grid-template-columns:repeat(4,minmax(0,1fr))!important;overflow:visible!important}',
    'html.lap body #page-quiz>#kqHome.qa.kqz>.qa-yq{grid-column:2!important;grid-row:2!important;margin:20px 0 10px!important}',
    'html.lap body #page-quiz>#kqHome.qa.kqz>#kqMine{grid-column:2!important;grid-row:3/span 40!important;grid-template-columns:1fr!important}',
    'html.lap body #page-quiz>#kqHome.qa.kqz>#kqMine>.kq-card{border-radius:20px!important}',

    /* ---------- Flashcards ---------- */
    '#fcHome .fx-hero{position:relative;overflow:hidden;color:#fff;border-radius:28px;padding:24px 22px 26px;min-height:230px;background:radial-gradient(60% 90% at 88% 6%,rgba(255,215,106,.35),transparent 60%),linear-gradient(150deg,#053f3a 0%,#0b6b61 55%,#14a596 100%);box-shadow:0 22px 44px -26px rgba(5,63,58,.85)}',
    '#fcHome .fx-dots{position:absolute;inset:0;background-image:radial-gradient(rgba(255,255,255,.09) 1.5px,transparent 1.6px);background-size:22px 22px;pointer-events:none}',
    '#fcHome .fx-l{position:relative;max-width:620px}',
    '#fcHome .fx-l small{font:700 13px Inter,system-ui,sans-serif;color:#a7e9de}',
    '#fcHome .fx-l h2{margin:4px 0 0;font:800 32px/1.06 "Plus Jakarta Sans",Inter,system-ui,sans-serif;letter-spacing:-1px;color:#fff}#fcHome .fx-l h2 span{color:#ffd76a}',
    '#fcHome .fx-make{margin-top:18px;background:#fff;border-radius:18px;padding:6px 6px 6px 16px;display:flex;align-items:center;gap:8px;box-shadow:0 18px 36px -16px rgba(0,40,35,.7)}',
    '#fcHome .fx-make:focus-within{box-shadow:0 0 0 4px rgba(255,215,106,.55),0 18px 36px -16px rgba(0,40,35,.7)}',
    '#fcHome .fx-make input{flex:1;min-width:0;border:0;outline:0;background:none;font:500 16px Inter,system-ui,sans-serif;color:#0b2a2a;padding:10px 0}',
    '#fcHome .fx-go{border:0;cursor:pointer;background:linear-gradient(180deg,#ffe07a,#f6b93b);color:#2e2100;font:800 15px Inter,system-ui,sans-serif;padding:12px 16px;border-radius:14px;box-shadow:inset 0 -3px 0 rgba(0,0,0,.1);white-space:nowrap}',
    '#fcHome .fx-alt{display:flex;flex-wrap:wrap;gap:8px 16px;margin-top:12px}',
    '#fcHome .fx-alt button{border:0;background:none;color:#d4f3ee;font:700 13.5px Inter,system-ui,sans-serif;padding:4px 0;cursor:pointer}#fcHome .fx-alt button:hover{color:#fff;text-decoration:underline}',
    '#fcHome .fx-stack{position:absolute;right:46px;top:30px;width:300px;height:190px;cursor:pointer;border:0;background:none;padding:0;text-align:left}',
    '#fcHome .fx-c{display:block;position:absolute;inset:0;border-radius:22px;background:#fff;box-shadow:0 22px 40px -18px rgba(0,30,25,.7);transition:transform .25s}',
    '#fcHome .fx-c.c3{transform:rotate(8deg) translate(24px,10px);background:#ffe9a8}#fcHome .fx-c.c2{transform:rotate(3deg) translate(11px,4px);background:#d9f6f0}',
    '#fcHome .fx-c.c1{transform:rotate(-4deg);color:#0b2a2a;padding:20px 22px;display:flex;flex-direction:column}',
    '#fcHome .fx-stack:hover .c1{transform:rotate(-2deg) translateY(-4px)}',
    '#fcHome .fx-c.c1 em{font-style:normal;font:800 11.5px Inter,system-ui,sans-serif;color:#0b8a7c;background:#e3f8f4;padding:4px 10px;border-radius:99px;align-self:flex-start;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '#fcHome .fx-c.c1 b{font:800 21px/1.22 "Plus Jakarta Sans",Inter,system-ui,sans-serif;margin-top:12px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}',
    '#fcHome .fx-c.c1 .ft{margin-top:auto;display:flex;justify-content:space-between;color:#6b817e;font:700 13px Inter,system-ui,sans-serif}',
    '#fcHome .fx-body{display:grid;grid-template-columns:minmax(0,1fr);gap:0 26px;margin-top:20px}',
    '#fcHome .fx-due{border-radius:24px;background:#fff;border:1px solid #dcece9;padding:16px 18px;display:flex;gap:16px;align-items:center;box-shadow:0 10px 26px -18px #0b4a43}',
    '#fcHome .fx-ring{width:76px;height:76px;position:relative;flex:none}#fcHome .fx-ring b{position:absolute;inset:0;display:grid;place-items:center;font:800 23px Inter,system-ui,sans-serif;color:#0b6b61}',
    '#fcHome .fx-due h3{margin:0;font:800 18px "Plus Jakarta Sans",Inter,system-ui,sans-serif;color:#0b2a2a}#fcHome .fx-due p{color:#5f7572;font:600 13.5px/1.4 Inter,system-ui,sans-serif;margin:3px 0 0}',
    '#fcHome .fx-due .fx-go{flex:none}',
    '#fcHome .fx-sec{display:flex;justify-content:space-between;align-items:baseline;margin:22px 0 12px}#fcHome .fx-sec h3{margin:0;font:800 18px "Plus Jakarta Sans",Inter,system-ui,sans-serif;color:#0b2a2a}#fcHome .fx-sec small{color:#5f7572;font:600 13px Inter,system-ui,sans-serif}',
    '#fcHome .fx-decks{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:22px 16px}',
    '#fcHome .fx-deck{display:block;width:100%;position:relative;padding-top:10px;cursor:pointer;border:0;background:none;text-align:left;font:inherit;color:inherit}',
    '#fcHome .fx-deck::before,#fcHome .fx-deck::after{content:"";position:absolute;left:10px;right:10px;top:4px;height:30px;border-radius:18px;background:var(--c);opacity:.45}#fcHome .fx-deck::after{left:20px;right:20px;top:-2px;opacity:.25}',
    '#fcHome .fx-dk{display:block;position:relative;z-index:1;background:#fff;border-radius:20px;border:1px solid #dcece9;border-top:6px solid var(--c);padding:14px 16px 16px;box-shadow:0 10px 24px -16px #0b4a43;transition:transform .15s}',
    '#fcHome .fx-deck:hover .fx-dk{transform:translateY(-3px)}',
    '#fcHome .fx-dk .e{display:block;font-size:26px;line-height:1.1}#fcHome .fx-dk b{display:block;font:800 15.5px Inter,system-ui,sans-serif;margin-top:6px;color:#0b2a2a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#fcHome .fx-dk small{display:block;color:#5f7572;font:600 12.5px Inter,system-ui,sans-serif}',
    '#fcHome .fx-bar{display:block;height:7px;border-radius:9px;background:#eaf3f1;margin-top:10px;overflow:hidden}#fcHome .fx-bar i{display:block;height:100%;background:var(--c);border-radius:9px}',
    '#fcHome .fx-new .fx-dk{display:grid;border:2px dashed #b8ddd6;border-top-width:2px;box-shadow:none;display:grid;place-items:center;min-height:118px;color:#0b6b61;font:800 15px Inter,system-ui,sans-serif;text-align:center}',
    '#fcHome .fx-new::before,#fcHome .fx-new::after{display:none}',
    '#fcHome .fx-side .fx-box{background:#fff;border-radius:22px;border:1px solid #dcece9;padding:14px;box-shadow:0 10px 26px -18px #0b4a43;display:flex;gap:10px}',
    '#fcHome .fx-box div{flex:1;text-align:center;padding:10px 0;border-radius:16px;background:#f3f8f7}#fcHome .fx-box b{display:block;font:800 22px Inter,system-ui,sans-serif;color:#0b2a2a}#fcHome .fx-box small{color:#5f7572;font:600 12px Inter,system-ui,sans-serif}',
    '#fcHome .fx-imp{margin-top:12px;display:flex;gap:10px}#fcHome .fx-imp button{flex:1;border-radius:16px;border:1.5px dashed #b8ddd6;padding:13px;font:800 14px Inter,system-ui,sans-serif;color:#0b6b61;background:#fff;cursor:pointer}#fcHome .fx-imp button:hover{background:#f0faf8}',
    'html.lap #fcHome .fx-hero{padding:30px 34px 34px;min-height:260px}html.lap #fcHome .fx-l h2{font-size:44px}',
    'html.lap #fcHome .fx-body{grid-template-columns:minmax(0,1fr) 330px}',
    'html.lap #fcHome .fx-side{grid-column:2;grid-row:1/span 3}',
    'html:not(.lap) #fcHome .fx-stack{display:none}',
    'html:not(.lap) #fcHome .fx-due{flex-wrap:wrap}html:not(.lap) #fcHome .fx-due .fx-go{width:100%}',
    'html:not(.lap) #fcHome .fx-decks{grid-template-columns:repeat(2,minmax(0,1fr))}',
    '@media (max-width:1100px){html.lap #fcHome .fx-stack{right:20px;transform:scale(.85);transform-origin:right top}}'
  ].join('\n');
  document.head.appendChild(css);

  function $(s, r) { return (r || document).querySelector(s); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function subs() { try { var d = window.data || (typeof data !== 'undefined' ? data : null); return ((d && d.profile && d.profile.subjects) || []).filter(Boolean).slice(0, 8); } catch (e) { return []; } }
  function modeBtn(re) { var h = document.getElementById('kqHome'); if (!h) return null; var l = h.querySelectorAll('.kqz-mode'); for (var i = 0; i < l.length; i++) if (re.test(l[i].textContent)) return l[i]; return null; }

  /* ---------- Quiz Studio ---------- */
  var busy = false;
  function arrange() {
    var k = document.getElementById('kqHome'); if (!k) return;
    busy = true;
    try {
      k.classList.add('qa');
      var hero = k.querySelector(':scope>.qa-hero');
      if (!hero) {
        hero = document.createElement('div'); hero.className = 'qa-hero';
        hero.innerHTML = '<div class="qa-ring"></div><div class="qa-art" aria-hidden="true"><i class="a">?</i><i class="b">A</i></div><small class="qa-k">Quiz Studio</small><h2 class="qa-h">What do you want to <span>play?</span></h2>';
        k.insertBefore(hero, k.firstChild);
      }
      var ai = k.querySelector('.kq-hero .kq-ai') || k.querySelector('.kq-ai');
      if (ai && ai.parentNode !== hero) {
        hero.querySelectorAll(':scope>.kq-ai').forEach(function (o) { if (o !== ai) o.remove(); });
        hero.appendChild(ai);
      }
      var t = $('#kqTopic', k); if (t && t.placeholder !== 'Any topic, e.g. Photosynthesis') t.placeholder = 'Any topic, e.g. Photosynthesis';
      if (!k.querySelector(':scope>.qa-modes')) {
        var sec = document.createElement('div'); sec.className = 'qa-sec qa-ms'; sec.innerHTML = '<h3>Pick a mode</h3>';
        var m = document.createElement('div'); m.className = 'qa-modes';
        m.innerHTML =
          '<button type="button" class="qa-mode qa-m1" data-qa="quick"><span class="pill">10 Qs</span><span class="big">⚡</span><b>Quick quiz</b><small>Your subjects</small></button>' +
          '<button type="button" class="qa-mode qa-m2" data-qa="bots"><span class="pill">vs 5</span><span class="big">🤖</span><b>Battle bots</b><small>Beat the bots</small></button>' +
          '<button type="button" class="qa-mode qa-m3" data-qa="arena"><span class="pill">Smart</span><span class="big">🏟️</span><b>Practice Arena</b><small>Adapts to you</small></button>' +
          '<button type="button" class="qa-mode qa-m4" data-qa="daily"><span class="pill g">PLUS</span><span class="big">📅</span><b>Daily quiz</b><small>New every day</small></button>';
        var sj = document.createElement('div'); sj.className = 'qa-subj';
        hero.after(sec); sec.after(m); m.after(sj);
      }
      var sj2 = k.querySelector(':scope>.qa-subj'), list = subs(), sig = list.join('|');
      if (sj2 && sj2.dataset.sig !== sig) { sj2.dataset.sig = sig; sj2.innerHTML = list.map(function (s) { return '<button type="button" data-rdq="' + esc(s) + '">' + esc(s) + '</button>'; }).join(''); }
      var yq = null; k.querySelectorAll(':scope>.kq-sec').forEach(function (s) { var h = s.querySelector('h3'); if (h && /your quizzes/i.test(h.textContent)) yq = s; });
      if (yq && !yq.classList.contains('qa-yq')) yq.classList.add('qa-yq');
      var ft = k.querySelector(':scope>.kqz-feat h3'); if (ft && ft.textContent !== 'Popular now') ft.textContent = 'Popular now';
      if (!k.classList.contains('rd-open')) k.classList.add('rd-open');
    } catch (e) {}
    busy = false;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-qa]'); if (!b) return;
    var a = b.getAttribute('data-qa'), k = document.getElementById('kqHome');
    if (a === 'quick') {
      var l = subs(), sj = k && k.querySelector(':scope>.qa-subj');
      if (l.length === 1) { var one = sj && sj.querySelector('[data-rdq]'); if (one) one.click(); return; }
      if (sj && l.length) { sj.classList.toggle('on'); return; }
      var t = document.getElementById('kqTopic'); if (t) { t.focus(); t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    } else if (a === 'bots') { var x = modeBtn(/battle/i); if (x) x.click(); }
    else if (a === 'arena') { var y = modeBtn(/arena/i); if (y) y.click(); }
    else if (a === 'daily') { var dq = document.getElementById('sfDQ'); if (dq) { var bb = dq.querySelector('button'); if (bb) bb.click(); else dq.click(); } }
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target && e.target.id === 'fxTopic') { e.preventDefault(); var g = document.querySelector('#fcHome [data-fc="aimake"]'); if (g) g.click(); } });
  var obs = null, q = 0;
  function watch() {
    var k = document.getElementById('kqHome'); if (!k) return false;
    arrange();
    if (!obs && window.MutationObserver) {
      obs = new MutationObserver(function () { if (busy || q) return; q = requestAnimationFrame(function () { q = 0; arrange(); }); });
      obs.observe(k, { childList: true });
      var h = k.querySelector(':scope>.kq-hero'); if (h) obs.observe(h, { childList: true, subtree: true });
    }
    return true;
  }
  function start() { if (!watch()) { var n = 0, iv = setInterval(function () { if (watch() || ++n > 60) clearInterval(iv); }, 250); } }
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
