/* "Watch it": an animated flow diagram for lesson topics that are easier to see than to read.
   window.sfViz.mount(el, spec) plays spec = { title, scenes:[{ say, nodes:[{id,label,kind}], links:[[from,to,label]] }] }
   kinds: value (round), step (blue box), result (green box), idea (yellow box). */
(function(){
  if (window.sfViz) return;
  var css = document.createElement('style');
  css.textContent =
    '.vz{background:#0F1C46;border-radius:22px;padding:18px 18px 14px;color:#fff;font-family:Inter,system-ui,sans-serif;position:relative;overflow:hidden}' +
    '.vz-h{display:flex;align-items:center;gap:10px;margin-bottom:6px}.vz-h b{flex:1;font:800 17px "Plus Jakarta Sans",Inter,sans-serif}' +
    '.vz-say{min-height:46px;font:600 15.5px/1.4 Inter,sans-serif;color:#DCE6FF;transition:opacity .3s}' +
    '.vz-st{position:relative;height:250px}.vz-st svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}' +
    '.vz-n{position:absolute;transform:translate(-50%,-50%) scale(.6);opacity:0;transition:opacity .45s,transform .45s cubic-bezier(.2,1.4,.4,1);text-align:center;font:800 15px "Plus Jakarta Sans",Inter,sans-serif;padding:12px 16px;border-radius:16px;max-width:30%;box-sizing:border-box;line-height:1.25}' +
    '.vz-n.in{opacity:1;transform:translate(-50%,-50%) scale(1)}.vz-n.hot{box-shadow:0 0 0 4px rgba(255,211,77,.65),0 10px 30px rgba(0,0,0,.35)}' +
    '.vz-n.value{background:#fff;color:#13245E;border-radius:999px;min-width:64px}.vz-n.step{background:#2456F5;color:#fff}.vz-n.result{background:#16A37B;color:#fff}.vz-n.idea{background:#FFD34D;color:#3A2A00}' +
    '.vz-l{fill:none;stroke:#7FA2FF;stroke-width:3;stroke-linecap:round}.vz-lt{fill:#AFC4FF;font:700 12px Inter,sans-serif;text-anchor:middle}' +
    '.vz-dot{fill:#FFD34D;filter:drop-shadow(0 0 6px #FFD34D)}' +
    '.vz-f{display:flex;align-items:center;gap:8px;margin-top:6px}.vz-d{display:flex;gap:6px;flex:1}.vz-d i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.25)}.vz-d i.on{background:#FFD34D}' +
    '.vz-b{border:0;background:rgba(255,255,255,.12);color:#fff;font:700 13px Inter,sans-serif;padding:8px 13px;border-radius:999px;cursor:pointer}' +
    '@media (max-width:600px){.vz-st{height:330px}.vz-n{max-width:70%;font-size:14px}}';
  document.head.appendChild(css);
  var NS = 'http://www.w3.org/2000/svg';
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  function mount(el, spec){
    var scenes = (spec && spec.scenes || []).slice(0, 6); if (!scenes.length) return;
    el.innerHTML = '<div class="vz"><div class="vz-h"><b>🎬 ' + esc(spec.title || 'Watch it') + '</b></div><div class="vz-say"></div><div class="vz-st"><svg></svg></div><div class="vz-f"><div class="vz-d">' + scenes.map(function(){ return '<i></i>'; }).join('') + '</div><button type="button" class="vz-b vz-p">⏸ Pause</button><button type="button" class="vz-b vz-r">↺ Replay</button></div></div>';
    var box = el.querySelector('.vz'), st = box.querySelector('.vz-st'), svg = st.querySelector('svg'), say = box.querySelector('.vz-say'), dots = box.querySelectorAll('.vz-d i');
    var T = [], idx = 0, paused = false;
    function later(fn, ms){ T.push(setTimeout(function(){ if (!paused) fn(); else T.push(setTimeout(arguments.callee, 200)); }, ms)); }
    function clear(){ T.forEach(clearTimeout); T = []; }
    function show(i){
      clear(); idx = i; var sc = scenes[i]; if (!sc) return;
      [].forEach.call(dots, function(d, k){ d.classList.toggle('on', k <= i); });
      say.style.opacity = 0; setTimeout(function(){ say.textContent = sc.say || ''; say.style.opacity = 1; }, 250);
      st.querySelectorAll('.vz-n').forEach(function(n){ n.remove(); }); svg.innerHTML = '';
      var nodes = (sc.nodes || []).slice(0, 5), W = st.clientWidth, H = st.clientHeight, vert = W < 520;
      var pos = {}, links = (sc.links || []).filter(function(l){ return l && l[0] !== l[1]; });
      // columns by depth: things that feed into the same box sit side by side in one column
      var depth = {}; nodes.forEach(function(n){ depth[n.id] = 0; });
      for (var it = 0; it < 6; it++) links.forEach(function(l){ if (depth[l[0]] != null && depth[l[1]] != null && depth[l[1]] < depth[l[0]] + 1) depth[l[1]] = Math.min(4, depth[l[0]] + 1); });
      var cols = []; nodes.forEach(function(n){ (cols[depth[n.id]] = cols[depth[n.id]] || []).push(n); }); cols = cols.filter(Boolean);
      cols.forEach(function(col, ci){
        var t = cols.length === 1 ? .5 : ci / (cols.length - 1);
        col.forEach(function(n, ri){
          var u = (ri + 1) / (col.length + 1);
          pos[n.id] = vert ? { x: 40 + u * (W - 80), y: 40 + t * (H - 80) } : { x: 80 + t * (W - 160), y: 20 + u * (H - 40) };
        });
      });
      nodes.forEach(function(n){
        var d = document.createElement('div'); d.className = 'vz-n ' + (/^(value|step|result|idea)$/.test(n.kind) ? n.kind : 'step'); d.textContent = n.label || ''; d.style.left = pos[n.id].x + 'px'; d.style.top = pos[n.id].y + 'px'; d.dataset.id = n.id;
        if (vert && cols.some(function(c){ return c.length > 1; })) d.style.maxWidth = '44%';
        st.appendChild(d);
      });
      // show boxes column by column
      nodes = [].concat.apply([], cols); sc = { say: sc.say, nodes: nodes, links: links };
      var t0 = 500, step = 900;
      nodes.forEach(function(n, k){
        later(function(){ var d = st.querySelector('.vz-n[data-id="' + n.id + '"]'); if (d) d.classList.add('in'); }, t0 + k * step);
        (sc.links || []).filter(function(l){ return l[1] === n.id && pos[l[0]]; }).forEach(function(l){
          later(function(){ arrow(l, pos); }, t0 + k * step - 450);
        });
      });
      var end = t0 + nodes.length * step + 1400;
      if (i + 1 < scenes.length) later(function(){ show(i + 1); }, end + 900);
      else later(function(){ box.querySelector('.vz-p').hidden = true; }, end);
    }
    function arrow(l, pos){
      var a = pos[l[0]], b = pos[l[1]]; if (!a || !b) return;
      var dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      function edge(id){ var e = st.querySelector('.vz-n[data-id="' + id + '"]'); var w = (e ? e.offsetWidth : 90) / 2 + 8, h = (e ? e.offsetHeight : 44) / 2 + 8; return Math.min(Math.abs(ux) > .001 ? w / Math.abs(ux) : 1e9, Math.abs(uy) > .001 ? h / Math.abs(uy) : 1e9); }
      var pa = edge(l[0]), pb = edge(l[1]); if (pa + pb > len - 20) { pa = pb = Math.max(10, (len - 20) / 2); }
      var x1 = a.x + ux * pa, y1 = a.y + uy * pa, x2 = b.x - ux * pb, y2 = b.y - uy * pb;
      var p = document.createElementNS(NS, 'path'); p.setAttribute('class', 'vz-l'); p.setAttribute('d', 'M' + x1 + ' ' + y1 + ' L' + x2 + ' ' + y2);
      var hd = document.createElementNS(NS, 'path'); hd.setAttribute('class', 'vz-l'); hd.setAttribute('d', 'M' + (x2 - ux * 10 - uy * 7) + ' ' + (y2 - uy * 10 + ux * 7) + ' L' + x2 + ' ' + y2 + ' L' + (x2 - ux * 10 + uy * 7) + ' ' + (y2 - uy * 10 - ux * 7)); hd.style.opacity = 0;
      svg.appendChild(p); svg.appendChild(hd);
      var L = Math.hypot(x2 - x1, y2 - y1); p.style.strokeDasharray = L; p.style.strokeDashoffset = L;
      p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 420, fill: 'forwards', easing: 'ease-out' });
      setTimeout(function(){ hd.style.opacity = 1; }, 400);
      if (l[2]) { var tx = document.createElementNS(NS, 'text'); tx.setAttribute('class', 'vz-lt'); tx.setAttribute('x', (x1 + x2) / 2 - uy * 14); tx.setAttribute('y', (y1 + y2) / 2 + ux * 14 + 4); tx.textContent = l[2]; svg.appendChild(tx); }
      var dot = document.createElementNS(NS, 'circle'); dot.setAttribute('class', 'vz-dot'); dot.setAttribute('r', 6); svg.appendChild(dot);
      dot.animate([{ transform: 'translate(' + x1 + 'px,' + y1 + 'px)' }, { transform: 'translate(' + x2 + 'px,' + y2 + 'px)' }], { duration: 900, delay: 250, fill: 'forwards', easing: 'ease-in-out' });
      setTimeout(function(){ var d = st.querySelector('.vz-n[data-id="' + l[1] + '"]'); if (d) { d.classList.add('hot'); setTimeout(function(){ d.classList.remove('hot'); }, 700); } dot.remove(); }, 1150);
    }
    box.querySelector('.vz-r').onclick = function(){ paused = false; box.querySelector('.vz-p').hidden = false; box.querySelector('.vz-p').textContent = '⏸ Pause'; show(0); };
    box.querySelector('.vz-p').onclick = function(){ paused = !paused; this.textContent = paused ? '▶ Play' : '⏸ Pause'; };
    show(0);
  }
  window.sfViz = { mount: mount };
})();
