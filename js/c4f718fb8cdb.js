/* I'm lost lessons as a "screenplay": the steps become scenes. Only one scene is open; it plays by itself (words
   appear one by one with a progress bar, then the example), and opening another scene (hover on a laptop, tap
   anywhere) closes the one before. PREVIEW: only on when localStorage 'sf-lostplay' = '1' or ?lostplay=1. */
(function(){
  if (window.__sfLostPlay) return; window.__sfLostPlay = 1;
  try { if (/[?&]lostplay=1/.test(location.search)) localStorage.setItem('sf-lostplay', '1'); } catch (e) {}
  function on(){ try { return localStorage.getItem('sf-lostplay') === '1'; } catch (e) { return false; } }
  if (!on()) return;
  var css = document.createElement('style');
  css.textContent =
    '#page-lost .lo-steps.lp{list-style:none;padding:0;margin:14px 0;display:flex;flex-direction:column;gap:10px;counter-reset:lp}' +
    '#page-lost .lo-steps.lp>li{counter-increment:lp;position:relative;background:#fff;border-radius:20px;padding:0!important;overflow:hidden;cursor:pointer;box-shadow:0 10px 26px -20px rgba(19,32,74,.6);transition:box-shadow .25s}' +
    '#page-lost .lo-steps.lp>li::before{display:none!important}' +
    '#page-lost .lo-steps.lp>li>div{display:block!important;width:100%;box-sizing:border-box;padding:16px 18px 16px 66px!important;position:relative}' +
    '#page-lost .lo-steps.lp>li>div::before{content:counter(lp);position:absolute;left:18px;top:14px;width:32px;height:32px;border-radius:10px;background:#E6ECFB;color:#1D3FC0;font:800 15px "Plus Jakarta Sans",Inter,sans-serif;display:grid;place-items:center;transition:background .25s,color .25s}' +
    '#page-lost .lo-steps.lp>li h3{width:100%!important;box-sizing:border-box;margin:4px 0 0!important;font:800 17px "Plus Jakarta Sans",Inter,sans-serif!important;color:#13245E;display:flex;align-items:center;gap:10px}' +
    '#page-lost .lo-steps.lp>li h3::after{content:"▶ Play";margin-left:auto;font:700 12.5px Inter,sans-serif;color:#2456F5;background:#EEF3FF;padding:6px 11px;border-radius:999px;flex:none}' +
    '#page-lost .lo-steps.lp>li.open h3::after{content:"Playing";color:#0A7766;background:#E3F7EE}#page-lost .lo-steps.lp>li.open.done h3::after{content:"↺ Replay";color:#2456F5;background:#EEF3FF}' +
    '#page-lost .lo-steps.lp>li>div>p{display:none}' +
    '#page-lost .lo-steps.lp>li.open{box-shadow:0 0 0 2px #2456F5,0 18px 36px -22px rgba(19,32,74,.7)}' +
    '#page-lost .lo-steps.lp>li.open>div::before{background:#2456F5;color:#fff}' +
    '#page-lost .lo-steps.lp>li.open>div>p{display:block}' +
    '#page-lost .lp-bar{position:absolute;left:0;top:0;height:4px;width:0;background:linear-gradient(90deg,#2456F5,#22B8CF);border-radius:0 4px 4px 0}' +
    '#page-lost .lp-w{opacity:0;display:inline-block;transform:translateY(6px);filter:blur(3px);animation:lpw .45s forwards}' +
    '@keyframes lpw{to{opacity:1;transform:none;filter:none}}' +
    '#page-lost .lo-steps.lp .lo-eg{opacity:0;transform:translateY(10px);transition:opacity .5s,transform .5s}' +
    '#page-lost .lo-steps.lp li.egin .lo-eg{opacity:1;transform:none}' +
    '@media (prefers-reduced-motion:reduce){#page-lost .lp-w{animation:none;opacity:1;filter:none;transform:none}}';
  document.head.appendChild(css);

  var timers = [];
  function stop(){ timers.forEach(clearTimeout); timers = []; }
  function words(p){
    if (p.dataset.lpt == null) p.dataset.lpt = p.innerHTML;
    var tmp = document.createElement('div'); tmp.innerHTML = p.dataset.lpt;
    var out = '', k = 0;
    (function walk(n){
      [].slice.call(n.childNodes).forEach(function(c){
        if (c.nodeType === 3) out += c.textContent.split(/(\s+)/).map(function(w){ if (!w.trim()) return w; return '<span class="lp-w" style="animation-delay:' + (k++ * 0.11).toFixed(2) + 's">' + w.replace(/[&<]/g, function(x){ return x === '&' ? '&amp;' : '&lt;'; }) + '</span>'; }).join('');
        else if (c.nodeType === 1 && c.tagName === 'B') { out += '<b>'; walk(c); out += '</b>'; }
        else if (c.nodeType === 1) walk(c);
      });
    })(tmp);
    p.innerHTML = out; return k;
  }
  function play(li){
    var list = li.parentNode; stop();
    [].slice.call(list.children).forEach(function(x){ if (x !== li) { x.classList.remove('open', 'done', 'egin'); var b = x.querySelector('.lp-bar'); if (b) b.remove(); } });
    li.classList.add('open'); li.classList.remove('done', 'egin');
    var main = li.querySelector('div>p:not(.lo-eg)'), eg = li.querySelector('.lo-eg');
    var n = main ? words(main) : 0, dur = Math.max(1.6, n * 0.11 + 0.5);
    var bar = li.querySelector('.lp-bar'); if (bar) bar.remove();
    bar = document.createElement('i'); bar.className = 'lp-bar'; li.appendChild(bar);
    bar.animate([{ width: '0%' }, { width: '100%' }], { duration: (dur + (eg ? 1.6 : 0)) * 1000, fill: 'forwards', easing: 'linear' });
    timers.push(setTimeout(function(){ li.classList.add('egin'); }, dur * 1000));
    timers.push(setTimeout(function(){ li.classList.add('done'); }, (dur + (eg ? 1.6 : 0)) * 1000));
    var r = li.getBoundingClientRect(); if (r.top < 70 || r.top > innerHeight * .6) li.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function setup(){
    var ol = document.querySelector('#page-lost .lo-steps'); if (!ol || ol.classList.contains('lp')) return;
    ol.classList.add('lp');
    var items = [].slice.call(ol.children);
    items.forEach(function(li){
      var hov = 0;
      li.addEventListener('click', function(){ if (li.classList.contains('open') && !li.classList.contains('done')) return; play(li); });
      li.addEventListener('mouseenter', function(){ if (!matchMedia('(hover:hover)').matches || li.classList.contains('open')) return; hov = setTimeout(function(){ play(li); }, 450); });
      li.addEventListener('mouseleave', function(){ clearTimeout(hov); });
    });
    if (items[0]) setTimeout(function(){ play(items[0]); }, 350);
  }
  new MutationObserver(setup).observe(document.body, { childList: true, subtree: true });
})();
