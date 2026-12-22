/* Focus Lock "orbit" redesign preview (only runs with ?flpreview=1).
   Your distracting apps float around a lock dial. Tap one to pull it into the lock, pick a time on the dial, press the button.
   It drives the normal Focus Lock controls underneath, so blocking works exactly as before. */
(function(){
  if(!document.documentElement.classList.contains("flv2"))return;
  function $(s,r){return (r||document).querySelector(s)}
  function $$(s,r){return [].slice.call((r||document).querySelectorAll(s))}
  var built=0,stage,orbit,dial,busy=0;
  function build(){
    var pg=$("#page-focuslock");if(!pg||!$("#flApps .fl-app"))return false;if(built)return true;built=1;
    try{var hp=$(".pagehead p",pg);hp&&(hp.textContent="Tap the apps that distract you, pick a time, and lock them away.")}catch(e){}stage=document.createElement("div");stage.className="fo-stage";
    stage.innerHTML='<div class="fo-orbit" id="foOrbit"></div>'
     +'<div class="fo-path" aria-hidden="true"></div>'
     +'<div class="fo-dial" id="foDial"><svg viewBox="0 0 300 300" aria-hidden="true"><defs><linearGradient id="foG" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff1c2"/><stop offset=".55" stop-color="#ffc83d"/><stop offset="1" stop-color="#ff9f43"/></linearGradient></defs><circle cx="150" cy="150" r="132" class="tk"/><circle cx="150" cy="150" r="132" class="ar" id="foArc"/><circle cx="150" cy="150" r="146" class="tx"/></svg>'
     +'<div class="fo-core"><div class="fo-lock" aria-hidden="true"><i></i><b></b></div><div class="fo-time" id="foTime">1 hour</div><div class="fo-sub" id="foSub">Tap apps to pull them in</div><button type="button" class="fo-go" id="foGo">Lock now</button></div></div>'
     +'<div class="fo-durs" id="foDurs" role="group" aria-label="How long"></div>';
    var bar=document.createElement("div");bar.className="fo-bar";
    bar.innerHTML='<div class="fo-pills" id="foPills"></div><form class="fo-add" id="foAdd"><input id="foAddIn" maxlength="40" placeholder="Block something else…" aria-label="App or website name"><button type="submit">Add</button></form>';
    var after=$("#flStatus",pg);after.parentNode.insertBefore(stage,after.nextSibling);stage.parentNode.insertBefore(bar,stage.nextSibling);var msg=$("#flMsg");if(msg){msg.className="fo-msg";stage.appendChild(msg)}
    orbit=$("#foOrbit");dial=$("#foDial");
    $("#foGo").onclick=function(){var b=$("#flStart");if(!b)return;if(!$$("#flApps .fl-app.on").length){stage.classList.remove("nudge");void stage.offsetWidth;stage.classList.add("nudge");$("#foSub").textContent="Pick at least one app first";return}dial.classList.remove("press");void dial.offsetWidth;dial.classList.add("press");b.click();setTimeout(sync,300)};
    $("#foAdd").onsubmit=function(e){e.preventDefault();var v=$("#foAddIn").value.trim();if(!v)return;var i=$("#flCustom"),a=$("#flAdd");if(i&&a){i.value=v;a.click();$("#foAddIn").value=""}setTimeout(sync,200)};
    pg.addEventListener("click",function(){setTimeout(sync,30)},true);
    try{new MutationObserver(function(){if(!busy)requestAnimationFrame(sync)}).observe(pg,{subtree:true,childList:true,attributes:true,attributeFilter:["class","hidden"]})}catch(e){}
    addEventListener("resize",function(){layout()});
    setInterval(sync,1000);sync();return true;
  }
  /* app bubbles around the dial; picked ones sit on the inner ring */
  function layout(){
    var b=$$(".fo-app",orbit),n=b.length;if(!n)return;var W=stage.clientWidth,H=stage.clientHeight,narrow=W<760;
    var rx=Math.min(W/2-58,narrow?W/2-40:430),ry=Math.min(H/2-58,narrow?250:265),gap=narrow?0:.95;
    var picked=b.filter(function(x){return x.classList.contains("on")}),free=b.filter(function(x){return !x.classList.contains("on")});
    free.forEach(function(x,i){var span=Math.PI*2-gap,a=Math.PI/2+gap/2+span*(i+.5)/free.length,px=Math.cos(a)*rx,py=Math.sin(a)*ry;x.style.setProperty("--x",px.toFixed(1)+"px");x.style.setProperty("--y",py.toFixed(1)+"px");x.style.setProperty("--d",(i%5*.37).toFixed(2)+"s")});
    var pr=narrow?140:212;picked.forEach(function(x,i){var a=Math.PI+(Math.PI*2)*i/Math.max(picked.length,1),px=Math.cos(a)*pr,py=Math.sin(a)*pr*(narrow?1:.82);x.style.setProperty("--x",px.toFixed(1)+"px");x.style.setProperty("--y",py.toFixed(1)+"px")});
  }
  function sync(){
    if(!stage||busy)return;busy=1;try{
    var src=$$("#flApps .fl-app"),keyset=src.map(function(s){return s.getAttribute("data-k")}).join("|");
    if(orbit.__k!==keyset){orbit.__k=keyset;orbit.innerHTML=src.map(function(s){return'<button type="button" class="fo-app" data-k="'+s.getAttribute("data-k")+'"><span class="i">'+(($(".fl-ai",s)||{}).textContent||"•")+'</span><span class="n">'+s.textContent.replace((($(".fl-ai",s)||{}).textContent||""),"").trim()+"</span></button>"}).join("");
      $$(".fo-app",orbit).forEach(function(b){b.onclick=function(){var s=$('#flApps .fl-app[data-k="'+b.getAttribute("data-k")+'"]');s&&s.click();setTimeout(sync,20)}})}
    var changed=0;$$(".fo-app",orbit).forEach(function(b){var s=$('#flApps .fl-app[data-k="'+b.getAttribute("data-k")+'"]'),on=!!(s&&s.classList.contains("on"));if(b.classList.contains("on")!==on){b.classList.toggle("on",on);changed=1}});
    if(changed||!orbit.__laid){orbit.__laid=1;layout()}
    /* durations */
    var ds=$$("#flDurs .fl-dur"),dk=ds.map(function(d){return d.getAttribute("data-m")+(d.classList.contains("on")?"*":"")}).join("|"),fd=$("#foDurs");
    if(fd.__k!==dk){fd.__k=dk;fd.innerHTML=ds.map(function(d){return'<button type="button" class="'+(d.classList.contains("on")?"on":"")+'" data-m="'+d.getAttribute("data-m")+'">'+d.textContent.trim()+"</button>"}).join("");
      $$("button",fd).forEach(function(b){b.onclick=function(){var s=$('#flDurs .fl-dur[data-m="'+b.getAttribute("data-m")+'"]');s&&s.click();if(b.getAttribute("data-m")==="0"){var v=prompt("How many minutes? (5 to 720)",($("#flDur")||{}).value||"90");var m=Math.max(5,Math.min(720,parseInt(v,10)||0));if(m&&$("#flDur")){$("#flDur").value=m;$("#flDur").dispatchEvent(new Event("input",{bubbles:true}));$("#flDur").dispatchEvent(new Event("change",{bubbles:true}))}}setTimeout(sync,30)}})}
    var on=$("#flDurs .fl-dur.on"),mins=60,label="1 hour";if(on){var m=+on.getAttribute("data-m");if(m){mins=m;label=on.textContent.trim()}else{mins=+($("#flDur")||{}).value||90;label=mins+" min"}}
    var tm=$("#foTime"),cnt=$$("#flApps .fl-app.on").length;
    /* is a lock running? */
    var items=$$("#flLocks .fl-lock"),locked=items.length>0;stage.classList.toggle("locked",locked);
    if(locked){var tag=$(".tag",items[0]);tm.textContent=tag?tag.textContent.trim():"Locked";$("#foSub").textContent=items.length+" app"+(items.length>1?"s":"")+" locked";$("#foGo").textContent="Locked";$("#foArc").style.strokeDashoffset=0}
    else{if(tm.textContent!==label)tm.textContent=label;$("#foSub").textContent=cnt?cnt+" app"+(cnt>1?"s":"")+" pulled in":"Tap apps to pull them in";$("#foGo").textContent=cnt?"Lock "+cnt+" app"+(cnt>1?"s":""):"Lock now";
      var L=2*Math.PI*132,f=Math.max(.05,Math.min(1,mins/180));var a=$("#foArc");a.style.strokeDasharray=L;a.style.strokeDashoffset=L*(1-f)}
    stage.classList.toggle("ready",cnt>0&&!locked);
    /* option pills mirror the switches */
    var opts=[["flStrict","🔒","Strict lock","Can't cancel"],["flPomo","☕","Short breaks","25 min on, 5 off"],["flEdu","🎓","Study videos OK","Plus"],["flGuard","🛡️","Can't delete app","Plus · Android"]].filter(function(o){return $("#"+o[0])});
    var pk=opts.map(function(o){return o[0]+($("#"+o[0]).checked?1:0)}).join("|"),pp=$("#foPills");
    if(pp.__k!==pk){pp.__k=pk;pp.innerHTML=opts.map(function(o){var c=$("#"+o[0]).checked;return'<button type="button" class="'+(c?"on":"")+'" data-id="'+o[0]+'" aria-pressed="'+c+'"><span>'+o[1]+'</span><b>'+o[2]+'</b><small>'+o[3]+"</small><i></i></button>"}).join("");
      $$("button",pp).forEach(function(b){b.onclick=function(){var i=$("#"+b.getAttribute("data-id"));i&&i.click();setTimeout(sync,30)}})}
    }finally{busy=0}
  }
  var n=0;(function wait(){if(build()||++n>300)return;setTimeout(wait,100)})();
})();
