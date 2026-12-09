/* Focus Lock full screen (Glow) for the Android app. Opens instantly over the Focus Lock page (like StudyQuest),
   with Focus / Stats / Settings tabs and a full-screen running session. Every action drives the existing
   Focus Lock controls, so blocking works exactly as before. */
(function(){
if(!/StudyFlowAndroid/.test(navigator.userAgent)&&!/[?&]fsdemo/.test(location.search))return;
if(window.SFNative&&SFNative.allApps)return; /* newer app: the new Focus Lock (focus.html) is used instead */
var $=function(s,r){return (r||document).querySelector(s)},$$=function(s,r){return [].slice.call((r||document).querySelectorAll(s))};
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function D(){try{return data}catch(e){return window.data||{}}}
function lap(){return document.documentElement.classList.contains('lap')}
function greet(){var h=new Date().getHours();return h<5?'Studying late':h<12?'Good morning':h<17?'Good afternoon':'Good evening'}
function LS(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
var el,open=false,tab='focus',subj=LS('sf-fs-subj'),away=false;
var PG=function(){return document.getElementById('page-focuslock')};
function Q(s){return $('#page-focuslock '+s)}
function mins(){var m=+LS('fz-mins');if(m)return m;var b=Q('.fx-chips button.on');return b?+b.dataset.m:60}
function fmtM(m){return m>=100?(Math.floor(m/60)+':'+(m%60<10?'0':'')+(m%60)+':00'):(m<10?'0':'')+m+':00'}
function durLbl(m){return m<60?m+' min':m%60?Math.floor(m/60)+'h '+m%60+'m':m/60+(m===60?' hour':' hours')}
function appsTxt(){var c=$$('#page-focuslock .fx-card').filter(function(x){return /Apps to block/.test(x.textContent)})[0];var s=c&&$('.fx-ch small',c);return s?s.textContent.trim():''}
function streak(){try{return +window.sfStreak()||0}catch(e){return 0}}
function subjects(){try{return (D().profile.subjects||[]).filter(Boolean)}catch(e){return []}}
var ICON={back:'<path d="M15 5l-7 7 7 7"/>',stats:'<path d="M6 20V11M12 20V5M18 20v-7"/>',set:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>'};
function ic(k){return '<svg viewBox="0 0 24 24">'+ICON[k]+'</svg>'}
function build(){el=document.createElement('div');el.id='fsFull';el.hidden=true;el.setAttribute('role','dialog');el.setAttribute('aria-label','Focus Lock');
 el.innerHTML='<div class="fs-top"><button type="button" class="fs-ib" data-fs="back" aria-label="Back">'+ic('back')+'</button><div class="fs-tabs" role="tablist"><button type="button" data-tab="focus">Focus</button><button type="button" data-tab="stats">Stats</button><button type="button" data-tab="settings">Settings</button></div></div>'+
 '<section class="fs-pane" data-pane="focus"><div class="fs-hi"><small id="fsGreet"></small><h1 id="fsName"></h1></div>'+
  '<div class="fs-aura"><i class="fs-glow"></i><i class="fs-ring"></i><button type="button" class="fs-core" data-fs="time" aria-label="Change time"><small>Ready for</small><b id="fsTime">45:00</b><span class="fs-subj" data-fs="subj" id="fsSubj">Maths ▾</span></button></div>'+
  '<div class="fs-sheet" id="fsSheet" hidden></div>'+
  '<button type="button" class="fs-card" data-fs="apps"><span class="fs-lock">🔒</span><span><b>Apps to block</b><small id="fsApps"></small></span><i>›</i></button>'+
  '<button type="button" class="fs-go" data-fs="start"><b id="fsGoT">Start focus</b><small id="fsGoS"></small></button></section>'+
 '<section class="fs-pane fs-scroll" data-pane="stats" hidden></section>'+
 '<section class="fs-pane fs-scroll" data-pane="settings" hidden></section>'+
 '<section class="fs-run" id="fsRun" hidden><small class="fs-rl" id="fsLive"></small><p class="fs-on">Focusing on</p><h2 id="fsRS">Maths</h2>'+
  '<div class="fs-aura fs-ra"><i class="fs-glow"></i><svg class="fs-prog" viewBox="0 0 200 200"><circle cx="100" cy="100" r="92" class="tr"/><circle cx="100" cy="100" r="92" class="pg" id="fsPg"/></svg><div class="fs-core fs-rc"><b id="fsLeft">0:00</b><span id="fsUntil"></span></div></div>'+
  '<p class="fs-q" id="fsQ"></p><div class="fs-tags" id="fsTags"></div><div class="fs-rb"><button type="button" class="fs-end" data-fs="end" id="fsEnd">End session</button><p class="fs-strict" id="fsStrict" hidden>Strict mode is on, so this lock can’t be stopped early.</p></div></section>';
 var pg=PG();pg.insertBefore(el,pg.firstChild)}
function setTab(t){tab=t;var pg=PG();if(pg)pg.dataset.fs=Q('.fx-run')?'run':t;if(t==='settings'&&pg)pg.scrollTop=0;$$('.fs-tabs button',el).forEach(function(b){b.classList.toggle('on',b.dataset.tab===t)});$$('.fs-pane',el).forEach(function(p){p.hidden=p.dataset.pane!==t||t==='settings'});if(t==='stats')stats()}
function renderFocus(){var p=D().profile||{};$('#fsGreet').textContent=greet();$('#fsName').textContent=String(p.name||'Ready to focus').trim().split(/\s+/)[0];
 $('#fsTime').textContent=fmtM(mins());var ss=subjects();if(!subj||ss.indexOf(subj)<0)subj=ss[0]||'';$('#fsSubj').textContent=(subj||'Any subject')+' ▾';$('#fsSubj').hidden=!ss.length;
 var a=appsTxt(),none=!a||/none/i.test(a);$('#fsApps').textContent=none?'None chosen yet · tap to choose':a+' · tap to change';
 var st=Q('.fx-start'),off=!st||st.classList.contains('off'),s=streak();$('#fsGoT').textContent=off?'Finish setup':'Start focus';
 $('#fsGoS').innerHTML=off?'A one-time setup lets StudyStarx block apps':esc(none?'Pick apps to block first':a.replace(/ chosen/i,'')+' will be blocked')+(s?' · <em>🔥 day '+s+'</em>':'')}
function renderRun(){var r=Q('.fx-run');if(!r)return;var L=$('#fzLeft',r)||$('.fz-rt b',r);$('#fsLeft').textContent=L?L.textContent:'';var u=$('.fz-rt span',r);$('#fsUntil').textContent=u?u.textContent:'';
 var lv=$('.fx-live',r);$('#fsLive').textContent=lv?lv.textContent.trim():'';$('#fsLive').hidden=!lv;
 var q=$('.fx-q',r);$('#fsQ').textContent=q?q.textContent:'';$('#fsRS').textContent=subj||'Your studies';
 var tags=$$('.fz-tags span',r).map(function(x){return '<span>'+esc(x.textContent)+'</span>'}).join('');if($('#fsTags').innerHTML!==tags)$('#fsTags').innerHTML=tags;
 var fg=$('.fg',r),pg=$('#fsPg');if(fg&&pg){var da=+fg.getAttribute('stroke-dasharray'),off=+fg.getAttribute('stroke-dashoffset'),f=da?1-off/da:0,C=2*Math.PI*92;pg.style.strokeDasharray=C;pg.style.strokeDashoffset=C*(1-Math.max(0,Math.min(1,f)))}
 var stop=$('.fx-stop',r);$('#fsEnd').hidden=!stop;$('#fsStrict').hidden=!!stop}
function week(){var ss=(D().sessions||[]),days=[],now=new Date();for(var i=6;i>=0;i--){var d=new Date(now);d.setDate(now.getDate()-i);var k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');days.push({k:k,l:i?'SMTWTFS'[d.getDay()]:'Today',m:0})}
 ss.forEach(function(s){var dk=String(s.date||s.at||'').slice(0,10);days.forEach(function(d){if(d.k===dk)d.m+=+s.minutes||0})});return days}
function hm(m){return m>=60?Math.floor(m/60)+'h '+(m%60)+'m':m+' min'}
function stats(){var w=week(),tot=w.reduce(function(a,d){return a+d.m},0),mx=Math.max.apply(null,w.map(function(d){return d.m}))||1,locks=(D().sessions||[]).filter(function(s){return s.source==='lock'}).length;
 $('[data-pane=stats]',el).innerHTML='<div class="fs-box"><div class="fs-bh"><b>This week</b><span>'+hm(tot)+' focused</span></div><div class="fs-bars">'+w.map(function(d){return '<div'+(d.l==='Today'?' class="td"':'')+'><i style="height:'+Math.max(4,Math.round(d.m/mx*100))+'%"></i><span>'+d.l+'</span></div>'}).join('')+'</div></div>'+
 '<div class="fs-kp"><div><span>Today</span><b>'+hm(w[6].m)+'</b></div><div><span>Study streak</span><b>🔥 '+streak()+(streak()===1?' day':' days')+'</b></div><div><span>Focus Locks done</span><b>'+locks+'</b></div><div><span>Best day this week</span><b>'+hm(mx===1&&!tot?0:mx)+'</b></div></div>'+
 '<button type="button" class="fs-row" data-fs="league"><span>🏆</span><span><b>Weekly league</b><small>See how you rank with other students</small></span><i>›</i></button>'}
function settings(){var rows=[['fzStrict','🛡️','Strict mode','No stopping early'],['fzGuard','🚫','Can’t delete StudyStarx','Can’t be uninstalled until the timer ends · Plus'],['fzEarn','☕','Earn a break','Finish homework or a quiz to open apps for up to 45 min · Plus']];
 $('[data-pane=settings]',el).innerHTML='<button type="button" class="fs-row" data-fs="apps"><span>📱</span><span><b>Apps to block</b><small>'+esc(appsTxt()||'Choose apps')+'</small></span><i>›</i></button>'+
 '<div class="fs-box fs-sw">'+rows.map(function(r){var c=document.getElementById(r[0]);if(!c)return '';return '<button type="button" class="fs-tg" data-fs="tg" data-id="'+r[0]+'" role="switch" aria-checked="'+(c.checked?'true':'false')+'"><span>'+r[1]+'</span><span><b>'+r[2]+'</b><small>'+esc(r[3])+'</small></span><i class="'+(c.checked?'on':'')+'"></i></button>'}).join('')+'</div>'+
 '<button type="button" class="fs-row" data-fs="more"><span>📅</span><span><b>Weekly schedules and more</b><small>Lock automatically at set times</small></span><i>›</i></button>'}
function sheet(kind){var sh=$('#fsSheet');if(!sh.hidden&&sh.dataset.k===kind){sh.hidden=true;return}sh.dataset.k=kind;
 if(kind==='time'){var cur=mins();sh.innerHTML='<b>How long?</b><div>'+[25,45,60,90,120].map(function(m){return '<button type="button" data-fs="dur" data-m="'+m+'" class="'+(m===cur?'on':'')+'">'+durLbl(m)+'</button>'}).join('')+'</div>'}
 else sh.innerHTML='<b>What are you studying?</b><div>'+subjects().map(function(x){return '<button type="button" data-fs="sub" data-s="'+esc(x)+'" class="'+(x===subj?'on':'')+'">'+esc(x)+'</button>'}).join('')+'</div>';
 sh.hidden=false}
function mode(){var run=!!Q('.fx-run');var pg=PG();if(el&&pg&&el.parentNode!==pg){pg.insertBefore(el,pg.firstChild)}else if(el&&pg&&pg.firstChild!==el)pg.insertBefore(el,pg.firstChild);if(pg)pg.dataset.fs=run?'run':tab;$('#fsRun').hidden=!run;$('.fs-top',el).hidden=run;$$('.fs-pane',el).forEach(function(p){p.hidden=run||p.dataset.pane!==tab||tab==='settings'});if(run)renderRun();else if(tab==='focus')renderFocus()}
function tips(){try{var n=window.SFNative;if(!n||!n.setStudyTips)return;var ss=subjects(),sj=subj||ss[0]||'',fc=(D().flashcards||[]).length;
 n.setStudyTips(JSON.stringify([{label:'I\u2019m lost'+(sj?' \u00b7 '+sj:''),title:'Learn a topic from zero',go:'lost'},{label:'Quick quiz \u00b7 5 questions',title:sj?sj+' practice':'Test yourself',go:'quiz'},{label:'Flashcards',title:fc?'Review '+fc+' cards':'Make cards in 1 minute',go:'flashcards'}]))}catch(e){}}
function show(){tips();if(!el||!el.isConnected)build();if(open)return;open=true;away=false;setTab(tab);mode();el.hidden=false;document.documentElement.classList.add('fs-on');try{if(!(history.state&&history.state.fsFull))history.pushState({fsFull:1},'')}catch(e){}}
function hide(){if(!open)return;open=false;el.hidden=true;document.documentElement.classList.remove('fs-on');var pg=PG();if(pg)delete pg.dataset.fs;var sh=$('#fsSheet');if(sh)sh.hidden=true}
function leave(){var pop=history.state&&history.state.fsFull;try{go('dashboard')}catch(e){}hide();if(pop){skipPop=true;try{history.back()}catch(e){}}}var skipPop=false;
function toPage(re){away=true;hide();setTimeout(function(){var c=$$('#page-focuslock .fx-card,#page-focuslock #fzSetup,#page-focuslock .fz-wsched,#page-focuslock .fl-status').filter(function(x){return re.test(x.textContent)})[0];if(c)c.scrollIntoView({behavior:'smooth',block:'start'})},60)}
window.addEventListener('popstate',function(){if(skipPop){skipPop=false;return}if(open){if(tab!=='focus'&&!Q('.fx-run')){setTab('focus');mode();try{history.pushState({fsFull:1},'')}catch(e){}return}try{go('dashboard')}catch(e){}hide()}});
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-fs],[data-tab]');if(!b||!el||!el.contains(b))return;e.stopPropagation();
 if(b.dataset.tab){setTab(b.dataset.tab);if(tab==='focus')renderFocus();return}
 var k=b.dataset.fs;
 if(k==='back')return leave();
 if(k==='subj'){e.preventDefault();return sheet('subj')}
 if(k==='time')return sheet('time');
 if(k==='dur'){var c=Q('.fx-chips [data-m="'+b.dataset.m+'"]');if(c)c.click();else LS('fz-mins',b.dataset.m);$('#fsSheet').hidden=true;renderFocus();return}
 if(k==='sub'){subj=b.dataset.s;LS('sf-fs-subj',subj);$('#fsSheet').hidden=true;renderFocus();return}
 if(k==='apps'){var pk=Q('[data-fz="pick"]');if(pk)pk.click();return}
 if(k==='tg'){var cb=document.getElementById(b.dataset.id);if(cb){cb.click();setTimeout(settings,80)}return}
 if(k==='more'){var w=Q('.fz-wsched');if(w){w.open=true;setTab('settings');setTimeout(function(){w.scrollIntoView({behavior:'smooth',block:'start'})},50)}return}
 if(k==='league'){hide();away=true;try{go('league')}catch(x){}return}
 if(k==='start'){tips();var st=Q('.fx-start');if(!st||st.classList.contains('off')){setTab('settings');var su=Q('#fzSetup')||Q('.fz-upd')||Q('.fl-status');if(su)setTimeout(function(){su.scrollIntoView({behavior:'smooth',block:'start'})},50);return}st.click();setTimeout(mode,60);return}
 if(k==='end'){var sp=Q('.fx-run .fx-stop');if(sp){sp.click();setTimeout(mode,80)}return}
},true);
/* open the instant the Focus Lock page becomes active, before the page paints */
function sync(){var p=PG();var here=!!(p&&p.classList.contains('active'));if(here&&!lap()&&!away)show();else if(!here){away=false;if(open)hide()}}
function watch(){var p=PG();if(!p)return setTimeout(watch,200);new MutationObserver(sync).observe(p,{attributes:true,attributeFilter:['class']});var r=document.getElementById('fzRoot')||p;new MutationObserver(function(rs){if(!open)return;for(var i=0;i<rs.length;i++){if(!el||!el.contains(rs[i].target)){mode();return}}}).observe(p,{childList:true,subtree:true});sync()}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',watch);else watch();
setInterval(function(){if(open){if(Q('.fx-run'))renderRun();else if(tab==='focus')renderFocus()}},1000);
})();
