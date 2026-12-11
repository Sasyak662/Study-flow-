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
    '.vz-st{position:relative;height:250px}.vz-st.vz-vn{height:300px}.vz-st svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}' +
    '.vz-n{position:absolute;transform:translate(-50%,-50%) scale(.6);opacity:0;transition:opacity .45s,transform .45s cubic-bezier(.2,1.4,.4,1);text-align:center;font:800 15px "Plus Jakarta Sans",Inter,sans-serif;padding:12px 16px;border-radius:16px;max-width:30%;box-sizing:border-box;line-height:1.25}' +
    '.vz-n.in{opacity:1;transform:translate(-50%,-50%) scale(1)}.vz-n.hot{box-shadow:0 0 0 4px rgba(255,211,77,.65),0 10px 30px rgba(0,0,0,.35)}' +
    '.vz-n.value{background:#fff;color:#13245E;border-radius:999px;min-width:64px}.vz-n.step{background:#2456F5;color:#fff}.vz-n.result{background:#16A37B;color:#fff}.vz-n.idea{background:#FFD34D;color:#3A2A00}' +
    '.vz-l{fill:none;stroke:#7FA2FF;stroke-width:3;stroke-linecap:round}.vz-lt{fill:#AFC4FF;font:700 12px Inter,sans-serif;text-anchor:middle}' +
    '.vz-dot{fill:#FFD34D;filter:drop-shadow(0 0 6px #FFD34D)}' +
    '.vz-f{display:flex;align-items:center;gap:8px;margin-top:6px}.vz-d{display:flex;gap:6px;flex:1}.vz-d i{width:8px;height:8px;border-radius:50%;background:rgba(255,255,255,.25)}.vz-d i.on{background:#FFD34D}' +
    '.vz-b{border:0;background:rgba(255,255,255,.12);color:#fff;font:700 13px Inter,sans-serif;padding:8px 13px;border-radius:999px;cursor:pointer}' +
    '@media (max-width:600px){.vz-st{height:330px}.vz-st.vz-vn{height:300px}.vz-n{max-width:70%;font-size:14px}}';
  document.head.appendChild(css);
  var NS = 'http://www.w3.org/2000/svg';
  function esc(t){ return String(t == null ? '' : t).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
  var vzN = 0;
  function mountVenn(el, spec){
    var scenes = (spec.scenes || []).slice(0, 3); if (!scenes.length) return;
    var uid = 'vv' + (++vzN);
    el.innerHTML = '<div class="vz"><div class="vz-h"><b>🎬 ' + esc(spec.title || 'Watch it') + '</b></div><div class="vz-say"></div><div class="vz-st vz-vn"><svg></svg></div><div class="vz-f"><div class="vz-d">' + scenes.map(function(){ return '<i></i>'; }).join('') + '</div><button type="button" class="vz-b vz-p">⏸ Pause</button><button type="button" class="vz-b vz-r">↺ Replay</button></div></div>';
    var box = el.querySelector('.vz'), st = box.querySelector('.vz-st'), svg = st.querySelector('svg'), say = box.querySelector('.vz-say'), dots = box.querySelectorAll('.vz-d i');
    var T = [], paused = false;
    function later(fn, ms){ var f = function(){ if (paused) return T.push(setTimeout(f, 200)); fn(); }; T.push(setTimeout(f, ms)); }
    function el2(tag, at, parent){ var e = document.createElementNS(NS, tag); for (var k in at) e.setAttribute(k, at[k]); (parent || svg).appendChild(e); return e; }
    function show(i){
      T.forEach(clearTimeout); T = []; var sc = scenes[i]; if (!sc) return;
      [].forEach.call(dots, function(d, k){ d.classList.toggle('on', k <= i); });
      say.style.opacity = 0; setTimeout(function(){ say.textContent = sc.say || ''; say.style.opacity = 1; }, 250);
      svg.innerHTML = '';
      var W = st.clientWidth, H = st.clientHeight, sets = (sc.sets || []).slice(0, 3), n = sets.length;
      var R = { x: 10, y: 8, w: W - 20, h: H - 16 };
      var r = Math.min(R.h * (n === 3 ? .27 : .36), R.w * (n === 1 ? .3 : n === 2 ? .27 : .24));
      var cx = R.x + R.w / 2, cy = R.y + R.h / 2 + (n === 3 ? 12 : 14), C = {};
      if (n === 1) C.A = { x: cx, y: cy };
      if (n === 2) { C.A = { x: cx - r * .62, y: cy }; C.B = { x: cx + r * .62, y: cy }; }
      if (n === 3) { C.A = { x: cx - r * .6, y: cy - r * .42 }; C.B = { x: cx + r * .6, y: cy - r * .42 }; C.C = { x: cx, y: cy + r * .58 }; }
      var defs = el2('defs', {});
      sets.forEach(function(s){ var cp = el2('clipPath', { id: uid + 'c' + s.id }, defs); el2('circle', { cx: C[s.id].x, cy: C[s.id].y, r: r }, cp); });
      // universal set E
      var ur = el2('rect', { x: R.x, y: R.y, width: R.w, height: R.h, rx: 16, fill: 'rgba(255,255,255,.05)', stroke: '#7FA2FF', 'stroke-width': 2 });
      var ut = el2('text', { x: R.x + 14, y: R.y + 22, fill: '#AFC4FF', 'font-size': 13, 'font-weight': 700, 'font-family': 'Inter,sans-serif' }); ut.textContent = 'E' + (spec.universal ? ' = ' + spec.universal : '');
      ur.style.opacity = 0; ut.style.opacity = 0;
      later(function(){ ur.style.transition = ut.style.transition = 'opacity .4s'; ur.style.opacity = 1; ut.style.opacity = 1; }, 150);
      // shaded regions (under the circle outlines)
      var shadeG = el2('g', {}); shadeG.style.opacity = 0;
      (sc.shade || []).forEach(function(code, k){
        var inIds = code === '0' ? [] : code.split('').filter(function(c){ return C[c]; });
        var m = el2('mask', { id: uid + 'm' + k }, defs);
        el2('rect', { x: 0, y: 0, width: W, height: H, fill: '#fff' }, m);
        sets.forEach(function(s){ if (inIds.indexOf(s.id) < 0) el2('circle', { cx: C[s.id].x, cy: C[s.id].y, r: r, fill: '#000' }, m); });
        var g = shadeG; inIds.forEach(function(id){ g = el2('g', { 'clip-path': 'url(#' + uid + 'c' + id + ')' }, g); });
        el2('rect', { x: R.x, y: R.y, width: R.w, height: R.h, rx: 16, fill: 'rgba(255,211,77,.55)', mask: 'url(#' + uid + 'm' + k + ')' }, g);
      });
      // circles + names
      var tInt = 500;
      sets.forEach(function(s, k){
        var c = el2('circle', { cx: C[s.id].x, cy: C[s.id].y, r: r, fill: 'none', stroke: ['#7FD3FF', '#FF9A7A', '#7FE0B0'][k], 'stroke-width': 3 });
        var L = 2 * Math.PI * r; c.style.strokeDasharray = L; c.style.strokeDashoffset = L;
        var below = n === 3 && s.id === 'C';
        var lx = C[s.id].x + (n === 1 ? 0 : s.id === 'A' ? -r * .62 : s.id === 'B' ? r * .62 : r * .78), ly = below ? C[s.id].y + r * .78 + 10 : C[s.id].y - r - 12;
        var lt = el2('text', { x: lx, y: Math.max(R.y + 34, Math.min(R.y + R.h - 8, ly)), fill: ['#7FD3FF', '#FF9A7A', '#7FE0B0'][k], 'font-size': W < 420 ? 12.5 : 14, 'font-weight': 800, 'text-anchor': below ? 'start' : 'middle', 'font-family': 'Inter,sans-serif' });
        lt.textContent = s.id + (s.label ? ': ' + s.label : ''); lt.style.opacity = 0;
        later(function(){ c.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: 650, fill: 'forwards', easing: 'ease-out' }); lt.style.transition = 'opacity .4s'; lt.style.opacity = 1; }, tInt + k * 600);
      });
      var tShade = tInt + n * 600 + 300;
      if ((sc.shade || []).length) later(function(){ shadeG.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: .55 }, { opacity: 1 }], { duration: 1300, fill: 'forwards' }); }, tShade);
      // items: spread out inside their own region
      var gap = r < 75 ? 9 : 14, gs = r < 75 ? 7 : 11;
      function inside(px, py, id){ var q = C[id]; return Math.hypot(px - q.x, py - q.y) < r - gap; }
      function outside(px, py, id){ var q = C[id]; return Math.hypot(px - q.x, py - q.y) > r + gap; }
      var used = [];
      var items = (sc.items || []).slice(0, 10), tItem = tShade + ((sc.shade || []).length ? 900 : 0);
      items.forEach(function(it, k){
        var ins = (it.in || []).filter(function(c){ return C[c]; }), cand = [];
        for (var gx = R.x + 24; gx < R.x + R.w - 20; gx += gs) for (var gy = R.y + 40; gy < R.y + R.h - 14; gy += gs) {
          if (sets.every(function(s){ return ins.indexOf(s.id) >= 0 ? inside(gx, gy, s.id) : outside(gx, gy, s.id); })) cand.push([gx, gy]);
        }
        if (!cand.length) return;
        var best = cand[0], bd = -1;
        cand.forEach(function(p){ var d = used.length ? Math.min.apply(null, used.map(function(u){ return Math.hypot(u[0] - p[0], (u[1] - p[1]) * 1.6); })) : -Math.hypot(p[0] - cx, p[1] - cy) * .01; if (d > bd) { bd = d; best = p; } });
        used.push(best);
        var g = el2('g', {}), tx = el2('text', { x: best[0], y: best[1] + 5, fill: '#fff', 'font-size': 14, 'font-weight': 800, 'text-anchor': 'middle', 'font-family': 'Inter,sans-serif' }, g);
        tx.textContent = it.label;
        var fs = W < 420 ? 12 : 14; tx.setAttribute('font-size', fs); var bb = { w: Math.max(22, it.label.length * (fs * .58) + 12) };
        var bg = el2('rect', { x: best[0] - bb.w / 2, y: best[1] - 11, width: bb.w, height: 22, rx: 11, fill: '#2456F5' }, g); g.insertBefore(bg, tx);
        g.style.opacity = 0; g.style.transformOrigin = best[0] + 'px ' + best[1] + 'px';
        later(function(){ g.animate([{ opacity: 0, transform: 'scale(.4)' }, { opacity: 1, transform: 'scale(1.15)' }, { opacity: 1, transform: 'scale(1)' }], { duration: 420, fill: 'forwards', easing: 'ease-out' }); }, tItem + k * 380);
      });
      var end = tItem + items.length * 380 + 1600;
      if (i + 1 < scenes.length) later(function(){ show(i + 1); }, end + 800);
      else later(function(){ box.querySelector('.vz-p').hidden = true; }, end);
    }
    box.querySelector('.vz-r').onclick = function(){ paused = false; var pb = box.querySelector('.vz-p'); pb.hidden = false; pb.textContent = '⏸ Pause'; show(0); };
    box.querySelector('.vz-p').onclick = function(){ paused = !paused; this.textContent = paused ? '▶ Play' : '⏸ Pause'; };
    show(0);
  }
  function mount(el, spec){
    if (spec && spec.type === 'venn') return mountVenn(el, spec);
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
