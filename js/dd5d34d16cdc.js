/* Opening screen: the star animation (star spins in with a burst of rays and sparks, the StudyStarx name
   springs up letter by letter, the tagline fades in), about 1.4 s, then it zooms away once the home screen is ready.
   It starts straight away instead of waiting for the app to load, and only moves and fades things
   (transform and opacity), so the phone can keep it smooth while the app loads behind it. */
(function(){
  var o=document.documentElement,y=Date.now(),d=0,QK=0,NI=0,goAt=0;
  o.classList.add("sf-splash","sf-cls");
  /StudyFlowAndroid/.test(navigator.userAgent)&&o.classList.add("sf-app");
  try{QK=sessionStorage.getItem("sf-nointro")==="1";QK&&sessionStorage.removeItem("sf-nointro")}catch(x){}
  try{NI=!!(window.SFNative&&SFNative.nativeIntro&&SFNative.nativeIntro())}catch(x){}
  /* the app (build 58+) could play its own opening video; this one is used instead */
  try{window.SFNative&&SFNative.introPrefs&&SFNative.introPrefs("classic","off")}catch(x){}
  var RM=0;try{RM=matchMedia("(prefers-reduced-motion: reduce)").matches}catch(x){}
  var SHOW=QK||NI?0:RM?500:1400,MAX=NI?3500:3200,p=document.getElementById("sfSplash");
  QK&&o.classList.add("sf-quick");
  /* the burst: two rings, eight rays, twelve sparks; letters spring up one after another */
  try{var mk=p.querySelector(".mk"),h='<i class="sbx sbr"></i><i class="sbx sbr b"></i>',q;
    for(q=0;q<8;q++)h+='<i class="sbx sby" style="--a:'+(q*45+22)+'deg"></i>';
    for(q=0;q<12;q++)h+='<i class="sbx sbk" style="--a:'+q*30+'deg;--d:-'+(90+q%3*30)+'px;animation-delay:'+(.24+q%4*.03).toFixed(2)+'s"></i>';
    mk.insertAdjacentHTML("afterbegin",h);
    p.querySelectorAll(".wm span").forEach(function(e,i){var t=(.47+i*.03).toFixed(2)+"s";e.style.animationDelay=e.classList.contains("x")?t+",1.05s":t});
    var m=p.querySelector(".wm"),w=0;m.querySelectorAll("span").forEach(function(e){w+=e.getBoundingClientRect().width});w>40&&m.parentNode.style.setProperty("--off",Math.round((w+12)/2)+"px");
  }catch(x){}
  function start(){if(goAt||!p)return;goAt=Date.now();p.classList.add("go")}
  QK||NI?start():requestAnimationFrame(function(){requestAnimationFrame(start)});
  setTimeout(start,120);
  function ready(){var e=document.querySelector(".page.active");return!!e&&!(e.id==="page-dashboard"&&!document.getElementById("sxHome"))}
  function SFI(){var n=document.querySelector(".page.active");if(n&&!n.hasAttribute("data-sfi")){n.setAttribute("data-sfi","");try{var c=new MutationObserver(function(){n.classList.contains("active")||setTimeout(function(){n.classList.contains("active")||(n.removeAttribute("data-sfi"),c.disconnect())},400)});c.observe(n,{attributes:!0,attributeFilter:["class"]})}catch(x){}}}
  function done(){var e=document.getElementById("sfSplash");e&&e.remove();o.classList.remove("sf-splash","sf-quick");o.classList.add("sf-revealed");var a=document.getElementById("sf-pre");a&&a.remove()}
  function reveal(){
    if(d)return;d=1;SFI();
    if(NI){done();requestAnimationFrame(function(){requestAnimationFrame(function(){try{SFNative.introReady()}catch(x){}})});return}
    var e=document.getElementById("sfSplash");if(!e||QK){done();return}
    e.classList.add("out");
    e.addEventListener("animationend",function(u){u.target===e&&done()});
    setTimeout(done,800);
  }
  (function t(){if(d)return;var n=Date.now()-y,g=goAt?Date.now()-goAt:0;if(ready()&&goAt&&g>=SHOW||n>MAX){reveal();return}setTimeout(t,30)})();
  window.sfReveal=reveal;
})();
