(function(){var y={0:"⁰",1:"¹",2:"²",3:"³",4:"⁴",5:"⁵",6:"⁶",7:"⁷",8:"⁸",9:"⁹","+":"⁺","-":"⁻","−":"⁻","=":"⁼","(":"⁽",")":"⁾",n:"ⁿ",i:"ⁱ",x:"ˣ",y:"ʸ",a:"ᵃ",b:"ᵇ",c:"ᶜ",d:"ᵈ",e:"ᵉ",k:"ᵏ",m:"ᵐ",o:"ᵒ",p:"ᵖ",t:"ᵗ","°":"°"},w={0:"₀",1:"₁",2:"₂",3:"₃",4:"₄",5:"₅",6:"₆",7:"₇",8:"₈",9:"₉","+":"₊","-":"₋","=":"₌","(":"₍",")":"₎",a:"ₐ",e:"ₑ",o:"ₒ",x:"ₓ",n:"ₙ",i:"ᵢ",r:"ᵣ",m:"ₘ",k:"ₖ",t:"ₜ"},b={times:"×",div:"÷",cdot:"·",pm:"±",mp:"∓",le:"≤",leq:"≤",ge:"≥",geq:"≥",ne:"≠",neq:"≠",approx:"≈",equiv:"≡",sim:"~",propto:"∝",infty:"∞",pi:"π",theta:"θ",alpha:"α",beta:"β",gamma:"γ",delta:"δ",Delta:"Δ",lambda:"λ",mu:"μ",sigma:"σ",Sigma:"Σ",omega:"ω",Omega:"Ω",phi:"φ",rho:"ρ",epsilon:"ε",tau:"τ",angle:"∠",triangle:"△",degree:"°",circ:"°",perp:"⊥",parallel:"∥",therefore:"∴",because:"∵",rightarrow:"→",to:"→",leftarrow:"←",Rightarrow:"⇒",implies:"⇒",iff:"⇔",in:"∈",notin:"∉",subset:"⊂",cup:"∪",cap:"∩",emptyset:"∅",sum:"Σ",int:"∫",partial:"∂",nabla:"∇",ldots:"…",dots:"…",cdots:"⋯",quad:"  ",qquad:"   ",percent:"%",prime:"′"};function h(r){r=String(r);for(var e="",t=0;t<r.length;t++){var n=r[t];if(y[n]==null)return null;e+=y[n]}return e}function $(r){r=String(r);for(var e="",t=0;t<r.length;t++){var n=r[t];if(w[n]==null)return null;e+=w[n]}return e}function f(r,e){for(;r[e]===" ";)e++;if(r[e]==="{"){for(var t=1,n=e+1;n<r.length&&t;n++)r[n]==="{"?t++:r[n]==="}"&&t--;return[r.slice(e+1,n-1),n]}if(r[e]==="\\"){var u=/^\\[a-zA-Z]+/.exec(r.slice(e));if(u)return[u[0],e+u[0].length]}return[r[e]||"",e+1]}function d(r){return r=r.trim(),/^[\w.√π²³⁰-⁹]+$/.test(r)?r:"("+r+")"}function l(r){for(var e="",t=0,n=0;t<r.length&&n++<2e4;){var u=r[t];if(u==="\\"){var o=/^\\([a-zA-Z]+|.)/.exec(r.slice(t)),i=o?o[1]:"";if(t+=o?o[0].length:1,i==="frac"||i==="dfrac"||i==="tfrac"){var S=f(r,t),z=f(r,S[1]);t=z[1];var c=l(S[0]),p=l(z[0]),_={"1/2":"½","1/3":"⅓","2/3":"⅔","1/4":"¼","3/4":"¾","1/5":"⅕","2/5":"⅖","3/5":"⅗","4/5":"⅘","1/6":"⅙","5/6":"⅚","1/8":"⅛","3/8":"⅜","5/8":"⅝","7/8":"⅞"},q=c.trim()+"/"+p.trim();e+=_[q]?_[q]:/^\d+$/.test(c)&&/^\d+$/.test(p)&&c.length<=3&&p.length<=3?c+"/"+p:d(c)+"/"+d(p);continue}if(i==="sqrt"){var v="";if(r[t]==="["){var Z=r.indexOf("]",t);v=r.slice(t+1,Z),t=Z+1}var M=f(r,t);t=M[1];var E=l(M[0]);e+=(v?h(v)||v:"")+"√"+d(E);continue}if(i==="text"||i==="mathrm"||i==="mathbf"||i==="textbf"||i==="mathit"||i==="operatorname"||i==="boxed"||i==="overline"||i==="hat"||i==="vec"||i==="bar"){var Q=f(r,t);t=Q[1],e+=""+l(Q[0]);continue}if(i==="left"||i==="right"||i==="big"||i==="Big"||i==="displaystyle"||i==="limits"||i==="nolimits")continue;if(i===","||i===";"||i==="!"||i===" "||i===":"){e+=" ";continue}if(i==="{"||i==="}"||i==="%"||i==="$"||i==="#"||i==="&"||i==="_"){e+=i;continue}if(i==="\\"){e+=`
`;continue}if(/^(sin|cos|tan|log|ln|exp|lim|max|min|sec|csc|cot)$/.test(i)){e+=i;continue}if(b[i]!=null){e+=b[i];continue}e+=i;continue}if(u==="^"||u==="_"){var A=f(r,t+1);t=A[1];var a=l(A[0]).replace(/\s+/g,"");if(a==="\\circ"||a==="°"){e+="°";continue}var D=u==="^"?h(a):$(a);e+=D??(u==="^"?"^("+a+")":"_"+a);continue}if(u==="{"||u==="}"){t++;continue}if(u==="~"){e+=" ",t++;continue}e+=u,t++}return e.replace(/[ \t]{2,}/g," ")}function s(r){return r==null||(r=String(r).replace(/\s?-->\s?/g," → ").replace(/\s?<--\s?/g," ← ").replace(/\s?=>\s?/g," ⇒ "),!/[\\$^_]/.test(r))||(r=r.replace(/\$\$([\s\S]+?)\$\$/g,function(e,t){return l(t)}).replace(/\\\[([\s\S]+?)\\\]/g,function(e,t){return l(t)}).replace(/\\\(([\s\S]+?)\\\)/g,function(e,t){return l(t)}).replace(/(^|[^\\$])\$(?!\s)([^$\n]{1,200}?)\$(?!\d)/g,function(e,t,n){return t+l(n)}),/\\[a-zA-Z]+/.test(r)&&(r=r.replace(/\\(frac|dfrac|tfrac|sqrt|times|div|cdot|pm|le|leq|ge|geq|neq|ne|approx|pi|theta|alpha|beta|infty|degree|circ|angle|triangle|Delta|sigma|mu|lambda|text|left|right)\b(\{[^{}]*\}|\[[^\]]*\]|)(\{[^{}]*\}|)/g,function(e){return l(e)})),r=r.replace(/([A-Za-z0-9)\]])\^(\{[^{}]{1,12}\}|[0-9a-z+\-]{1,3}\b|°)/g,function(e,t,n){var u=n.replace(/^\{|\}$/g,""),o=h(u);return t+(o??"^("+u+")")}),r=r.replace(/([A-Za-z])_(\{\d{1,3}\}|\d{1,3})(?![\w])/g,function(e,t,n){var u=$(n.replace(/[{}]/g,""));return u!=null?t+u:e})),r}window.sfMath=s;function x(r){return!r||!r.questions||(r.questions.forEach(function(e){e&&(["text","q","explain","why"].forEach(function(t){typeof e[t]=="string"&&(e[t]=s(e[t]))}),Array.isArray(e.options)&&(e.options=e.options.map(function(t){return typeof t=="string"?s(t):t})))}),r.title&&(r.title=s(r.title))),r}window.sfMathQuiz=x;function g(){var r=window.StudyFlowQuiz;if(!(!r||r.__m||typeof r.play!="function")){var e=r.play;r.play=function(t,n){try{x(t)}catch{}return e.apply(this,arguments)},r.__m=1}}g(),setTimeout(g,1e3),setTimeout(g,4e3),setInterval(g,1e4)})();

/* Maths that looks like a textbook: stacked fractions, small powers, roots with a line, matrices and tables.
   Gives safe HTML (everything from the AI is escaped). */
(function(){
var BASE=0xF100,ESC={"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"};
function esc(t){return t.replace(/[&<>"']/g,function(c){return ESC[c]})}
var UNIT=/^(s|h|hr|hrs|hour|kg|g|km|m|cm|mm|min|day|l|L|ml|mol|s²|m²|m³|cm³|cm²|K|°C|N|J|W|V|A|C|Pa|unit|person|week|month|year)$/;
var WORD="0-9A-Za-zα-ωΑ-Ω∞.²³¹⁰⁴-⁹⁺⁻ⁿˣ₀-₉′°\uF100-\uF8FF";
var RL=new RegExp("√?["+WORD+"]+$"),RR=new RegExp("^[-−]?√?["+WORD+"]+");
function math(src){
 var F=[];
 function keep(h){F.push(h);return String.fromCharCode(BASE+F.length-1)}
 function close(s,i,a,b){for(var d=0;i<s.length;i++){if(s[i]===a)d++;else if(s[i]===b&&!--d)return i}return -1}
 function open(s,i){for(var d=0;i>=0;i--){if(s[i]===")")d++;else if(s[i]==="("&&!--d)return i}return -1}
 function whole(t){return t[0]==="("&&close(t,0,"(",")")===t.length-1?t.slice(1,-1):t}
 function left(s,i){ /* the top of a fraction that ends just before i */
  var gap=0;while(s[i-1-gap]===" ")gap++;var e=i-gap;
  if(s[e-1]===")"){var o=open(s,e-1);if(o<0)return null;var pre=/(?:√|[A-Za-z]{1,3}|\d+[A-Za-z]?)$/.exec(s.slice(0,o));if(pre)o-=pre[0].length;return{a:o,t:s.slice(o,e),g:1,gap:gap}}
  var m=RL.exec(s.slice(0,e));return m?{a:e-m[0].length,t:m[0],g:0,gap:gap}:null}
 function right(s,i){
  var gap=0;while(s[i+gap]===" ")gap++;var b=i+gap;
  var pre=/^(?:√|[A-Za-z]{1,5}|\d+[A-Za-z]?)?(?=\()/.exec(s.slice(b));
  if(pre){var c=close(s,b+pre[0].length,"(",")");if(c<0)return null;return{b:c+1,t:s.slice(b,c+1),g:1,gap:gap}}
  var m=RR.exec(s.slice(b));if(!m)return null;var t=m[0].replace(/\.+$/,"");return t?{b:b+t.length,t:t,g:0,gap:gap}:null}
 function ok(s,L,R){
  if(s[L.a-1]==="/"||s[R.b]==="/")return false; /* dates, 1/2/3 */
  if((L.gap||R.gap)&&!(L.g&&R.g))return false;
  if(!R.g&&UNIT.test(R.t)&&!L.g)return false;
  function num(t){return /^[-−]?√?\d+(\.\d+)?$/.test(t)}
  function sym(t){return /[\uF100-\uF8FF√πθ²³]/.test(t)||/^\d*[A-Za-zα-ω]$/.test(t)||/^d[²³]?[a-z]([²³]|)$/.test(t)||/^\d+[a-z]{2}$/.test(t)}
  if(!L.g&&!(num(L.t)||sym(L.t)))return false;
  if(!R.g&&!(num(R.t)||sym(R.t)))return false;
  if(!R.g&&num(L.t)&&/^\d+[A-Za-z]/.test(R.t))return false; /* 1/2x can mean two things */
  if(L.g&&/^\(?[^()]*[A-Za-z]{4,}/.test(L.t)&&!R.g)return false;
  return true}
 function run(s){
  for(var i=0;i<s.length;i++){
   if(s[i]==="\u0001"){var z=close(s,i,"\u0001","\u0002");if(z>0){s=s.slice(0,i)+keep("<sup>"+run(s.slice(i+1,z))+"</sup>")+s.slice(z+1)}}
   else if(s[i]==="√"&&s[i+1]==="("){var c=close(s,i+1,"(",")");if(c>0){var t=s.slice(i+2,c);if(!/^[0-9A-Za-z]$|^\d+$/.test(t))s=s.slice(0,i)+keep('√<span class="mh-r">'+run(t)+"</span>")+s.slice(c+1);else s=s.slice(0,i)+"√"+t+s.slice(c+1)}}}
  for(i=0;i<s.length;i++)if(s[i]==="/"){
   var L=left(s,i),R=L&&right(s,i+1);
   if(L&&R&&ok(s,L,R)){var h=keep('<span class="mh-f"><span>'+run(whole(L.t))+'</span><s>/</s><span>'+run(whole(R.t))+"</span></span>");s=s.slice(0,L.a)+h+s.slice(R.b);i=L.a}}
  return esc(s)}
 function fill(h){for(var k=0;k<12&&/[\uF100-\uF8FF]/.test(h);k++)h=h.replace(/[\uF100-\uF8FF]/g,function(c){var v=F[c.charCodeAt(0)-BASE];return v==null?"":v});return h}
 src=String(src==null?"":src).replace(/[\uF100-\uF8FF\u0001\u0002]/g,"").replace(/\bsqrt\s?\(/gi,"√(").replace(/(\d|\)|[a-z]²?) \* (?=[\d(a-zA-Z√])/g,"$1 × ").replace(/\b(theta|alpha|beta)\b/g,function(a){return{theta:"θ",alpha:"α",beta:"β"}[a]});
 src=src.replace(/\blim\s*\[\s*([^\[\]]{3,16}?)\s*\]/g,function(a,x){return keep('<span class="mh-l">lim<sub>'+esc(x.replace(/\s*(->|→)\s*/," → "))+"</sub></span>")});
 for(var g=0;g<4;g++)src=src.replace(/\^\(((?:[^()]|\([^()]*\))*)\)/g,"\u0001$1\u0002");
 try{if(window.sfMath)src=window.sfMath(src)}catch(e){}
 src=src.replace(/∫\s*\[\s*([^\[\]]{1,14}?)\s+to\s+([^\[\]]{1,14}?)\s*\]/g,function(a,x,y){return keep('<span class="mh-i">∫<span><sup>'+run(y)+"</sup><sub>"+run(x)+"</sub></span></span>")});
 src=src.replace(/\[([^\[\]\n]*;[^\[\]\n]*)\]/g,function(a,x){var rows=x.split(";").map(function(r){return r.trim().split(/\s*,\s*/)}),n=rows[0].length;if(rows.some(function(r){return r.length!==n||r.some(function(c){return !c||c.length>16||/[A-Za-z]{4}/.test(c)})}))return a;return keep('<table class="mh-m">'+rows.map(function(r){return"<tr>"+r.map(function(c){return"<td>"+run(c)+"</td>"}).join("")+"</tr>"}).join("")+"</table>")});
 var out=[],tb=[];
 function flush(){if(tb.length>1)out.push(keep('<div class="mh-t"><table>'+tb.map(function(l){return"<tr>"+l.replace(/^\s*\|/,"").replace(/\|\s*$/,"").split("|").map(function(c){return"<td>"+run(c.trim())+"</td>"}).join("")+"</tr>"}).join("")+"</table></div>"));else out=out.concat(tb.map(run));tb=[]}
 src.split("\n").forEach(function(l){if(/^\s*\|?[\s:|-]*-{2,}[\s:|-]*\|?\s*$/.test(l)&&l.indexOf("|")>=0)return;if((l.match(/\|/g)||[]).length>=2){tb.push(l)}else{flush();out.push(run(l))}});flush();
 return fill(out.join("\n"))}
window.sfMathHtml=function(t){try{return math(t)}catch(e){return esc(String(t==null?"":t))}};
var st=document.createElement("style");st.textContent=".mh-f{display:inline-flex;flex-direction:column;vertical-align:middle;text-align:center;line-height:1.2;margin:0 .14em;font-size:.92em;white-space:nowrap}.mh-f>span:first-child{border-bottom:1.5px solid currentColor;padding:0 .22em .06em}.mh-f>span:last-child{padding:.06em .22em 0}.mh-f>s{position:absolute;opacity:0;width:0;overflow:hidden}.mh-l sub,.mh-r{white-space:nowrap}.mh-r{border-top:1.5px solid currentColor;padding:0 .1em;display:inline-block;line-height:1.15}.mh-i{display:inline-flex;align-items:center;vertical-align:middle;font-size:1.25em}.mh-i>span{display:inline-flex;flex-direction:column;font-size:.55em;line-height:1.25;margin-left:.1em}.mh-i sup,.mh-i sub{position:static;font-size:1em;line-height:1.2;vertical-align:baseline}.mh-l{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1.1;margin:0 .2em}.mh-l sub{position:static;font-size:.68em;line-height:1.1;vertical-align:baseline}.mh-m{display:inline-table;vertical-align:middle;border-collapse:separate;border-spacing:.35em .1em;border-left:2px solid currentColor;border-right:2px solid currentColor;border-radius:.4em;margin:.1em .2em;width:auto}.mh-m td{border:0;padding:0 .2em;text-align:center}.mh-t{overflow-x:auto;margin:.5em 0;white-space:normal}.mh-t table{border-collapse:collapse;width:auto}.mh-t td{border:1px solid #c9d6f2;padding:5px 9px;text-align:center;white-space:nowrap}.mh-t td:first-child{font-weight:800;text-align:left}";(document.head||document.documentElement).appendChild(st);
})();
