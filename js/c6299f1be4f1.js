/* Opening screen.
   Cinematic (default): the gold star spins in with its ring, "StudyStarx" and the tagline appear, then the star
   flies at the screen and the app shows. Drawn by the phone's graphics chip (only moving, turning, growing and
   fading pictures), so it stays smooth even while the app is still loading behind it.
   Classic (Settings): the star burst animation.
   In the app (build 59+) the phone plays the opening video itself. */
(function(){
  var o=document.documentElement,y=Date.now(),d=0,QK=0,NI=0,goAt=0,ZX=0;
  o.classList.add("sf-splash");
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
  var SHOW=QK||NI?0:RM?300:ZX?2060:1400;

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
    if(ZX){
      if(snd!=="off"){try{var a=new Audio("/intro-chime2.mp3");a.volume=.8;var q=a.play();q&&q.catch&&q.catch(function(){})}catch(x){}}
    }else{prepStar();requestAnimationFrame(function(){p.classList.add("go")})}
  }
  if(ZX)o.classList.add("sf-zx");
  if(!NI){
    if(QK)start();
    else{
      /* start once the star picture is ready (it is saved on the phone after the first time) */
      /* the cinematic animation runs from the stylesheet from the very first frame (start() only plays the sound) */
      if(ZX)start();else{requestAnimationFrame(function(){requestAnimationFrame(start)});setTimeout(start,120)}
    }
  }

  function ready(){var e=document.querySelector(".page.active");return!!e&&!(e.id==="page-dashboard"&&!document.getElementById("sxHome"))}
  function SFI(){var n=document.querySelector(".page.active");if(n&&!n.hasAttribute("data-sfi")){n.setAttribute("data-sfi","");try{var c=new MutationObserver(function(){n.classList.contains("active")||setTimeout(function(){n.classList.contains("active")||(n.removeAttribute("data-sfi"),c.disconnect())},400)});c.observe(n,{attributes:!0,attributeFilter:["class"]})}catch(x){}}}
  function done(){var e=document.getElementById("sfSplash");e&&e.remove();o.classList.remove("sf-splash","sf-quick","sf-zx");o.classList.add("sf-revealed");var a=document.getElementById("sf-pre");a&&a.remove()}
  function reveal(){
    if(d)return;d=1;SFI();
    if(NI){done();requestAnimationFrame(function(){requestAnimationFrame(function(){try{SFNative.introReady()}catch(x){}})});return}
    var e=document.getElementById("sfSplash");if(!e||QK){done();return}
    if(ZX){e.classList.add("zx-out");setTimeout(done,330);return}
    e.classList.add("out");
    e.addEventListener("animationend",function(u){u.target===e&&done()});
    setTimeout(done,800);
  }
  (function t(){if(d)return;var n=Date.now()-y;if(NI?(ready()||n>3500):(ready()&&goAt&&(ZX?n:Date.now()-goAt)>=SHOW||n>3600)){reveal();return}setTimeout(t,30)})();
  window.sfReveal=reveal;
})();
