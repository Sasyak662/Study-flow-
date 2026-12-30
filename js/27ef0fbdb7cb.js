/* Opening screen.
   Cinematic (default): the original star video (star comes in, then zooms to the screen). A starry background shows
   while the app loads; the video plays only once the app is loaded, so the phone isn't busy and it plays smoothly.
   Classic (Settings): the star burst animation.
   In the app (build 59+) the phone plays the opening video itself. */
(function(){
  var vR=0,o=document.documentElement,y=Date.now(),d=0,QK=0,NI=0,goAt=0,ZX=0;
  o.classList.add("sf-splash");
  /* not set up yet: the app stays hidden behind the setup until the setup is finished, so it is never seen for a moment */
  try{var P0=(JSON.parse(localStorage.getItem("studyflow-data")||"{}").profile)||{};var H0=0;try{if(P0.onboarded&&localStorage.getItem("sf-inst")==="new"&&localStorage.getItem("sf-session"))sessionStorage.setItem("sf-hold","1");/* closed before the welcome: it opens straight away, without showing the app first */H0=sessionStorage.getItem("sf-hold")}catch(x){}if(!P0.onboarded||H0){o.classList.add("sf-setup");var n0=0,w0=setInterval(function(){if(!o.classList.contains("sf-setup")){clearInterval(w0);return}var up=document.getElementById("sfOb2")||document.getElementById("sfJoin")||document.getElementById("sfHold")||document.getElementById("sfSplash")||document.getElementById("sfSv"),ob=0;try{ob=data.profile.onboarded}catch(x){}n0=up?0:n0+1;if(n0>=(H0?40:ob?1:25)){o.classList.remove("sf-setup");clearInterval(w0)}},200)}}catch(x){}
  /StudyFlowAndroid/.test(navigator.userAgent)&&o.classList.add("sf-app");
  try{QK=sessionStorage.getItem("sf-nointro")==="1";QK&&sessionStorage.removeItem("sf-nointro")}catch(x){}
  try{NI=!!(window.SFNative&&SFNative.nativeIntro&&SFNative.nativeIntro())}catch(x){}
  var mode="cinematic",snd="on";try{mode=localStorage.getItem("sf-intro")||"cinematic";snd=localStorage.getItem("sf-intro-sound")||"on"}catch(x){}
  try{window.SFNative&&SFNative.introPrefs&&SFNative.introPrefs(mode==="classic"?"classic":"video",snd)}catch(x){}
  var RM=0;try{RM=matchMedia("(prefers-reduced-motion: reduce)").matches}catch(x){}
  var p=document.getElementById("sfSplash");
  QK&&o.classList.add("sf-quick");
  ZX=!QK&&!NI&&mode!=="classic"&&!!p;
  /* how long the star and name stay before the star flies at the screen */
  var SHOW=QK||NI?0:RM?300:1400,V=ZX?p.querySelector(".zx-v"):null,vOK=0,vGo=0;

  function prepStar(){
    o.classList.add("sf-cls");
    try{var mk=p.querySelector(".mk");if(mk.querySelector(".sbx"))return;var h='<i class="sbx sbr"></i><i class="sbx sbr b"></i>',q;
      for(q=0;q<8;q++)h+='<i class="sbx sby" style="--a:'+(q*45+22)+'deg"></i>';
      for(q=0;q<12;q++)h+='<i class="sbx sbk" style="--a:'+q*30+'deg;--d:-'+(90+q%3*30)+'px;animation-delay:'+(.24+q%4*.03).toFixed(2)+'s"></i>';
      mk.insertAdjacentHTML("afterbegin",h);
      p.querySelectorAll(".wm span").forEach(function(e,i){var t=(.47+i*.03).toFixed(2)+"s";e.style.animationDelay=e.classList.contains("x")?t+",1.05s":t});
      var m=p.querySelector(".wm"),w=0;m.querySelectorAll("span").forEach(function(e){w+=e.getBoundingClientRect().width});w>40&&m.parentNode.style.setProperty("--off",Math.round((w+12)/2)+"px");
    }catch(x){}
  }
  function start(){
    if(goAt||!p)return;goAt=Date.now();
    if(!ZX){prepStar();requestAnimationFrame(function(){p.classList.add("go")})}
  }
  if(ZX){o.classList.add("sf-zx");
    if(RM||!V)ZX=0;else{
      var L=0;try{L=matchMedia("(min-aspect-ratio: 21/20)").matches}catch(x){}
      fetch(L?"/intro-l8.mp4":"/intro-p8.mp4",{priority:"high"}).then(function(r){if(!r.ok)throw 0;return r.blob()}).then(function(b){V.src=URL.createObjectURL(b);V.load()}).catch(function(){vOK=-1});
      V.addEventListener("canplaythrough",function(){vOK||(vOK=1)});
      V.addEventListener("error",function(){vOK=-1});
      V.addEventListener("playing",function(){V.classList.add("on")});
      V.addEventListener("ended",reveal);
    }}
  /* the video has not arrived (slow internet, or the first opening after an update): play the star animation, so the opening is never skipped */
  function star(){ZX=0;try{V.remove()}catch(x){}o.classList.remove("sf-zx");prepStar();goAt=Date.now();requestAnimationFrame(function(){p.classList.add("go")})}
  function play(){
    if(vGo)return;vGo=1;
    requestAnimationFrame(function(){requestAnimationFrame(function(){
      try{var q=V.play();q&&q.catch&&q.catch(function(){reveal()})}catch(x){reveal();return}
      if(snd!=="off"){try{var a=new Audio("/intro-chime2.mp3");a.volume=.8;var r=a.play();r&&r.catch&&r.catch(function(){})}catch(x){}}
      setTimeout(reveal,2600);
    })});
  }
  if(!NI){
    if(QK)start();
    else{
      /* start once the star picture is ready (it is saved on the phone after the first time) */
      /* the cinematic animation runs from the stylesheet from the very first frame (start() only plays the sound) */
      if(ZX)start();else{requestAnimationFrame(function(){requestAnimationFrame(start)});setTimeout(start,120)}
    }
  }

  /* a code or style file that did not arrive: load the app again (at most twice) while the start screen still covers it */
  function whole(){
    if(!window.sfMiss||!sfMiss.length)return 1;
    if(document.readyState!=="complete")return 0;
    var n=0;try{var r=JSON.parse(sessionStorage.getItem("sf-again")||"[0,0]");n=Date.now()-r[1]<6e4?r[0]:0;if(n<2){sessionStorage.setItem("sf-again",JSON.stringify([n+1,Date.now()]));sessionStorage.setItem("sf-nointro","1");if(!whole.r){whole.r=1;location.reload()}return 0}}catch(x){}
    return whole.r?0:1}
  /* laptops: wait for the laptop home, so the phone home under it is never seen */
  function lapOK(e){try{return e.id!=="page-dashboard"||!matchMedia("(min-width:701px)").matches||o.classList.contains("lap-home")}catch(x){return 1}}
  function ready(){if(!whole())return!1;var e=document.querySelector(".page.active");if(!e||(e.id==="page-dashboard"&&!document.getElementById("sxHome"))||!lapOK(e))return!1;try{var P=(JSON.parse(localStorage.getItem("studyflow-data")||"{}").profile)||{};if(!P.onboarded&&!document.getElementById("sfOb2"))return!1}catch(x){}return!0}
  function SFI(){var n=document.querySelector(".page.active");if(n&&!n.hasAttribute("data-sfi")){n.setAttribute("data-sfi","");try{var c=new MutationObserver(function(){n.classList.contains("active")||setTimeout(function(){n.classList.contains("active")||(n.removeAttribute("data-sfi"),c.disconnect())},400)});c.observe(n,{attributes:!0,attributeFilter:["class"]})}catch(x){}}}
  function done(){var e=document.getElementById("sfSplash");e&&e.remove();o.classList.remove("sf-splash","sf-quick","sf-zx");o.classList.add("sf-revealed");var a=document.getElementById("sf-pre");a&&a.remove()}
  function wide(){try{return matchMedia("(min-width:701px)").matches&&!o.classList.contains("lap")}catch(x){return 0}}
  /* very slow internet: say so, and load once more by itself. The app is never shown half-made */
  function late(){var n=Date.now()-y,e=document.getElementById("sfSplash");if(!e)return;if(n>1500)o.classList.remove("sf-quick");if(n<6000)return;
    if(!late.b){late.b=document.createElement("div");late.b.style.cssText="position:absolute;left:0;right:0;bottom:12%;z-index:9;text-align:center;color:#fff;font:600 16px/1.5 Inter,system-ui,sans-serif";late.b.textContent="Opening StudyStarX… your internet looks slow.";e.appendChild(late.b)}
    if(n>25000&&!late.k){late.k=1;var c=document.createElement("button");c.type="button";c.textContent="Try again";c.style.cssText="display:block;margin:14px auto 0;border:0;border-radius:14px;background:#ffc83d;color:#2e2100;font:700 16px Inter,system-ui,sans-serif;padding:13px 26px;cursor:pointer";c.onclick=function(){location.reload()};late.b.appendChild(c)}}
  function reveal(){
    if(d)return;
    /* never uncover a half-loaded app (slow first visit): keep the start screen until the app is ready, up to 20 s */
    if(!ready()&&(Date.now()-y<20000||wide())){clearTimeout(reveal.w);reveal.w=setTimeout(reveal,120);late();return}
    d=1;SFI();
    if(NI){done();requestAnimationFrame(function(){requestAnimationFrame(function(){try{SFNative.introReady()}catch(x){}})});return}
    var e=document.getElementById("sfSplash");if(!e||QK){done();return}
    if(ZX){e.classList.add("zx-out");setTimeout(done,480);return}
    e.classList.add("out");
    e.addEventListener("animationend",function(u){u.target===e&&done()});
    setTimeout(done,800);
  }
  var dcl=document.readyState!=="loading";dcl||document.addEventListener("DOMContentLoaded",function(){dcl=1});
  (function t(){if(d)return;var n=Date.now()-y;
    if(ZX){if(vGo)return;/* the blue screen stays as short as possible: play as soon as the video is ready, giving the app at most 0.7 s more to finish loading */if(vOK===1&&dcl&&ready()){play();return}late();if(ready()&&(vOK===-1||n>3000)||n>20000&&!wide()){star()}setTimeout(t,30);return}
    if(NI?(ready()||n>3500):(ready()&&goAt&&Date.now()-goAt>=SHOW||Date.now()-(goAt||y)>3600)){reveal();return}setTimeout(t,30)})();
  window.sfReveal=reveal;
})();
