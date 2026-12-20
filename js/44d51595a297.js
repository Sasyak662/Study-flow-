/* Opening screen.
   Cinematic (default): the star flies up to the screen (2.1 s video), then the app fades in.
   Classic (Settings): the star burst animation.
   Smoothness: the video starts at once from a still of its first frame (no waiting for the app or for
   the whole file), the screen behind it is hidden while it plays so the phone only draws the video,
   and the only other movement is fading and zooming. In the app (build 58+) the phone plays the video itself. */
(function(){
  var o=document.documentElement,y=Date.now(),d=0,QK=0,NI=0,goAt=0,VID=0,vDone=0,v=null;
  o.classList.add("sf-splash");
  /StudyFlowAndroid/.test(navigator.userAgent)&&o.classList.add("sf-app");
  try{QK=sessionStorage.getItem("sf-nointro")==="1";QK&&sessionStorage.removeItem("sf-nointro")}catch(x){}
  try{NI=!!(window.SFNative&&SFNative.nativeIntro&&SFNative.nativeIntro())}catch(x){}
  var mode="cinematic",snd="on";try{mode=localStorage.getItem("sf-intro")||"cinematic";snd=localStorage.getItem("sf-intro-sound")||"on"}catch(x){}
  try{window.SFNative&&SFNative.introPrefs&&SFNative.introPrefs(mode==="classic"?"classic":"video",snd)}catch(x){}
  var RM=0;try{RM=matchMedia("(prefers-reduced-motion: reduce)").matches}catch(x){}
  var p=document.getElementById("sfSplash");
  QK&&o.classList.add("sf-quick");
  VID=!QK&&!NI&&!RM&&mode!=="classic"&&!!p;

  /* ---- star burst (classic) ---- */
  var SHOW=QK||NI?0:RM?500:1400;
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
  function startStar(){if(goAt||!p)return;prepStar();goAt=Date.now();requestAnimationFrame(function(){p.classList.add("go")})}

  /* ---- cinematic video ---- */
  function fallback(){
    if(!VID||played)return;vDone=1;check();
  }
  if(VID){
    o.classList.add("sf-v2");
    var land=innerWidth>innerHeight*1.05,k=land?"l":"p";
    v=document.createElement("video");
    var mp4=!!v.canPlayType('video/mp4; codecs="avc1.64002A"');
    v.className="sf-iv";v.muted=!0;v.defaultMuted=!0;v.playsInline=!0;v.autoplay=!0;v.preload="auto";
    ["muted","playsinline","webkit-playsinline","disablepictureinpicture","disableremoteplayback"].forEach(function(a){v.setAttribute(a,"")});
    v.setAttribute("aria-hidden","true");
    v.poster="/intro-"+k+"-poster.jpg?v=6";
    var url="/intro-"+k+"6"+(mp4?".mp4":".webm");
    p.appendChild(v);
    var au=null;if(snd!=="off"){try{au=new Audio("/intro-chime2.mp3");au.preload="auto";au.volume=.8}catch(x){au=null}}
    var played=0,fin=function(){if(vDone)return;vDone=1;check()};
    v.addEventListener("playing",function(){if(played)return;played=1;if(au){try{var q=au.play();q&&q.catch&&q.catch(function(){})}catch(x){}}setTimeout(fin,3000)});
    v.addEventListener("ended",fin);
    v.addEventListener("timeupdate",function(){if(v&&v.duration&&v.currentTime>=v.duration-.3)fin()});
    v.addEventListener("error",fallback);
    /* the whole file is read in one go (instant from the phone's saved copy after the first time), then played */
    var go=function(src){if(!v)return;v.src=src;try{var pr=v.play();pr&&pr.catch&&pr.catch(fallback)}catch(x){fallback()}};
    try{fetch(url).then(function(r){if(!r.ok)throw 0;return r.blob()}).then(function(b){go(URL.createObjectURL(b))}).catch(function(){go(url)})}catch(x){go(url)}
    /* never stuck: if it still hasn't started after 4 s, open the app */
    setTimeout(function(){if(VID&&!played){vDone=1;check()}},4000);
  }else if(!NI){
    QK?startStar():requestAnimationFrame(function(){requestAnimationFrame(startStar)});
    setTimeout(startStar,120);
  }

  function ready(){var e=document.querySelector(".page.active");return!!e&&!(e.id==="page-dashboard"&&!document.getElementById("sxHome"))}
  function SFI(){var n=document.querySelector(".page.active");if(n&&!n.hasAttribute("data-sfi")){n.setAttribute("data-sfi","");try{var c=new MutationObserver(function(){n.classList.contains("active")||setTimeout(function(){n.classList.contains("active")||(n.removeAttribute("data-sfi"),c.disconnect())},400)});c.observe(n,{attributes:!0,attributeFilter:["class"]})}catch(x){}}}
  function done(){var e=document.getElementById("sfSplash");if(v){try{v.pause()}catch(x){}}e&&e.remove();o.classList.remove("sf-splash","sf-quick","sf-v2");o.classList.add("sf-revealed");var a=document.getElementById("sf-pre");a&&a.remove()}
  function reveal(){
    if(d)return;d=1;SFI();
    if(NI){done();requestAnimationFrame(function(){requestAnimationFrame(function(){try{SFNative.introReady()}catch(x){}})});return}
    var e=document.getElementById("sfSplash");if(!e||QK){done();return}
    o.classList.remove("sf-v2");
    e.classList.add("out");
    e.addEventListener("animationend",function(u){u.target===e&&done()});
    setTimeout(done,800);
  }
  function check(){
    if(d)return;var n=Date.now()-y;
    if(NI){if(ready()||n>3500)reveal();return}
    if(VID){if(vDone&&ready()||n>6000)reveal();return}
    if(ready()&&goAt&&Date.now()-goAt>=SHOW||n>3200)reveal();
  }
  (function t(){if(d)return;check();d||setTimeout(t,30)})();
  window.sfReveal=reveal;
})();
