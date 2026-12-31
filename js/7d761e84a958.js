/* Smooth scrolling with a picture background: a background "fixed" to the window had to be redrawn on every scroll
   step (very slow on laptops). The same picture now sits on its own layer behind the page, drawn once. */
(function(){
  var st = document.createElement('style');
  st.textContent = 'html body.sf-bgl:not(#a):not(#b):not(#c){background:transparent!important}' +
    '#sfBgLayer{position:fixed;inset:0;z-index:-1;pointer-events:none;will-change:transform;transform:translateZ(0)}';
  document.head.appendChild(st);
  var layer = null, last = '';
  function sync(){
    var b = document.body; if (!b) return;
    var had = b.classList.contains('sf-bgl');
    if (had) b.classList.remove('sf-bgl');
    var cs = getComputedStyle(b);
    var img = cs.backgroundImage, att = cs.backgroundAttachment;
    var use = img && img !== 'none' && /fixed/.test(att);
    if (!use) { if (layer) { layer.remove(); layer = null; last = ''; } return; }
    var key = img + '|' + cs.backgroundSize + '|' + cs.backgroundPosition + '|' + cs.backgroundRepeat + '|' + cs.backgroundColor;
    if (!layer) { layer = document.createElement('div'); layer.id = 'sfBgLayer'; layer.setAttribute('aria-hidden', 'true'); b.insertBefore(layer, b.firstChild); }
    if (key !== last) {
      last = key;
      layer.style.backgroundImage = img;
      layer.style.backgroundSize = cs.backgroundSize;
      layer.style.backgroundPosition = cs.backgroundPosition;
      layer.style.backgroundRepeat = cs.backgroundRepeat;
      layer.style.backgroundColor = cs.backgroundColor;
    }
    b.classList.add('sf-bgl');
  }
  var t = 0;
  function soon(){ clearTimeout(t); t = setTimeout(sync, 60); }
  new MutationObserver(soon).observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-hth', 'data-theme'] });
  function watchBody(){ if (!document.body) return setTimeout(watchBody, 50); new MutationObserver(function(recs){
    var strip = function(c){ return String(c || '').replace(/\bsf-bgl\b/g, '').replace(/\s+/g, ' ').trim(); };
    for (var i = 0; i < recs.length; i++) { var r = recs[i]; if (r.attributeName !== 'class' || strip(r.oldValue) !== strip(document.body.className)) return soon(); }
  }).observe(document.body, { attributes: true, attributeOldValue: true, attributeFilter: ['data-sfpage', 'class'] }); sync(); }
  watchBody();
  addEventListener('resize', soon);
})();
