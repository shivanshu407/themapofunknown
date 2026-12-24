/* The Map of the Unknown: seven hands-on experiments.
   window.MOTU.experiments[questionId] = { title, mount(el) -> { destroy() }, core }
   `core` holds the maths with no page attached, so it can be tested on its own. */
(function () {
  'use strict';
  var MOTU = window.MOTU = window.MOTU || {};
  var XP = MOTU.experiments = MOTU.experiments || {};
  var uid = 0;

  /* ------------------------------------------------------------------ kit */

  function h(tag, attrs, kids) {
    var e = document.createElement(tag), k;
    for (k in attrs || {}) {
      if (k === 'text') e.textContent = attrs[k];
      else if (attrs[k] === true) e.setAttribute(k, '');
      else if (attrs[k] !== false && attrs[k] != null) e.setAttribute(k, attrs[k]);
    }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function group(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function plural(n, one, many) { return group(n) + ' ' + (n === 1 ? one : many); }
  function round2sig(n) { var p = Math.pow(10, Math.max(0, Math.floor(Math.log10(Math.abs(n) || 1)) - 1)); return Math.round(n / p) * p; }
  function minus(s) { return String(s).replace('-', '\u2212'); }

  /* One experiment's page furniture: instruction, stage, controls, result, small print, edge.
     Everything it attaches is undone by destroy(). */
  function Kit(el, o) {
    var self = this, off = [], timers = [];
    this.on = function (t, type, fn, opt) { t.addEventListener(type, fn, opt); off.push(function () { t.removeEventListener(type, fn, opt); }); };
    this.later = function (fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; };

    while (el.firstChild) el.removeChild(el.firstChild);
    this.canvas = h('canvas', { role: 'img', 'aria-label': o.label });
    this.ctx = this.canvas.getContext('2d');
    this.stage = h('div', { 'class': 'xp-stage' + (o.drawing ? ' xp-draw' : '') }, [this.canvas]);
    this.controls = h('div', { 'class': 'xp-controls' });
    this.result = h('p', { 'class': 'xp-result', 'aria-live': 'polite', 'aria-atomic': 'true' });
    this.root = h('div', { 'class': 'xp', 'data-xp': o.id }, [
      h('p', { 'class': 'xp-how', text: o.how }), this.stage, this.controls, this.result,
      h('p', { 'class': 'xp-small', text: o.small }),
      h('p', { 'class': 'xp-edge' }, [h('b', { text: 'The edge. ' }), o.edge])
    ]);
    el.appendChild(this.root);

    /* Result line. While something is being dragged the region is marked busy, so a
       screen reader hears the value it settles on and not every step on the way. */
    var busyId = 0;
    this.say = function (lead, text, settling) {
      var r = self.result;
      clearTimeout(busyId);
      if (settling) r.setAttribute('aria-busy', 'true');
      r.textContent = '';
      if (lead) r.appendChild(h('strong', { text: lead + ' ' }));
      r.appendChild(document.createTextNode(text));
      if (settling) busyId = self.later(function () { r.removeAttribute('aria-busy'); }, 500);
      else r.removeAttribute('aria-busy');
    };

    /* Controls */
    this.button = function (text, fn, main) {
      var b = h('button', { type: 'button', 'class': main ? 'xp-main' : null, text: text });
      self.on(b, 'click', fn);
      return b;
    };
    this.sw = function (text, fn) {
      var b = h('button', { type: 'button', role: 'switch', 'aria-checked': 'false', 'class': 'xp-switch' },
        [h('span', { 'class': 'xp-track', 'aria-hidden': 'true' }), h('span', { text: text })]);
      self.on(b, 'click', function () { var v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', String(v)); fn(v); });
      return b;
    };
    this.slider = function (s) {
      var id = 'xp-' + (++uid);
      var out = h('output', { 'for': id });
      var inp = h('input', { type: 'range', id: id, min: s.min, max: s.max, step: s.step });
      inp.value = s.value;
      var box = h('div', { 'class': 'xp-field' }, [
        h('div', { 'class': 'xp-head' }, [h('label', { 'for': id, text: s.label }), out]), inp,
        s.ends ? h('div', { 'class': 'xp-ends', 'aria-hidden': 'true' }, [h('span', { text: s.ends[0] }), h('span', { text: s.ends[1] })]) : null
      ]);
      function show() { var t = s.format(+inp.value); out.textContent = t; inp.setAttribute('aria-valuetext', t); }
      self.on(inp, 'input', function () { show(); s.input(+inp.value); });
      show();
      return { box: box, input: inp, get: function () { return +inp.value; }, set: function (v) { inp.value = v; show(); } };
    };
    this.row = function (kids) { return h('div', { 'class': 'xp-row' }, kids); };
    this.add = function () { for (var i = 0; i < arguments.length; i++) self.controls.appendChild(arguments[i]); };

    /* Canvas that follows its container's width and the screen's pixel density */
    this.w = 0; this.h = 0; this.P = {};
    this.painter = null;
    function readInk() {
      var cs = getComputedStyle(self.root), P = self.P;
      function v(n, d) { return (cs.getPropertyValue(n) || '').trim() || d; }
      P.bg = v('--xp-bg', 'Canvas'); P.fg = v('--xp-fg', 'CanvasText'); P.fg2 = v('--xp-fg-2', 'GrayText');
      P.line = v('--xp-line', 'GrayText'); P.accent = v('--xp-accent', 'Highlight'); P.blue = v('--xp-blue', 'LinkText');
      P.land = v('--xp-land', P.line); P.sans = v('--sans', 'system-ui, sans-serif');
    }
    var dpr = 0;
    this.fit = function () {
      var w = self.stage.clientWidth, d = Math.min(window.devicePixelRatio || 1, 4);
      if (!w) return;
      var ht = Math.round(o.height(w));
      if (w === self.w && ht === self.h && d === dpr) return;
      self.w = w; self.h = ht; dpr = d;
      self.canvas.width = Math.round(w * d); self.canvas.height = Math.round(ht * d);
      self.canvas.style.height = ht + 'px';
      if (o.resized) o.resized(w, ht);
      self.paint();
    };
    this.paint = function () {
      if (!self.w || !self.painter) return;
      var c = self.ctx;
      readInk();
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.globalAlpha = 1; c.setLineDash([]); c.lineJoin = 'round'; c.lineCap = 'butt';
      c.clearRect(0, 0, self.w, self.h);
      self.painter(c, self.w, self.h, self.P);
    };
    /* Small drawing helpers */
    this.text = function (s, x, y, t) {
      t = t || {};
      var c = self.ctx;
      c.save();
      c.font = (t.bold ? '700 ' : '500 ') + (t.size || 15) + 'px ' + self.P.sans;
      c.textAlign = t.align || 'left'; c.textBaseline = t.base || 'alphabetic';
      if (t.clear !== false) { c.lineWidth = 4; c.strokeStyle = self.P.bg; c.strokeText(s, x, y); }
      c.fillStyle = t.color || self.P.fg; c.fillText(s, x, y);
      c.restore();
    };
    this.measure = function (s, size, bold) { var c = self.ctx; c.font = (bold ? '700 ' : '500 ') + (size || 15) + 'px ' + self.P.sans; return c.measureText(s).width; };
    this.seg = function (x1, y1, x2, y2, color, lw, dash) {
      var c = self.ctx; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2);
      c.strokeStyle = color; c.lineWidth = lw || 1; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]);
    };

    /* Animation that runs only when asked to, on screen, and in a visible tab */
    var raf = 0, last = 0, want = null, seen = false;
    function able() { return want && seen && !document.hidden; }
    function frame(t) {
      raf = 0;
      if (!able()) { last = 0; return; }
      var dt = last ? Math.min(t - last, 50) : 16.7; last = t;
      var go = want(dt);
      self.frames++;
      if (go === false) { want = null; last = 0; }
      kick();
    }
    function kick() { if (able()) { if (!raf) raf = requestAnimationFrame(frame); } else last = 0; }
    this.frames = 0;
    this.run = function (fn) { want = fn; kick(); };
    this.stop = function () { want = null; last = 0; if (raf) cancelAnimationFrame(raf); raf = 0; };
    this.running = function () { return !!want; };
    var mq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
    this.calm = function () { return !!(mq && mq.matches); };

    var io = new IntersectionObserver(function (es) { seen = es[es.length - 1].isIntersecting; kick(); });
    io.observe(this.stage); off.push(function () { io.disconnect(); });
    this.on(document, 'visibilitychange', kick);
    var ro = new ResizeObserver(function () { self.fit(); });
    ro.observe(this.stage); off.push(function () { ro.disconnect(); });
    this.on(window, 'resize', this.fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (off) self.paint(); });

    this.start = function (painter) { self.painter = painter; self.fit(); self.paint(); };
    this.handle = function (extra) {
      return {
        destroy: function () {
          if (!off) return;
          self.stop(); timers.forEach(clearTimeout); self.painter = null;
          off.forEach(function (f) { f(); }); off = null;
          if (self.root.parentNode === el) el.removeChild(self.root);
          if (extra) extra();
        }
      };
    };
  }

  /* Pointer position inside the canvas, in CSS pixels */
  function at(kit, e) { var r = kit.canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  function polyline(c, pts) { c.beginPath(); for (var i = 0; i < pts.length; i++) { if (i) c.lineTo(pts[i][0], pts[i][1]); else c.moveTo(pts[i][0], pts[i][1]); } }

  /* ============================================ 1. The inscribed square */

  var Square = (function () {
    function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

    /* Nearest point of the closed polygon P to q: [distance, vertex index + fraction] */
    function nearest(P, q) {
      var N = P.length, best = Infinity, bs = 0;
      for (var i = 0; i < N; i++) {
        var A = P[i], B = P[(i + 1) % N], dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy;
        var f = L2 ? ((q[0] - A[0]) * dx + (q[1] - A[1]) * dy) / L2 : 0; f = f < 0 ? 0 : f > 1 ? 1 : f;
        var ex = A[0] + f * dx - q[0], ey = A[1] + f * dy - q[1], e = ex * ex + ey * ey;
        if (e < best) { best = e; bs = i + f; }
      }
      return [Math.sqrt(best), bs];
    }
    function point(P, s) {
      var N = P.length; s = ((s % N) + N) % N;
      var i = Math.floor(s) % N, f = s - Math.floor(s), A = P[i], B = P[(i + 1) % N];
      return [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f];
    }
    function lengths(P) { var c = [0]; for (var i = 0; i < P.length; i++) c.push(c[i] + dist(P[i], P[(i + 1) % P.length])); return c; }
    function resample(P, n) {
      var c = lengths(P), L = c[P.length], out = [], j = 0;
      for (var i = 0; i < n; i++) {
        var t = L * i / n; while (c[j + 1] < t) j++;
        out.push(point(P, j + (c[j + 1] > c[j] ? (t - c[j]) / (c[j + 1] - c[j]) : 0)));
      }
      return out;
    }
    function smooth(P, passes) {
      for (var k = 0; k < passes; k++) P = P.map(function (p, i) {
        var a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length];
        return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4];
      });
      return P;
    }
    /* How far four parameters are from being a square: a, b, c = b + J(b-a), d = a + J(b-a) */
    function miss(P, v) {
      var a = point(P, v[0]), b = point(P, v[1]), c = point(P, v[2]), d = point(P, v[3]);
      var jx = -(b[1] - a[1]), jy = b[0] - a[0];
      return [c[0] - b[0] - jx, c[1] - b[1] - jy, d[0] - a[0] - jx, d[1] - a[1] - jy];
    }
    function newton(P, v, tol) {
      var N = P.length, w, k, r, c, p, m;
      for (var it = 0; it < 30; it++) {
        var f = miss(P, v);
        if (Math.hypot(f[0], f[1], f[2], f[3]) < tol) return v;
        var M = [[0, 0, 0, 0, -f[0]], [0, 0, 0, 0, -f[1]], [0, 0, 0, 0, -f[2]], [0, 0, 0, 0, -f[3]]];
        for (k = 0; k < 4; k++) { w = v.slice(); w[k] += 1e-5; var g = miss(P, w); for (r = 0; r < 4; r++) M[r][k] = (g[r] - f[r]) / 1e-5; }
        for (c = 0; c < 4; c++) {
          p = c; for (r = c + 1; r < 4; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
          var tmp = M[c]; M[c] = M[p]; M[p] = tmp;
          if (Math.abs(M[c][c]) < 1e-12) return null;
          for (r = 0; r < 4; r++) if (r !== c) { m = M[r][c] / M[c][c]; for (k = c; k < 5; k++) M[r][k] -= m * M[c][k]; }
        }
        var dl = M.map(function (row, i) { return row[4] / row[i]; });
        var mx = Math.max.apply(null, dl.map(Math.abs)), sc = mx > N / 40 ? N / 40 / mx : 1;
        v = v.map(function (x, i) { return x + sc * dl[i]; });
      }
      return null;
    }
    /* Exact local search. Near an almost-square, try every combination of drawn segments:
       for corners a on segment i and b on segment j, "c lies on segment k" and "d lies on
       segment l" are two straight-line conditions on two unknowns. */
    function exact(P, v, reach) {
      var N = P.length, C = lengths(P), L = C[N], S = [[], [], [], []], q, i;
      for (q = 0; q < 4; q++) {
        var s = ((v[q] % N) + N) % N, i0 = Math.floor(s) % N, t = C[i0] + (s - Math.floor(s)) * (C[i0 + 1] - C[i0]), near = [];
        for (i = 0; i < N; i++) {
          var mid = (C[i] + C[i + 1]) / 2, dd = Math.abs(mid - t); dd = Math.min(dd, L - dd) - (C[i + 1] - C[i]) / 2;
          if (dd < reach) near.push([dd, i]);
        }
        near.sort(function (a, b) { return a[0] - b[0]; });
        S[q] = near.slice(0, 22).map(function (x) { return x[1]; });
      }
      function line(k) { var A = P[k], B = P[(k + 1) % N], ux = B[0] - A[0], uy = B[1] - A[1]; return [A[0], A[1], ux, uy, -uy, ux, ux * ux + uy * uy]; }
      var K = S[2].map(line), D = S[3].map(line), best = null, bestOff = Infinity, e = 1e-9;
      S[0].forEach(function (ia) {
        var A = line(ia);
        S[1].forEach(function (ib) {
          var B = line(ib), wx = B[0] - A[0], wy = B[1] - A[1];
          /* c = b + J(b-a), d = a + J(b-a), J(x,y) = (-y,x); write each as c0 + al*c1 + be*c2 */
          var c0x = B[0] - wy, c0y = B[1] + wx, c1x = A[3], c1y = -A[2], c2x = B[2] - B[3], c2y = B[3] + B[2];
          var d0x = A[0] - wy, d0y = A[1] + wx, d1x = A[2] + A[3], d1y = A[3] - A[2], d2x = -B[3], d2y = B[2];
          for (var x = 0; x < K.length; x++) {
            var k = K[x], p1 = k[4] * c1x + k[5] * c1y, q1 = k[4] * c2x + k[5] * c2y, r1 = k[4] * (k[0] - c0x) + k[5] * (k[1] - c0y);
            for (var y = 0; y < D.length; y++) {
              var l = D[y], p2 = l[4] * d1x + l[5] * d1y, q2 = l[4] * d2x + l[5] * d2y, r2 = l[4] * (l[0] - d0x) + l[5] * (l[1] - d0y);
              var det = p1 * q2 - p2 * q1; if (Math.abs(det) < 1e-12) continue;
              var al = (r1 * q2 - r2 * q1) / det; if (!(al >= -e && al <= 1 + e)) continue;
              var be = (p1 * r2 - p2 * r1) / det; if (!(be >= -e && be <= 1 + e)) continue;
              var cx = c0x + al * c1x + be * c2x, cy = c0y + al * c1y + be * c2y;
              var ga = ((cx - k[0]) * k[2] + (cy - k[1]) * k[3]) / k[6]; if (!(ga >= -e && ga <= 1 + e)) continue;
              var dx = d0x + al * d1x + be * d2x, dy = d0y + al * d1y + be * d2y;
              var de = ((dx - l[0]) * l[2] + (dy - l[1]) * l[3]) / l[6]; if (!(de >= -e && de <= 1 + e)) continue;
              var a = [A[0] + al * A[2], A[1] + al * A[3]], b = [B[0] + be * B[2], B[1] + be * B[3]];
              var o = dist(a, point(P, v[0])) + dist(b, point(P, v[1])) + dist([cx, cy], point(P, v[2])) + dist([dx, dy], point(P, v[3]));
              if (dist(a, b) > 1 && o < bestOff) { bestOff = o; best = [a, b, [cx, cy], [dx, dy]]; }
            }
          }
        });
      });
      return best;
    }
    /* The check that decides what the page may claim. It knows nothing about how the
       corners were found: worst distance from the drawn line, worst mismatch of sides and diagonals. */
    function check(P, q) {
      var off = 0, i, s = [], m;
      for (i = 0; i < 4; i++) { off = Math.max(off, nearest(P, q[i])[0]); s.push(dist(q[i], q[(i + 1) % 4])); }
      m = (s[0] + s[1] + s[2] + s[3]) / 4;
      var skew = Math.abs(dist(q[0], q[2]) - dist(q[1], q[3]));
      s.forEach(function (x) { skew = Math.max(skew, Math.abs(x - m)); });
      return { off: off, skew: skew, side: m };
    }
    var TOL = 0.1;
    function box(P) { var x = P.map(function (p) { return p[0]; }), y = P.map(function (p) { return p[1]; }); return Math.hypot(Math.max.apply(null, x) - Math.min.apply(null, x), Math.max.apply(null, y) - Math.min.apply(null, y)); }

    function find(P) {
      var size = box(P), found = [], min = Math.max(8, size * 0.05), C = lengths(P), L = C[P.length];
      function toRaw(s, n) { var t = ((s / n) % 1 + 1) % 1 * L, j = 0; while (j < P.length - 1 && C[j + 1] < t) j++; return j + (C[j + 1] > C[j] ? (t - C[j]) / (C[j + 1] - C[j]) : 0); }
      function keep(q) {
        if (!q) return false;
        var k = check(P, q); if (k.off > TOL || k.skew > TOL || k.side < min) return false;
        var cx = (q[0][0] + q[2][0]) / 2, cy = (q[0][1] + q[2][1]) / 2;
        if (!found.some(function (f) { return Math.hypot(f.cx - cx, f.cy - cy) < Math.min(size * 0.02, k.side / 4) && Math.abs(f.side - k.side) < Math.min(size * 0.02, k.side / 4); }))
          found.push({ corners: q, side: k.side, off: k.off, skew: k.skew, cx: cx, cy: cy });
        return true;
      }
      /* Two passes: a gently smoothed copy of the loop guides the search, the drawn loop settles it. */
      /* If both find nothing the loop is probably a sliver, so a third pass looks for small squares close up. */
      [[180, 3, 260], [240, 0, 900], [Math.round(clamp(L / 1.5, 240, 900)), 0, 900]].forEach(function (pass, no) {
        if (no && found.length) return;
        var n = pass[0], Q = smooth(resample(P, n), pass[1]), seeds = [], pairs = [], st = no === 2 ? 2 : n / 60, far = no === 2 ? size * 0.15 : Infinity, i, j, near = [];
        if (no === 2) min = 3;
        for (i = 0; i < n; i += st) for (j = 0; j < n; j += st) {
          if (i === j) continue;
          var l = Math.hypot(Q[j][0] - Q[i][0], Q[j][1] - Q[i][1]); if (l >= min && l <= far) pairs.push([i, j, l]);
        }
        var skip = Math.max(1, pairs.length / 9000);
        for (var m = 0; m < pairs.length; m += skip) {
          var pr = pairs[Math.floor(m)], a = Q[pr[0]], b = Q[pr[1]], ux = b[0] - a[0], uy = b[1] - a[1];
          var c = nearest(Q, [b[0] - uy, b[1] + ux]), d = nearest(Q, [a[0] - uy, a[1] + ux]);
          seeds.push([(c[0] + d[0]) / pr[2], [pr[0], pr[1], c[1], d[1]]]);
        }
        seeds.sort(function (x, y) { return x[0] - y[0]; });
        seeds.slice(0, pass[2]).forEach(function (s) {
          if (found.length > 40) return;
          var v = newton(Q, s[1], size * 1e-7); if (!v) return;
          var a = point(Q, v[0]), b = point(Q, v[1]), c = point(Q, v[2]), l = dist(a, b); if (l < min) return;
          var cx = (a[0] + c[0]) / 2, cy = (a[1] + c[1]) / 2;
          if (near.some(function (f) { return Math.hypot(f[0] - cx, f[1] - cy) < Math.min(size * 0.01, l / 5) && Math.abs(f[2] - l) < Math.min(size * 0.01, l / 5); })) return;
          near.push([cx, cy, l]);
          var raw = v.map(function (t) { return toRaw(t, n); });
          if (!keep(exact(P, raw, size * 0.03))) {
            var w = newton(P, raw, size * 1e-7);
            if (w) keep(w.map(function (t) { return point(P, t); }));
          }
        });
      });
      return found.sort(function (a, b) { return b.side - a.side; });
    }

    function cross(a, b, c, d) {
      var rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], det = rx * sy - ry * sx;
      if (!det) return null;
      var t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / det, u = ((c[0] - a[0]) * ry - (c[1] - a[1]) * rx) / det;
      return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + t * rx, a[1] + t * ry] : null;
    }
    /* Turn a stroke into a closed loop: cut off tails that overshoot the start, note gaps and crossings. */
    function close(raw) {
      var P = raw.slice(), n = P.length, i, j, x, gap = 0, done = false;
      for (i = 0; i < n * 0.2 && !done; i++) for (j = n - 2; j > n * 0.8 && j > i + 1 && !done; j--) {
        x = cross(P[i], P[i + 1], P[j], P[j + 1]);
        if (x) { P = [x].concat(P.slice(i + 1, j + 1)); done = true; }
      }
      if (!done) gap = dist(P[0], P[P.length - 1]);
      P = P.filter(function (p, k) { return !k || dist(p, P[k - 1]) > 0.01; });
      if (P.length > 3 && dist(P[0], P[P.length - 1]) < 0.01) P.pop();
      n = P.length; var crosses = false;
      for (i = 0; i < n && !crosses; i++) for (j = i + 2; j < n; j++) {
        if (i === 0 && j === n - 1) continue;
        if (cross(P[i], P[i + 1], P[j], P[(j + 1) % n])) { crosses = true; break; }
      }
      return { pts: P, gap: gap, crosses: crosses, size: P.length > 2 ? box(P) : 0 };
    }

    /* Loops for people who cannot, or would rather not, draw. Unit square coordinates. */
    function sample(level, rnd) {
      var pts = [], i, t, n = 260;
      if (level % 3 !== 2) {
        var a = [], top = level % 3 ? 11 : 5;
        for (i = 2; i < top; i++) a.push([i, (rnd() - 0.5) * (level % 3 ? 1.5 : 0.9) / i, rnd() * 6.283]);
        for (i = 0; i < n; i++) {
          t = 2 * Math.PI * i / n; var R = 1; a.forEach(function (k) { R += k[1] * Math.cos(k[0] * t + k[2]); });
          R = Math.max(0.25, R); pts.push([1.25 * R * Math.cos(t), R * Math.sin(t)]);
        }
      } else {
        var mid = [], m = n / 2, amp = 0.7 + rnd() * 0.5, ph = rnd() * 6, wid = 0.2 + rnd() * 0.1, bend = 4 + rnd() * 2, l = [], r = [];
        for (i = 0; i < m; i++) { t = i / (m - 1); mid.push([t * 4 - 2, amp * Math.sin(t * bend + ph)]); }
        for (i = 0; i < m; i++) {
          var p = mid[Math.max(0, i - 1)], q = mid[Math.min(m - 1, i + 1)], dx = q[0] - p[0], dy = q[1] - p[1], H = Math.hypot(dx, dy);
          var w = wid * Math.sqrt(Math.sin(Math.PI * (i + 0.7) / (m + 0.4))) + 0.02, jit = function () { return (rnd() - 0.5) * 0.014; };
          l.push([mid[i][0] - dy / H * w + jit(), mid[i][1] + dx / H * w + jit()]); r.push([mid[i][0] + dy / H * w + jit(), mid[i][1] - dx / H * w + jit()]);
        }
        pts = l.concat(r.reverse());
      }
      var xs = pts.map(function (p) { return p[0]; }), ys = pts.map(function (p) { return p[1]; });
      var x0 = Math.min.apply(null, xs), x1 = Math.max.apply(null, xs), y0 = Math.min.apply(null, ys), y1 = Math.max.apply(null, ys);
      return { pts: pts, x0: x0, y0: y0, w: x1 - x0, h: y1 - y0 };
    }
    return { find: find, check: check, close: close, sample: sample, nearest: nearest, TOL: TOL };
  })();

  XP['inscribed-square'] = {
    title: 'Find the square in your loop',
    core: Square,
    mount: function (el) {
      var stroke = null, loop = null, drawnAt = 1, squares = [], show = 0, snap = 1, tried = 0, hit = 0, level = 0, note = '';
      var kit = new Kit(el, {
        id: 'inscribed-square', drawing: true,
        how: 'Draw a closed loop with your finger or mouse, any shape you like. The page will look for a square with all four corners on your line.',
        label: 'Drawing area for a closed loop. Without a pointer, use the button that draws one for you.',
        height: function (w) { return w * 0.8; },
        small: 'The loop is yours and the search is real. A square is only shown if every corner lies within a tenth of a pixel of your line and all four sides match. Your loop is stored as short straight pieces between the points your screen reported.',
        edge: 'Every loop a hand can draw is covered by a proof. For the wildest loops, nobody has known whether there is always a square since Otto Toeplitz proposed it in 1911.'
      });
      var bDraw = kit.button('Draw one for me', function () {
        var s = Square.sample(level++, Math.random), pad = 0.1, k = Math.min(kit.w * (1 - 2 * pad) / s.w, kit.h * (1 - 2 * pad) / s.h);
        solve(s.pts.map(function (p) { return [kit.w / 2 + (p[0] - s.x0 - s.w / 2) * k, kit.h / 2 + (p[1] - s.y0 - s.h / 2) * k]; }));
      });
      var bNext = kit.button('Show another square', function () { show = (show + 1) % squares.length; land(); tell(); });
      var bClear = kit.button('Clear', function () { loop = stroke = null; squares = []; kit.stop(); buttons(); hello(); kit.paint(); bDraw.focus({ preventScroll: true }); });
      kit.add(kit.row([bDraw, bNext, bClear]));

      function hello() { kit.say('', 'No loop yet. Wobbly is fine.'); }
      function buttons() { bNext.hidden = squares.length < 2; bClear.hidden = !loop; }
      function land() {
        if (kit.calm()) { snap = 1; kit.paint(); return; }
        snap = 0; kit.run(function (dt) { snap = Math.min(1, snap + dt / 420); kit.paint(); return snap < 1; });
      }
      function tell() {
        var s = squares[show], n = squares.length;
        var where = 'Its corners sit within ' + (s.off < 0.01 ? 'a hundredth' : 'a tenth') + ' of a pixel of your line.';
        var lead = n === 1 ? 'Found a square.' : show ? 'Square ' + (show + 1) + ' of ' + n + '.' : 'Found ' + n + ' squares. This is the largest.';
        var next = tried < 2 ? ' Now draw a nastier one: spikes, a spiral, a long thin tail.' : ' Loops tried: ' + tried + '. Squares found in ' + (hit === tried ? 'all of them.' : hit + '.');
        if (s.side * kit.w / drawnAt < 24) where = 'It is a tiny one, inside the ring. ' + where;
        kit.say(lead, where + note + next);
      }
      function solve(raw) {
        var c = Square.close(raw);
        stroke = null; squares = []; show = 0; note = '';
        if (c.pts.length < 5 || c.size < 40) { loop = null; buttons(); kit.say('Too small to work with.', 'Draw a bigger loop, about the size of your thumb or more.'); kit.paint(); return; }
        loop = c.pts; drawnAt = kit.w; tried++;
        if (c.gap > c.size * 0.12) note += ' Your line stopped short, so I joined its ends with a straight piece.';
        if (c.crosses) note += ' Your loop crosses itself, which the 1911 question leaves out.';
        squares = Square.find(loop);
        buttons();
        if (squares.length) { hit++; land(); tell(); }
        else {
          kit.paint();
          kit.say('My search came up empty.', (c.crosses ? 'Your loop crosses itself, so no theorem promises a square here.' : 'A theorem says a loop like yours does have one, so the fault is in my search and not in your loop.') + ' Try another.');
        }
      }

      kit.on(kit.canvas, 'pointerdown', function (e) {
        if (e.button) return;
        e.preventDefault(); kit.stop();
        try { kit.canvas.setPointerCapture(e.pointerId); } catch (x) { /* synthetic pointers have no capture */ }
        stroke = [at(kit, e)]; stroke.id = e.pointerId; loop = null; squares = []; buttons(); kit.paint();
      });
      kit.on(kit.canvas, 'pointermove', function (e) {
        if (!stroke || e.pointerId !== stroke.id) return;
        var list = e.getCoalescedEvents ? e.getCoalescedEvents() : []; if (!list.length) list = [e];
        list.forEach(function (q) {
          var p = at(kit, q), l = stroke[stroke.length - 1];
          p = [clamp(p[0], 2, kit.w - 2), clamp(p[1], 2, kit.h - 2)];
          if (stroke.length < 1500 && Math.hypot(p[0] - l[0], p[1] - l[1]) >= 1.5) stroke.push(p);
        });
        kit.paint();
      });
      kit.on(kit.canvas, 'pointerup', function (e) { if (stroke && e.pointerId === stroke.id) solve(stroke); });
      kit.on(kit.canvas, 'pointercancel', function (e) { if (stroke && e.pointerId === stroke.id) { stroke = null; hello(); kit.paint(); } });

      buttons(); hello();
      kit.start(function (c, w, ht, P) {
        if (stroke) {
          polyline(c, stroke); c.strokeStyle = P.fg; c.lineWidth = 2.5; c.lineCap = 'round'; c.stroke();
          var s = stroke[0], l = stroke[stroke.length - 1], home = stroke.length > 12 && Math.hypot(s[0] - l[0], s[1] - l[1]) < 16;
          c.beginPath(); c.arc(s[0], s[1], home ? 8 : 5, 0, 7); c.fillStyle = home ? P.accent : P.bg; c.fill(); c.strokeStyle = P.accent; c.lineWidth = 2; c.stroke();
          return;
        }
        if (!loop) {
          c.beginPath();
          for (var i = 0; i <= 90; i++) { var t = i / 90 * 2 * Math.PI, R = 0.36 * ht * (1 + 0.13 * Math.cos(3 * t + 0.6) + 0.07 * Math.sin(5 * t)); c.lineTo(w / 2 + 1.2 * R * Math.cos(t), ht / 2 + R * Math.sin(t)); }
          c.setLineDash([5, 6]); c.strokeStyle = P.fg2; c.lineWidth = 1; c.stroke(); c.setLineDash([]);
          kit.text('Draw a loop here', w / 2, ht / 2, { align: 'center', base: 'middle', size: 18, color: P.fg2 });
          return;
        }
        var k = w / drawnAt;
        c.save(); c.scale(k, k);
        polyline(c, loop); c.closePath(); c.fillStyle = P.land; c.fill('evenodd'); c.strokeStyle = P.fg; c.lineWidth = 2 / k; c.stroke();
        if (squares.length) {
          var q = squares[show], e = 1 - Math.pow(1 - snap, 3), turn = (1 - e) * 0.9, grow = 1 + (1 - e) * 0.5;
          var pts = q.corners.map(function (p) { var x = (p[0] - q.cx) * grow, y = (p[1] - q.cy) * grow; return [q.cx + x * Math.cos(turn) - y * Math.sin(turn), q.cy + x * Math.sin(turn) + y * Math.cos(turn)]; });
          polyline(c, pts); c.closePath(); c.fillStyle = P.accent; c.globalAlpha = 0.14; c.fill(); c.globalAlpha = 1; c.strokeStyle = P.accent; c.lineWidth = 2 / k; c.stroke();
          pts.forEach(function (p) { c.beginPath(); c.arc(p[0], p[1], Math.min((snap < 1 ? 4 : 5.5) / k, q.side * 0.2), 0, 7); c.fillStyle = P.accent; c.fill(); c.strokeStyle = P.bg; c.lineWidth = 1.5 / k; if (q.side >= 24) c.stroke(); });
          if (q.side * k < 24) { c.beginPath(); c.arc(q.cx, q.cy, (22 + 40 * (1 - e)) / k, 0, 7); c.strokeStyle = P.accent; c.lineWidth = 2 / k; c.stroke(); }
        }
        c.restore();
      });
      return kit.handle();
    }
  };

  /* ==================================================== 2. Dark matter */

  var Galaxy = (function () {
    /* NGC 3198, SPARC database (Lelli, McGaugh & Schombert 2016, AJ 152, 157), file NGC3198_rotmod.dat.
       Radius kpc, observed speed, its error, gas speed, stellar disc speed for 1 solar mass per solar luminosity (km/s). */
    var D = [[0.32, 24.4, 35.9, 0, 63.28], [0.64, 43.3, 16.3, 0, 73.66], [0.96, 45.5, 16.1, 0, 78.98], [1.28, 58.5, 15.4, 0.35, 82.7], [1.61, 68.8, 7.61, 0.15, 84.22],
      [1.93, 76.9, 10.3, -0.05, 83.17], [2.24, 82, 8.09, -0.47, 87.04], [2.57, 86.9, 7.6, -0.95, 88.91], [2.89, 97.6, 3.03, -1.43, 88.98], [3.21, 100, 5.31, -1.14, 93.81],
      [3.54, 107, 7.51, -0.39, 101.22], [3.85, 113, 7.32, 0.36, 108.53], [4.17, 117, 5.21, 1.52, 115.51], [4.5, 119, 5.67, 3.07, 120.51], [4.82, 127, 5.39, 4.63, 125.42],
      [5.15, 132, 4.34, 6.02, 129.4], [5.46, 134, 2.36, 7.16, 133.15], [5.78, 137, 0.89, 8.31, 136.45], [6.1, 140, 2.84, 9.46, 139.41], [6.43, 142, 0.88, 10.61, 141.85],
      [6.74, 144, 1.23, 11.77, 142.32], [7.06, 146, 1.57, 12.87, 140.94], [8.04, 147, 3, 16.39, 135.68], [9.04, 148, 3, 20.03, 130.79], [10.04, 152, 2, 23.68, 128.1],
      [11.04, 155, 2, 27.08, 126.67], [12.05, 156, 2, 30.11, 124.98], [14.05, 157, 2, 34.48, 118.12], [16.07, 153, 2, 36.43, 108.22], [18.13, 153, 2, 37.76, 101.1],
      [20.05, 154, 2, 39.83, 96.4], [22.12, 153, 2, 40.92, 91.56], [24.03, 150, 2, 41.77, 87.03], [26.1, 149, 2, 43.71, 82.67], [28.16, 148, 2, 45.41, 79.06],
      [30.08, 146, 2, 45.29, 76.07], [32.14, 147, 2, 44.56, 73.27], [34.06, 148, 2, 44.81, 70.91], [36.12, 148, 2, 45.9, 68.62], [38.19, 149, 2, 46.75, 66.59],
      [40.1, 150, 2, 47.48, 64.84], [42.17, 150, 3, 48.93, 63.1], [44.08, 149, 3, 47.84, 61.63]];
    var G = 4.30091e-6;            /* kpc (km/s)^2 per solar mass */
    var LIGHT = 37.6;              /* billion solar luminosities, the file's own surface brightness column summed over the disc */
    var R = D[D.length - 1][0];
    function seen(d, stars) { return d[3] * Math.abs(d[3]) + stars / LIGHT * d[4] * d[4]; }                 /* speed squared */
    function shape(r, rc) { return (1 - rc / r * Math.atan(r / rc)) / (1 - rc / R * Math.atan(R / rc)); }   /* pseudo-isothermal sphere */
    function halo(r, mass, rc) { return G * mass * 1e9 / R * shape(r, rc); }
    function speeds(stars, mass, rc) { return D.map(function (d) { return Math.sqrt(Math.max(0, seen(d, stars) + (mass ? halo(d[0], mass, rc) : 0))); }); }
    function score(stars, mass, rc) {
      var v = speeds(stars, mass, rc), chi = 0, abs = 0;
      D.forEach(function (d, i) { var e = v[i] - d[1]; chi += e * e / d[2] / d[2]; abs += Math.abs(e); });
      return { chi: chi / D.length, miss: abs / D.length, v: v };
    }
    function core(stars, mass) { for (var i = 0, b = null; i <= 70; i++) { var rc = 0.3 * Math.pow(200, i / 70), s = score(stars, mass, rc); if (!b || s.chi < b.chi) { b = s; b.rc = rc; } } return b; }
    function best(stars) { for (var m = 0, b = null; m <= 400; m += 2) { var s = core(stars, m); if (!b || s.chi < b.chi) { b = s; b.mass = m; } } return b; }
    return { D: D, G: G, R: R, seen: seen, halo: halo, speeds: speeds, score: score, core: core, best: best };
  })();

  XP['dark-matter'] = {
    title: 'Weigh a galaxy',
    core: Galaxy,
    mount: function (el) {
      var stars = 19, mass = 0, withHalo = false, probe = -1, D = Galaxy.D, KLY = 3.26156;
      var kit = new Kit(el, {
        id: 'dark-matter',
        how: 'The dots show how fast a real galaxy, NGC 3198, turns at each distance from its centre. Make its stars heavier or lighter and try to get the curve through the dots.',
        label: 'Chart of rotation speed against distance from the centre of the galaxy NGC 3198.',
        height: function (w) { return Math.max(270, w * 0.72); },
        small: 'Real data: 43 measured speeds with their error bars, and the pull of the gas and of the starlight, from the SPARC database (Lelli, McGaugh and Schombert, 2016). Simplified: the halo is a plain round ball with a soft centre, and the page picks the width of that centre for you.',
        edge: 'The slider tells you how much is missing, and nothing about what it is.'
      });
      var sStars = kit.slider({ label: 'Weight of the stars', min: 0, max: 100, step: 1, value: stars, format: function (v) { return v + ' billion suns'; }, input: function (v) { stars = v; update(true); } });
      var bHalo = kit.sw('Add an unseen halo', function (on) { withHalo = on; sHalo.box.hidden = rowFit.hidden = !on; if (on) grow(); else { kit.stop(); mass = 0; update(); } });
      var sHalo = kit.slider({ label: 'Weight of the halo', min: 0, max: 400, step: 2, value: 0, format: function (v) { return v + ' billion suns'; }, input: function (v) { kit.stop(); mass = v; update(true); } });
      var rowFit = kit.row([kit.button('Find the best halo', function () { grow(); })]);
      sHalo.box.hidden = rowFit.hidden = true;
      kit.add(sStars.box, bHalo, sHalo.box, rowFit);

      function grow() {
        var from = mass, to = Galaxy.best(stars).mass, t = 0;
        if (kit.calm()) { mass = to; sHalo.set(mass); update(); return; }
        kit.run(function (dt) {
          t = Math.min(1, t + dt / 700); mass = Math.round((from + (to - from) * (1 - Math.pow(1 - t, 3))) / 2) * 2;
          sHalo.set(mass); if (t < 1) { fit = Galaxy.core(stars, mass); kit.paint(); return true; }
          update(); return false;
        });
      }
      var fit;
      function update(settling) {
        fit = withHalo && mass ? Galaxy.core(stars, mass) : Galaxy.score(stars, 0, 1);
        var last = D.length - 1, share = Math.round(100 * Galaxy.seen(D[last], stars) / D[last][1] / D[last][1]), miss = Math.round(fit.miss);
        if (!withHalo) {
          var i, inner = 0, n = 0;
          for (i = 14; i < 23; i++) { inner += fit.v[i] - D[i][1]; n++; }
          kit.say('Off by ' + miss + ' km/s on average.', (inner / n > 8 ? 'The inner stars would now fly round far too fast, and the outside still falls short: ' : 'The outside turns too fast for its weight: ') +
            'at the last dot, stars and gas supply ' + share + '% of the pull it needs.', settling);
        } else if (!mass) kit.say('The halo weighs nothing yet.', 'Give it some weight.', settling);
        else if (fit.chi < 2) kit.say('It fits, to within ' + Math.max(1, miss) + ' km/s on average.', 'It takes ' + mass + ' billion suns of something that gives off no light, and stars and gas supply only ' + share + '% of the pull at the last dot.', settling);
        else kit.say('Off by ' + miss + ' km/s on average.', stars > 34 || stars < 8 ? 'With the stars at this weight no halo of this kind fits well. Try stars near 19 billion suns.' : fit.v[last] > D[last][1] + 4 ? 'The halo is too heavy.' : fit.v[last] < D[last][1] - 4 ? 'The halo is still too light.' : 'Close. Press the button for the best halo.', settling);
        kit.paint();
      }
      function probeAt(e) { var p = at(kit, e), x0 = 42, x1 = kit.w - 12, r = (p[0] - x0) / (x1 - x0) * 46, b = -1, bd = 1e9; if (p[0] > x0 - 10) D.forEach(function (d, i) { var q = Math.abs(d[0] - r); if (q < bd) { bd = q; b = i; } }); if (b !== probe) { probe = b; kit.paint(); } }
      kit.on(kit.canvas, 'pointermove', probeAt); kit.on(kit.canvas, 'pointerdown', probeAt);
      kit.on(kit.canvas, 'pointerleave', function () { probe = -1; kit.paint(); });

      update();
      kit.start(function (c, w, ht, P) {
        var x0 = 42, x1 = w - 12, y0 = ht - 44, y1 = 30, X = function (r) { return x0 + r / 46 * (x1 - x0); }, Y = function (v) { return y0 - v / 240 * (y0 - y1); }, i;
        [0, 50, 100, 150, 200].forEach(function (v) { kit.seg(x0, Y(v), x1, Y(v), v ? P.line : P.fg, 1); kit.text(String(v), x0 - 7, Y(v), { align: 'right', base: 'middle', size: 13, color: P.fg2 }); });
        [0, 50, 100].forEach(function (v) { kit.text(v ? group(v * 1000) : '0', X(v / KLY), y0 + 17, { align: v ? 'center' : 'left', size: 13, color: P.fg2 }); kit.seg(X(v / KLY), y0, X(v / KLY), y0 + 4, P.fg, 1); });
        kit.text('Light years from the centre', x1, ht - 9, { align: 'right', size: 13, color: P.fg2 });
        kit.text('Speed, km/s', 8, 18, { size: 13, color: P.fg2 });
        var base = Galaxy.speeds(stars, 0, 1), curve = function (v) { polyline(c, D.map(function (d, k) { return [X(d[0]), Y(v[k])]; })); };
        /* the shortfall */
        c.beginPath(); for (i = 0; i < D.length; i++) c.lineTo(X(D[i][0]), Y(Math.max(D[i][1], base[i]))); for (i = D.length - 1; i >= 0; i--) c.lineTo(X(D[i][0]), Y(base[i])); c.closePath();
        c.globalAlpha = 0.09; c.fillStyle = P.accent; c.fill(); c.globalAlpha = 1;
        curve(base); c.strokeStyle = P.blue; c.lineWidth = 2.5; c.stroke();
        if (withHalo && mass) {
          curve(D.map(function (d) { return Math.sqrt(Galaxy.halo(d[0], mass, fit.rc)); })); c.setLineDash([5, 4]); c.strokeStyle = P.accent; c.lineWidth = 1.5; c.stroke(); c.setLineDash([]);
          curve(fit.v); c.strokeStyle = P.accent; c.lineWidth = 2.5; c.stroke();
        }
        D.forEach(function (d) {
          var x = X(d[0]); kit.seg(x, Y(Math.max(0, d[1] - d[2])), x, Y(d[1] + d[2]), P.fg, 1);
          c.beginPath(); c.arc(x, Y(d[1]), 3, 0, 7); c.fillStyle = P.fg; c.fill();
        });
        /* labels sit where nothing else can be */
        var li = 39, bv = base[li];
        kit.text('stars and gas', X(45), clamp(Y(bv) + 20, Y(95), y0 - 8), { align: 'right' });
        if (!(withHalo && mass)) { if (Y(bv) - Y(149) > 34) kit.text('missing', X(45), (Y(149) + Y(bv)) / 2 + 5, { align: 'right', color: P.accent, bold: true, clear: false }); }
        else kit.text('with the halo', X(45), Y(Math.max(149, fit.v[li])) - 12, { align: 'right', color: P.accent, bold: true });
        var on = withHalo && mass, over = on && fit.v[34] > 154;
        kit.text('measured', X(on && !over ? 14 : 30), over ? Y(149) + 22 : Y(157) - 12, { align: 'center' });
        if (probe >= 0) {
          var d = D[probe], x = X(d[0]); kit.seg(x, y1, x, y0, P.fg, 1);
          c.beginPath(); c.arc(x, Y(d[1]), 5, 0, 7); c.fillStyle = P.bg; c.fill(); c.strokeStyle = P.fg; c.lineWidth = 2; c.stroke();
          var s = 'measured ' + Math.round(d[1]) + ', curve ' + Math.round(fit.v[probe]), tw = kit.measure(s, 15, true) / 2;
          kit.text(s, clamp(x, 100 + tw, x1 - tw), 18, { align: 'center', bold: true });
        }
      });
      return kit.handle();
    }
  };

  /* ================================================ 3. The arrow of time */

  /* A gas whose laws run exactly backwards. Positions are whole numbers (65,536 to one unit);
     the step x(t+1) = 2x(t) - x(t-1) + F(x(t)) uses forces rounded to whole numbers, so swapping
     x(t) and x(t-1) retraces every step with no rounding error at all (Levesque & Verlet 1993). */
  function Gas(n, seed) {
    var ONE = 65536, W = 1024, H = 720, S = 24, KP = 0.22, KW = 0.35, CORNER = 236;
    var r = seed >>> 0; function rnd() { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; return r / 4294967296; }
    var x = new Int32Array(n), y = new Int32Array(n), px = new Int32Array(n), py = new Int32Array(n), fx = new Int32Array(n), fy = new Int32Array(n);
    var i, side = Math.ceil(Math.sqrt(n)), gap = (CORNER - 20) / side;
    for (i = 0; i < n; i++) {
      x[i] = Math.round((12 + (i % side + 0.5 + (rnd() - 0.5) * 0.5) * gap) * ONE);
      y[i] = Math.round((12 + (Math.floor(i / side) + 0.5 + (rnd() - 0.5) * 0.5) * gap) * ONE);
      px[i] = x[i] - Math.round((rnd() - 0.5) * 0.6 * ONE); py[i] = y[i] - Math.round((rnd() - 0.5) * 0.6 * ONE);
    }
    var x0 = x.slice(), y0 = y.slice(), px0 = px.slice(), py0 = py.slice();
    var GX = Math.ceil(W / S) + 2, GY = Math.ceil(H / S) + 2, head = new Int32Array(GX * GY), next = new Int32Array(n);
    var self = this;
    function cellX(v) { return clamp(Math.floor(v / ONE / S) + 1, 0, GX - 1); }
    function cellY(v) { return clamp(Math.floor(v / ONE / S) + 1, 0, GY - 1); }
    function forces() {
      var i, j, cx, cy, gx, gy, s = S * ONE, s2 = s * s, wall = 10 * ONE, k = KP * ONE;
      head.fill(-1); fx.fill(0); fy.fill(0);
      for (i = 0; i < n; i++) {
        if (x[i] < wall) fx[i] += Math.round(KW * (wall - x[i])); else if (x[i] > W * ONE - wall) fx[i] -= Math.round(KW * (x[i] - W * ONE + wall));
        if (y[i] < wall) fy[i] += Math.round(KW * (wall - y[i])); else if (y[i] > H * ONE - wall) fy[i] -= Math.round(KW * (y[i] - H * ONE + wall));
        cx = cellX(x[i]); cy = cellY(y[i]);
        for (gy = Math.max(0, cy - 1); gy <= cy + 1 && gy < GY; gy++) for (gx = Math.max(0, cx - 1); gx <= cx + 1 && gx < GX; gx++)
          for (j = head[gy * GX + gx]; j >= 0; j = next[j]) {
            /* always lower index minus higher, so the rounding cannot depend on the order cells were filled */
            var a = i < j ? i : j, b = i < j ? j : i, dx = x[a] - x[b], dy = y[a] - y[b], d2 = dx * dx + dy * dy;
            if (d2 >= s2 || d2 === 0) continue;
            var d = Math.sqrt(d2), f = k * (1 - d / s) / d, ix = Math.round(f * dx), iy = Math.round(f * dy);
            fx[a] += ix; fy[a] += iy; fx[b] -= ix; fy[b] -= iy;
          }
        next[i] = head[cy * GX + cx]; head[cy * GX + cx] = i;
      }
    }
    this.n = n; this.W = W; this.H = H; this.ONE = ONE; this.CORNER = CORNER; this.t = 0; this.dir = 1; this.x = x; this.y = y;
    this.step = function () {
      forces();
      for (var i = 0; i < n; i++) {
        var nx = 2 * x[i] - px[i] + fx[i], ny = 2 * y[i] - py[i] + fy[i];
        px[i] = x[i]; py[i] = y[i]; x[i] = nx; y[i] = ny;
      }
      self.t += self.dir;
    };
    /* Turn every velocity round. The state then sits one step nearer the start. */
    this.reverse = function () { for (var i = 0, a; i < n; i++) { a = x[i]; x[i] = px[i]; px[i] = a; a = y[i]; y[i] = py[i]; py[i] = a; } self.t -= self.dir; self.dir = -self.dir; };
    this.nudge = function (i) { x[i] += 1; };
    /* How many particles are at exactly their first position, and moving exactly backwards? */
    this.exact = function () { for (var i = 0, k = 0; i < n; i++) if (x[i] === x0[i] && y[i] === y0[i]) k++; return k; };
    this.exactPrev = function () { self.step(); for (var i = 0, k = 0; i < n; i++) if (x[i] === px0[i] && y[i] === py0[i]) k++; return k; };
    this.cornered = function () { for (var i = 0, k = 0, c = CORNER * ONE; i < n; i++) if (x[i] < c && y[i] < c) k++; return k; };
    /* Coarse-grained entropy on an 8 by 6 grid, as a share of its largest possible value */
    this.spread = function () {
      var b = new Array(48).fill(0), s = 0, i;
      for (i = 0; i < n; i++) b[clamp(Math.floor(y[i] / ONE / H * 6), 0, 5) * 8 + clamp(Math.floor(x[i] / ONE / W * 8), 0, 7)]++;
      for (i = 0; i < 48; i++) if (b[i]) s -= b[i] / n * Math.log(b[i] / n);
      return s / Math.log(48);
    };
    this.energy = function () {
      var e = 0, i, j; for (i = 0; i < n; i++) { var vx = (x[i] - px[i]) / ONE, vy = (y[i] - py[i]) / ONE; e += (vx * vx + vy * vy) / 2; }
      for (i = 0; i < n; i++) for (j = 0; j < i; j++) { var d = Math.hypot(x[i] - x[j], y[i] - y[j]) / ONE; if (d < S) e += KP * S / 2 * (1 - d / S) * (1 - d / S); }
      return e;
    };
  }

  XP['arrow-of-time'] = {
    title: 'Put the gas back in the corner',
    core: { Gas: Gas },
    mount: function (el) {
      var N = 300, MAX = 1200, PER = 3, owed = 0, gas, mode, hist, marked = -1, turned = 0, seed = 7;
      var kit = new Kit(el, {
        id: 'arrow-of-time',
        how: 'Let 300 particles burst out of a corner. Then turn every one of them round and watch.',
        label: 'A box of 300 gas particles, with a line below it showing how spread out they are over time.',
        height: function (w) { return w * 720 / 1024 + 92; },
        small: 'A simulation. The particles are soft discs that push each other apart, and there is no friction. Positions are kept as whole numbers, so running backwards is exact and not just close. The nudge is the smallest step the numbers allow: one 67-millionth of the width of the box.',
        edge: 'The laws run equally well both ways, so they cannot say why the universe itself started in the corner.'
      });
      var bGo = kit.button('Let go', function () { if (mode !== 'ready') reset(); mode = 'out'; turned = 0; go(); }, true);
      var bRev = kit.button('Reverse every particle', function () { turn(false); });
      var bNud = kit.button('Reverse, but nudge one particle by a hair', function () { turn(true); });
      kit.add(kit.row([bGo, bRev, bNud]));

      function reset() { gas = new Gas(N, seed); seed += 11; mode = 'ready'; marked = -1; hist = [gas.spread()]; }
      function turn(nudged) {
        turned = gas.t; gas.reverse();
        if (nudged) {
          /* the particle nearest the middle of the box */
          var i, b = 0, bd = Infinity; for (i = 0; i < N; i++) { var d = Math.hypot(gas.x[i] / gas.ONE - 512, gas.y[i] / gas.ONE - 360); if (d < bd) { bd = d; b = i; } }
          marked = b; gas.nudge(b);
        }
        mode = nudged ? 'nudged' : 'back'; go();
      }
      function advance() {
        gas.step(); if (gas.t % 5 === 0) hist.push(gas.spread());
        if (gas.dir > 0 && gas.t >= MAX) { mode = 'spread'; return false; }
        if (gas.dir < 0 && gas.t <= 0) { mode = mode === 'nudged' ? 'missed' : 'home'; return false; }
        return true;
      }
      function go() {
        status();
        if (kit.calm()) { while (advance()) { /* straight to the end: motion is reduced */ } kit.stop(); status(); kit.paint(); return; }
        kit.run(function (dt) { var on = true; for (owed += PER * dt / 16.7; owed >= 1 && on; owed--) on = advance(); if (!on) owed = 0; kit.paint(); if (gas.dir > 0 && bRev.disabled) buttons(); if (!on) status(); return on; });
      }
      function buttons() {
        var can = mode === 'spread' || (mode === 'out' && gas.t >= 40), f = document.activeElement;
        bRev.disabled = bNud.disabled = !can; bGo.textContent = mode === 'ready' ? 'Let go' : 'Start again';
        bGo.className = mode === 'ready' || mode === 'home' || mode === 'missed' ? 'xp-main' : '';
        if ((f === bRev || f === bNud) && !can) bGo.focus({ preventScroll: true });
      }
      function status() {
        buttons();
        if (mode === 'ready') kit.say('', 'All 300 wait in the bottom left corner.');
        else if (mode === 'out') kit.say('', 'Off they go. Turn them round whenever you like.');
        else if (mode === 'spread') kit.say('Spread out.', 'Wait as long as you like, they will not gather in the corner again by themselves. Now turn them round.');
        else if (mode === 'back') kit.say('Every particle now runs backwards.', 'Same laws, same speeds.');
        else if (mode === 'nudged') kit.say('Every particle now runs backwards,', 'and one of them, the ringed one, is out of place by a hair.');
        else if (mode === 'home') {
          var k = gas.exact();
          kit.say(k === N ? 'Perfect.' : 'Not exact.', k === N ? 'All 300 are back exactly where they began, to the last digit. Nothing in the laws forbids it. Now try it with a nudge.' : k + ' of 300 are back exactly where they began.');
        } else {
          var c = gas.cornered();
          kit.say(plural(c, 'particle', 'particles') + ' of 300 made it back to the corner.', c > 200 ? 'You turned them round early, so the nudge had little time to spread. Let the gas run longer next time.' : 'One hair out of place, and ' + (c > 60 ? 'most of them lose the way back.' : 'the way back is lost. By pure chance about 23 would be there.'));
        }
      }
      reset();
      kit.start(function (c, w, ht, P) {
        var k = w / 1024, bh = 720 * k, i, q = gas.CORNER * k;
        c.strokeStyle = P.line; c.lineWidth = 1; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(0, bh - q); c.lineTo(q, bh - q); c.lineTo(q, bh); c.stroke(); c.setLineDash([]);
        kit.seg(0, bh, w, bh, P.fg, 1);
        c.fillStyle = P.fg; c.beginPath(); var R = Math.max(2.4, 7.5 * k);
        for (i = 0; i < N; i++) { var x = gas.x[i] / gas.ONE * k, y = bh - gas.y[i] / gas.ONE * k; c.moveTo(x + R, y); c.arc(x, y, R, 0, 6.2832); }
        c.fill();
        if (marked >= 0) {
          var mx = gas.x[marked] / gas.ONE * k, my = bh - gas.y[marked] / gas.ONE * k;
          c.beginPath(); c.arc(mx, my, R + 1, 0, 7); c.fillStyle = P.accent; c.fill(); c.beginPath(); c.arc(mx, my, R + 6, 0, 7); c.strokeStyle = P.accent; c.lineWidth = 2; c.stroke();
        }
        /* the spread, against time: out to the right, then on to the right again while the gas runs back */
        var a = 10, b = w - 10, ty = bh + 32, by = ht - 10, total = 2 * MAX / 5, X = function (j) { return a + j / total * (b - a); }, Y = function (v) { return by - (v - 0.3) / 0.7 * (by - ty); };
        kit.seg(a, by, b, by, P.line, 1);
        kit.text('How spread out the gas is, over time', a, bh + 19, { size: 14, color: P.fg2 });
        if (turned) { var tx = X(turned / 5); kit.seg(tx, ty, tx, by, P.fg, 1); if (tx < w - 110) kit.text('turned', tx + 5, by - 5, { size: 14, color: P.fg2 }); else kit.text('turned', tx - 5, by - 5, { size: 14, align: 'right', color: P.fg2 }); }
        polyline(c, hist.map(function (v, j) { return [X(j), Y(v)]; })); c.strokeStyle = P.accent; c.lineWidth = 2; c.stroke();
        c.beginPath(); c.arc(X(hist.length - 1), Y(hist[hist.length - 1]), 4, 0, 7); c.fillStyle = P.accent; c.fill();
      });
      status();
      return kit.handle();
    }
  };

  /* ================================================ 4. The staircase of the primes */

  var Zeta = (function () {
    /* Heights of the first 100 non-trivial zeros, computed with mpmath's zetazero to 30 digits and rounded to 9 decimals */
    var Z = [14.134725142, 21.022039639, 25.010857580, 30.424876126, 32.935061588, 37.586178159, 40.918719012, 43.327073281, 48.005150881, 49.773832478, 52.970321478, 56.446247697, 59.347044003, 60.831778525, 65.112544048, 67.079810529, 69.546401711, 72.067157674, 75.704690699, 77.144840069, 79.337375020, 82.910380854, 84.735492981, 87.425274613, 88.809111208, 92.491899271, 94.651344041, 95.870634228, 98.831194218, 101.317851006, 103.725538040, 105.446623052, 107.168611184, 111.029535543, 111.874659177, 114.320220915, 116.226680321, 118.790782866, 121.370125002, 122.946829294, 124.256818554, 127.516683880, 129.578704200, 131.087688531, 133.497737203, 134.756509753, 138.116042055, 139.736208952, 141.123707404, 143.111845808, 146.000982487, 147.422765343, 150.053520421, 150.925257612, 153.024693811, 156.112909294, 157.597591818, 158.849988171, 161.188964138, 163.030709687, 165.537069188, 167.184439978, 169.094515416, 169.911976479, 173.411536520, 174.754191523, 176.441434298, 178.377407776, 179.916484020, 182.207078484, 184.874467848, 185.598783678, 187.228922584, 189.416158656, 192.026656361, 193.079726604, 195.265396680, 196.876481841, 198.015309676, 201.264751944, 202.493594514, 204.189671803, 205.394697202, 207.906258888, 209.576509717, 211.690862595, 213.347919360, 214.547044783, 216.169538508, 219.067596349, 220.714918839, 221.430705555, 224.007000255, 224.983324670, 227.421444280, 229.337413306, 231.250188700, 231.987235253, 233.693404179, 236.524229666];
    function prime(n) { if (n < 2) return false; for (var d = 2; d * d <= n; d++) if (n % d === 0) return false; return true; }
    function step(n) { for (var p = 2; p <= n; p++) if (prime(p)) for (var q = p; q <= n; q *= p) if (q === n) return Math.log(p); return 0; }
    function psi(x) { for (var n = 2, s = 0; n <= x; n++) s += step(n); return s; }
    /* one pair of zeros 1/2 +- i*g: minus twice the real part of x^rho / rho */
    function wave(g, x) { var t = g * Math.log(x); return -2 * Math.sqrt(x) * (0.5 * Math.cos(t) + g * Math.sin(t)) / (0.25 + g * g); }
    function base(x) { return x - Math.log(2 * Math.PI) - 0.5 * Math.log(1 - 1 / (x * x)); }
    function sum(x, n) { for (var i = 0, s = base(x); i < n; i++) s += wave(Z[i], x); return s; }
    function miss(n) { for (var x = 2.25, s = 0, k = 0; x < 60; x += 0.5, k++) s += Math.abs(sum(x, n) - psi(x)); return s / k; }
    return { Z: Z, prime: prime, step: step, psi: psi, wave: wave, base: base, sum: sum, miss: miss };
  })();

  XP.riemann = {
    title: 'Build the primes out of waves',
    core: Zeta,
    mount: function (el) {
      var n = 0, xs = [], sums = [], truth = [], x0 = 34, FROM = 1.6, TO = 60.6;
      for (var q = 1, t = 0; q <= 60; q++) { t += Zeta.step(q); truth.push(t); }
      var kit = new Kit(el, {
        id: 'riemann',
        how: 'The thin staircase climbs at every prime number, and at powers of primes. Add waves, one for each zero of the zeta function, and see the smooth line turn into the stairs.',
        label: 'Chart of the prime staircase up to 60 and the sum of waves that approximates it.',
        height: function (w) { return Math.max(344, w * 0.9); },
        resized: function (w) { tabulate(w); },
        small: 'Real mathematics, nothing fitted: the formula was stated by Riemann and proved by von Mangoldt in 1895. The staircase is the Chebyshev function, which climbs by the logarithm of each prime. The 100 zeros were computed for this page to nine decimals. The single wave at the bottom is stretched so that you can see it, and shown as a solid band where it is too fine to draw.',
        edge: 'That every zero sits on one line is Riemann\u2019s hypothesis of 1859: a proof that computers accept was announced in November 2026, and mathematicians have yet to understand it and generally accept it.'
      });
      var s = kit.slider({ label: 'Waves added', min: 0, max: 100, step: 1, value: 0, format: function (v) { return v + ' of 100'; }, input: function (v) { kit.stop(); n = v; tell(true); buttons(); kit.paint(); } });
      var bPlay = kit.button('Add them one by one', function () {
        if (kit.running()) { kit.stop(); buttons(); tell(); return; }
        if (n >= 100) n = 0;
        if (kit.calm()) { n = 100; s.set(n); tell(); buttons(); kit.paint(); return; }
        var f = n; kit.run(function (dt) { f = Math.min(100, f + dt / 1000 * (4 + f * 0.3)); if (Math.floor(f) !== n) { n = Math.floor(f); s.set(n); tell(true); kit.paint(); } if (f >= 100) { buttons(true); return false; } return true; });
        buttons();
      }, true);
      var bOne = kit.button('Add one wave', function () { kit.stop(); n = Math.min(100, n + 1); s.set(n); tell(); buttons(); kit.paint(); });
      kit.add(s.box, kit.row([bPlay, bOne]));
      function buttons(done) { bPlay.textContent = kit.running() && !done ? 'Pause' : n >= 100 ? 'Start from none' : 'Add them one by one'; bOne.disabled = n >= 100; }
      function tabulate(w) {
        var m = Math.ceil((w - x0 - 8) * 2), i, k;
        xs = []; for (i = 0; i <= m; i++) xs.push(FROM + (TO - FROM) * i / m);
        sums = [xs.map(Zeta.base)];
        for (k = 0; k < 100; k++) sums.push(xs.map(function (x, j) { return sums[k][j] + Zeta.wave(Zeta.Z[k], x); }));
      }
      function tell(settling) {
        var m = Zeta.miss(n).toFixed(2);
        if (!n) kit.say('No waves yet.', 'The smooth line follows the average climb and knows nothing of the steps. It is off by ' + m + ' on average.', settling);
        else kit.say('Off by ' + m + ' on average.', n < 10 ? 'Wave ' + n + ' comes from the zero at height ' + Zeta.Z[n - 1].toFixed(3) + '.' : n < 100 ? 'The flat treads and steep risers are starting to show, and only the zeros were used to make them.' : 'A hundred zeros, and the primes up to 60 stand out as steps. Each zero more sharpens them.', settling);
      }
      tell();
      kit.start(function (c, w, ht, P) {
        var x1 = w - 8, strip = 74, y0 = ht - strip - 44, y1 = 14, X = function (x) { return x0 + (x - FROM) / (TO - FROM) * (x1 - x0); }, Y = function (v) { return y0 - (v + 1) / 63 * (y0 - y1); }, i;
        [0, 20, 40, 60].forEach(function (v) { kit.seg(x0, Y(v), x1, Y(v), P.line, 1); kit.text(String(v), x0 - 7, Y(v), { align: 'right', base: 'middle', size: 13, color: P.fg2 }); });
        kit.seg(x0, y0, x1, y0, P.fg, 1);
        for (i = 2; i <= 60; i++) if (Zeta.prime(i)) kit.seg(X(i), y0, X(i), y0 + 5, P.fg, 1);
        [2, 7, 13, 19, 29, 37, 43, 53].forEach(function (p) { kit.text(String(p), X(p), y0 + 18, { align: 'center', size: 13, color: P.fg2 }); });
        kit.text('Ticks mark the primes', x1, y0 + 34, { align: 'right', size: 13, color: P.fg2 });
        c.beginPath(); c.moveTo(X(FROM), Y(0)); for (i = 1; i <= 60; i++) { c.lineTo(X(i < 2 ? FROM : i), Y(i > 1 ? truth[i - 2] : 0)); c.lineTo(X(i < 2 ? FROM : i), Y(truth[i - 1])); } c.lineTo(x1, Y(truth[59]));
        c.strokeStyle = P.fg; c.lineWidth = 1; c.stroke();
        var S = sums[n]; c.beginPath(); for (i = 0; i < xs.length; i++) c.lineTo(X(xs[i]), Y(S[i])); c.strokeStyle = P.accent; c.lineWidth = 2; c.stroke();
        kit.text('stairs of the primes', X(24), Y(45), { align: 'right' }); kit.seg(X(24) + 4, Y(45) - 5, X(37.1), Y(35.5), P.fg, 1);
        kit.text(n ? 'sum of ' + plural(n, 'wave', 'waves') : 'no waves', X(59), Y(12), { align: 'right', bold: true, color: P.accent });
        /* the wave just added */
        var mid = ht - strip / 2 + 8, amp = strip / 2 - 18;
        kit.seg(0, ht - strip, w, ht - strip, P.line, 1);
        kit.text(n ? 'Wave ' + n + ' on its own, stretched' : 'The next wave will appear here', 10, ht - strip + 17, { size: 14, color: P.fg2 });
        kit.seg(x0, mid, x1, mid, P.line, 1);
        if (n) {
          var g = Zeta.Z[n - 1], top = 2 * Math.sqrt(TO) / Math.sqrt(0.25 + g * g);
          var fine = g * (TO - FROM) / (x1 - x0) / 2, env = function (x) { return Math.sqrt(x / TO) * amp; };
          if (fine > FROM) { c.beginPath(); c.moveTo(X(FROM), mid - env(FROM)); for (i = 0; i <= 40; i++) { var q = FROM + (fine - FROM) * i / 40; c.lineTo(X(q), mid - env(q)); } for (i = 40; i >= 0; i--) { q = FROM + (fine - FROM) * i / 40; c.lineTo(X(q), mid + env(q)); } c.closePath(); c.globalAlpha = 0.35; c.fillStyle = P.accent; c.fill(); c.globalAlpha = 1; }
          c.beginPath(); for (i = 0; i < xs.length; i++) if (xs[i] >= fine) c.lineTo(X(xs[i]), mid - Zeta.wave(g, xs[i]) / top * amp);
          c.strokeStyle = P.accent; c.lineWidth = 1.25; c.stroke();
        }
      });
      return kit.handle();
    }
  };

  /* ================================================================ 5. Collatz */

  var Hail = {
    MAXDIGITS: 1000,
    log10: function (b) { var s = b.toString(), k = s.length; return Math.log10(+('0.' + s.slice(0, 17))) + k; },
    /* n is a BigInt of at least 1. Returns logs of every value on the way to 1. */
    path: function (n) {
      var one = BigInt(1), three = BigInt(3), v = n, peak = n, steps = 0, LN = Math.log10(2), logs = [Hail.log10(n)], big, l;
      while (v !== one) {
        if (v & one) v = three * v + one; else v >>= one;
        steps++; if (v > peak) peak = v;
        if (v < 9007199254740992) l = Math.log10(Number(v)); else { big = v.toString(16); l = (big.length - 13) * 4 * LN + Math.log10(parseInt(big.slice(0, 13), 16)); }
        logs.push(l);
      }
      return { steps: steps, peak: peak, logs: logs };
    }
  };

  XP.collatz = {
    title: 'Does every number fall to 1?',
    core: Hail,
    mount: function (el) {
      var cur = null, prev = null, shown = 0, bad = '';
      var kit = new Kit(el, {
        id: 'collatz',
        how: 'Type any whole number. If it is even, halve it. If it is odd, triple it and add one. Then do it again, and again.',
        label: 'Chart of the path a number takes under the rule, on a scale where each gridline is a fixed number of times higher.',
        height: function (w) { return Math.max(250, w * 0.62); },
        small: 'Real arithmetic, exact to the last digit however long the number, up to ' + group(Hail.MAXDIGITS) + ' digits. The height is drawn on a scale of powers of ten. Every start up to 2 to the power 71, about 2.4 billion trillion, has been checked by computer (Barina, 2025).',
        edge: 'Every number ever tried falls to 1, and nobody can prove that the next one will.'
      });
      var id = 'xp-' + (++uid);
      var inp = h('input', { type: 'text', id: id, inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false', value: '27' });
      var field = h('div', { 'class': 'xp-field' }, [h('label', { 'for': id, text: 'Your number' }), inp]);
      kit.on(inp, 'input', function () { read(true); });
      kit.on(inp, 'keydown', function (e) { if (e.key === 'Enter') read(false); });
      kit.add(field, kit.row([
        kit.button('Try the next number', function () { set(cur ? (cur.n + BigInt(1)).toString() : '27'); }, true),
        kit.button('Back to 27', function () { set('27'); }),
        kit.button('Random large number', function () { var s = String(1 + Math.floor(Math.random() * 9)); while (s.length < 40) s += Math.floor(Math.random() * 10); set(s); })]));
      function set(s) { inp.value = s; read(false); }
      function name(n) { var s = n.toString(); return s.length <= 15 ? group(s) : 'a ' + group(s.length) + '-digit number'; }
      function read(typing) {
        var s = inp.value.replace(/[\s,._\u2009\u202f\u00a0']/g, '');
        bad = !s ? 'Type a whole number to begin.' : /^-\d+$/.test(s) ? 'Negative numbers fall into loops of their own. Start with 1 or more.' : !/^\d+$/.test(s) ? 'That is not a whole number. Use digits only.'
          : /^0+$/.test(s) ? 'Zero stays at zero for ever. Start with 1 or more.' : s.length > Hail.MAXDIGITS ? 'That has ' + group(s.length) + ' digits. This page stops at ' + group(Hail.MAXDIGITS) + '.' : '';
        if (bad && s) inp.setAttribute('aria-invalid', 'true'); else inp.removeAttribute('aria-invalid');
        if (bad) { cur = null; kit.stop(); kit.say('', bad, typing); kit.paint(); return; }
        var n = BigInt(s); if (cur && cur.n === n && !typing) { play(); return; }
        if (cur) prev = cur;
        cur = Hail.path(n); cur.n = n;
        kit.canvas.setAttribute('aria-label', 'Path of ' + name(n) + ': ' + group(cur.steps) + ' steps to reach 1, highest point ' + name(cur.peak) + '.');
        kit.say(name(n).replace(/^a /, 'A ') + (cur.steps ? ' takes ' + plural(cur.steps, 'step', 'steps') + ' to reach 1.' : ' is already there.'),
          !cur.steps ? 'Carry on and it circles 1, 4, 2, 1 for ever.' : cur.peak === n ? 'It never climbs above where it started.' : 'On the way it climbs to ' + name(cur.peak) + '.', typing);
        play();
      }
      function play() {
        if (kit.calm() || cur.steps < 2) { shown = cur.steps; kit.stop(); kit.paint(); return; }
        shown = 0; var total = clamp(cur.steps * 22, 350, 2200), t = 0;
        kit.run(function (dt) { t += dt; shown = Math.min(cur.steps, cur.steps * t / total); kit.paint(); return shown < cur.steps; });
      }
      read(false); prev = null;
      kit.start(function (c, w, ht, P) {
        var x0 = 52, x1 = w - 14, y0 = ht - 42, y1 = 16;
        if (!cur) { kit.text('Waiting for a number', w / 2, ht / 2, { align: 'center', base: 'middle', size: 18, color: P.fg2 }); return; }
        var high = function (p) { return Math.max.apply(null, p.logs); }, near = prev && prev.steps > cur.steps * 0.05 && high(prev) > high(cur) * 0.1 ? prev : null;
        var many = Math.max(1, cur.steps, near ? Math.min(near.steps, cur.steps * 2.5) : 0), top = Math.max(1, high(cur), near ? Math.min(high(near), high(cur) * 2.2) : 0) * 1.06, X = function (i) { return x0 + i / many * (x1 - x0); }, Y = function (l) { return y0 - l / top * (y0 - y1); };
        var e, st = top <= 5.5 ? 1 : Math.pow(10, Math.floor(Math.log10(top / 2))) * 1; while (top / st > 5.5) st *= 2;
        var sup = function (k) { return '10' + String(k).split('').map(function (d) { return '\u2070\u00b9\u00b2\u00b3\u2074\u2075\u2076\u2077\u2078\u2079'[+d]; }).join(''); };
        for (e = 0; e <= top; e += st) { kit.seg(x0, Y(e), x1, Y(e), e ? P.line : P.fg, 1); kit.text(e < 5 ? group(Math.pow(10, e)) : sup(e), x0 - 7, Y(e), { align: 'right', base: 'middle', size: e < 5 ? 13 : 15, color: P.fg2 }); }
        kit.text('start', x0, y0 + 17, { size: 13, color: P.fg2 });
        kit.text(plural(cur.steps, 'step', 'steps'), Math.max(X(cur.steps), x0 + 90), y0 + 17, { align: 'right', size: 13, color: P.fg2 });
        c.save(); c.beginPath(); c.rect(x0, y1, x1 - x0, y0 - y1); c.clip();
        if (near) { polyline(c, near.logs.map(function (l, i) { return [X(i), Y(l)]; })); c.strokeStyle = P.blue; c.lineWidth = 1; c.stroke(); }
        c.restore();
        var k = Math.floor(shown), f = shown - k, pts = cur.logs.slice(0, k + 1).map(function (l, i) { return [X(i), Y(l)]; });
        if (f > 0 && k < cur.steps) pts.push([X(shown), Y(cur.logs[k] + (cur.logs[k + 1] - cur.logs[k]) * f)]);
        polyline(c, pts); c.strokeStyle = P.fg; c.lineWidth = cur.steps > 400 ? 1.25 : 2; c.stroke();
        var last = pts[pts.length - 1]; c.beginPath(); c.arc(last[0], last[1], 5, 0, 7); c.fillStyle = P.accent; c.fill();
        if (near) kit.text('Thin line: ' + (near.n.toString().length < 13 ? group(near.n) : 'the number before'), x1, ht - 8, { align: 'right', size: 13, color: P.fg2 });
        if (shown >= cur.steps && cur.steps) {
          var pi = cur.logs.indexOf(Math.max.apply(null, cur.logs)), pt = cur.peak.toString().length <= 15 ? group(cur.peak) : group(cur.peak.toString().length) + ' digits', half = kit.measure(pt, 15, true) / 2;
          kit.text(pt, clamp(X(pi), x0 + half + 4, x1 - half), Math.max(14, Y(cur.logs[pi]) - 6), { align: 'center', bold: true });
        }
      });
      return kit.handle();
    }
  };

  /* ============================================== 6. The fate of the universe */

  var Cosmos = (function () {
    var OM = 0.31, OD = 0.69, H0 = 67.7, HT = 977.792 / H0;     /* HT: 1/H0 in billions of years */
    function E(la, w) { return Math.sqrt(OM * Math.exp(-3 * la) + OD * Math.exp(-3 * (1 + w) * la)); }   /* H / H0 at ln a */
    /* Simpson's rule for dt = d(ln a) / H, from ln a = p to q, in billions of years */
    function time(p, q, w, n) { var s = 0, d = (q - p) / n; for (var i = 0; i < n; i++) { var x = p + i * d; s += (1 / E(x, w) + 4 / E(x + d / 2, w) + 1 / E(x + d, w)) * d / 6; } return s * HT; }
    var LOW = Math.log(1e-4);
    function early(la) { return 2 / 3 * Math.exp(1.5 * la) / Math.sqrt(OM) * HT; }     /* matter only, before ln a = LOW */
    function history(w, until) {
      var pts = [], t = early(LOW), la = LOW, d = -LOW / 460, now = 0;
      pts.push([t, la]);
      while (t < until && la < 12) { t += time(la, la + d, w, 1); la += d; if (Math.abs(la) < d / 2) la = 0; pts.push([t, la]); if (la === 0) now = t; }
      if (!now) now = early(LOW) + time(LOW, 0, w, 460);
      return { pts: pts, now: now };
    }
    function age(w) { return early(LOW) + time(LOW, 0, w, 460); }
    function rip(w) {            /* years from today until the size is infinite, billions; Infinity if never */
      if (w >= -1) return Infinity;
      var k = -1.5 * (1 + w), end = 40 / k, n = Math.ceil(Math.max(2000, end * 20));
      return time(0, end, w, n) + HT * Math.exp(-k * end) / (k * Math.sqrt(OD));
    }
    function ripEstimate(w) { return 2 / 3 / Math.abs(1 + w) / Math.sqrt(OD) * HT; }  /* Caldwell, Kamionkowski & Weinberg 2003 */

    /* Dark energy as a field rolling down a straight slope through zero (the "linear potential").
       Time in 1/H0, densities in units of today's critical density. */
    function roll(V0, c, stopAtNow) {
      var a = 1e-3, t = 2 / 3 * Math.pow(a, 1.5) / Math.sqrt(OM), f = 0, g = 0, b, pts = [], turn = 0, zero = 0, now = 0, worst = 0;
      b = a * Math.sqrt(OM / a / a / a + V0);
      function der(s) { var V = V0 - c * s[2], hh = s[1] / s[0]; return [s[1], -0.5 * s[0] * (OM / (s[0] * s[0] * s[0]) + 2 * s[3] * s[3] - 2 * V), s[3], -3 * hh * s[3] + c]; }
      for (var i = 0; i < 60000; i++) {
        var H = b / a, rate = Math.max(Math.abs(H), Math.sqrt(OM / a / a / a), Math.abs(g), 0.4), d = 0.01 / rate, s = [a, b, f, g];
        var k1 = der(s), k2 = der(s.map(function (v, j) { return v + d / 2 * k1[j]; })), k3 = der(s.map(function (v, j) { return v + d / 2 * k2[j]; })), k4 = der(s.map(function (v, j) { return v + d * k3[j]; }));
        var z = s.map(function (v, j) { return v + d / 6 * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]); });
        if (!now && z[0] >= 1) {
          var u = (1 - a) / (z[0] - a); now = t + u * d;
          if (stopAtNow) { var gg = g + u * (z[3] - g), ff = f + u * (z[2] - f); return { rho: gg * gg / 2 + V0 - c * ff, w: (gg * gg / 2 - V0 + c * ff) / (gg * gg / 2 + V0 - c * ff) }; }
        }
        a = z[0]; b = z[1]; f = z[2]; g = z[3]; t += d;
        var rho = OM / a / a / a + g * g / 2 + V0 - c * f; worst = Math.max(worst, Math.abs(b * b / a / a - rho) / (OM / a / a / a + g * g / 2 + Math.abs(V0 - c * f)));
        if (!zero && V0 - c * f < 0) zero = t;
        if (!turn && b < 0) turn = t;
        if (i % 4 === 0) pts.push([t * HT, Math.log(a)]);
        if (turn && a < 0.03) { t += a / (3 * Math.abs(b)); pts.push([t * HT, Math.log(1e-4)]); return { pts: pts, now: now * HT, turn: turn * HT, zero: zero * HT, end: t * HT, worst: worst }; }
        if (t * HT > 400) break;
      }
      return { pts: pts, now: now * HT, turn: turn * HT, zero: zero * HT, end: Infinity, worst: worst };
    }
    var memo = {};
    function fade(c) {           /* choose the starting height so that dark energy is 69% of the total today */
      if (memo[c]) return memo[c];
      var lo = OD * 0.5, hi = OD + 3 * c + 1, i, m, r;
      for (i = 0; i < 26; i++) { m = (lo + hi) / 2; r = roll(m, c, true); if (r.rho < OD) lo = m; else hi = m; }
      var out = roll((lo + hi) / 2, c, false); out.w = r.w; out.rho = r.rho;
      return (memo[c] = out);
    }
    return { OM: OM, OD: OD, HT: HT, E: E, history: history, age: age, rip: rip, ripEstimate: ripEstimate, fade: fade };
  })();

  XP['fate-of-the-universe'] = {
    title: 'Choose how it ends',
    core: Cosmos,
    mount: function (el) {
      var w0 = -1, fades = false, slope = 5, data, SPAN = 100, probe = -1;
      var kit = new Kit(el, {
        id: 'fate-of-the-universe',
        how: 'Set how dark energy behaves as space grows. The line shows the size of the universe from the big bang into the far future.',
        label: 'Chart of the size of the universe against time, from the big bang to 100 billion years.',
        height: function (w) { return Math.max(280, w * 0.74); },
        small: 'A calculation, not a forecast. It steps Friedmann\u2019s equation through time for a flat universe with 31% matter, 69% dark energy and an expansion rate today of 67.7 km/s per megaparsec, and leaves out light and radiation. The fading kind is a textbook model in which dark energy rolls down a steady slope and through zero.',
        edge: 'The ending hangs on one number, w, that nobody has pinned down: measurements sit close to \u22121, right on the border between a freeze and a rip.'
      });
      var nm = 'xp-' + (++uid);
      function radio(text, on, fn) { var i = h('input', { type: 'radio', name: nm }); i.checked = on; kit.on(i, 'change', function () { if (i.checked) fn(); }); return h('label', { 'class': 'xp-radio' }, [i, h('span', { text: text })]); }
      var set = h('fieldset', {}, [h('legend', { 'class': 'xp-ends', text: 'Kind of dark energy' }),
        radio('One fixed number, w', true, function () { fades = false; update(); }), radio('Fades, then turns negative', false, function () { fades = true; update(); })]);
      var sW = kit.slider({ label: 'Dark energy\u2019s number, w', min: -1.6, max: -0.4, step: 0.01, value: -1, ends: ['grows stronger', 'thins out'], format: function (v) { return minus(v.toFixed(2)); }, input: function (v) { w0 = v; update(true); } });
      var sF = kit.slider({ label: 'How steeply it fades', min: 1, max: 10, step: 1, value: slope, ends: ['gently', 'steeply'], format: function (v) { return v + ' of 10'; }, input: function (v) { slope = v; update(true); } });
      kit.add(set, sW.box, sF.box);

      function gyr(v) { return v >= 100 ? group(round2sig(v)) : v >= 10 ? String(Math.round(v)) : v.toFixed(1); }
      function sizeAt(t) { for (var i = 1, p = data.pts; i < p.length; i++) if (p[i][0] >= t) { var u = (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); return Math.exp(p[i - 1][1] + u * (p[i][1] - p[i - 1][1])); } return NaN; }
      function times(v) { return v < 0.095 ? v.toFixed(2) : v < 9.95 ? v.toFixed(1) : group(round2sig(v)); }
      function update(settling) {
        sW.box.hidden = fades; sF.box.hidden = !fades;
        if (fades) {
          data = Cosmos.fade(0.5 + slope * 0.07); data.end0 = data.end;
          kit.say('Recollapse.', 'Growth stops ' + gyr(data.turn - data.now) + ' billion years from now, and everything falls back together ' + gyr(data.end - data.now) + ' billion years from now.', settling);
        } else {
          data = Cosmos.history(w0, SPAN + 5);
          var r = Cosmos.rip(w0); data.end0 = data.now + r;
          if (r < Infinity) kit.say('Big rip, ' + gyr(r) + ' billion years from now.', 'Dark energy grows until it pulls apart galaxies, then planets, then atoms.' + (r > SPAN - data.now ? ' It falls beyond the right edge of this chart.' : ''), settling);
          else kit.say('Big freeze.', 'No last day. Other galaxies drift out of reach, the stars burn out, and it only gets colder. In 80 billion years distances are ' + times(sizeAt(data.now + 80)) + ' times today\u2019s.', settling);
        }
        kit.canvas.setAttribute('aria-label', 'Size of the universe against time. ' + kit.result.textContent);
        kit.paint();
      }
      function probeAt(e) { var p = at(kit, e), t = (p[0] - 48) / (kit.w - 12 - 48) * SPAN; probe = t > 0.3 && t < SPAN && t < data.end0 ? t : -1; kit.paint(); }
      kit.on(kit.canvas, 'pointermove', probeAt); kit.on(kit.canvas, 'pointerdown', probeAt); kit.on(kit.canvas, 'pointerleave', function () { probe = -1; kit.paint(); });
      update();
      kit.start(function (c, w, ht, P) {
        var x0 = 48, x1 = w - 12, y0 = ht - 44, y1 = 32, lo = Math.log(0.05), hi = Math.log(1500), X = function (t) { return x0 + t / SPAN * (x1 - x0); }, Y = function (l) { return y0 - (l - lo) / (hi - lo) * (y0 - y1); };
        [[0.1, '0.1'], [1, '1'], [10, '10'], [100, '100'], [1000, '1,000']].forEach(function (g) { kit.seg(x0, Y(Math.log(g[0])), x1, Y(Math.log(g[0])), P.line, 1); kit.text(g[1], x0 - 7, Y(Math.log(g[0])), { align: 'right', base: 'middle', size: 13, color: P.fg2 }); });
        kit.seg(x0, y0, x1, y0, P.fg, 1);
        [0, 25, 50, 75, 100].forEach(function (t) { kit.seg(X(t), y0, X(t), y0 + 4, P.fg, 1); kit.text(String(t), X(t), y0 + 17, { align: t === 100 ? 'right' : 'center', size: 13, color: P.fg2 }); });
        kit.text('Billion years since the big bang', x1, ht - 8, { align: 'right', size: 13, color: P.fg2 });
        if (probe < 0) kit.text('Size, compared with today', 8, 18, { size: 13, color: P.fg2 });
        /* the past, then the future */
        var past = [], next = [];
        data.pts.forEach(function (p) { if (p[0] <= data.now + 1e-9) past.push(p); if (p[0] >= data.now - 1e-9) next.push(p); });
        c.save(); c.beginPath(); c.rect(x0, y1 - 6, x1 - x0 + 1, y0 - y1 + 6); c.clip();
        var line = function (a) { c.beginPath(); a.forEach(function (p) { c.lineTo(X(p[0]), Y(p[1])); }); };
        if (!fades && data.end0 < SPAN) kit.seg(X(data.end0), y1 - 6, X(data.end0), y0, P.accent, 1, [4, 4]);
        line(next); c.strokeStyle = P.accent; c.lineWidth = 3; c.stroke();
        line(past.concat(next.slice(0, 1))); c.strokeStyle = P.fg; c.lineWidth = 3; c.stroke();
        c.restore();
        c.beginPath(); c.arc(X(data.now), Y(0), 5.5, 0, 7); c.fillStyle = P.fg; c.fill(); c.strokeStyle = P.bg; c.lineWidth = 2; c.stroke();
        kit.text('today', X(data.now) + 9, Y(0) + 19);
        var end = X(data.end0), name = fades ? 'recollapse' : data.end0 < Infinity ? 'big rip' : 'big freeze';
        if (fades && data.end0 <= SPAN) { c.beginPath(); c.arc(end, y0, 5.5, 0, 7); c.fillStyle = P.accent; c.fill(); kit.text(name, clamp(end, x0 + 90, x1 - 4) + (end < x1 - 95 ? 10 : 0), y0 - 12, { align: end < x1 - 95 ? 'left' : 'right', bold: true, color: P.accent }); }
        else if (!fades && data.end0 < SPAN) kit.text(name, end + (end < x1 - 70 ? 8 : -8), y0 - 12, { align: end < x1 - 70 ? 'left' : 'right', bold: true, color: P.accent });
        else {
          /* tucked under the lowest stretch of curve that the words span */
          var word = name + (data.end0 < Infinity ? ' to come' : ''), from = SPAN - (kit.measure(word, 15, true) + 14) / (x1 - x0) * SPAN;
          kit.text(word, x1 - 6, Math.min(Y(Math.log(sizeAt(from))) + 24, y0 - 10), { align: 'right', bold: true, color: P.accent });
        }
        if (probe >= 0) {
          var a = sizeAt(probe);
          if (a === a) {
            kit.seg(X(probe), y1 - 4, X(probe), y0, P.fg, 1);
            if (Math.log(a) < hi) { c.beginPath(); c.arc(X(probe), Y(Math.log(a)), 5, 0, 7); c.fillStyle = P.bg; c.fill(); c.strokeStyle = P.fg; c.lineWidth = 2; c.stroke(); }
            var s = Math.round(probe) + ' billion years: ' + (a > 1e5 ? 'over 100,000' : times(a)) + ' times today'; var tw = kit.measure(s, 15, true) / 2;
            kit.text(s, clamp(X(probe), tw + 6, w - tw - 6), 18, { align: 'center', bold: true });
          }
        }
      });
      return kit.handle();
    }
  };

  /* ============================================================ 7. Measurement */

  var Slits = (function () {
    /* Far-field pattern of two slits, spacing five times their width. u = 1 is the first zero of one slit's pattern. */
    var RATIO = 5, EDGE = 1.15;
    function one(u) { var a = Math.PI * u; return u === 0 ? 1 : Math.pow(Math.sin(a) / a, 2); }
    function open(u) { return 2 * one(u) * Math.pow(Math.cos(Math.PI * RATIO * u), 2); }    /* |A1 + A2|^2, scaled */
    function watched(u) { return one(u); }                                                  /* |A1|^2 + |A2|^2, same scale */
    function table(f) { var n = 4000, c = [0], d = 2 * EDGE / n; for (var i = 0; i < n; i++) { var u = -EDGE + (i + 0.5) * d; c.push(c[i] + f(u) * d); } var T = c[n]; return { total: T, cdf: c.map(function (v) { return v / T; }), n: n }; }
    var A = table(open), B = table(watched);
    function draw(tab, r) { var lo = 0, hi = tab.n; while (hi - lo > 1) { var m = (lo + hi) >> 1; if (tab.cdf[m] <= r) lo = m; else hi = m; } return -EDGE + 2 * EDGE * (lo + (r - tab.cdf[lo]) / (tab.cdf[lo + 1] - tab.cdf[lo] || 1)) / tab.n; }
    return {
      RATIO: RATIO, EDGE: EDGE, open: open, watched: watched,
      land: function (isWatched, r) { return draw(isWatched ? B : A, r); },
      density: function (isWatched, u) { return isWatched ? watched(u) / B.total : open(u) / A.total; },
      /* 1 for full stripes, 0 for none, worked out from the dots alone */
      stripes: function (sum, n) { return n ? 2 * sum / n : 0; }
    };
  })();

  XP.measurement = {
    title: 'Watch the slits',
    core: Slits,
    mount: function (el) {
      var CAP = 4000, BINS = 92, watching = false, firing = false, owed = 0, flash = 0, side = 0;
      var U, V, K, total, n, hist, wave, slit, since = 0;
      function wipe() { U = new Float32Array(2 * CAP); V = new Float32Array(2 * CAP); K = new Uint8Array(2 * CAP); total = 0; n = [0, 0]; hist = [new Int32Array(BINS), new Int32Array(BINS)]; wave = [0, 0]; slit = [0, 0]; }
      wipe();
      var kit = new Kit(el, {
        id: 'measurement',
        how: 'Fire particles, one at a time, at a wall with two slits. Each lands as a single dot. Once the stripes are clear, start watching the slits.',
        label: 'A screen that collects dots behind two slits, with a count of where they landed.',
        height: function () { return 356; },
        small: 'A simulation. Each dot is drawn at random from the textbook two-slit formula, for slits five times as far apart as they are wide and a perfect detector. The thin curves are the formula itself. How high up the screen a dot lands means nothing. Real electrons do this too: Akira Tonomura\u2019s team filmed it in 1989.',
        edge: 'The formula predicts both patterns perfectly, and does not say what the watching does.'
      });
      var bFire = kit.button('Fire', function () {
        if (firing) { halt(); return; }
        if (full()) { wipe(); }
        if (kit.calm()) { for (var i = 0; i < 500 && !full(); i++) hit(); tell(); buttons(); kit.paint(); return; }
        firing = true; owed = 1; buttons(); tell();
        kit.run(function (dt) {
          var k = n[+watching]; owed += dt / 1000 * Math.min(4 + k * 0.7, 420);
          while (owed >= 1 && !full()) { owed--; hit(); }
          flash = Math.max(0, flash - dt / 160); since += dt; kit.paint();
          if (since > 300) { since = 0; tell(true); if (bClear.disabled) buttons(); }
          if (full()) { firing = false; flash = 0; buttons(); tell(); kit.paint(); return false; }
          return true;
        });
      }, true);
      var bOne = kit.button('Fire one', function () { if (!full()) { hit(); flash = 0; tell(); buttons(); kit.paint(); } });
      var bWatch = kit.sw('Watch which slit each one takes', function (on) { watching = on; tell(); buttons(); kit.paint(); });
      var bClear = kit.button('Clear the screen', function () { kit.stop(); firing = false; wipe(); buttons(); tell(); kit.paint(); });
      kit.add(bWatch, kit.row([bFire, bOne, bClear]));

      function full() { return n[+watching] >= CAP; }
      function halt() { kit.stop(); firing = false; flash = 0; buttons(); tell(); kit.paint(); }
      function buttons() { bFire.textContent = firing ? 'Pause' : kit.calm() ? 'Fire 500' : 'Fire'; bOne.disabled = firing || full(); bClear.disabled = !total; }
      function hit() {
        var k = +watching, u = Slits.land(watching, Math.random());
        if (watching) { side = Math.random() < 0.5 ? 0 : 1; slit[side]++; }
        flash = 1; U[total] = u; V[total] = Math.random(); K[total] = k; total++; n[k]++;
        hist[k][clamp(Math.floor((u + Slits.EDGE) / (2 * Slits.EDGE) * BINS), 0, BINS - 1)]++; wave[k] += Math.cos(2 * Math.PI * Slits.RATIO * u);
      }
      function tell(settling) {
        var k = +watching, m = n[k], s = Math.round(100 * clamp(Slits.stripes(wave[k], m), 0, 1));
        if (!m) kit.say(watching ? 'Watching.' : total ? 'Not watching.' : 'Nothing has landed yet.', watching ? (firing ? 'New dots land in the accent colour.' : 'Now fire some more.') : firing ? 'One at a time.' : total ? 'Fire some more.' : 'Fire one, or fire many.', settling);
        else if (m < 40) kit.say(plural(m, watching ? 'watched dot' : 'dot', watching ? 'watched dots' : 'dots') + '.', 'Too few to tell anything from chance.', settling);
        else if (!watching) kit.say(group(m) + ' dots, stripes at ' + s + '% of full strength.', m < 150 ? 'Something is taking shape.' : m >= CAP ? 'The screen is full. Each dot landed alone, yet together they make stripes, as if each had gone through both slits.' : 'Each particle came alone, yet the dots keep out of the gaps between the stripes.', settling);
        else kit.say(group(m) + ' watched dots, stripes at ' + s + '%.', 'Each one took the left slit or the right slit' + (m >= 150 ? ', and the stripes are gone. Nothing else changed.' : '. No stripes so far.'), settling);
      }
      buttons(); tell();
      kit.start(function (c, w, ht, P) {
        var top = 52, sy = 222, x0 = 8, x1 = w - 8, X = function (u) { return x0 + (u + Slits.EDGE) / (2 * Slits.EDGE) * (x1 - x0); }, m = w / 2, wall = 30, g = 11, half = 4, i, k;
        /* the wall and its slits */
        [[x0, m - g - half], [m - g + half, m + g - half], [m + g + half, x1]].forEach(function (s) { kit.seg(s[0], wall, s[1], wall, P.fg, 4); });
        if (watching) {
          kit.text('left ' + group(slit[0]), m - g - 16, 19, { align: 'right', bold: true, color: P.accent }); kit.text('right ' + group(slit[1]), m + g + 16, 19, { bold: true, color: P.accent });
          if (flash > 0) { c.beginPath(); c.arc(m + (side ? g : -g), wall, 5, 0, 7); c.fillStyle = P.accent; c.globalAlpha = flash; c.fill(); c.globalAlpha = 1; }
        } else kit.text('two slits, nobody watching', m, 19, { align: 'center', color: P.fg2 });
        /* the screen */
        kit.seg(x0, top - 4, x1, top - 4, P.line, 1); kit.seg(x0, sy + 4, x1, sy + 4, P.line, 1);
        var z = total < 400 ? 3 : 2;
        for (k = 0; k < 2; k++) { c.fillStyle = k ? P.accent : P.fg; c.globalAlpha = total < 400 ? 1 : 0.6; for (i = 0; i < total; i++) if (K[i] === k) c.fillRect(X(U[i]) - z / 2, top + V[i] * (sy - top) - z / 2, z, z); }
        c.globalAlpha = 1;
        if (firing && total) { i = total - 1; c.beginPath(); c.arc(X(U[i]), top + V[i] * (sy - top), 4, 0, 7); c.fillStyle = K[i] ? P.accent : P.fg; c.fill(); }
        if (!total) kit.text('The screen', m, (top + sy) / 2, { align: 'center', base: 'middle', size: 18, color: P.fg2 });
        /* the count */
        var by = ht - 12, ty = sy + 38, bw = 2 * Slits.EDGE / BINS, peak = 4;
        for (k = 0; k < 2; k++) { peak = Math.max(peak, n[k] * bw * Slits.density(!!k, 0) * 1.05); for (i = 0; i < BINS; i++) peak = Math.max(peak, hist[k][i]); }
        var Y = function (v) { return by - v / peak * (by - ty); }, dx = (x1 - x0) / BINS;
        kit.seg(x0, by, x1, by, P.fg, 1);
        if (n[0]) { c.fillStyle = P.fg; c.globalAlpha = 0.28; for (i = 0; i < BINS; i++) c.fillRect(x0 + i * dx, Y(hist[0][i]), Math.max(1, dx - 1), by - Y(hist[0][i])); c.globalAlpha = 1; }
        if (n[1]) { c.fillStyle = P.accent; c.globalAlpha = 0.28; for (i = 0; i < BINS; i++) c.fillRect(x0 + i * dx, Y(hist[1][i]), Math.max(1, dx - 1), by - Y(hist[1][i])); c.globalAlpha = 1; }
        for (k = 0; k < 2; k++) if (n[k] >= 40) { c.beginPath(); for (i = 0; i <= 460; i++) { var u = -Slits.EDGE + 2 * Slits.EDGE * i / 460; c.lineTo(X(u), Y(n[k] * bw * Slits.density(!!k, u))); } c.strokeStyle = k ? P.accent : P.fg; c.lineWidth = 1.25; c.stroke(); }
        kit.text(n[0] ? 'not watched ' + group(n[0]) : 'Where they landed', x0, sy + 24, { size: 15, color: n[0] ? P.fg : P.fg2 });
        if (n[1]) kit.text('watched ' + group(n[1]), x1, sy + 24, { size: 15, align: 'right', color: P.accent });
      });
      return kit.handle();
    }
  };
})();
