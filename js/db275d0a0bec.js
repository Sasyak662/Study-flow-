/* StudyStarX welcome flow loader.
   - New account on a new install: survey -> plan -> Find the Star -> 48 h welcome offer (full screen, once).
   - Same account after the app was deleted and installed again: talking 3D bot "Welcome back" (once).
   - Plus page: shows this account's real prices (welcome offer or regular) from /api/plus, the offer timer,
     and a "Play Find the Star" button for accounts that have not played yet.
   The head marker script sets sf-inst to "new" (no saved data on this device) or "old" (existing install). */
(function(){
var W='/js/baa2147ecf24.html';
function L(k,v){try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v)}catch(e){return null}}
function tok(){return L('sf-session')||''}
function api(b){return fetch('/api/plus',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok()},body:JSON.stringify(b)}).then(function(r){return r.json().catch(function(){return{}}).then(function(j){if(!r.ok)throw j;return j})})}
function signed(){try{return !!(window.sfAccount&&sfAccount.signedIn()&&tok())}catch(e){return false}}
function plus(){try{return !!(window.sfAccount&&sfAccount.isPlus())}catch(e){return false}}
var isOpen=false,busy=false,info=null,infoAt=0;
function show(mode){if(isOpen)return;isOpen=true;try{sessionStorage.setItem('sf-wel-seen','1')}catch(e){}var f=document.createElement('iframe');f.id='sfWelF';f.src=W+'#'+mode;f.title='Welcome to StudyStarX';f.setAttribute('allow','autoplay');
 f.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:2147483000;background:#0b2c86;opacity:0;transition:opacity .35s ease';document.body.appendChild(f);ok=false;clearTimeout(failT);failT=setTimeout(function(){if(!ok)shut()},9000);try{history.pushState({sfWel:1},'')}catch(e){}document.documentElement.classList.add('sf-wel-on')}
window.sfWelcome=show;
var ok=false,failT=0;
function cover(on){var c=document.getElementById('sfWelCover');if(on){if(c)return;c=document.createElement('div');c.id='sfWelCover';c.style.cssText='position:fixed;inset:0;z-index:2147482999;background:#0b2c86;opacity:0;transition:opacity .25s ease';document.body.appendChild(c);requestAnimationFrame(function(){c.style.opacity='1'})}else if(c){c.style.opacity='0';setTimeout(function(){c.remove()},300)}}
function fadeOut(){var f=document.getElementById('sfWelF');isOpen=false;document.documentElement.classList.remove('sf-wel-on');cover(false);if(!f)return;f.style.opacity='0';f.style.pointerEvents='none';setTimeout(function(){f.remove()},360)}
function shut(){fadeOut()}
window.addEventListener('popstate',function(){if(isOpen)shut()});
window.sfWelCtx={data:function(){try{return data}catch(e){return window.data||{}}},save:function(){try{persist()}catch(e){}},streak:function(){try{return +window.sfStreak()||0}catch(e){return 0}}};
window.addEventListener('message',function(e){if(e.origin!==location.origin||!e.data||!e.data.sfWel)return;if(e.data.sfWel==='ready'){ok=true;var g=document.getElementById('sfWelF');if(g)g.style.opacity='1';if(onUp)onUp();setTimeout(function(){cover(false)},380);return}if(e.data.sfWel==='gamein'){L('sf-game-tok',tok());return}fadeOut();infoAt=0;
 if(e.data.sfWel==='premium'){try{go('premium')}catch(x){}}prem(true)});
function ready(){try{var p=data.profile||{};return !!(p.onboarded&&!document.getElementById('sfOb2')&&!document.getElementById('sfOnb')&&signed()&&document.visibilityState==='visible')}catch(e){return false}}
function loginGame(){if(busy||isOpen)return;var t=tok();if(!t||!ready())return;var seen=L('sf-game-tok');if(seen===t)return;L('sf-game-tok',t);if(plus())return;if(L('sf-inst')==='new')return;
 busy=true;api({action:'offer'}).then(function(j){info=j;infoAt=Date.now();if(j.canPlay&&!plus())show('game')}).catch(function(){}).then(function(){busy=false})}
/* the setup hands over to the welcome directly: resolves once the welcome covers the screen (or there is none), so the app never shows for a moment in between */
var onUp=null;
window.sfWelNow=function(){return new Promise(function(ok1){var t=setTimeout(function(){onUp=null;ok1(false)},7000);function end(v){clearTimeout(t);onUp=null;ok1(v)}
 if(isOpen||L('sf-inst')!=='new'||!signed()||plus())return end(false);busy=true;onUp=function(){setTimeout(function(){end(true)},400)};
 api({action:'offer'}).then(function(j){info=j;infoAt=Date.now();(L('sf-inst','done'),L('sf-game-tok',tok()));if(j.canPlay&&j.fresh&&!plus())show('new');else{L('sf-game-tok',tok());show('back')}}).catch(function(){end(false)}).then(function(){busy=false})})};
function check(){if(busy||isOpen)return;var st=L('sf-inst');if(st!=='new'||!ready())return;busy=true;cover(true);
 api({action:'offer'}).then(function(j){info=j;infoAt=Date.now();(L('sf-inst','done'),L('sf-game-tok',tok()));if(j.canPlay&&j.fresh&&!plus())show('new');else{L('sf-game-tok',tok());show('back')}}).catch(function(){cover(false)}).then(function(){busy=false})}
/* Plus page: real prices for this account */
function fmt(n){return '₹'+Math.round(n).toLocaleString('en-IN')}
function card(id){var b=document.getElementById(id);return b&&b.closest('.pp-card')}
function setPrice(c,html,plain){if(!c)return;c.dataset.price=plain;var b=c.querySelector('.pp-price b');if(b&&b.innerHTML!==html)b.innerHTML=html;if(c.classList.contains('sel')){var bb=document.querySelector('#ppBarPrice b');if(bb&&bb.textContent!==plain)bb.textContent=plain}}
function patch(j){window.sfPlusInfo=j;var P=j.prices,G=j.regular,on=(j.offer&&j.offer.active)||(j.sale&&P.monthly<G.monthly);
 var m=card('premiumMonthly'),q=card('premiumQuarterly'),y=card('premiumAnnual');
 setPrice(m,fmt(P.monthly)+(on?' <s class="sfw-s">'+fmt(G.monthly)+'</s>':''),fmt(P.monthly));
 setPrice(q,fmt(P.quarterly)+(on?' <s class="sfw-s">'+fmt(G.quarterly)+'</s>':''),fmt(P.quarterly));
 var qs=q&&q.querySelector('.pp-sub');if(qs)qs.textContent=fmt(P.quarterly/3)+' a month — one exam season.';
 setPrice(y,fmt(P.annual/12),fmt(P.annual/12));var yb=y&&y.querySelector('.pp-bill');if(yb){var t=fmt(P.annual)+' billed once a year'+(on?' (normally '+fmt(G.annual)+')':'');if(yb.textContent!==t)yb.textContent=t}
 var bar=document.getElementById('sfOfferBar'),grid=document.getElementById('sfPriceGrid');if(!grid)return;
 if(!bar){bar=document.createElement('div');bar.id='sfOfferBar';grid.parentNode.insertBefore(bar,grid)}bar.className='';
 if(j.offer&&j.offer.active){var ms=Math.max(0,j.offer.endsAt-Date.now()),h=Math.floor(ms/3600e3),mi=Math.floor(ms%3600e3/6e4),s=Math.floor(ms%6e4/1e3),p=function(n){return(n<10?'0':'')+n};
  bar.hidden=false;bar.innerHTML='<b>⭐ Your welcome offer: ₹'+j.offer.pct+' off</b><span>Ends in '+p(h)+':'+p(mi)+':'+p(s)+'. After that the normal prices apply.</span>';if(!ms)infoAt=0}
 else if(j.sale){var ms2=Math.max(0,j.sale.endsAt-Date.now()),d2=Math.floor(ms2/864e5),h2=Math.floor(ms2%864e5/3600e3),m2=Math.floor(ms2%3600e3/6e4),s2=Math.floor(ms2%6e4/1e3),q2=function(n){return(n<10?'0':'')+n};
  bar.hidden=false;bar.className='xmas';bar.innerHTML='<b>🎄 Christmas offer: Plus '+fmt(P.monthly)+' a month <s>'+fmt(G.monthly)+'</s></b><span class="cd">Ends in '+(d2?d2+'d ':'')+q2(h2)+':'+q2(m2)+':'+q2(s2)+'</span><span class="af">After this offer the price goes up to '+fmt(j.sale.after.monthly)+' a month.</span>'+(j.canPlay&&!plus()?'<button type="button" id="sfOfferPlay">🎁 Play to win more off</button>':'');if(!ms2)infoAt=0}
 else if(j.canPlay&&!plus()){bar.hidden=false;bar.innerHTML='<b>🎁 Unlock up to ₹800 off Plus</b><span>Play Find the Star once to get your welcome offer for 48 hours.</span><button type="button" id="sfOfferPlay">Play Find the Star</button>'}
 else if(j.out){bar.hidden=false;bar.innerHTML='<b>🎁 Up to ₹800 off Plus</b><span>Sign in, then play Find the Star once to unlock your welcome offer for 48 hours.</span>'}
 else bar.hidden=true}
var REG0={monthly:350,quarterly:899,annual:3999},pub=null,pubAt=0;
function pubSale(){if(pub&&Date.now()-pubAt<60000)return Promise.resolve(pub);return fetch('/api/plus',{method:'POST',headers:{'Content-Type':'application/json'},body:'{"action":"sale"}'}).then(function(r){return r.json()}).then(function(j){if(j&&j.prices){pub=j;pubAt=Date.now();window.sfSale=j}return pub})}
window.sfSaleInfo=pubSale;
function prem(force){var pg=document.getElementById('page-premium');if(!pg||!pg.offsetParent)return;if(!signed()){var x=pub||{prices:REG0,regular:REG0};patch({prices:x.prices,regular:x.regular,sale:x.sale,coming:x.coming,tiers:x.tiers,offer:null,canPlay:false,out:true});if(!pub||Date.now()-pubAt>60000)pubSale().catch(function(){});return}
 if(info&&!force&&Date.now()-infoAt<60000){patch(info);return}if(busy)return;busy=true;
 api({action:'offer'}).then(function(j){info=j;infoAt=Date.now();patch(j)}).catch(function(){}).then(function(){busy=false})}
document.addEventListener('click',function(e){if(e.target.closest&&e.target.closest('#sfOfferPlay'))show('game')});
var css=document.createElement('style');css.textContent='#sfOfferBar{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:0 0 16px;padding:14px 16px;border-radius:16px;background:linear-gradient(135deg,#fff4d6,#ffe3c2);border:1px solid #f5c76a;color:#4a2a00}#sfOfferBar[hidden]{display:none}#sfOfferBar b{font-size:15px}#sfOfferBar span{flex:1 1 220px;font-size:13.5px}#sfOfferBar.xmas{background:linear-gradient(135deg,#0f6b3a,#14904f);border-color:#0b5a30;color:#fff}#sfOfferBar.xmas s{opacity:.75;font-weight:600;margin-left:4px}#sfOfferBar.xmas .cd{flex:0 0 auto;font:800 14px/1 inherit;background:rgba(255,255,255,.16);padding:7px 10px;border-radius:10px;font-variant-numeric:tabular-nums}#sfOfferBar.xmas .af{flex:1 1 100%;font-size:13px;opacity:.9}#sfOfferBar.xmas button{background:#ffc21a;color:#3a2600}#sfOfferBar button{border:0;border-radius:12px;padding:10px 14px;font:inherit;font-weight:700;background:#e8452f;color:#fff;cursor:pointer}.sfw-s{font-size:.55em;opacity:.55;font-weight:600;margin-left:4px}html.sf-wel-on body{overflow:hidden}';document.head.appendChild(css);
setInterval(function(){check();loginGame();prem(false)},1000);pubSale().catch(function(){});
})();
