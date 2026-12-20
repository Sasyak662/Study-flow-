/* Opening screen: a short star-and-name splash that leaves as soon as the app is ready.
   Shows at least 0.6 s (so it doesn't flash) and at most 2 s. Only opacity and transform animate, so it stays smooth while the app loads. */
(function(){
  var o=document.documentElement,y=Date.now(),d=0,QK=0,NI=0;
  o.classList.add("sf-splash","sf-fast");
  /StudyFlowAndroid/.test(navigator.userAgent)&&o.classList.add("sf-app");
  try{QK=sessionStorage.getItem("sf-nointro")==="1";QK&&sessionStorage.removeItem("sf-nointro")}catch(x){}
  try{NI=!!(window.SFNative&&SFNative.nativeIntro&&SFNative.nativeIntro())}catch(x){}
  /* the app (build 58+) can play its own opening video; tell it to use this quick one instead */
  try{window.SFNative&&SFNative.introPrefs&&SFNative.introPrefs("classic","off")}catch(x){}
  var MIN=QK||NI?0:600,MAX=NI?3500:1800;
  function ready(){
    var e=document.querySelector(".page.active");
    return!!e&&!(e.id==="page-dashboard"&&!document.getElementById("sxHome"));
  }
  function SFI(){var n=document.querySelector(".page.active");if(n&&!n.hasAttribute("data-sfi")){n.setAttribute("data-sfi","");try{var c=new MutationObserver(function(){n.classList.contains("active")||setTimeout(function(){n.classList.contains("active")||(n.removeAttribute("data-sfi"),c.disconnect())},400)});c.observe(n,{attributes:!0,attributeFilter:["class"]})}catch(x){}}}
  function done(){
    var e=document.getElementById("sfSplash");e&&e.remove();
    o.classList.remove("sf-splash","sf-fast","sf-quick");o.classList.add("sf-revealed");
    var a=document.getElementById("sf-pre");a&&a.remove();
  }
  function reveal(){
    if(d)return;d=1;SFI();
    if(NI){done();requestAnimationFrame(function(){requestAnimationFrame(function(){try{SFNative.introReady()}catch(x){}})});return}
    var e=document.getElementById("sfSplash");
    if(!e||QK){done();return}
    requestAnimationFrame(function(){e.classList.add("fx-out");setTimeout(done,300)});
  }
  (function t(){if(d)return;var n=Date.now()-y;if(ready()&&n>=MIN||n>MAX){reveal();return}setTimeout(t,30)})();
  window.sfReveal=reveal;
})();
