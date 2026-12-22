/* Focus Lock redesign preview (only runs with ?flpreview=1): builds the live "Your lock" panel and moves the Start button into it. */
(function(){
  if(!document.documentElement.classList.contains("flv2"))return;
  function $(s,r){return (r||document).querySelector(s)}
  function build(){
    var pg=$("#page-focuslock");if(!pg||$(".flv2-lock",pg))return !!pg;
    var col=$("#page-focuslock>.grid.two>:last-child");var go=$("#flStart"),msg=$("#flMsg");if(!col||!go)return false;
    var p=document.createElement("div");p.className="flv2-lock";
    p.innerHTML='<div class="flv2-ring"><svg viewBox="0 0 220 220" aria-hidden="true"><defs><linearGradient id="flv2g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c2"/><stop offset=".5" stop-color="#ffc83d"/><stop offset="1" stop-color="#ff9f43"/></linearGradient></defs><circle cx="110" cy="110" r="96" class="trk"/><circle cx="110" cy="110" r="96" class="arc" id="flv2Arc"/><circle cx="110" cy="110" r="106" class="dots"/></svg><div class="flv2-mid"><span class="flv2-ic">🔒</span><b id="flv2Time">1 hour</b><small id="flv2Sub">of deep focus</small></div></div>'
      +'<div class="flv2-apps" id="flv2Apps"></div><div class="flv2-tags" id="flv2Tags"></div>';
    col.insertBefore(p,col.firstChild);p.appendChild(go);if(msg)p.appendChild(msg);
    go.innerHTML='<span>Start focus lock</span>';
    pg.addEventListener("click",function(){requestAnimationFrame(update)},true);
    pg.addEventListener("input",function(){requestAnimationFrame(update)},true);
    try{new MutationObserver(function(){requestAnimationFrame(update)}).observe(pg,{subtree:true,childList:true,attributes:true,attributeFilter:["class"]})}catch(e){}
    update();return true;
  }
  var busy=0;
  function update(){
    if(busy)return;busy=1;try{
    var on=[].slice.call(document.querySelectorAll("#flApps .fl-app.on")),d=$("#flDurs .fl-dur.on"),mins=60,label="1 hour";
    if(d){var m=+d.getAttribute("data-m");if(m){mins=m;label=d.textContent.trim()}else{mins=+($("#flDur")||{}).value||90;label=mins+" min"}}
    var t=$("#flv2Time");if(t&&t.textContent!==label)t.textContent=label;
    var arc=$("#flv2Arc");if(arc){var f=Math.max(.06,Math.min(1,mins/180)),L=2*Math.PI*96;arc.style.strokeDasharray=L;arc.style.strokeDashoffset=L*(1-f)}
    var sub=$("#flv2Sub");if(sub)sub.textContent=on.length?"blocking "+on.length+" app"+(on.length>1?"s":""):"pick what to block";
    var a=$("#flv2Apps");if(a){var h=on.slice(0,6).map(function(b){return'<span title="'+b.textContent.trim().replace(/"/g,"")+'">'+(($(".fl-ai",b)||{}).textContent||"•")+"</span>"}).join("")+(on.length>6?'<span class="more">+'+(on.length-6)+"</span>":"");if(!on.length)h='<em>Tap the apps you want to block</em>';if(a.__h!==h){a.__h=h;a.innerHTML=h}}
    var g=$("#flv2Tags");if(g){var x=[];var s=$("#flStrict");if(s&&s.checked)x.push("🔒 Strict, can't cancel");var pm=$("#flPomo");if(pm&&pm.checked)x.push("☕ Breaks every 25 min");var hx=x.map(function(z){return"<span>"+z+"</span>"}).join("");if(g.__h!==hx){g.__h=hx;g.innerHTML=hx}}
    var cnt=$("#flCount"),live=cnt&&!/^0 /.test(cnt.textContent);var p=$(".flv2-lock");if(p)p.classList.toggle("ready",on.length>0);
    }finally{busy=0}
  }
  var n=0;(function wait(){if(build()||++n>200)return;setTimeout(wait,100)})();
})();
