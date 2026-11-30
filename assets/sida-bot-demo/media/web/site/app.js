/* Structures Lab Open Day
   Plain JavaScript, no dependencies, no network requests. */
(function () {
  'use strict';

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var SVG_NS = 'http://www.w3.org/2000/svg';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  function svgEl(name, attrs, parent) {
    var el = document.createElementNS(SVG_NS, name);
    if (attrs) { for (var k in attrs) { el.setAttribute(k, attrs[k]); } }
    if (parent) { parent.appendChild(el); }
    return el;
  }
  function setAttrs(el, attrs) { for (var k in attrs) { el.setAttribute(k, attrs[k]); } }
  function r1(v) { return Math.round(v * 10) / 10; }

  /* ------------------------------------------------------------------
     Navigation
     ------------------------------------------------------------------ */
  function initNav() {
    var btn = $('.menu-btn');
    var nav = $('#site-nav');
    if (!btn || !nav) { return; }
    function setOpen(open) {
      nav.classList.toggle('is-open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    btn.addEventListener('click', function () {
      setOpen(btn.getAttribute('aria-expanded') !== 'true');
    });
    nav.addEventListener('click', function (e) {
      if (e.target.closest('a')) { setOpen(false); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
        setOpen(false);
        btn.focus();
      }
    });
  }

  /* ------------------------------------------------------------------
     Hero illustration: a load cycle on the test rig
     ------------------------------------------------------------------ */
  function initRig() {
    var rig = $('#rig');
    if (!rig) { return; }
    var beam = $('#rig-beam'), head = $('#rig-head'), rod = $('#rig-rod');
    var plunger = $('#rig-plunger'), cable = $('#rig-cable');
    var trace = $('#rig-trace'), now = $('#rig-now');
    var loadOut = $('#rig-load'), deflOut = $('#rig-defl');
    var PEAK_KN = 150, PEAK_MM = 6.0, PEAK_PX = 11;

    /* f is the fraction of peak load, 0 to 1. The response is drawn linear-elastic. */
    function draw(f) {
      var d = PEAK_PX * f;
      var c = 2 * d;
      beam.setAttribute('d',
        'M92 262Q222 ' + r1(262 + c) + ' 352 262V286Q222 ' + r1(286 + c) + ' 92 286Z');
      head.setAttribute('transform', 'translate(0 ' + r1(d) + ')');
      rod.setAttribute('height', r1(72 + d));
      plunger.setAttribute('y2', r1(286 + d));
      cable.setAttribute('d', 'M244 ' + r1(247 + d) + ' C 320 ' + r1(247 + d) + ', 368 190, 444 190');
      var tx = r1(463 + 130 * f), ty = r1(316 - 46 * f);
      trace.setAttribute('d', 'M463 316L' + tx + ' ' + ty);
      now.setAttribute('cx', tx);
      now.setAttribute('cy', ty);
      loadOut.textContent = String(Math.round(PEAK_KN * f));
      deflOut.textContent = (PEAK_MM * f).toFixed(1);
    }

    var UP = 4200, HOLD = 1100, DOWN = 2600, REST = 900;
    var TOTAL = UP + HOLD + DOWN + REST;
    function ease(t) { return t * t * (3 - 2 * t); }
    function fraction(ms) {
      var t = ms % TOTAL;
      if (t < UP) { return ease(t / UP); }
      if (t < UP + HOLD) { return 1; }
      if (t < UP + HOLD + DOWN) { return 1 - ease((t - UP - HOLD) / DOWN); }
      return 0;
    }

    var raf = 0, startedAt = 0, elapsed = 0, visible = true;
    function frame(ts) {
      if (!startedAt) { startedAt = ts - elapsed; }
      elapsed = ts - startedAt;
      draw(fraction(elapsed));
      raf = window.requestAnimationFrame(frame);
    }
    function stop() {
      if (raf) { window.cancelAnimationFrame(raf); raf = 0; }
      startedAt = 0;
    }
    function sync() {
      var run = visible && !document.hidden && !reduceMotion.matches;
      if (run && !raf) { raf = window.requestAnimationFrame(frame); }
      if (!run) {
        stop();
        if (reduceMotion.matches) { draw(0.6); }
      }
    }

    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[entries.length - 1].isIntersecting;
        sync();
      }, { threshold: 0.05 }).observe(rig);
    }
    document.addEventListener('visibilitychange', sync);
    if (reduceMotion.addEventListener) { reduceMotion.addEventListener('change', sync); }
    draw(0.6);
    sync();
  }

  /* ------------------------------------------------------------------
     Schedule filter
     ------------------------------------------------------------------ */
  function initSchedule() {
    var chips = $$('.chip[data-filter]');
    var sessions = $$('#sessions .session');
    var status = $('#filter-status');
    var names = { live: 'Live tests', talk: 'Talks', hands: 'Hands-on' };
    if (!chips.length) { return; }

    function apply(filter) {
      var shown = 0, first = true;
      sessions.forEach(function (li) {
        var match = filter === 'all' || li.getAttribute('data-track') === filter;
        li.hidden = !match;
        li.classList.toggle('is-first', match && first);
        if (match) { shown += 1; first = false; }
      });
      chips.forEach(function (c) {
        c.setAttribute('aria-pressed', c.getAttribute('data-filter') === filter ? 'true' : 'false');
      });
      status.textContent = filter === 'all'
        ? 'Showing all ' + sessions.length + ' sessions'
        : 'Showing ' + shown + ' of ' + sessions.length + ' sessions · ' + names[filter];
    }

    chips.forEach(function (chip) {
      chip.addEventListener('click', function () { apply(chip.getAttribute('data-filter')); });
    });

    /* "Reserve" on a session pre-selects it in the sign-up form. */
    $$('.s-link[data-session]').forEach(function (link) {
      link.addEventListener('click', function () {
        var select = $('#f-session');
        if (select) {
          select.value = link.getAttribute('data-session');
          select.dispatchEvent(new Event('change', { bubbles: true }));
        }
        var form = $('#signup-form'), done = $('#signup-done');
        if (form && done && form.hidden) { done.hidden = true; form.hidden = false; }
      });
    });

    apply('all');
  }

  /* ------------------------------------------------------------------
     Beam demo
     Simply supported Euler-Bernoulli beam, single point load.
     Units inside the model: N and mm.
     ------------------------------------------------------------------ */
  var SPAN_MM = 4000;
  var POS_MIN = 0.25, POS_MAX = 3.75, POS_STEP = 0.05, POS_BIG = 0.25;   /* metres */
  var DEFAULTS = { a: 1.4, P: 20, section: 'i200' };

  /* Second moments of area are computed from the stated dimensions (root radii ignored). */
  var SECTIONS = {
    i200: {
      label: 'Steel I-section 200 × 100 × 5.6 × 8.5 mm',
      E: 210000,                                             /* N/mm2 */
      I: (100 * Math.pow(200, 3) - (100 - 5.6) * Math.pow(200 - 2 * 8.5, 3)) / 12,
      depth: 200, tone: '#e9edf9'
    },
    box150: {
      label: 'Steel box 150 × 150 × 6 mm',
      E: 210000,
      I: (Math.pow(150, 4) - Math.pow(150 - 2 * 6, 4)) / 12,
      depth: 150, tone: '#e9edf9'
    },
    glulam: {
      label: 'Glulam timber 115 × 360 mm',
      E: 12600,
      I: 115 * Math.pow(360, 3) / 12,
      depth: 360, tone: '#efd6a8'
    }
  };

  /* Closed-form results. P in N, a in mm; returns mm, N and N·mm. */
  function beamSolve(P, a, L, EI) {
    var b = L - a;
    function deflection(x) {
      if (x <= a) { return P * b * x * (L * L - b * b - x * x) / (6 * L * EI); }
      var xr = L - x;
      return P * a * xr * (L * L - a * a - xr * xr) / (6 * L * EI);
    }
    /* The largest deflection lies in the longer segment. */
    var xMax = a >= b ? Math.sqrt((L * L - b * b) / 3) : L - Math.sqrt((L * L - a * a) / 3);
    var short = Math.min(a, b);
    var dMax = P * short * Math.pow(L * L - short * short, 1.5) / (9 * Math.sqrt(3) * L * EI);
    return {
      deflection: deflection,
      xMax: xMax,
      dMax: dMax,
      mMax: P * a * b / L,
      rA: P * b / L,
      rB: P * a / L,
      slopeA: P * b * (L * L - b * b) / (6 * L * EI),
      slopeB: -P * a * (L * L - a * a) / (6 * L * EI)
    };
  }

  function sig3(v) { return Number(v).toPrecision(3); }

  function initBeam() {
    var svg = $('#beam-svg');
    var stage = $('#beam-stage');
    if (!svg || !stage) { return; }

    var state = { a: DEFAULTS.a, P: DEFAULTS.P, section: DEFAULTS.section };
    var geo = null;

    var magInput = $('#load-mag'), magOut = $('#load-mag-out');
    var radios = $$('input[name="section"]');
    var outDefl = $('#out-defl'), outDeflAt = $('#out-defl-at'), outDeflRatio = $('#out-defl-ratio');
    var outMoment = $('#out-moment'), outRa = $('#out-ra'), outRb = $('#out-rb');
    var note = $('#beam-scale-note');

    Object.keys(SECTIONS).forEach(function (key) {
      var s = SECTIONS[key], el = $('#prop-' + key);
      if (el) {
        el.textContent = 'E ' + (s.E / 1000).toLocaleString('en-US') + ' GPa · I ' +
          Math.round(s.I / 1e4).toLocaleString('en-US') + ' cm⁴';
      }
    });

    /* ---- persistent SVG nodes ---- */
    var capShape = svgEl('text', { 'class': 'b-cap' }, svg);
    var refLine = svgEl('line', { 'class': 'b-ref' }, svg);
    var guide = svgEl('line', { 'class': 'b-guide' }, svg);

    var gMoment = svgEl('g', null, svg);
    var capMoment = svgEl('text', { 'class': 'b-cap' }, gMoment);
    var momentPoly = svgEl('polygon', { 'class': 'b-moment' }, gMoment);
    var momentBase = svgEl('line', { 'class': 'b-moment-base' }, gMoment);
    var momentText = svgEl('text', { 'class': 'b-text b-moment-text b-halo', 'text-anchor': 'middle' }, gMoment);

    var gDim = svgEl('g', null, svg);
    var dimLine = svgEl('path', { 'class': 'b-dim' }, gDim);
    var dimA = svgEl('text', { 'class': 'b-text b-halo', 'text-anchor': 'middle' }, gDim);
    var dimB = svgEl('text', { 'class': 'b-text b-halo', 'text-anchor': 'middle' }, gDim);

    var gSupports = svgEl('g', null, svg);
    var beamPath = svgEl('polyline', { 'class': 'b-beam' }, svg);

    var dLead = svgEl('line', { 'class': 'b-dlead' }, svg);
    var dMark = svgEl('circle', { 'class': 'b-dmark', r: 4.5 }, svg);
    var dText = svgEl('text', { 'class': 'b-text b-dtext b-halo', 'text-anchor': 'middle' }, svg);

    var load = svgEl('g', {
      'class': 'b-load', id: 'beam-load', tabindex: '0', role: 'slider',
      'aria-label': 'Load position along the beam',
      'aria-orientation': 'horizontal',
      'aria-valuemin': POS_MIN, 'aria-valuemax': POS_MAX,
      'aria-describedby': 'beam-hint'
    }, svg);
    var loadHit = svgEl('rect', { 'class': 'b-load-hit' }, load);
    var arrow = svgEl('line', { 'class': 'b-arrow' }, load);
    var arrowHead = svgEl('path', { 'class': 'b-arrow-head' }, load);
    var focusRing = svgEl('circle', { 'class': 'b-focus', r: 21 }, load);
    var grip = svgEl('circle', { 'class': 'b-grip', r: 15 }, load);
    var gripGlyph = svgEl('path', { 'class': 'b-grip-glyph' }, load);
    var loadText = svgEl('text', { 'class': 'b-load-text b-halo' }, load);

    function layout() {
      var cs = window.getComputedStyle(stage);
      var W = Math.round(stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight));
      W = Math.max(280, W);
      var compact = W < 560;
      var y0 = compact ? 140 : 176;
      geo = {
        W: W,
        compact: compact,
        mX: compact ? 30 : 76,
        y0: y0,
        H: compact ? y0 + 250 : y0 + 296,
        dimY: compact ? y0 + 114 : y0 + 140,
        momentCapY: compact ? y0 + 148 : y0 + 178,
        momentY: compact ? y0 + 164 : y0 + 194,
        momentPx: compact ? 48 : 62,          /* height of a 40 kN·m ordinate */
        exaggeration: compact ? 30 : 20,
        arrowMin: compact ? 34 : 42,
        arrowGain: compact ? 40 : 50
      };
      geo.span = geo.W - 2 * geo.mX;
      geo.pxPerMm = geo.span / SPAN_MM;
      setAttrs(svg, { viewBox: '0 0 ' + geo.W + ' ' + geo.H, width: geo.W, height: geo.H });
      svg.style.aspectRatio = geo.W + ' / ' + geo.H;
    }

    function drawSupports(thick) {
      while (gSupports.firstChild) { gSupports.removeChild(gSupports.firstChild); }
      var top = geo.y0 + thick / 2 + 1;
      var h = 22, w = 14;
      [geo.mX, geo.W - geo.mX].forEach(function (x, i) {
        var base = top + h;
        svgEl('path', { 'class': 'b-support', d: 'M' + x + ' ' + top + 'L' + (x + w) + ' ' + base + 'H' + (x - w) + 'Z' }, gSupports);
        var ground = base;
        if (i === 1) {
          svgEl('circle', { 'class': 'b-support', cx: x - 7, cy: base + 5, r: 4 }, gSupports);
          svgEl('circle', { 'class': 'b-support', cx: x + 7, cy: base + 5, r: 4 }, gSupports);
          ground = base + 10;
        }
        svgEl('line', { 'class': 'b-ground', x1: x - 22, x2: x + 22, y1: ground, y2: ground }, gSupports);
        for (var k = -2; k <= 2; k += 1) {
          svgEl('line', { 'class': 'b-hatch', x1: x + k * 9 + 3, y1: ground + 3, x2: x + k * 9 - 3, y2: ground + 9 }, gSupports);
        }
      });
    }

    function render() {
      if (!geo) { layout(); }
      var sec = SECTIONS[state.section];
      var L = SPAN_MM, a = state.a * 1000, P = state.P * 1000;
      var res = beamSolve(P, a, L, sec.E * sec.I);
      var g = geo;
      var k = g.pxPerMm * g.exaggeration;                 /* px per mm of deflection */
      var thick = clamp(Math.round(sec.depth / 22), 7, 16) * (g.compact ? 0.8 : 1);
      function X(mm) { return g.mX + mm * g.pxPerMm; }
      function Y(mm) { return g.y0 + res.deflection(mm) * k; }

      /* captions and reference axis */
      setAttrs(capShape, { x: g.compact ? 18 : 28, y: g.compact ? 26 : 32 });
      capShape.textContent = 'Deflected shape · drawn ×' + g.exaggeration;
      setAttrs(refLine, { x1: g.mX, x2: g.W - g.mX, y1: g.y0, y2: g.y0 });

      /* beam: sampled deflected shape, with short straight overhangs */
      var pts = [], n = 96, over = g.compact ? 8 : 12, overMm = over / g.pxPerMm;
      pts.push(r1(g.mX - over) + ',' + r1(g.y0 - res.slopeA * overMm * k));
      var xs = [];
      for (var i = 0; i <= n; i += 1) { xs.push(L * i / n); }
      xs.push(a, res.xMax);
      xs.sort(function (p, q) { return p - q; });
      xs.forEach(function (x) { pts.push(r1(X(x)) + ',' + r1(Y(x))); });
      pts.push(r1(g.W - g.mX + over) + ',' + r1(g.y0 + res.slopeB * overMm * k));
      setAttrs(beamPath, { points: pts.join(' '), 'stroke-width': thick });
      beamPath.style.stroke = sec.tone;
      drawSupports(thick);

      /* maximum deflection marker */
      var mx = X(res.xMax), my = g.y0 + res.dMax * k;
      setAttrs(dMark, { cx: r1(mx), cy: r1(my) });
      var labelY = my + thick / 2 + (g.compact ? 21 : 24);
      setAttrs(dLead, { x1: r1(mx), x2: r1(mx), y1: r1(my + thick / 2 + 2), y2: r1(labelY - 13) });
      setAttrs(dText, { x: r1(clamp(mx, 72, g.W - 72)), y: r1(labelY) });
      dText.textContent = 'δ max ' + sig3(res.dMax) + ' mm';

      /* load arrow */
      var lx = X(a);
      var tipY = Y(a) - thick / 2 - 2;
      var gripY = g.y0 - thick / 2 - 2 - (g.arrowMin + g.arrowGain * state.P / 40);
      setAttrs(arrow, { x1: r1(lx), x2: r1(lx), y1: r1(gripY), y2: r1(tipY - 9) });
      arrowHead.setAttribute('d', 'M' + r1(lx) + ' ' + r1(tipY) + 'l-7.500 -12h15z');
      setAttrs(grip, { cx: r1(lx), cy: r1(gripY) });
      setAttrs(focusRing, { cx: r1(lx), cy: r1(gripY) });
      gripGlyph.setAttribute('d',
        'M' + r1(lx - 3.5) + ' ' + r1(gripY - 4) + 'l-4 4l4 4M' + r1(lx + 3.5) + ' ' + r1(gripY - 4) + 'l4 4l-4 4');
      setAttrs(loadHit, { x: r1(lx - 26), y: r1(gripY - 26), width: 52, height: r1(tipY - gripY + 30) });
      var labelLeft = lx > g.W - (g.compact ? 110 : 150);
      setAttrs(loadText, {
        x: r1(lx + (labelLeft ? -25 : 25)), y: r1(gripY + 5),
        'text-anchor': labelLeft ? 'end' : 'start'
      });
      loadText.textContent = state.P + ' kN';

      /* dimension line */
      var dy = g.dimY, x0 = g.mX, x1 = g.W - g.mX, t = 5;
      dimLine.setAttribute('d',
        'M' + x0 + ' ' + dy + 'H' + x1 +
        'M' + x0 + ' ' + (dy - t) + 'v' + 2 * t +
        'M' + r1(lx) + ' ' + (dy - t) + 'v' + 2 * t +
        'M' + x1 + ' ' + (dy - t) + 'v' + 2 * t);
      function dimLabel(el, from, to, name, metres) {
        var w = to - from;
        el.textContent = w >= 86 ? name + ' = ' + metres.toFixed(2) + ' m' : (w >= 54 ? metres.toFixed(2) + ' m' : '');
        setAttrs(el, { x: r1((from + to) / 2), y: dy - 9 });
      }
      dimLabel(dimA, x0, lx, 'a', state.a);
      dimLabel(dimB, lx, x1, 'b', SPAN_MM / 1000 - state.a);

      /* bending moment diagram, drawn on the tension side */
      var mh = res.mMax / 40e6 * g.momentPx;
      setAttrs(capMoment, { x: g.compact ? 18 : 28, y: g.momentCapY });
      capMoment.textContent = 'Bending moment';
      setAttrs(momentBase, { x1: x0, x2: x1, y1: g.momentY, y2: g.momentY });
      momentPoly.setAttribute('points',
        x0 + ',' + g.momentY + ' ' + r1(lx) + ',' + r1(g.momentY + mh) + ' ' + x1 + ',' + g.momentY);
      setAttrs(momentText, { x: r1(clamp(lx, 82, g.W - 82)), y: r1(g.momentY + mh + 20) });
      momentText.textContent = 'M max ' + sig3(res.mMax / 1e6) + ' kN·m';
      setAttrs(guide, { x1: r1(lx), x2: r1(lx), y1: r1(Y(a) + thick / 2 + 3), y2: dy - t });

      /* readouts */
      outDefl.textContent = sig3(res.dMax);
      outDeflAt.textContent = 'at ' + (res.xMax / 1000).toFixed(2) + ' m from the left';
      outDeflRatio.textContent = '(span / ' + Math.round(L / res.dMax) + ')';
      outMoment.textContent = sig3(res.mMax / 1e6);
      outRa.textContent = sig3(res.rA / 1000);
      outRb.textContent = sig3(res.rB / 1000);

      /* controls and accessibility state */
      magOut.textContent = state.P + ' kN';
      magInput.style.setProperty('--fill', ((state.P - magInput.min) / (magInput.max - magInput.min) * 100) + '%');
      load.setAttribute('aria-valuenow', state.a.toFixed(2));
      load.setAttribute('aria-valuetext',
        state.P + ' kilonewton load at ' + state.a.toFixed(2) + ' metres from the left support. Maximum deflection ' +
        sig3(res.dMax) + ' millimetres, maximum moment ' + sig3(res.mMax / 1e6) + ' kilonewton metres.');
      svg.setAttribute('aria-label',
        'Simply supported beam, ' + (SPAN_MM / 1000) + ' metres long, ' + sec.label + ', with a movable point load');
      note.textContent = 'Span ' + (SPAN_MM / 1000).toFixed(2) + ' m · load at ' + state.a.toFixed(2) + ' m';
    }

    function setPosition(metres) {
      var snapped = Math.round(clamp(metres, POS_MIN, POS_MAX) / POS_STEP) * POS_STEP;
      snapped = Math.round(snapped * 100) / 100;
      if (snapped !== state.a) { state.a = snapped; render(); }
    }
    function positionFromEvent(e) {
      var rect = svg.getBoundingClientRect();
      var x = (e.clientX - rect.left) * (geo.W / rect.width);
      return (x - geo.mX) / geo.span * (SPAN_MM / 1000);
    }

    /* drag */
    var dragging = false;
    load.addEventListener('pointerdown', function (e) {
      if (e.button !== undefined && e.button !== 0) { return; }
      dragging = true;
      load.classList.add('is-dragging');
      try { load.setPointerCapture(e.pointerId); } catch (err) { /* synthetic pointers cannot be captured */ }
      load.focus({ preventScroll: true });
      e.preventDefault();
    });
    load.addEventListener('touchstart', function (e) { e.preventDefault(); }, { passive: false });
    function onMove(e) { if (dragging) { setPosition(positionFromEvent(e)); } }
    function endDrag() { dragging = false; load.classList.remove('is-dragging'); }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    /* a click anywhere on the drawing moves the load there */
    svg.addEventListener('click', function (e) {
      if (e.target.closest('#beam-load')) { return; }
      setPosition(positionFromEvent(e));
    });

    /* keyboard */
    load.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? POS_BIG : POS_STEP;
      var next = null;
      switch (e.key) {
        case 'ArrowLeft': case 'ArrowDown': next = state.a - step; break;
        case 'ArrowRight': case 'ArrowUp': next = state.a + step; break;
        case 'PageDown': next = state.a - 0.5; break;
        case 'PageUp': next = state.a + 0.5; break;
        case 'Home': next = POS_MIN; break;
        case 'End': next = POS_MAX; break;
        default: return;
      }
      e.preventDefault();
      setPosition(next);
    });

    $('#beam-controls').addEventListener('submit', function (e) { e.preventDefault(); });
    magInput.addEventListener('input', function () {
      state.P = clamp(Math.round(Number(magInput.value)), Number(magInput.min), Number(magInput.max));
      render();
    });
    radios.forEach(function (radio) {
      radio.addEventListener('change', function () {
        if (radio.checked) { state.section = radio.value; render(); }
      });
    });
    $('#beam-reset').addEventListener('click', function () {
      state.a = DEFAULTS.a; state.P = DEFAULTS.P; state.section = DEFAULTS.section;
      magInput.value = String(DEFAULTS.P);
      radios.forEach(function (radio) { radio.checked = radio.value === DEFAULTS.section; });
      render();
    });

    /* keep the drawing crisp at every width */
    var lastW = 0;
    function relayout() {
      layout();
      if (geo.W !== lastW) { lastW = geo.W; render(); }
    }
    if ('ResizeObserver' in window) {
      new ResizeObserver(relayout).observe(stage);
    } else {
      window.addEventListener('resize', relayout);
    }

    magInput.value = String(state.P);
    radios.forEach(function (radio) { radio.checked = radio.value === state.section; });
    relayout();
  }

  /* ------------------------------------------------------------------
     Sign-up form
     ------------------------------------------------------------------ */
  function initForm() {
    var form = $('#signup-form');
    var done = $('#signup-done');
    if (!form || !done) { return; }

    var fields = {
      name: {
        el: $('#f-name'), err: $('#err-name'),
        check: function (v) {
          v = v.trim();
          if (!v) { return 'Enter your name so we know who to expect.'; }
          if (v.length < 2) { return 'That name looks too short. Enter at least 2 characters.'; }
          return '';
        }
      },
      email: {
        el: $('#f-email'), err: $('#err-email'),
        check: function (v) {
          v = v.trim();
          if (!v) { return 'Enter your email address.'; }
          if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
            return 'Enter an email address in the form name@example.org.';
          }
          return '';
        }
      },
      session: {
        el: $('#f-session'), err: $('#err-session'),
        check: function (v) { return v ? '' : 'Choose the session you most want to see.'; }
      },
      visitors: {
        el: $('#f-visitors'), err: $('#err-visitors'),
        check: function (v) {
          var n = Number(v);
          if (v.trim() === '' || !Number.isInteger(n) || n < 1 || n > 6) {
            return 'Enter a whole number from 1 to 6.';
          }
          return '';
        }
      }
    };
    var order = ['name', 'email', 'session', 'visitors'];
    var attempted = false;

    function validateField(key) {
      var f = fields[key];
      var message = f.check(f.el.value);
      f.err.textContent = message;
      f.err.classList.toggle('is-shown', Boolean(message));
      if (message) { f.el.setAttribute('aria-invalid', 'true'); } else { f.el.removeAttribute('aria-invalid'); }
      return !message;
    }

    order.forEach(function (key) {
      var f = fields[key];
      function live() { if (attempted || f.el.hasAttribute('aria-invalid')) { validateField(key); } }
      f.el.addEventListener('input', live);
      f.el.addEventListener('change', live);
      f.el.addEventListener('blur', function () {
        if (attempted || f.el.value.trim() !== '') { validateField(key); }
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      attempted = true;
      var firstBad = null;
      order.forEach(function (key) {
        if (!validateField(key) && !firstBad) { firstBad = fields[key].el; }
      });
      if (firstBad) { firstBad.focus(); return; }

      var select = fields.session.el;
      var count = Number(fields.visitors.el.value);
      $('#done-name').textContent = fields.name.el.value.trim();
      $('#done-email').textContent = fields.email.el.value.trim();
      $('#done-session').textContent = select.options[select.selectedIndex].textContent;
      $('#done-visitors').textContent = String(count);
      $('#done-lead').textContent = 'We have saved ' + (count === 1 ? 'a place' : count + ' places') +
        ' for you. See you on 14 March.';
      form.hidden = true;
      done.hidden = false;
      done.focus();
    });

    $('#done-edit').addEventListener('click', function () {
      done.hidden = true;
      form.hidden = false;
      fields.name.el.focus();
    });
  }

  function start() {
    initNav();
    initRig();
    initSchedule();
    initBeam();
    initForm();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
}());
