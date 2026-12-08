/*!
 * Astra Hero Animation
 * Binary landscape + autonomous pentest agent: DISCOVER → EXPLOIT → VALIDATE → FIX
 * Dependency-free, Canvas 2D. See docs/astra-hero-animation.md for the spec.
 */
(function (root) {
  'use strict';

  /* ------------------------------------------------------------------ *
   * Defaults (section 6 of the spec)
   * ------------------------------------------------------------------ */
  var DEFAULTS = {
    speed: 1.25,
    glow: 1,
    timeline: {
      intro: 0.6, scan: 2.8, discoverHold: 0.75,
      toExploit: 1.3, attack: 2.4, exploitHold: 0.85,
      toValidate: 1.3, verify: 3.4, validateHold: 0.6,
      findingStagger: 0.45, findingTravel: 1.4, fixHold: 1.9,
      reset: 1.4
    },
    colors: {
      char: '#c3c7d4', discover: '#3b7bff', exploit: '#ff6a1f', validate: '#f2c12e',
      hot: '#ff7a1a', fix: '#2fd35c', text: '#ffffff'
    },
    // Chip fills follow the design file (top → bottom of the vertical gradient)
    chipFills: {
      discover: ['#0048ff', '#0d52ff'], exploit: ['#b84000', '#632300'],
      validate: ['#c49106', '#5b4302'], fix: ['#009a00', '#012c01']
    },
    chipInner: { discover: '#d2eaff', exploit: '#e9b99f', validate: '#fbe198', fix: '#8cff8c' },
    fonts: { ui: 'Switzer, Inter, sans-serif', mono: '"JetBrains Mono", monospace' },
    // Chip metrics in the 1200px reference space (desktop renders at 32px tall)
    chip: { height: 22, radius: 2.75, fontSize: 9.6, letterSpacing: 0.3, padX: 11, marker: 5.5, markerGap: 4.1 },
    landscape: {
      charSize: 7.4, cell: 6.3, rows: 22, alpha: 0.62, flicker: 0.0035, breathe: 1, avoidDim: 0.18,
      // Curves fitted to the reference landscape artwork (1200 × 340 reference space)
      center: [[0, 83], [0.04, 66.5], [0.08, 58], [0.12, 51], [0.16, 49], [0.2, 46], [0.24, 48.5], [0.28, 54], [0.32, 74], [0.36, 100], [0.4, 125], [0.44, 148], [0.48, 167.5], [0.52, 190], [0.56, 213], [0.6, 233.5], [0.64, 230], [0.72, 227], [0.8, 227], [0.88, 219], [0.96, 212], [1, 210]],
      width: [[0, 83], [0.12, 75], [0.2, 68], [0.28, 62], [0.36, 58], [0.48, 56], [0.56, 60], [0.6, 63], [0.68, 72], [0.8, 100], [0.96, 128], [1, 130]],
      twist: [[0, 0], [0.04, 0.18], [0.08, 0.23], [0.12, 0.27], [0.2, 0.35], [0.24, 0.39], [0.28, 0.445], [0.32, 0.57], [0.36, 0.656], [0.4, 0.82], [0.44, 0.9], [0.48, 1], [0.52, 1.15], [0.56, 1.275], [0.6, 1.36], [0.625, 1.5], [0.68, 1.82], [0.72, 1.89], [0.8, 1.95], [0.96, 2], [1, 2]],
      skew: 0, tilt: 0, seed: 7,
      // Optional occupancy mask (the reference artwork's alpha). Glyphs sit on a regular screen grid
      // (colPitch × rowPitch, in a 1500px-wide reference) wherever the mask is set.
      mask: null, glyphs: null, colPitch: 6.6, rowPitch: 7, maskThreshold: 52, flipFrom: 0.63
    },
    anchors: {
      scanFrom: 0, scanTo: 0.25,
      discover: { u: 0.118, v: 0.5, dx: 14, dy: 0 },
      exploit: { u: 0.30, v: -1.3, dx: 0, dy: -6 },
      // EXPLOIT targets: a tidy brick lattice (rows × cols) laid along the band's own direction between
      // u0 and u1, each square snapped onto a real digit at layout. Row-major order, top row first.
      lattice: { u0: 0.385, u1: 0.5, rows: 3, cols: 4, spread: 0.7 },
      targets: [
        { u: 0.38, v: -0.5, r: 0 }, { u: 0.40, v: -0.5, r: 0 }, { u: 0.42, v: -0.5, r: 0 }, { u: 0.44, v: -0.5, r: 0 },
        { u: 0.39, v: 0, r: 1 }, { u: 0.41, v: 0, r: 1 }, { u: 0.43, v: 0, r: 1 }, { u: 0.45, v: 0, r: 1 },
        { u: 0.40, v: 0.5, r: 2 }, { u: 0.42, v: 0.5, r: 2 }, { u: 0.44, v: 0.5, r: 2 }, { u: 0.46, v: 0.5, r: 2 }
      ],
      focus: 7,                 // right end of the middle row grows into the validation box
      box: { u: 0.632, v: 0, dx: 0, dy: 6, w: 190, h: 184 },
      fixTargets: [{ u: 0.765, v: 0.5 }, { u: 0.845, v: -0.45 }, { u: 0.9, v: 0.2 }],
      fixChip: { dx: 34, dy: -16 }
    },
    findings: [
      { label: 'SQLi · /auth/login', short: 'SQLi', ok: true },
      { label: 'IDOR · /api/users', short: 'IDOR', ok: true },
      { label: 'XSS · /search', short: 'XSS', ok: false },
      { label: 'SSRF · /webhooks', short: 'SSRF', ok: true }
    ],
    labels: { discover: 'DISCOVER', exploit: 'EXPLOIT', validate: 'VALIDATE', fix: 'FIX' },
    assets: { check: null },
    reducedMotionTime: null
  };

  /* ------------------------------------------------------------------ *
   * Small helpers
   * ------------------------------------------------------------------ */
  var PI = Math.PI;
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function prog(t, a, b) { return b <= a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a), 0, 1); }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
  function easeInOut(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function easeOut(x) { return 1 - Math.pow(1 - x, 3); }
  function easeOutBack(x) { var c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); }
  function easeInv(f, y) { var lo = 0, hi = 1; for (var i = 0; i < 30; i++) { var m = (lo + hi) / 2; if (f(m) < y) lo = m; else hi = m; } return (lo + hi) / 2; }
  function isObj(o) { return o && typeof o === 'object' && !Array.isArray(o); }
  function merge(dst, src) {
    var out = Array.isArray(dst) ? dst.slice() : {};
    var k;
    if (!Array.isArray(dst)) for (k in dst) out[k] = isObj(dst[k]) ? merge(dst[k], {}) : dst[k];
    if (src) for (k in src) out[k] = isObj(src[k]) && isObj(dst[k]) ? merge(dst[k], src[k]) : src[k];
    return out;
  }
  function hex(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function rgba(c, a) { return 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + clamp(a, 0, 1).toFixed(3) + ')'; }
  function rng(seed) {
    var s = seed >>> 0;
    return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  // Monotone cubic interpolation over [[x, y], ...] (Fritsch–Carlson)
  function curve(pts) {
    var n = pts.length, xs = [], ys = [], d = [], m = [], i;
    for (i = 0; i < n; i++) { xs.push(pts[i][0]); ys.push(pts[i][1]); }
    for (i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
      var a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { var t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
    }
    return function (x) {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      var k = 0; while (x > xs[k + 1]) k++;
      var h = xs[k + 1] - xs[k], t = (x - xs[k]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * m[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h * m[k + 1];
    };
  }
  function rrect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }
  function quad(a, c, b, t) { var u = 1 - t; return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y }; }

  // Tint channels drawn in the additive pass
  var CH = ['discover', 'exploit', 'validate', 'hot', 'fix', 'flash'];
  var C_DISC = 0, C_EXP = 1, C_VAL = 2, C_HOT = 3, C_FIX = 4, C_FLASH = 5;
  var STAGES = ['discover', 'exploit', 'validate', 'fix'];

  /* ------------------------------------------------------------------ *
   * Timeline
   * ------------------------------------------------------------------ */
  function buildTimeline(cfg) {
    var T = cfg.timeline, A = cfg.anchors, tl = {};
    tl.scanStart = T.intro;
    tl.scanEnd = tl.scanStart + T.scan;
    var rel = clamp((A.discover.u - A.scanFrom) / (A.scanTo - A.scanFrom), 0, 1);
    tl.discoverAt = tl.scanStart + T.scan * easeInv(easeInOut, rel);
    tl.exploitMove0 = tl.scanEnd + T.discoverHold;
    tl.exploitMove1 = tl.exploitMove0 + T.toExploit;
    tl.attackStart = tl.exploitMove1 + 0.15;
    tl.lineStagger = 0.15; tl.lineTravel = 0.34;
    tl.attackEnd = tl.exploitMove1 + T.attack;
    tl.validateMove0 = tl.attackEnd + T.exploitHold;
    tl.validateMove1 = tl.validateMove0 + T.toValidate;
    tl.zoneFill0 = tl.validateMove1 - 0.2;
    tl.zoneFill1 = tl.zoneFill0 + 2.4;
    tl.rows0 = tl.validateMove1 + 0.25;
    tl.rowStagger = 0.6; tl.rowSpin = 0.55;
    tl.verifyEnd = tl.validateMove1 + T.verify;
    tl.fixStart = tl.verifyEnd + T.validateHold;
    var nValid = cfg.findings.filter(function (f) { return f.ok; }).length || 1;
    tl.lastArrive = tl.fixStart + (nValid - 1) * T.findingStagger + T.findingTravel;
    tl.chipFollow0 = tl.fixStart + 0.3;
    tl.chipFollow1 = tl.lastArrive;
    tl.secured = tl.lastArrive + 0.35;
    tl.fixHoldEnd = tl.secured + T.fixHold;
    tl.total = tl.fixHoldEnd + T.reset;
    tl.stageStarts = [0, tl.exploitMove0 + T.toExploit / 2, tl.validateMove0 + T.toValidate / 2, tl.fixStart];
    // Representative still frames (reduced motion, tab clicks)
    tl.stills = [tl.scanEnd + 0.2, tl.attackEnd + 0.4, tl.verifyEnd, tl.secured + 1];
    return tl;
  }

  /* ------------------------------------------------------------------ *
   * Mount
   * ------------------------------------------------------------------ */
  function mount(opts) {
    var canvas = opts.canvas, host = opts.host || canvas.parentNode, area = opts.area || host;
    var avoid = (opts.avoid || []).filter(Boolean);
    var onStage = opts.onStage || null;
    var cfg = merge(DEFAULTS, opts.config || {});
    var ctx = canvas.getContext('2d');
    var reduced = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

    var tl = buildTimeline(cfg);
    var t = 0, playing = !reduced && opts.autoplay !== false, visible = true, destroyed = false;
    var raf = 0, last = 0, wall = 0, lastStage = -1;

    // layout state
    var W = 0, H = 0, dpr = 1, box = { x: 0, y: 0, w: 1, h: 1 }, sx = 1, sy = 1, so = 1, gs = 1, cs = 1;
    var fC, fW, fT, colors = {}, atlas = null, cellPx = 0;
    var N = 0, gx, gy, gu, gv, ga, gc, gf, gpass, tint, avoidRects = [], maskData = null, glyphData = null;
    var checkImg = null;
    // entrance: glyphs are uncovered left→right once; rv = -1 means hidden, 0..1 progress, 2 done
    var rv = opts.hidden && !reduced ? -1 : 2, rvStart = 0, rvDur = 2.4, rvDone = null, gj = null;

    function setColors() {
      for (var k in cfg.colors) colors[k] = hex(cfg.colors[k]);
      colors.flash = [214, 228, 255];
    }

    if (cfg.assets && cfg.assets.check) { checkImg = new Image(); checkImg.src = cfg.assets.check; }
    function loadMask(src) {
      if (!src) { maskData = null; return; }
      var img = new Image();
      img.onload = function () {
        if (destroyed) return;
        var c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
        var x = c.getContext('2d'); x.drawImage(img, 0, 0);
        var px = x.getImageData(0, 0, c.width, c.height).data, d = new Uint8Array(c.width * c.height);
        for (var i = 0; i < d.length; i++) d[i] = Math.max(px[i * 4 + 3] < 255 ? px[i * 4 + 3] : px[i * 4]);
        maskData = { w: c.width, h: c.height, d: d };
        layout();
      };
      img.src = src;
    }

    // Exact glyph positions traced from the reference artwork (rows of delta-encoded x*10, bit and intensity strings)
    function loadGlyphs(src) {
      if (!src || !root.fetch) return;
      fetch(src).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
        if (!j || destroyed) return;
        var n = 0; j.rows.forEach(function (r) { n += r[0].length; });
        var x = new Float32Array(n), row = new Uint16Array(n), bit = new Uint8Array(n), it = new Uint8Array(n), k = 0;
        j.rows.forEach(function (r, ri) {
          var p = 0;
          for (var q = 0; q < r[0].length; q++) { p += r[0][q]; x[k] = p / 10; row[k] = ri; bit[k] = +r[1][q]; it[k] = +r[2][q]; k++; }
        });
        glyphData = { w: j.w, h: j.h, pitch: j.rowPitch, off: j.rowOffset, n: n, x: x, row: row, bit: bit, it: it };
        layout();
      }).catch(function () { });
    }

    /* ---------- geometry ---------- */
    function frame(u) {
      var L = cfg.landscape, th = fT(u) * PI, sn = Math.sin(th), co = Math.cos(th), w = fW(u);
      return {
        x: box.x + u * box.w, y: box.y + fC(u) * sy,
        kx: w * L.skew * sn * sx,               // x offset per unit v
        ky: w * (co + L.tilt * sn) * sy          // y offset per unit v
      };
    }
    function pt(a) {
      var f = frame(a.u);
      return { x: f.x + a.v * f.kx + (a.dx || 0) * so, y: f.y + a.v * f.ky + (a.dy || 0) * so };
    }

    /* ---------- layout ---------- */
    function layout() {
      var hr = host.getBoundingClientRect();
      var ar = area.getBoundingClientRect();
      W = Math.max(1, hr.width); H = Math.max(1, hr.height);
      dpr = Math.min(2, root.devicePixelRatio || 1);
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      box = { x: ar.left - hr.left, y: ar.top - hr.top, w: Math.max(1, ar.width), h: Math.max(1, ar.height) };
      sx = box.w / 1200; sy = box.h / 340;
      so = Math.max(sx, Math.sqrt(sx * sy));
      gs = clamp(box.w / 1500, 0.8, 1.3);
      cs = clamp(sx * 1.148, 9 / cfg.chip.fontSize, 1.6);

      var L = cfg.landscape;
      fC = curve(L.center); fW = curve(L.width); fT = curve(L.twist);

      // Use the element's line/inline boxes so only the area behind actual text is dimmed
      avoidRects = [];
      avoid.forEach(function (el) {
        var rects = [];
        try { var rg = document.createRange(); rg.selectNodeContents(el); rects = Array.prototype.slice.call(rg.getClientRects()); } catch (e) { }
        if (!rects.length) rects = [el.getBoundingClientRect()];
        rects.forEach(function (r) { if (r.width > 0 && r.height > 0) avoidRects.push({ x: r.left - hr.left, y: r.top - hr.top, w: r.width, h: r.height }); });
      });

      buildGlyphs();
      placeTargets();
      buildAtlas();
      render();
    }

    // Targets given as a fraction across the band are measured against the glyphs actually drawn
    var tgtPts = null;
    function placeTargets() {
      var A = cfg.anchors, Lt = A.lattice;
      tgtPts = null;
      if (!Lt || !N) return;
      var win = Math.max(4, box.w * 0.007);
      function slice(u) {               // centre and vertical extent of the drawn band at u
        var x = box.x + u * box.w, lo = Infinity, hi = -Infinity, sum = 0, n = 0;
        for (var i = 0; i < N; i++) if (Math.abs(gx[i] - x) < win) { var y = gy[i]; if (y < lo) lo = y; if (y > hi) hi = y; sum += y; n++; }
        return n ? { x: x, y: (lo + hi) / 2, h: hi - lo } : null;
      }
      var s0 = slice(Lt.u0), s1 = slice(Lt.u1);
      if (!s0 || !s1) return;
      var ax = s1.x - s0.x, ay = s1.y - s0.y, len = Math.hypot(ax, ay) || 1;
      ax /= len; ay /= len;
      var px = -ay, py = ax;                                  // across the band
      var hs = 0, hn = 0;
      for (var q = 0; q <= 4; q++) { var sq = slice(Lt.u0 + (Lt.u1 - Lt.u0) * q / 4); if (sq) { hs += sq.h; hn++; } }
      var thick = (hs / hn) * Math.abs(ax);                   // mean perpendicular thickness
      var across = thick * Lt.spread / Math.max(1, Lt.rows - 1);
      var step = len / (Lt.cols - 0.5);
      var out = [];
      for (var r = 0; r < Lt.rows; r++) for (var c = 0; c < Lt.cols; c++) {
        var along = (c + (r % 2 ? 0.5 : 0)) * step, off = (r - (Lt.rows - 1) / 2) * across;
        var x = s0.x + ax * along + px * off, y = s0.y + ay * along + py * off;
        var best = -1, bd = Infinity;
        for (var i = 0; i < N; i++) { var dx = gx[i] - x, dy = gy[i] - y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
        out.push(best >= 0 ? { x: gx[best], y: gy[best] } : { x: x, y: y });
      }
      if (out.length === A.targets.length) tgtPts = out;
    }

    function passTime(x) {
      var A = cfg.anchors, rel = ((x - box.x) / box.w - A.scanFrom) / (A.scanTo - A.scanFrom);
      return rel >= 0 && rel <= 1 ? tl.scanStart + cfg.timeline.scan * easeInv(easeInOut, rel) : -1;
    }

    // Regular screen grid sampled against the reference artwork: crisp horizontal rows like the design
    function buildFromMask() {
      var L = cfg.landscape, R = rng(L.seed), M = maskData;
      var cp = Math.max(4.6, L.colPitch * box.w / 1500);
      var rp = Math.max(L.charSize * gs * 0.95, L.rowPitch * box.h / 414);
      var cols = Math.floor(box.w / cp), rows = Math.floor(box.h / rp);
      var cap = cols * rows;
      gx = new Float32Array(cap); gy = new Float32Array(cap); gu = new Float32Array(cap); gv = new Float32Array(cap);
      ga = new Float32Array(cap); gc = new Uint8Array(cap); gf = new Uint8Array(cap); gpass = new Float32Array(cap);
      var n = 0;
      for (var i = 0; i < cols; i++) {
        var x = box.x + (i + 0.5) * cp, u = (x - box.x) / box.w, f = frame(u);
        // sample the central part of this cell's footprint in the mask
        var mx0 = clamp(Math.floor((x - cp * 0.38 - box.x) / box.w * M.w), 0, M.w - 1);
        var mx1 = clamp(Math.ceil((x + cp * 0.38 - box.x) / box.w * M.w), mx0 + 1, M.w);
        for (var j = 0; j < rows; j++) {
          var y = box.y + (j + 0.5) * rp;
          var my0 = clamp(Math.floor((y - rp * 0.38 - box.y) / box.h * M.h), 0, M.h - 1);
          var my1 = clamp(Math.ceil((y + rp * 0.38 - box.y) / box.h * M.h), my0 + 1, M.h);
          var a = 0, sum = 0, cnt = 0;
          for (var yy = my0; yy < my1; yy++) for (var xx = mx0; xx < mx1; xx++) { var dv = M.d[yy * M.w + xx]; sum += dv; cnt++; if (dv > a) a = dv; }
          var cover = sum / cnt;
          var r1 = R(), r2 = R();
          if (cover < L.maskThreshold) continue;
          gu[n] = u; gx[n] = x; gy[n] = y;
          gv[n] = Math.abs(f.ky) > 0.5 ? clamp((y - f.y) / f.ky, -1.2, 1.2) : 0;
          ga[n] = Math.min(1, L.alpha * 1.4 * (0.6 + 0.4 * (a / 255)) * (0.85 + 0.15 * r2)) * avoidFactor(x, y);
          gc[n] = r1 < 0.5 ? 0 : 1;
          gf[n] = u > L.flipFrom && f.ky > 0 && y < f.y ? 1 : 0;   // far side of the twisted band: glyphs read flipped
          gpass[n] = passTime(x);
          n++;
        }
      }
      N = n;
      tint = new Float32Array(CH.length * N);
    }

    // Glyph-for-glyph copy of the reference when the band is large enough to show it at its native pitch
    function buildFromGlyphs() {
      var L = cfg.landscape, G = glyphData, R = rng(L.seed), kx = box.w / G.w, ky = box.h / G.h;
      gx = new Float32Array(G.n); gy = new Float32Array(G.n); gu = new Float32Array(G.n); gv = new Float32Array(G.n);
      ga = new Float32Array(G.n); gc = new Uint8Array(G.n); gf = new Uint8Array(G.n); gpass = new Float32Array(G.n);
      for (var i = 0; i < G.n; i++) {
        var x = box.x + G.x[i] * kx, y = box.y + (G.off + G.row[i] * G.pitch) * ky, u = G.x[i] / G.w, f = frame(u);
        gu[i] = u; gx[i] = x; gy[i] = y;
        gv[i] = Math.abs(f.ky) > 0.5 ? clamp((y - f.y) / f.ky, -1.2, 1.2) : 0;
        ga[i] = Math.min(1, L.alpha * 1.4 * (0.55 + 0.45 * G.it[i] / 9) * (0.88 + 0.12 * R())) * avoidFactor(x, y);
        gc[i] = G.bit[i];
        gf[i] = u > L.flipFrom && f.ky > 0 && y < f.y ? 1 : 0;
        gpass[i] = passTime(x);
      }
      N = G.n;
      tint = new Float32Array(CH.length * N);
    }

    function buildGlyphs() {
      if (glyphData && box.w * glyphData.pitch / glyphData.w >= 3.8) return buildFromGlyphs();
      if (maskData) return buildFromMask();
      var L = cfg.landscape, R = rng(L.seed);
      var cell = L.cell * gs;
      var cols = Math.max(20, Math.round(box.w / cell));
      var rows = Math.max(8, Math.min(L.rows, Math.round((2 * fW(0) * sy) / (cell * 0.95))));
      var cap = cols * rows;
      gx = new Float32Array(cap); gy = new Float32Array(cap); gu = new Float32Array(cap); gv = new Float32Array(cap);
      ga = new Float32Array(cap); gc = new Uint8Array(cap); gf = new Uint8Array(cap); gpass = new Float32Array(cap);
      // coarse noise for ragged holes
      var NX = 48, NY = 8, noise = new Float32Array((NX + 1) * (NY + 1));
      for (var q = 0; q < noise.length; q++) noise[q] = R();
      function vnoise(u, v) {
        var x = u * NX, y = (v * 0.5 + 0.5) * NY, x0 = Math.floor(x), y0 = Math.floor(y), fx = smooth(x - x0), fy = smooth(y - y0);
        x0 = Math.min(x0, NX - 1); y0 = Math.min(y0, NY - 1);
        var a = noise[y0 * (NX + 1) + x0], b = noise[y0 * (NX + 1) + x0 + 1], c = noise[(y0 + 1) * (NX + 1) + x0], d = noise[(y0 + 1) * (NX + 1) + x0 + 1];
        return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
      }
      var A = cfg.anchors, T = cfg.timeline;
      var n = 0;
      for (var i = 0; i < cols; i++) {
        var u = (i + 0.5) / cols, f = frame(u);
        var spacing = Math.abs(f.ky) * 2 / (rows - 1);
        var dens = clamp(spacing / (cell * 0.7), 0.6, 1);
        for (var j = 0; j < rows; j++) {
          var v = -1 + 2 * j / (rows - 1);
          var r1 = R(), r2 = R(), r3 = R();
          var edge = smooth((Math.abs(v) - 0.72) / 0.28);
          var keep = 1 - edge * 0.85;
          if (vnoise(u, v) < 0.2) keep *= 0.25;                 // random gaps
          if (u < 0.012 || u > 0.988) keep *= 0.55;               // ragged ends
          keep *= dens;                                           // thin out where the band is edge-on
          if (r1 > keep) continue;
          gu[n] = u; gv[n] = v;
          gx[n] = f.x + v * f.kx; gy[n] = f.y + v * f.ky;
          var b = 0.35 + 0.65 * Math.pow(r2, 0.7);
          ga[n] = L.alpha * b * avoidFactor(gx[n], gy[n]);
          gc[n] = r3 < 0.5 ? 0 : 1;
          // time the scan beam passes this glyph (beam is vertical in screen space)
          var ug = (gx[n] - box.x) / box.w;
          var rel = (ug - A.scanFrom) / (A.scanTo - A.scanFrom);
          gpass[n] = rel >= 0 && rel <= 1 ? tl.scanStart + T.scan * easeInv(easeInOut, rel) : -1;
          n++;
        }
      }
      N = n;
      tint = new Float32Array(CH.length * N);
    }

    function avoidFactor(x, y) {
      var dim = cfg.landscape.avoidDim, feather = 18, k = 1;
      for (var i = 0; i < avoidRects.length; i++) {
        var r = avoidRects[i];
        var dx = Math.max(r.x - x, 0, x - (r.x + r.w)), dy = Math.max(r.y - y, 0, y - (r.y + r.h));
        var d = Math.sqrt(dx * dx + dy * dy);
        k = Math.min(k, lerp(dim, 1, smooth(d / feather)));
      }
      return k;
    }

    function buildAtlas() {
      var size = cfg.landscape.charSize * gs;
      cellPx = Math.ceil(size * dpr * 1.5);
      var list = [colors.char].concat(CH.map(function (k) { return colors[k]; }));
      atlas = document.createElement('canvas');
      atlas.width = cellPx * 4; atlas.height = cellPx * list.length;
      var a = atlas.getContext('2d');
      a.font = (size * dpr).toFixed(2) + 'px ' + cfg.fonts.mono;
      a.textAlign = 'center'; a.textBaseline = 'middle';
      a.lineWidth = Math.max(0.4, 0.3 * dpr * gs); a.lineJoin = 'round';
      for (var r = 0; r < list.length; r++) {
        a.fillStyle = rgba(list[r], 1); a.strokeStyle = rgba(list[r], 1);
        a.fillText('0', cellPx * 0.5, cellPx * (r + 0.5)); a.strokeText('0', cellPx * 0.5, cellPx * (r + 0.5));
        a.fillText('1', cellPx * 1.5, cellPx * (r + 0.5)); a.strokeText('1', cellPx * 1.5, cellPx * (r + 0.5));
        a.save(); a.translate(0, cellPx * (r + 0.5)); a.scale(1, -1);
        a.fillText('0', cellPx * 2.5, 0); a.strokeText('0', cellPx * 2.5, 0);
        a.fillText('1', cellPx * 3.5, 0); a.strokeText('1', cellPx * 3.5, 0);
        a.restore();
      }
    }

    /* ---------- derived scene positions ---------- */
    function chipMetrics(label) {
      var c = cfg.chip, fs = c.fontSize * cs;
      ctx.font = '600 ' + fs.toFixed(2) + 'px ' + cfg.fonts.ui;
      var w = 0, ls = c.letterSpacing * cs;
      for (var i = 0; i < label.length; i++) w += ctx.measureText(label[i]).width + (i ? ls : 0);
      return { w: w + c.padX * cs * 2, h: c.height * cs, fs: fs, ls: ls, tw: w };
    }
    function boxRect(grow) {
      var A = cfg.anchors.box, c = pt(A);
      var bw = Math.max(A.w * so, 92), bh = Math.max(A.h * so, 86);
      return { cx: c.x, cy: c.y, w: bw, h: bh, x: c.x - bw / 2, y: c.y - bh / 2 };
    }
    function targetSize() { return Math.max(11 * so, 7); }

    /* ------------------------------------------------------------------ *
     * Render
     * ------------------------------------------------------------------ */
    function render() {
      if (!atlas || !N) return;
      var G = cfg.glow;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, W, H);

      // global reset fade (everything coloured returns to grey)
      var resetK = 1 - easeInOut(prog(t, tl.fixHoldEnd, tl.total));
      var A = cfg.anchors, T = cfg.timeline, i, k;

      /* ---- scene state ---- */
      var spot = pt({ u: A.discover.u, v: A.discover.v });
      var pDisc = pt(A.discover), pExp = pt(A.exploit);
      var targets = tgtPts || A.targets.map(pt);
      var focus = clamp(A.focus, 0, targets.length - 1);
      var bx = boxRect();
      var fixPts = A.fixTargets.map(pt);
      var valid = [];
      cfg.findings.forEach(function (f, idx) { if (f.ok) valid.push(idx); });

      // zone geometry (focus target grows into the box)
      var grow = easeInOut(prog(t, tl.validateMove0, tl.validateMove1));
      var ts = targetSize();
      var fT0 = targets[focus];
      var zone = {
        cx: lerp(fT0.x, bx.cx, grow), cy: lerp(fT0.y, bx.cy, grow),
        w: lerp(ts, bx.w, grow), h: lerp(ts, bx.h, grow)
      };
      zone.x = zone.cx - zone.w / 2; zone.y = zone.cy - zone.h / 2;
      var zoneAlpha = (t >= tl.validateMove0 ? 1 : 0) * (1 - smooth(prog(t, tl.fixStart, tl.fixStart + 0.8)));

      var fill = easeInOut(prog(t, tl.zoneFill0, tl.zoneFill1)) * zoneAlpha;
      var attackFade = 1 - smooth(prog(t, tl.validateMove0, tl.validateMove0 + 0.6));

      /* ---- glyph tints ---- */
      tint.fill(0);
      var beamOn = t >= tl.scanStart && t <= tl.scanEnd + 0.2;
      var beamU = A.scanFrom + (A.scanTo - A.scanFrom) * easeInOut(prog(t, tl.scanStart, tl.scanEnd));
      var beamX = box.x + beamU * box.w;
      var discGlow = smooth(prog(t, tl.discoverAt, tl.discoverAt + 0.35)) * (1 - smooth(prog(t, tl.exploitMove0, tl.exploitMove1)));
      var discR = 40 * so;
      var tHalf = ts / 2 + 2;
      var hits = targets.map(function (p, idx) {
        var arr = tl.attackStart + idx * tl.lineStagger + tl.lineTravel;
        var on = smooth(prog(t, arr, arr + 0.15));
        return on * (idx === focus ? (t < tl.validateMove0 ? 1 : 0) : attackFade);
      });
      var markerOn = valid.map(function (_, j) {
        var arr = tl.fixStart + j * T.findingStagger + T.findingTravel;
        return smooth(prog(t, arr + 0.12, arr + 0.5)) * resetK;
      });
      var fixR = 30 * so;
      var washR = 260 * so * easeOut(prog(t, tl.secured, tl.secured + 1.3));
      var washC = fixPts.length ? { x: (fixPts[0].x + fixPts[fixPts.length - 1].x) / 2, y: (fixPts[0].y + fixPts[fixPts.length - 1].y) / 2 } : { x: 0, y: 0 };
      var washK = smooth(prog(t, tl.secured, tl.secured + 0.6)) * resetK;

      for (i = 0; i < N; i++) {
        var x = gx[i], y = gy[i];
        // scan beam flash + trail
        if (gpass[i] >= 0 && t >= gpass[i] - 0.05) {
          var since = t - gpass[i];
          if (beamOn && Math.abs(x - beamX) < 5 * gs) tint[C_FLASH * N + i] = 0.95;
          if (since > 0 && since < 1) tint[C_DISC * N + i] = Math.max(tint[C_DISC * N + i], 0.85 * Math.pow(1 - since, 1.6));
        }
        // discovery glow
        if (discGlow > 0) {
          var dx = x - spot.x, dy = y - spot.y, d2 = dx * dx + dy * dy;
          if (d2 < discR * discR) tint[C_DISC * N + i] = Math.max(tint[C_DISC * N + i], discGlow * 0.9 * (1 - Math.sqrt(d2) / discR));
        }
        // exploit targets
        for (k = 0; k < targets.length; k++) {
          if (hits[k] <= 0) continue;
          if (Math.abs(x - targets[k].x) < tHalf && Math.abs(y - targets[k].y) < tHalf) tint[C_EXP * N + i] = Math.max(tint[C_EXP * N + i], 0.95 * hits[k]);
        }
        // validation zone (lights from the bottom upward)
        if (fill > 0 && x > zone.x && x < zone.x + zone.w && y > zone.y && y < zone.y + zone.h) {
          var rel = (zone.y + zone.h - y) / zone.h;
          var lit = smooth((fill * 1.15 - rel) / 0.12);
          if (lit > 0) {
            var hotK = 1 - smooth((rel - 0.28) / 0.25);
            tint[C_HOT * N + i] = lit * hotK * 0.95;
            tint[C_VAL * N + i] = lit * (1 - hotK) * 0.95;
          }
        }
        // fix markers + secured wash
        for (k = 0; k < valid.length && k < fixPts.length; k++) {
          if (markerOn[k] <= 0) continue;
          var ex = x - fixPts[k].x, ey = y - fixPts[k].y, e2 = ex * ex + ey * ey;
          if (e2 < fixR * fixR) tint[C_FIX * N + i] = Math.max(tint[C_FIX * N + i], markerOn[k] * 0.95 * (1 - Math.sqrt(e2) / fixR * 0.6));
        }
        if (washK > 0 && washR > 0) {
          var wx = x - washC.x, wy = (y - washC.y) * 1.6, w2 = wx * wx + wy * wy;
          if (w2 < washR * washR) tint[C_FIX * N + i] = Math.max(tint[C_FIX * N + i], washK * 0.42 * (1 - Math.sqrt(w2) / washR));
        }
      }

      /* ---- under-glyph layers ---- */
      if (washK > 0 && washR > 0) {
        var wg = ctx.createRadialGradient(washC.x, washC.y, 0, washC.x, washC.y, washR);
        wg.addColorStop(0, rgba(colors.fix, 0.10 * washK * G)); wg.addColorStop(1, rgba(colors.fix, 0));
        ctx.save(); ctx.translate(washC.x, washC.y); ctx.scale(1, 0.62); ctx.translate(-washC.x, -washC.y);
        ctx.fillStyle = wg; ctx.fillRect(washC.x - washR, washC.y - washR, washR * 2, washR * 2); ctx.restore();
      }
      if (zoneAlpha > 0 && grow > 0) {
        ctx.fillStyle = 'rgba(16,12,0,' + (0.62 * zoneAlpha * smooth(grow * 1.5)).toFixed(3) + ')';
        ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
        ctx.fillStyle = rgba(colors.validate, 0.05 * zoneAlpha * grow);
        ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
      }

      /* ---- glyph base pass ---- */
      var size = cfg.landscape.charSize * gs, half = size * 0.75, cp = cellPx;
      var breathe = reduced ? 0 : cfg.landscape.breathe;
      var flick = reduced ? 0 : cfg.landscape.flicker;
      if (flick > 0 && playing) { var flips = Math.round(N * flick); for (k = 0; k < flips; k++) { var fi = (Math.random() * N) | 0; gc[fi] ^= 1; } }
      var bAmp = 1.6 * sy * breathe, wt = wall;
      ctx.imageSmoothingEnabled = true;
      var drawn = cellPx / dpr;
      // entrance reveal: a soft, slightly ragged front sweeps left→right across the band
      var revealing = rv < 2, front = 0, EDGE = 0.11, JIT = 0.05, edgeRow = (CH.indexOf('discover') + 1) * cp, step = (wall * 22) | 0;
      if (revealing) {
        if (rv < 0) { ctx.globalAlpha = 1; return; }
        front = smooth(rv) * (1 + EDGE + JIT);
        if (!gj || gj.length !== N) { gj = new Float32Array(N); for (i = 0; i < N; i++) { var hs = Math.sin(i * 12.9898 + 4.1) * 43758.5453; gj[i] = hs - Math.floor(hs); } }
      }
      for (i = 0; i < N; i++) {
        var maxT = 0;
        for (k = 0; k < CH.length; k++) { var tv = tint[k * N + i]; if (tv > maxT) maxT = tv; }
        var a0 = ga[i] * (1 - 0.65 * maxT), m = 1, bit = gc[i];
        if (revealing) {
          m = clamp((front - gu[i] - gj[i] * JIT) / EDGE, 0, 1);
          if (m <= 0) continue;
          if (m < 0.55) bit = (i * 7 + step) & 1;          // digits still "resolving" at the front
          a0 *= m;
        }
        if (a0 < 0.01) continue;
        var yy = gy[i] + (bAmp ? bAmp * Math.sin(wt * 0.9 + gu[i] * 7.5 + gv[i] * 0.6) : 0);
        ctx.globalAlpha = a0;
        ctx.drawImage(atlas, (bit + 2 * gf[i]) * cp, 0, cp, cp, gx[i] - drawn / 2, yy - drawn / 2, drawn, drawn);
        if (revealing && m < 1) {                         // faint blue leading edge
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(1, 4 * m * (1 - m) * 0.5 * Math.max(ga[i], 0.18));
          ctx.drawImage(atlas, (bit + 2 * gf[i]) * cp, edgeRow, cp, cp, gx[i] - drawn / 2, yy - drawn / 2, drawn, drawn);
          ctx.globalCompositeOperation = 'source-over';
        }
      }
      /* ---- glyph tint pass (additive) ---- */
      ctx.globalCompositeOperation = 'lighter';
      for (k = 0; k < CH.length; k++) {
        var row = (k + 1) * cp, base = k * N;
        for (i = 0; i < N; i++) {
          var tv2 = tint[base + i];
          if (tv2 < 0.02) continue;
          var yy2 = gy[i] + (bAmp ? bAmp * Math.sin(wt * 0.9 + gu[i] * 7.5 + gv[i] * 0.6) : 0);
          ctx.globalAlpha = Math.min(1, tv2 * Math.max(ga[i], 0.18) * 1.7);
          ctx.drawImage(atlas, (gc[i] + 2 * gf[i]) * cp, row, cp, cp, gx[i] - drawn / 2, yy2 - drawn / 2, drawn, drawn);
        }
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;

      /* ---- scan beam ---- */
      if (beamOn) {
        var bA = smooth(prog(t, tl.scanStart, tl.scanStart + 0.18)) * (1 - smooth(prog(t, tl.scanEnd - 0.1, tl.scanEnd + 0.2)));
        var fb = frame(clamp(beamU, 0.001, 0.999));
        var top = fb.y - Math.abs(fb.ky) - 14 * so, bot = fb.y + Math.abs(fb.ky) + 14 * so;
        var trail = 70 * so;
        var lg = ctx.createLinearGradient(beamX - trail, 0, beamX, 0);
        lg.addColorStop(0, rgba(colors.discover, 0)); lg.addColorStop(1, rgba(colors.discover, 0.42 * bA * G));
        ctx.fillStyle = lg; ctx.fillRect(beamX - trail, top, trail, bot - top);
        ctx.save();
        ctx.shadowColor = rgba(colors.discover, 0.9 * bA); ctx.shadowBlur = 14 * G;
        ctx.fillStyle = 'rgba(205,220,255,' + (0.95 * bA).toFixed(3) + ')';
        ctx.fillRect(beamX - 1, top, 2, bot - top);
        ctx.restore();
      }

      /* ---- exploit: lines, pulses, links, targets ---- */
      var chip = chipState(pDisc, pExp, bx, fixPts);
      var origin = { x: chip.x + chip.w / 2 - 2, y: chip.y + chip.h * 0.25 };
      if (t >= tl.attackStart && t < tl.validateMove1) {
        ctx.save();
        ctx.lineWidth = Math.max(0.8, 1 * so * 0.8);
        // neighbour links
        for (k = 0; k < targets.length - 1; k++) {
          var la = Math.min(hits[k], hits[k + 1]) * attackFade;
          if (la <= 0 || (A.targets[k].r || 0) !== (A.targets[k + 1].r || 0)) continue;   // link along rows only
          ctx.strokeStyle = rgba(colors.exploit, 0.22 * la);
          ctx.beginPath(); ctx.moveTo(targets[k].x, targets[k].y); ctx.lineTo(targets[k + 1].x, targets[k + 1].y); ctx.stroke();
        }
        for (k = 0; k < targets.length; k++) {
          var t0 = tl.attackStart + k * tl.lineStagger;
          if (t < t0) continue;
          var p = easeOut(prog(t, t0, t0 + tl.lineTravel));
          var fade = k === focus ? 1 - smooth(prog(t, tl.validateMove0, tl.validateMove0 + 0.5)) : attackFade;
          if (fade <= 0) continue;
          var tp = targets[k], hx = lerp(origin.x, tp.x, p), hy = lerp(origin.y, tp.y, p);
          ctx.strokeStyle = rgba(colors.exploit, 0.85 * fade);
          ctx.beginPath(); ctx.moveTo(origin.x, origin.y); ctx.lineTo(hx, hy); ctx.stroke();
          if (p < 1) { // travelling head
            ctx.fillStyle = rgba([255, 220, 190], fade);
            ctx.shadowColor = rgba(colors.exploit, 1); ctx.shadowBlur = 8 * G;
            ctx.fillRect(hx - 1.5, hy - 1.5, 3, 3); ctx.shadowBlur = 0;
          } else { // live pulses running along the connection
            var ph = ((wall * 0.85 + k * 0.137) % 1);
            var px = lerp(origin.x, tp.x, ph), py = lerp(origin.y, tp.y, ph);
            ctx.fillStyle = rgba([255, 210, 170], 0.9 * fade * Math.sin(ph * PI));
            ctx.fillRect(px - 1, py - 1, 2, 2);
          }
        }
        // target squares, flash, ring
        for (k = 0; k < targets.length; k++) {
          var arr2 = tl.attackStart + k * tl.lineStagger + tl.lineTravel;
          if (t < arr2) continue;
          var fd = k === focus ? (t < tl.validateMove0 ? 1 : 0) : attackFade;
          if (fd <= 0) continue;
          var q = targets[k], s = ts;
          var since2 = t - arr2;
          ctx.strokeStyle = rgba(colors.exploit, 0.95 * fd); ctx.lineWidth = 1;
          ctx.strokeRect(Math.round(q.x - s / 2) + 0.5, Math.round(q.y - s / 2) + 0.5, Math.round(s), Math.round(s));
          if (since2 < 0.3) { ctx.fillStyle = rgba(colors.exploit, 0.55 * (1 - since2 / 0.3) * fd); ctx.fillRect(q.x - s / 2, q.y - s / 2, s, s); }
          if (since2 < 0.6) {
            var rp = since2 / 0.6, rs = s + 14 * so * easeOut(rp);
            ctx.strokeStyle = rgba(colors.exploit, 0.6 * (1 - rp) * fd);
            ctx.strokeRect(q.x - rs / 2, q.y - rs / 2, rs, rs);
          }
        }
        ctx.restore();
      }

      /* ---- validation zone ---- */
      if (zoneAlpha > 0 && t >= tl.validateMove0) {
        ctx.save();
        ctx.globalAlpha = zoneAlpha;
        // dark backdrop over the lit glyphs so the rows read clearly; the glow still shows through
        var scrim = 0.72 * smooth(grow * 1.3);
        if (scrim > 0) {
          var sgr = ctx.createLinearGradient(0, zone.y, 0, zone.y + zone.h);
          sgr.addColorStop(0, 'rgba(10,11,20,' + scrim.toFixed(3) + ')');
          sgr.addColorStop(1, 'rgba(10,11,20,' + (scrim * 0.86).toFixed(3) + ')');
          ctx.fillStyle = sgr; ctx.fillRect(zone.x, zone.y, zone.w, zone.h);
        }
        ctx.strokeStyle = rgba(colors.validate, 0.95); ctx.lineWidth = 1;
        ctx.shadowColor = rgba(colors.validate, 0.45); ctx.shadowBlur = 10 * G * grow;
        ctx.strokeRect(Math.round(zone.x) + 0.5, Math.round(zone.y) + 0.5, Math.round(zone.w), Math.round(zone.h));
        ctx.shadowBlur = 0;
        var cm = Math.max(7, 8 * so) * smooth(grow * 1.4);
        if (cm > 1) {
          [[zone.x, zone.y], [zone.x + zone.w, zone.y], [zone.x, zone.y + zone.h], [zone.x + zone.w, zone.y + zone.h]].forEach(function (c) {
            ctx.fillStyle = '#0a0b16'; ctx.fillRect(c[0] - cm / 2, c[1] - cm / 2, cm, cm);
            ctx.strokeRect(Math.round(c[0] - cm / 2) + 0.5, Math.round(c[1] - cm / 2) + 0.5, Math.round(cm), Math.round(cm));
          });
        }
        // repeating scan line
        var scanA = prog(t, tl.zoneFill0, tl.zoneFill0 + 0.3) * (1 - prog(t, tl.verifyEnd - 0.3, tl.verifyEnd));
        if (scanA > 0 && grow >= 1) {
          var sp = ((t - tl.zoneFill0) / 1.15) % 1, ly = zone.y + zone.h * (1 - sp);
          var sg = ctx.createLinearGradient(0, ly, 0, ly + 18 * so);
          sg.addColorStop(0, rgba(colors.validate, 0.22 * scanA)); sg.addColorStop(1, rgba(colors.validate, 0));
          ctx.fillStyle = sg; ctx.fillRect(zone.x + 1, ly, zone.w - 2, Math.min(18 * so, zone.y + zone.h - ly));
          ctx.fillStyle = rgba(colors.validate, 0.8 * scanA);
          ctx.fillRect(zone.x + 1, ly, zone.w - 2, 1);
        }
        drawRows(zone);
        ctx.restore();
      }

      /* ---- fix: travelling findings + markers ---- */
      var rowsPos = rowPositions(bx);
      for (k = 0; k < valid.length && k < fixPts.length; k++) {
        var dep = tl.fixStart + k * T.findingStagger, arr3 = dep + T.findingTravel;
        if (t < dep) continue;
        var from = rowsPos[valid[k]].icon, to = fixPts[k];
        var ctrl = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - (50 * so + Math.abs(to.x - from.x) * 0.22) };
        if (t < arr3) {
          var pp = easeInOut(prog(t, dep, arr3));
          var col = mix(colors.validate, colors.fix, smooth(pp));
          var sq = Math.max(4, 6 * so);
          ctx.save();
          for (var tr = 6; tr >= 1; tr--) {
            var qq = quad(from, ctrl, to, Math.max(0, pp - tr * 0.022));
            ctx.fillStyle = rgba(col, 0.35 * (1 - tr / 7));
            var ss = sq * (1 - tr * 0.09);
            ctx.fillRect(qq.x - ss / 2, qq.y - ss / 2, ss, ss);
          }
          var hp = quad(from, ctrl, to, pp);
          ctx.shadowColor = rgba(col, 1); ctx.shadowBlur = 12 * G;
          ctx.fillStyle = rgba(mix(col, [255, 255, 255], 0.35), 1);
          ctx.fillRect(hp.x - sq / 2, hp.y - sq / 2, sq, sq);
          ctx.restore();
        } else if (resetK > 0) {
          var since3 = t - arr3, mw = Math.max(10, 14 * so), mh = Math.max(7, 9 * so);
          var blinkOn = since3 > 0.35 || Math.floor(since3 / 0.07) % 2 === 0;
          ctx.save(); ctx.globalAlpha = resetK;
          if (blinkOn) {
            ctx.shadowColor = rgba(colors.fix, 0.9); ctx.shadowBlur = 10 * G;
            ctx.fillStyle = rgba(colors.fix, 0.28); ctx.fillRect(to.x - mw / 2, to.y - mh / 2, mw, mh);
            ctx.shadowBlur = 0;
            ctx.strokeStyle = rgba(colors.fix, 1); ctx.lineWidth = 1;
            ctx.strokeRect(Math.round(to.x - mw / 2) + 0.5, Math.round(to.y - mh / 2) + 0.5, Math.round(mw), Math.round(mh));
          }
          if (since3 > 0.35 && since3 < 1.25) {
            var rp2 = (since3 - 0.35) / 0.9, ex2 = 12 * so * easeOut(rp2);
            ctx.strokeStyle = rgba(colors.fix, 0.7 * (1 - rp2));
            ctx.strokeRect(to.x - mw / 2 - ex2, to.y - mh / 2 - ex2, mw + ex2 * 2, mh + ex2 * 2);
          }
          ctx.restore();
        }
      }

      /* ---- agent chip ---- */
      drawChip(chip);

      /* ---- stage callback ---- */
      emitStage();
    }

    /* ---------- validation rows ---------- */
    function rowPositions(bx) {
      var pad = Math.max(7, 10 * so), fs = clamp(12.6 * so, 9, 16), rh = fs * 1.8;
      var list = [];
      for (var i = 0; i < cfg.findings.length; i++) {
        var top = i < 2;
        var y = top ? bx.y + pad + rh * (i + 0.5) : bx.y + bx.h - pad - rh * (cfg.findings.length - i - 0.5);
        var iconX = bx.x + pad + fs * 0.55;
        list.push({ y: y, x: bx.x + pad, fs: fs, icon: { x: iconX, y: y }, maxW: bx.w - pad * 2 - fs * 1.6 });
      }
      return list;
    }
    function drawRows(zone) {
      if (zone.w < 20) return;
      var bx = { x: zone.x, y: zone.y, w: zone.w, h: zone.h };
      var rows = rowPositions(bx);
      var fadeOut = 1 - smooth(prog(t, tl.fixStart, tl.fixStart + 0.6));
      for (var i = 0; i < cfg.findings.length; i++) {
        var f = cfg.findings[i], r = rows[i];
        var t0 = tl.rows0 + i * tl.rowStagger;
        if (t < t0) continue;
        var appear = easeOut(prog(t, t0, t0 + 0.3));
        var done = smooth(prog(t, t0 + tl.rowSpin, t0 + tl.rowSpin + 0.2));
        var a = appear * fadeOut * (f.ok ? 1 : lerp(1, 0.45, done));
        if (a <= 0) continue;
        var fs = r.fs, ix = r.icon.x, iy = r.y + (1 - appear) * 4, rad = fs * 0.5;
        ctx.save();
        ctx.globalAlpha *= a;
        // spinner
        if (done < 1) {
          ctx.globalAlpha = a * (1 - done);
          ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = Math.max(1.2, fs * 0.11);
          var ang = (t - t0) * 9;
          ctx.beginPath(); ctx.arc(ix, iy, rad * 0.8, ang, ang + PI * 1.3); ctx.stroke();
          ctx.globalAlpha = a;
        }
        if (done > 0) {
          ctx.globalAlpha = a * done;
          if (f.ok) {
            if (checkImg && checkImg.complete && checkImg.naturalWidth) ctx.drawImage(checkImg, ix - rad, iy - rad, rad * 2, rad * 2);
            else {
              ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(ix, iy, rad * 0.9, 0, PI * 2); ctx.fill();
              ctx.strokeStyle = '#1a1400'; ctx.lineWidth = Math.max(1.2, fs * 0.12);
              ctx.beginPath(); ctx.moveTo(ix - rad * 0.4, iy); ctx.lineTo(ix - rad * 0.1, iy + rad * 0.32); ctx.lineTo(ix + rad * 0.45, iy - rad * 0.3); ctx.stroke();
            }
          } else {
            ctx.strokeStyle = 'rgba(255,110,110,0.75)'; ctx.lineWidth = Math.max(1.2, fs * 0.1);
            var xr = rad * 0.5;
            ctx.beginPath(); ctx.moveTo(ix - xr, iy - xr); ctx.lineTo(ix + xr, iy + xr); ctx.moveTo(ix + xr, iy - xr); ctx.lineTo(ix - xr, iy + xr); ctx.stroke();
          }
          ctx.globalAlpha = a;
        }
        // label
        ctx.font = '400 ' + fs.toFixed(2) + 'px ' + cfg.fonts.ui;
        ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        var lx = ix + rad + fs * 0.55;
        var label = f.label, lw = ctx.measureText(label).width;
        var room = zone.x + zone.w - lx - Math.max(6, 8 * so);
        if (lw > room) { label = f.short || f.label; lw = ctx.measureText(label).width; }
        ctx.fillStyle = '#fff';
        ctx.fillText(label, lx, iy);
        if (!f.ok && done > 0) {
          ctx.globalAlpha = a * done;
          ctx.fillRect(lx, iy, lw * done, Math.max(1, fs * 0.07));
        }
        ctx.restore();
      }
    }

    /* ---------- chip ---------- */
    function chipState(pDisc, pExp, bx, fixPts) {
      var L = cfg.labels, T = cfg.timeline;
      var mDisc = chipMetrics(L.discover), mExp = chipMetrics(L.exploit), mVal = chipMetrics(L.validate), mFix = chipMetrics(L.fix);
      var small = bx.w < 150;
      var pVal = { x: bx.x + bx.w + (small ? mVal.w * 0.5 + 12 * cs : mVal.w * 0.18), y: small ? bx.y - mVal.h * 0.9 : bx.y + bx.h * 0.24 };
      var lastFix = fixPts[Math.min(fixPts.length, cfg.findings.filter(function (f) { return f.ok; }).length) - 1] || fixPts[0];
      var pFix = { x: lastFix.x + cfg.anchors.fixChip.dx * so + mFix.w * 0.2, y: lastFix.y + cfg.anchors.fixChip.dy * so };
      var s = { x: pDisc.x, y: pDisc.y, alpha: 0, scale: 1, from: 'discover', to: 'discover', mixT: 0, pulse: -1, w: mDisc.w, h: mDisc.h, m0: mDisc, m1: mDisc, lab0: L.discover, lab1: L.discover, labT: 0 };

      function move(a, b, p, lift) {
        var e = easeInOut(p), c = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - lift };
        var q = quad(a, c, b, e); s.x = q.x; s.y = q.y;
      }
      if (t >= tl.discoverAt) {
        var pop = prog(t, tl.discoverAt, tl.discoverAt + 0.45);
        s.alpha = smooth(pop * 2); s.scale = lerp(0.6, 1, easeOutBack(pop));
        if (t - tl.discoverAt < 0.9) s.pulse = (t - tl.discoverAt) / 0.9;
      }
      if (t >= tl.exploitMove0) {
        var p1 = prog(t, tl.exploitMove0, tl.exploitMove1);
        move(pDisc, pExp, p1, 34 * so);
        s.from = 'discover'; s.to = 'exploit'; s.mixT = smooth(p1);
        s.m0 = mDisc; s.m1 = mExp; s.lab0 = L.discover; s.lab1 = L.exploit; s.labT = smooth((p1 - 0.35) / 0.3);
        if (t >= tl.exploitMove1 && t - tl.exploitMove1 < 0.9) s.pulse = (t - tl.exploitMove1) / 0.9;
      }
      if (t >= tl.validateMove0) {
        var p2 = prog(t, tl.validateMove0, tl.validateMove1);
        move(pExp, pVal, p2, 26 * so);
        s.from = 'exploit'; s.to = 'validate'; s.mixT = smooth(p2);
        s.m0 = mExp; s.m1 = mVal; s.lab0 = L.exploit; s.lab1 = L.validate; s.labT = smooth((p2 - 0.35) / 0.3);
        if (t >= tl.validateMove1 && t - tl.validateMove1 < 0.9) s.pulse = (t - tl.validateMove1) / 0.9;
      }
      if (t >= tl.chipFollow0) {
        var p3 = prog(t, tl.chipFollow0, tl.chipFollow1);
        move(pVal, pFix, p3, 40 * so);
        s.from = 'validate'; s.to = 'validate'; s.mixT = 0;
        s.m0 = mVal; s.m1 = mVal; s.lab0 = L.validate; s.lab1 = L.validate; s.labT = 0;
      }
      if (t >= tl.secured) {
        var p4 = prog(t, tl.secured, tl.secured + 0.3);
        s.from = 'validate'; s.to = 'fix'; s.mixT = smooth(p4);
        s.m0 = mVal; s.m1 = mFix; s.lab0 = L.validate; s.lab1 = L.fix; s.labT = smooth(p4);
        if (t - tl.secured < 0.9) s.pulse = (t - tl.secured) / 0.9;
      }
      if (t >= tl.fixHoldEnd) s.alpha *= 1 - smooth(prog(t, tl.fixHoldEnd, tl.fixHoldEnd + T.reset * 0.65));
      s.w = lerp(s.m0.w, s.m1.w, s.labT); s.h = s.m0.h;
      // keep the chip (and its marker) inside the canvas on narrow layouts
      var lead = (cfg.chip.marker + cfg.chip.markerGap) * cs;
      s.x = clamp(s.x, s.w / 2 + lead + 4, W - s.w / 2 - 6);
      s.y = clamp(s.y, s.h / 2 + 4, H - s.h / 2 - 4);
      return s;
    }

    function drawChip(s) {
      if (s.alpha <= 0.002) return;
      var C = cfg.chip, G = cfg.glow;
      var col = mix(colors[s.from], colors[s.to], s.mixT);
      var f0 = cfg.chipFills[s.from], f1 = cfg.chipFills[s.to];
      var top = mix(hex(f0[0]), hex(f1[0]), s.mixT), bot = mix(hex(f0[1]), hex(f1[1]), s.mixT);
      var inner = mix(hex(cfg.chipInner[s.from]), hex(cfg.chipInner[s.to]), s.mixT);
      var w = s.w, h = s.h, r = C.radius * cs;
      ctx.save();
      ctx.globalAlpha = s.alpha;
      ctx.translate(s.x, s.y); ctx.scale(s.scale, s.scale);
      var x = -w / 2, y = -h / 2;
      // soft ground glow beneath the chip
      var gg = ctx.createRadialGradient(0, h * 0.9, 0, 0, h * 0.9, w * 0.85);
      gg.addColorStop(0, rgba(col, 0.32 * G)); gg.addColorStop(1, rgba(col, 0));
      ctx.save(); ctx.scale(1, 0.45); ctx.fillStyle = gg; ctx.fillRect(-w, h * 0.9 / 0.45 - w, w * 2, w * 2); ctx.restore();
      // outer glow + body
      rrect(ctx, x, y, w, h, r);
      var body = ctx.createLinearGradient(0, y, 0, y + h);
      body.addColorStop(0, rgba(top, 1)); body.addColorStop(1, rgba(bot, 1));
      ctx.shadowColor = rgba(col, 0.75); ctx.shadowBlur = 22 * G * cs; ctx.shadowOffsetY = 6 * cs;
      ctx.fillStyle = body; ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      // inner glow
      ctx.save(); rrect(ctx, x, y, w, h, r); ctx.clip();
      ctx.shadowColor = rgba(inner, 0.9); ctx.shadowBlur = 9 * cs;
      ctx.strokeStyle = rgba(inner, 0.55); ctx.lineWidth = 2 * cs;
      rrect(ctx, x - cs, y - cs, w + 2 * cs, h + 2 * cs, r); ctx.stroke();
      ctx.restore();
      // lighter 1px border
      ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 0.8;
      rrect(ctx, x + 0.4, y + 0.4, w - 0.8, h - 0.8, r); ctx.stroke();
      // labels (crossfade)
      drawLabel(s.lab0, s.m0, 1 - s.labT);
      if (s.labT > 0 && s.lab1 !== s.lab0) drawLabel(s.lab1, s.m1, s.labT);
      // marker square, just outside the top-left corner
      var mk = C.marker * cs, mg = C.markerGap * cs;
      ctx.shadowColor = 'rgba(255,255,255,0.7)'; ctx.shadowBlur = 6 * G;
      ctx.fillStyle = '#fff'; ctx.fillRect(x - mg - mk, y, mk, mk);
      ctx.shadowBlur = 0;
      // activation pulse
      if (s.pulse >= 0 && s.pulse < 1) {
        var ex = 11 * cs / 1.45 * easeOut(s.pulse);
        ctx.strokeStyle = rgba(mix(col, [255, 255, 255], 0.25), 0.85 * (1 - s.pulse)); ctx.lineWidth = 1.2;
        rrect(ctx, x - ex, y - ex, w + ex * 2, h + ex * 2, r + ex); ctx.stroke();
      }
      ctx.restore();

      function drawLabel(text, m, a) {
        if (a <= 0.01) return;
        ctx.save(); ctx.globalAlpha *= a;
        ctx.font = '600 ' + m.fs.toFixed(2) + 'px ' + cfg.fonts.ui;
        ctx.fillStyle = cfg.colors.text; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        var cx = -m.tw / 2;
        for (var i = 0; i < text.length; i++) { ctx.fillText(text[i], cx, 0.5); cx += ctx.measureText(text[i]).width + m.ls; }
        ctx.restore();
      }
    }

    /* ---------- stage reporting ---------- */
    function stageAt(time) {
      var s = tl.stageStarts, idx = 0;
      for (var i = 0; i < s.length; i++) if (time >= s[i]) idx = i;
      var end = idx < s.length - 1 ? s[idx + 1] : tl.total;
      return { index: idx, progress: clamp((time - s[idx]) / (end - s[idx]), 0, 1) };
    }
    function emitStage() {
      if (!onStage) return;
      var st = stageAt(t), changed = st.index !== lastStage;
      lastStage = st.index;
      try { onStage(st.index, st.progress, changed); } catch (e) { if (root.console) console.error(e); }
    }

    /* ------------------------------------------------------------------ *
     * Loop
     * ------------------------------------------------------------------ */
    function tick(now) {
      raf = 0;
      if (destroyed) return;
      var dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      wall += dt;
      if (rv >= 0 && rv < 2) {
        rv = Math.min(1, (wall - rvStart) / rvDur);
        if (rv >= 1) { rv = 2; var cb = rvDone; rvDone = null; if (cb) cb(); }
      }
      if (playing) { t += dt * cfg.speed; if (t >= tl.total) t -= tl.total; }
      if (heroVisible) render(); else emitStage();
      schedule();
    }
    function schedule() {
      if (!raf && !destroyed && visible && !document.hidden && (playing || (rv >= 0 && rv < 2) || (!reduced && cfg.landscape.breathe))) raf = root.requestAnimationFrame(tick);
    }
    function onVis() { last = 0; schedule(); }

    // The clock keeps running while the hero OR any synced element (e.g. a tab bar) is on screen;
    // the canvas itself is only painted while the hero is visible.
    var io = null, ro = null, fontsHandler = null, heroVisible = true, seen = new Map();
    var watched = [host].concat((opts.observe || []).filter(Boolean));
    if (root.IntersectionObserver) {
      io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { seen.set(e.target, e.isIntersecting); });
        heroVisible = seen.get(host) !== false;
        visible = watched.some(function (el) { return seen.get(el) !== false; });
        last = 0; schedule();
      }, { threshold: 0 });
      watched.forEach(function (el) { io.observe(el); });
    }
    if (root.ResizeObserver) {
      var pending = 0;
      ro = new ResizeObserver(function () { if (pending) return; pending = root.requestAnimationFrame(function () { pending = 0; if (!destroyed) layout(); }); });
      [host, area].concat(avoid).forEach(function (el) { ro.observe(el); });
    } else {
      fontsHandler = function () { layout(); };
      root.addEventListener('resize', fontsHandler);
    }
    document.addEventListener('visibilitychange', onVis);

    setColors();
    layout();
    loadMask(cfg.landscape.mask);
    loadGlyphs(cfg.landscape.glyphs);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (!destroyed) { buildAtlas(); render(); } });
    if (reduced) { t = cfg.reducedMotionTime == null ? tl.verifyEnd : cfg.reducedMotionTime; render(); }
    schedule();

    /* ------------------------------------------------------------------ *
     * Controller
     * ------------------------------------------------------------------ */
    var api = {
      // One-time entrance: uncover the glyphs left→right over `dur` seconds, then call `done`
      reveal: function (dur, done) {
        if (reduced || rv === 2) { if (done) done(); return api; }
        rvDur = Math.max(0.3, dur || rvDur); rvStart = wall; rv = 0; rvDone = done || null;
        last = 0; schedule(); return api;
      },
      play: function () { if (reduced) return api; playing = true; last = 0; schedule(); return api; },
      pause: function () { playing = false; render(); return api; },
      seek: function (s) { playing = false; t = ((s % tl.total) + tl.total) % tl.total; render(); schedule(); return api; },
      goto: function (s) {
        t = ((s % tl.total) + tl.total) % tl.total;
        if (reduced) { var st = stageAt(t).index; t = tl.stills[st]; render(); return api; }
        playing = true; last = 0; render(); schedule(); return api;
      },
      stageStart: function (i) { return tl.stageStarts[clamp(i | 0, 0, 3)]; },
      update: function (config) {
        cfg = merge(cfg, config || {});
        tl = buildTimeline(cfg); api.timeline = tl;
        setColors(); layout(); return api;
      },
      relayout: function () { layout(); return api; },
      get time() { return t; },
      get playing() { return playing; },
      reducedMotion: reduced,
      timeline: tl,
      destroy: function () {
        destroyed = true;
        if (raf) root.cancelAnimationFrame(raf);
        if (io) io.disconnect();
        if (ro) ro.disconnect();
        if (fontsHandler) root.removeEventListener('resize', fontsHandler);
        document.removeEventListener('visibilitychange', onVis);
        ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    };
    return api;
  }

  root.AstraHero = { mount: mount, DEFAULTS: DEFAULTS, STAGES: STAGES };
})(typeof window !== 'undefined' ? window : this);
