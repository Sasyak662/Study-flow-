/* Focus Lock full screen (Glow). Opens over the Focus Lock page on phones when the app's Focus Lock
   module is present. All actions drive the existing Focus Lock controls, so locking works exactly as before. */
(function(){
var $=function(s,r){return (r||document).querySelector(s)};
function esc(t){return String(t==null?'':t).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function D(){try{return data}catch(e){return window.data||{}}}
function greet(){var h=new Date().getHours();return h<5?'Studying late':h<12?'Good morning':h<17?'Good afternoon':'Good evening'}
function lap(){return document.documentElement.classList.contains('lap')}
var el=null,open=false,closedByUser=0,subj=null;
try{subj=localStorage.getItem('sf-fs-subj')}catch(e){}
function page(){return document.getElementById('page-focuslock')}
function onPage(){var p=page();return !!(p&&p.offsetParent!==null&&p.classList.contains('active')||p&&p.offsetParent)}
function mins(){var b=$('#page-focuslock .fx-chips button.on');if(b)return +b.dataset.m;var t=$('#page-focuslock .fx-dt b');if(t){var m=t.textContent.match(/(\d+)\s*h/),n=t.textContent.match(/(\d+)\s*m/);return (m?+m[1]*60:0)+(n?+n[1]:0)||60}return 60}
function fmt(m){return (m>=60&&m%60===0&&m>=120?Math.floor(m/60)+':00:00':(m<10?'0':'')+m+':00')}
function apps(){var c=[].slice.call(document.querySelectorAll('#page-focuslock .fx-card')).filter(function(x){return /Apps to block/.test(x.textContent)})[0];var s=c&&$('.fx-ch small',c);return s?s.textContent.trim():''}
function streak(){try{return +window.sfStreak()||0}catch(e){return 0}}
function subjects(){try{return (D().profile.subjects||[]).filter(Boolean)}catch(e){return []}}
function build(){el=document.createElement('div');el.id='fsFull';el.setAttribute('role','dialog');el.setAttribute('aria-label','Focus Lock');
 el.innerHTML='<div class="fs-top"><button type="button" class="fs-ib" data-fs="back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><span class="fs-sp"></span><button type="button" class="fs-ib" data-fs="stats" aria-label="Your focus stats"><svg viewBox="0 0 24 24"><path d="M6 20V11M12 20V5M18 20v-7"/></svg></button><button type="button" class="fs-ib" data-fs="settings" aria-label="Lock settings"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 00.3 1.8l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.8-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.8.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.8 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.8l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.8.3H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.8-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.8V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z"/></svg></button></div>'+
 '<div class="fs-hi"><small id="fsGreet"></small><h1 id="fsName"></h1></div>'+
 '<div class="fs-aura"><i class="fs-glow"></i><i class="fs-ring"></i><button type="button" class="fs-core" data-fs="time" aria-label="Change time"><small>Ready for</small><b id="fsTime">45:00</b><span class="fs-subj" data-fs="subj" id="fsSubj">Maths ▾</span></button></div>'+
 '<div class="fs-sheet" id="fsSheet" hidden></div>'+
 '<button type="button" class="fs-card" data-fs="apps"><span class="fs-lock">🔒</span><span><b>Apps to block</b><small id="fsApps">Choose the apps that distract you</small></span><i>›</i></button>'+
 '<button type="button" class="fs-go" data-fs="start"><b id="fsGoT">Start focus</b><small id="fsGoS"></small></button>';
 document.body.appendChild(el)}
function render(){if(!el)return;var p=D().profile||{};$('#fsGreet').textContent=greet();$('#fsName').textContent=String(p.name||'Ready to focus').trim().split(/\s+/)[0];
 $('#fsTime').textContent=fmt(mins());var ss=subjects();if(!subj||ss.indexOf(subj)<0)subj=ss[0]||'';$('#fsSubj').textContent=subj?subj+' ▾':'Any subject ▾';$('#fsSubj').hidden=!ss.length;
 var a=apps(),none=!a||/none/i.test(a);$('#fsApps').textContent=none?'None chosen yet · tap to choose':a+' · tap to change';
 var st=$('#page-focuslock .fx-start'),off=!st||st.classList.contains('off'),s=streak();
 $('#fsGoT').textContent=off?'Finish setup':'Start focus';
 $('#fsGoS').innerHTML=off?'A quick setup lets StudyStarx block apps':esc(none?'Pick apps to block first':a.replace(/ chosen/i,'')+' will be blocked')+(s?' · <em>🔥 day '+s+'</em>':'')}
function sheet(kind){var sh=$('#fsSheet');if(!sh.hidden&&sh.dataset.k===kind){sh.hidden=true;return}sh.dataset.k=kind;
 if(kind==='time'){var cur=mins();sh.innerHTML='<b>How long?</b><div>'+[25,45,60,90,120].map(function(m){return '<button type="button" data-fs="dur" data-m="'+m+'" class="'+(m===cur?'on':'')+'">'+(m<60?m+' min':m%60?Math.floor(m/60)+'h '+m%60+'m':m/60+(m===60?' hour':' hours'))+'</button>'}).join('')+'</div>'}
 else{sh.innerHTML='<b>What are you studying?</b><div>'+subjects().map(function(x){return '<button type="button" data-fs="sub" data-s="'+esc(x)+'" class="'+(x===subj?'on':'')+'">'+esc(x)+'</button>'}).join('')+'</div>'}
 sh.hidden=false}
function scrollTo(match){close(true);setTimeout(function(){var c=[].slice.call(document.querySelectorAll('#page-focuslock .fx-card,#page-focuslock .fx-sub')).filter(function(x){return match.test(x.textContent)})[0];if(c)c.scrollIntoView({behavior:'smooth',block:'start'})},120)}
function show(){if(open)return;if(!el)build();open=true;render();el.hidden=false;document.documentElement.classList.add('fs-on');try{history.pushState({fsFull:1},'')}catch(e){}}
function close(keep){if(!open)return;open=false;closedByUser=Date.now();if(el)el.hidden=true;document.documentElement.classList.remove('fs-on');var sh=$('#fsSheet');if(sh)sh.hidden=true;if(history.state&&history.state.fsFull)try{history.back()}catch(e){}}
window.addEventListener('popstate',function(){if(open){open=false;closedByUser=Date.now();el.hidden=true;document.documentElement.classList.remove('fs-on');goBack()}});
function goBack(){setTimeout(function(){try{go('home')}catch(e){}},0)}
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('[data-fs]');if(!b||!el||!el.contains(b))return;var k=b.dataset.fs;e.stopPropagation();
 if(k==='back'){close();goBack();return}
 if(k==='subj'){e.preventDefault();sheet('subj');return}
 if(k==='time'){sheet('time');return}
 if(k==='dur'){var c=$('#page-focuslock .fx-chips [data-m="'+b.dataset.m+'"]');if(c)c.click();$('#fsSheet').hidden=true;setTimeout(render,50);return}
 if(k==='sub'){subj=b.dataset.s;try{localStorage.setItem('sf-fs-subj',subj)}catch(x){}$('#fsSheet').hidden=true;render();return}
 if(k==='stats'){scrollTo(/focus this week/i);return}
 if(k==='settings'){scrollTo(/Lock settings/i);return}
 if(k==='apps'){var pk=$('#page-focuslock [data-fz="pick"]');close(true);if(pk)setTimeout(function(){pk.click()},150);return}
 if(k==='start'){var st=$('#page-focuslock .fx-start');if(!st||st.classList.contains('off')){scrollTo(/setup|Allow|permission|Turn on/i);return}close(true);setTimeout(function(){st.click()},100)}
},true);
setInterval(function(){var hero=$('#page-focuslock .fx-hero'),run=$('#page-focuslock .fx-run'),here=page()&&page().offsetParent!==null;
 if(here&&hero&&!run&&!lap()&&!open&&Date.now()-closedByUser>1500&&!window.__fsLeft)show();
 if(open&&(!here||run||lap()))close(true);
 if(open)render();
 if(!here)window.__fsLeft=0},500);
/* after the user closes it with the stats/settings/apps buttons, keep it closed until they leave the page */
document.addEventListener('click',function(e){var b=e.target.closest&&e.target.closest('#fsFull [data-fs="stats"],#fsFull [data-fs="settings"],#fsFull [data-fs="apps"],#fsFull [data-fs="start"]');if(b)window.__fsLeft=1},true);
})();
