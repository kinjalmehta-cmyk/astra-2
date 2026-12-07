/* Astra homepage: intro sequence, hero animation mount, dashboard sync, navigation, scroll reveals */
(function () {
  'use strict';

  var doc = document, body = doc.body, root = doc.documentElement;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var STAGE_COLORS = ['#3b7bff', '#ff6a1f', '#f2c12e', '#2fd35c'];
  var TAB_RGB = ['0, 36, 130', '130, 44, 0', '120, 92, 0', '0, 96, 28'];

  /* ---------- Side rails: TEST · RUN · EXECUTE ---------- */
  function buildRails() {
    var h = Math.max(body.scrollHeight, window.innerHeight);
    var seq = ['Test', 'Run', 'Execute'];
    doc.querySelectorAll('.rail__labels').forEach(function (el) {
      var html = '', y = 0, i = 0;
      while (y < h) { var w = seq[i % 3]; html += '<span>' + w + '</span><i></i>'; y += w.length * 7.5 + 80; i++; }
      el.innerHTML = html;
    });
  }

  /* ---------- Headline: split into words for the staggered reveal ---------- */
  function splitHeadline() {
    var h1 = doc.querySelector('[data-split]');
    if (!h1) return;
    var delay = 120, step = 38;
    function wrap(node, extraClass) {
      var frag = doc.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(doc.createTextNode(' ')); return; }
        var s = doc.createElement('span');
        s.className = 'w' + (extraClass ? ' ' + extraClass : '');
        s.style.setProperty('--wd', delay); delay += step;
        s.textContent = part; frag.appendChild(s);
      });
      return frag;
    }
    Array.prototype.slice.call(h1.childNodes).forEach(function (n) {
      if (n.nodeType === 3) { if (n.textContent.trim()) h1.replaceChild(wrap(n), n); else if (n.textContent) h1.replaceChild(doc.createTextNode(' '), n); }
      else if (n.nodeType === 1) { var inner = wrap(n); n.textContent = ''; n.appendChild(inner); delay += 60; }
    });
    h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim());
  }

  /* ---------- Navigation ---------- */
  function initNav() {
    var items = doc.querySelectorAll('.nav__item.has-menu');
    var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    function close(item) { item.classList.remove('is-open'); item.querySelector('.nav__trigger').setAttribute('aria-expanded', 'false'); }
    function open(item) {
      items.forEach(function (o) { if (o !== item) close(o); });
      item.classList.add('is-open'); item.querySelector('.nav__trigger').setAttribute('aria-expanded', 'true');
    }
    items.forEach(function (item) {
      var trig = item.querySelector('.nav__trigger'), timer = 0;
      trig.addEventListener('click', function (e) { e.stopPropagation(); item.classList.contains('is-open') ? close(item) : open(item); });
      if (fine) {
        item.addEventListener('mouseenter', function () { clearTimeout(timer); open(item); });
        item.addEventListener('mouseleave', function () { timer = setTimeout(function () { close(item); }, 160); });
      }
      item.addEventListener('keydown', function (e) {
        var links = Array.prototype.slice.call(item.querySelectorAll('.menu__item'));
        var idx = links.indexOf(doc.activeElement);
        if (e.key === 'Escape') { close(item); trig.focus(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); open(item); (links[idx + 1] || links[0]).focus(); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); if (idx > 0) links[idx - 1].focus(); else trig.focus(); }
      });
      item.addEventListener('focusout', function (e) { if (!item.contains(e.relatedTarget)) close(item); });
    });
    doc.addEventListener('click', function () { items.forEach(close); });

    var burger = doc.querySelector('.burger'), mm = doc.getElementById('mobile-menu');
    if (burger && mm) {
      burger.addEventListener('click', function () {
        var openNow = burger.getAttribute('aria-expanded') !== 'true';
        burger.setAttribute('aria-expanded', String(openNow));
        burger.setAttribute('aria-label', openNow ? 'Close menu' : 'Open menu');
        mm.hidden = !openNow;
      });
      doc.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !mm.hidden) { burger.click(); burger.focus(); } });
      window.addEventListener('resize', function () { if (window.innerWidth > 1100 && !mm.hidden) burger.click(); });
    }
  }

  /* ---------- Number tweening ---------- */
  function tween(el, to, dur, delay) {
    var from = parseFloat(el.textContent) || 0, start = 0;
    if (reduced || dur === 0) { el.textContent = to; return; }
    setTimeout(function () {
      function f(now) {
        if (!start) start = now;
        var p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(from + (to - from) * e);
        if (p < 1) requestAnimationFrame(f);
      }
      requestAnimationFrame(f);
    }, delay || 0);
  }
  function flash(el, color) {
    if (reduced) return;
    el.style.setProperty('--flash', color);
    el.classList.add('is-flash');
    setTimeout(function () { el.classList.remove('is-flash'); }, 380);
  }

  /* ---------- Dashboard ---------- */
  var dash = doc.querySelector('.dash');
  var M = {};
  doc.querySelectorAll('[data-metric]').forEach(function (el) { M[el.getAttribute('data-metric')] = el; });
  // State per stage: open findings, still running, grade, recommended actions, completion %, aging growth, latest grade y
  var STATE = [
    { findings: 700, running: 1, grade: 'D', actions: 5, pct: 100, k: 1, gy: 157.69 },
    { findings: 709, running: 1, grade: 'D', actions: 7, pct: 71, k: 1.12, gy: 161.5 },
    { findings: 706, running: 1, grade: 'D', actions: 6, pct: 83, k: 1.07, gy: 159.5 },
    { findings: 703, running: 0, grade: 'C', actions: 3, pct: 100, k: 0.94, gy: 143.5 }
  ];
  var dashLive = false, gradeY = 157.69, gradeAnim = 0;

  function setGradeY(y, animate) {
    var line = dash.querySelector('.grade-line'), area = dash.querySelector('.grade-area'), dot = dash.querySelector('.grade-dot--last');
    function apply(v) {
      line.setAttribute('d', 'M87.32 134.24 L362.29 ' + v.toFixed(2));
      area.setAttribute('d', 'M87.32 134.24 L362.29 ' + v.toFixed(2) + ' V245.01 H87.32 Z');
      dot.setAttribute('cy', v.toFixed(2));
    }
    cancelAnimationFrame(gradeAnim);
    if (!animate || reduced) { gradeY = y; apply(y); return; }
    var from = gradeY, start = 0;
    function f(now) {
      if (!start) start = now;
      var p = Math.min(1, (now - start) / 900), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      gradeY = from + (y - from) * e; apply(gradeY);
      if (p < 1) gradeAnim = requestAnimationFrame(f);
    }
    gradeAnim = requestAnimationFrame(f);
  }

  function applyStage(i, animate) {
    var s = STATE[i], c = STAGE_COLORS[i];
    if (!dash) return;
    dash.setAttribute('data-stage', i);
    dash.setAttribute('data-running', s.running);
    if (String(M.findings.textContent) !== String(s.findings)) { tween(M.findings, s.findings, animate ? 900 : 0); if (animate) flash(M.findings, c); }
    if (String(M.running.textContent) !== String(s.running)) { M.running.textContent = s.running; if (animate) flash(M.running, c); }
    if (M.grade.textContent !== s.grade) { M.grade.textContent = s.grade; if (animate) flash(M.grade, c); }
    if (String(M.actions.textContent) !== String(s.actions)) tween(M.actions, s.actions, animate ? 700 : 0);
    var pctFrom = parseFloat(M.pct.textContent);
    if (pctFrom !== s.pct) {
      if (animate && !reduced) {
        var st = 0;
        (function f(now) { if (!st) st = now; var p = Math.min(1, (now - st) / 1100), e = 1 - Math.pow(1 - p, 3); M.pct.textContent = Math.round(pctFrom + (s.pct - pctFrom) * e) + '%'; if (p < 1) requestAnimationFrame(f); })(performance.now());
      } else M.pct.textContent = s.pct + '%';
    }
    dash.style.setProperty('--pct', s.pct + '%');
    dash.querySelectorAll('.bar').forEach(function (b, idx) { b.style.setProperty('--k', idx < 2 ? s.k : 1 + (s.k - 1) * 0.5); });
    setGradeY(s.gy, animate);
  }

  function enterDashboard() {
    if (!dash || dash.classList.contains('is-in')) return;
    dash.classList.add('is-in');
    dash.querySelectorAll('.dcard').forEach(function (el, i) { el.style.setProperty('--cd', 200 + i * 90); });
    // metric count-up into the final values
    var s = STATE[0];
    M.findings.textContent = '0';
    tween(M.findings, s.findings, 1300, 500);
    setTimeout(function () { dashLive = true; dash.classList.add('is-live'); }, 2200);
  }

  /* ---------- Stage tabs ---------- */
  var tabsWrap = doc.querySelector('.stages');
  var tabs = Array.prototype.slice.call(doc.querySelectorAll('.stage-tab'));
  function setTab(i) {
    tabs.forEach(function (t, k) {
      var on = k === i;
      t.classList.toggle('is-on', on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    });
    tabsWrap.style.setProperty('--i', i);
    tabsWrap.style.setProperty('--stage', STAGE_COLORS[i]);
    tabsWrap.style.setProperty('--tab-rgb', TAB_RGB[i]);
  }

  /* ---------- Hero animation ---------- */
  var astra = null;
  function mountHero() {
    var hero = doc.querySelector('.hero');
    if (!hero || !window.AstraHero) return;
    astra = AstraHero.mount({
      canvas: hero.querySelector('.hero-canvas'),
      host: hero,
      area: hero.querySelector('[data-astra-area]'),
      avoid: [hero.querySelector('.hero__title'), hero.querySelector('.hero__ctas')],
      observe: [doc.querySelector('.stages'), doc.querySelector('.dash')],
      autoplay: false,
      config: { assets: { check: 'assets/icons/check-circle.svg' }, landscape: { mask: 'assets/img/landscape-mask.png', glyphs: 'assets/img/landscape-glyphs.json' } },
      onStage: function (index, progress, changed) {
        if (changed) { setTab(index); if (dashLive || reduced) applyStage(index, !reduced); }
        tabsWrap.style.setProperty('--p', progress.toFixed(3));
      }
    });
    window.astraHero = astra;
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { astra.goto(astra.stageStart(i)); });
      t.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        e.preventDefault();
        var n = (i + d + tabs.length) % tabs.length; tabs[n].focus(); tabs[n].click();
      });
    });
  }

  /* ---------- Scroll reveals ---------- */
  function initReveals() {
    var els = doc.querySelectorAll('[data-reveal]');
    if (!('IntersectionObserver' in window) || reduced) { els.forEach(function (e) { e.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { threshold: 0.18, rootMargin: '0px 0px -8% 0px' });
    els.forEach(function (e) { io.observe(e); });
  }

  /* ---------- Intro sequence (once per page load) ---------- */
  function intro() {
    splitHeadline();
    buildRails();
    initNav();
    initReveals();
    mountHero();

    var fontsReady = doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve();
    var go = false;
    function start() {
      if (go) return; go = true;
      requestAnimationFrame(function () {
        body.classList.add('is-loaded');
        if (reduced) { enterDashboard(); dashLive = true; if (astra) applyStage(0, false); return; }
        // 1) nav → 2) headline words → 3) CTA → 4) link → 5) landscape fades in (CSS)
        // 6) agent + stage labels → 7) dashboard → 8) four-stage loop
        setTimeout(function () { if (astra) astra.play(); }, 1150);
        setTimeout(function () { if (astra) astra.relayout(); }, 1900); // headline words have settled
        var dashTimer = setTimeout(watchDash, 1250);
      });
    }
    fontsReady.then(start); setTimeout(start, 700);

    function watchDash() {
      if (!('IntersectionObserver' in window)) return enterDashboard();
      var io = new IntersectionObserver(function (en) { if (en[0].isIntersecting) { enterDashboard(); io.disconnect(); } }, { threshold: 0.12 });
      io.observe(dash);
    }

    if ('ResizeObserver' in window) new ResizeObserver(buildRails).observe(body);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', intro); else intro();
})();
