/* Draw the steel-frame example at a supplied chapter, progress and viewing angle.
 * Node triples use 6 m grid units. Member triples store their 1-based end nodes and section ID.
 * The displacement triples contain SODA's UX, UY and UZ in units of 10⁻⁵ m.
 */
(function (global) {
  'use strict';

var N=[0,0,0,0,0,1,0,0,2,0,1,1,0,1,2,0,2,1,0,2,2,0,3,0,0,3,1,0,3,2,1,0,0,2,0,0,3,0,0,4,0,0,5,0,0,6,0,0,7,0,0,8,0,0,1,0,1,2,0,1,3,0,1,4,0,1,5,0,1,6,0,1,7,0,1,8,0,1,1,0,2,2,0,2,3,0,2,4,0,2,5,0,2,6,0,2,7,0,2,8,0,2,1,1,1,2,1,1,3,1,1,4,1,1,5,1,1,6,1,1,7,1,1,8,1,1,1,1,2,2,1,2,3,1,2,4,1,2,5,1,2,6,1,2,7,1,2,8,1,2,1,2,1,2,2,1,3,2,1,4,2,1,5,2,1,6,2,1,7,2,1,8,2,1,1,2,2,2,2,2,3,2,2,4,2,2,5,2,2,6,2,2,7,2,2,8,2,2,1,3,0,2,3,0,3,3,0,4,3,0,5,3,0,6,3,0,7,3,0,8,3,0,1,3,1,2,3,1,3,3,1,4,3,1,5,3,1,6,3,1,7,3,1,8,3,1,1,3,2,2,3,2,3,3,2,4,3,2,5,3,2,6,3,2,7,3,2,8,3,2];
var M=[2,4,1,4,6,1,6,9,1,3,5,3,5,7,3,7,10,3,3,2,5,2,1,5,10,9,5,9,8,5,7,6,5,5,4,5,19,35,1,20,36,1,21,37,1,22,38,1,23,39,1,24,40,1,25,41,1,26,42,1,35,51,1,36,52,1,37,53,1,38,54,1,39,55,1,40,56,1,41,57,1,42,58,1,51,75,1,52,76,1,53,77,1,54,78,1,55,79,1,56,80,1,57,81,1,58,82,1,27,43,3,28,44,3,29,45,3,30,46,3,31,47,3,32,48,3,33,49,3,34,50,3,43,59,3,44,60,3,45,61,3,46,62,3,47,63,3,48,64,3,49,65,3,50,66,3,59,83,3,60,84,3,61,85,3,62,86,3,63,87,3,64,88,3,65,89,3,66,90,3,27,19,5,28,20,5,29,21,5,30,22,5,31,23,5,32,24,5,33,25,5,34,26,5,19,11,5,20,12,5,21,13,5,22,14,5,23,15,5,24,16,5,25,17,5,26,18,5,83,75,5,84,76,5,85,77,5,86,78,5,87,79,5,88,80,5,89,81,5,90,82,5,75,67,5,76,68,5,77,69,5,78,70,5,79,71,5,80,72,5,81,73,5,82,74,5,59,51,5,60,52,5,61,53,5,62,54,5,63,55,5,64,56,5,65,57,5,66,58,5,43,35,5,44,36,5,45,37,5,46,38,5,47,39,5,48,40,5,49,41,5,50,42,5,26,25,2,25,24,2,24,23,2,23,22,2,22,21,2,21,20,2,20,19,2,19,2,2,82,81,2,81,80,2,80,79,2,79,78,2,78,77,2,77,76,2,76,75,2,75,9,2,34,33,4,33,32,4,32,31,4,31,30,4,30,29,4,29,28,4,28,27,4,27,3,4,90,89,4,89,88,4,88,87,4,87,86,4,86,85,4,85,84,4,84,83,4,83,10,4,50,49,4,49,48,4,48,47,4,47,46,4,46,45,4,45,44,4,44,43,4,43,5,4,66,65,4,65,64,4,64,63,4,63,62,4,62,61,4,61,60,4,60,59,4,59,7,4,42,41,2,41,40,2,40,39,2,39,38,2,38,37,2,37,36,2,36,35,2,35,4,2,58,57,2,57,56,2,56,55,2,55,54,2,54,53,2,53,52,2,52,51,2,51,6,2,67,9,6,9,83,6,8,75,6,75,10,6,11,2,6,2,27,6,1,19,6,19,3,6,27,5,6,5,59,6,59,10,6,83,7,6,7,43,6,43,3,6,19,4,6,4,51,6,51,9,6,75,6,6,6,35,6,35,2,6];
var DISP=[0,0,0,5.614,-6.594,-21.05,22.19,17.04,-28.11,12.33,-3.359,-717.6,11.02,7.794,-716.9,12.33,3.359,-717.6,11.02,-7.794,-716.9,0,0,0,5.614,6.594,-21.05,22.19,-17.04,-28.11,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,9.662,-11.59,-35.75,9.789,-11.77,-35.87,9.896,-11.77,-35.87,9.983,-11.77,-35.87,10.05,-11.77,-35.87,10.1,-11.77,-35.87,10.14,-11.77,-35.87,10.15,-6.768,-21.13,26.57,30.09,-47.46,26.4,30.74,-47.39,26.25,30.74,-47.39,26.12,30.74,-47.39,26.03,30.74,-47.39,25.95,30.74,-47.39,25.91,30.74,-47.39,25.88,17.67,-27.99,10.37,-5.871,-1230,10.36,-5.916,-1205,10.36,-5.916,-1205,10.36,-5.916,-1205,10.35,-5.916,-1205,10.35,-5.916,-1205,10.35,-5.916,-1205,10.35,-3.399,-692.3,18.77,13.81,-1228,18.8,14.17,-1203,18.82,14.17,-1203,18.84,14.17,-1203,18.86,14.17,-1203,18.87,14.17,-1203,18.88,14.17,-1203,18.88,8.142,-691.5,10.37,5.871,-1230,10.36,5.916,-1205,10.36,5.916,-1205,10.36,5.916,-1205,10.35,5.916,-1205,10.35,5.916,-1205,10.35,5.916,-1205,10.35,3.399,-692.3,18.77,-13.81,-1228,18.8,-14.17,-1203,18.82,-14.17,-1203,18.84,-14.17,-1203,18.86,-14.17,-1203,18.87,-14.17,-1203,18.88,-14.17,-1203,18.88,-8.142,-691.5,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,9.662,11.59,-35.75,9.789,11.77,-35.87,9.896,11.77,-35.87,9.983,11.77,-35.87,10.05,11.77,-35.87,10.1,11.77,-35.87,10.14,11.77,-35.87,10.15,6.768,-21.13,26.57,-30.09,-47.46,26.4,-30.74,-47.39,26.25,-30.74,-47.39,26.12,-30.74,-47.39,26.03,-30.74,-47.39,25.95,-30.74,-47.39,25.91,-30.74,-47.39,25.88,-17.67,-27.99];

  /* supports (pinned, 1-based node ids) */
  var SUP = [1, 8, 11, 12, 13, 14, 15, 16, 17, 18, 67, 68, 69, 70, 71, 72, 73, 74];
  /* display magnification of solver displacements */
  var DEFLECT_SCALE = 150;
  /* checked members, 1-based member order: beam 13, column 70 */
  var INSP_BEAM = 12, INSP_COL = 69;

  var GRID = 6;
  var BASE_AZ = -1.05;   /* resting azimuth (rad) */
  var PITCH = 0.5;       /* elevation (rad) */
  var LIGHT = norm3([-0.42, -0.72, 0.55]);

  /* per-section render profile: true depth h and width b (m) + colour role */
  var SEC = [
    null,
    { h: 0.9210, b: 0.4205, role: 0 },  /* 1 MB1-UB914X419X388   warm white */
    { h: 0.6122, b: 0.2290, role: 1 },  /* 2 SB1-UB610X229X125   pale steel */
    { h: 0.7698, b: 0.2680, role: 0 },  /* 3 MB2-UB762X267X197   warm white */
    { h: 0.3550, b: 0.1715, role: 1 },  /* 4 SB2-UB356X171X51    pale steel */
    { h: 0.4190, b: 0.4070, role: 2 },  /* 5 C-UC356X406X393     column steel */
    { h: 0.2000, b: 0.2000, role: 3 }   /* 6 BR-L200x200x18      brace */
  ];

  var ROLE = [
    { base: [238, 229, 209], dark: [88, 104, 114], edge: '255,250,240' },
    { base: [172, 189, 201], dark: [64, 84, 96], edge: '228,240,246' },
    { base: [158, 177, 188], dark: [58, 78, 90], edge: '224,236,242' },
    { base: [118, 146, 155], dark: [70, 96, 104], edge: '196,216,222' }
  ];
  var AMBER = { base: [255, 168, 74], dark: [124, 62, 22] };
  var FOG = [26, 54, 66];
  var GRIDC = '127,216,207';

  /* ---- static model build -------------------------------------------- */

  function norm3(v) {
    var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    return l > 1e-9 ? [v[0] / l, v[1] / l, v[2] / l] : null;
  }
  function cross3(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function nodeXYZ(id) {
    var k = (id - 1) * 3;
    return [N[k] * GRID, N[k + 1] * GRID, N[k + 2] * GRID];
  }
  function dispXYZ(id) {
    var k = (id - 1) * 3;
    return [DISP[k] * 1e-5, DISP[k + 1] * 1e-5, DISP[k + 2] * 1e-5];
  }

  var MEM = [];
  var XMAX = 0, YMAX = 0, ZMAX = 0;
  (function build() {
    for (var g = 0; g < N.length; g += 3) {
      if (N[g] * GRID > XMAX) XMAX = N[g] * GRID;
      if (N[g + 1] * GRID > YMAX) YMAX = N[g + 1] * GRID;
      if (N[g + 2] * GRID > ZMAX) ZMAX = N[g + 2] * GRID;
    }
    for (var i = 0; i < M.length / 3; i++) {
      var s = M[i * 3], e = M[i * 3 + 1], sec = M[i * 3 + 2];
      var a = nodeXYZ(s), b = nodeXYZ(e), sd = SEC[sec];
      var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
      var u, v, d = norm3([dx, dy, dz]) || [0, 0, 1];
      if (dx === 0 && dy === 0) { u = [1, 0, 0]; v = [0, 1, 0]; }
      else if (dz === 0 && dy === 0) { u = [0, 1, 0]; v = [0, 0, 1]; }
      else if (dz === 0 && dx === 0) { u = [1, 0, 0]; v = [0, 0, 1]; }
      else { u = norm3(cross3(d, [0, 0, 1])) || [1, 0, 0]; v = norm3(cross3(d, u)) || [0, 0, 1]; }
      MEM.push({
        a: a, b: b, u: u, v: v, d: d,
        hh: sd.h / 2, bh: sd.b / 2, role: sd.role,
        lw: 0.42 + sd.h * 0.62,
        mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2],
        midX: (a[0] + b[0]) / 2, midZ: (a[2] + b[2]) / 2
      });
    }
  })();

  var NODES = [];
  for (var nn = 0; nn < N.length / 3; nn++) NODES.push({ p: nodeXYZ(nn + 1), sup: false });
  for (var si = 0; si < SUP.length; si++) NODES[SUP[si] - 1].sup = true;

  /* ---- small helpers --------------------------------------------------- */

  function clamp01(t) { return t < 0 ? 0 : t > 1 ? 1 : t; }
  function seg(p, a, b) {
    var t = clamp01((p - a) / (b - a));
    return t * t * (3 - 2 * t);
  }
  function mix(a, b, t) { return t <= 0 ? a : t >= 1 ? b : a + (b - a) * t; }
  function mix3(c, d, t) {
    return [c[0] + (d[0] - c[0]) * t, c[1] + (d[1] - c[1]) * t, c[2] + (d[2] - c[2]) * t];
  }
  function rgba(rgb, a) { return 'rgba(' + (rgb[0] | 0) + ',' + (rgb[1] | 0) + ',' + (rgb[2] | 0) + ',' + a + ')'; }

  /* convex hull of a small point set (monotone chain) */
  function hull(pts) {
    var p = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
    var n = p.length, i, lo = [], up = [];
    for (i = 0; i < n; i++) {
      while (lo.length > 1 && (lo[lo.length - 1][0] - lo[lo.length - 2][0]) * (p[i][1] - lo[lo.length - 2][1]) -
              (lo[lo.length - 1][1] - lo[lo.length - 2][1]) * (p[i][0] - lo[lo.length - 2][0]) <= 0) lo.pop();
      lo.push(p[i]);
    }
    for (i = n - 1; i >= 0; i--) {
      while (up.length > 1 && (up[up.length - 1][0] - up[up.length - 2][0]) * (p[i][1] - up[up.length - 2][1]) -
              (up[up.length - 1][1] - up[up.length - 2][1]) * (p[i][0] - up[up.length - 2][0]) <= 0) up.pop();
      up.push(p[i]);
    }
    lo.pop(); up.pop();
    return lo.concat(up);
  }

  /* ---- mount / draw ---------------------------------------------------- */

  function mount(canvas) {
    var ctx = null, alive = true;
    if (canvas && typeof canvas.getContext === 'function') ctx = canvas.getContext('2d');

    /* scratch */
    var P = new Array(8), order = [], depths = new Float64Array(MEM.length);
    var pr = [0, 0], pr2 = [0, 0];

    function draw(opts) {
      if (!alive || !ctx || !canvas || canvas.width < 4 || canvas.height < 4) return;
      opts = opts || {};
      var stage = Math.max(0, Math.min(3, Math.round(opts.stage || 0)));
      var prog = clamp01(opts.progress || 0);
      var yaw = Math.max(-0.6, Math.min(0.6, opts.yaw || 0));
      var reduced = !!opts.reduced;

      /* chapter channels — continuous at every boundary */
      var gridA, footA, baseB, nodeA, roofA, ovlA, oFront, beamE, colE, dims, sweepZ;
      if (stage === 0) {
        gridA = 0.55 + 0.45 * seg(prog, 0, 0.25);
        footA = seg(prog, 0, 0.15);
        dims = seg(prog, 0.05, 0.3);
        sweepZ = -1 + 14.4 * prog;   /* reaches 13.4 at prog 1: every level fully inked */
        baseB = 1; nodeA = 1; roofA = seg(prog, 0.72, 1);
        ovlA = 0; oFront = 0; beamE = 0; colE = 0;
      } else if (stage === 1) {
        var dT = seg(prog, 0, 0.22);
        baseB = mix(1, 0.45, dT);
        gridA = mix(1, 0.55, dT);
        footA = mix(1, 0.6, dT);
        nodeA = mix(1, 0.35, dT);
        roofA = mix(1, 0.12, dT);
        dims = 1 - dT;
        sweepZ = 99;
        ovlA = 0.95 * seg(prog, 0.1, 0.32);
        oFront = -6 + 60 * seg(prog, 0.16, 0.92);
        beamE = 0; colE = 0;
      } else if (stage === 2) {
        var fO = 1 - seg(prog, 0, 0.12);
        var rec = seg(prog, 0.1, 0.34);
        ovlA = 0.95 * fO; oFront = 60;
        baseB = mix(0.45, 0.6, rec);
        gridA = mix(0.55, 0.7, rec);
        footA = mix(0.6, 0.75, rec);
        nodeA = mix(0.35, 0.5, rec);
        roofA = mix(0.12, 0.18, rec);
        dims = 0; sweepZ = 99;
        beamE = seg(prog, 0.16, 0.42) * (1 - seg(prog, 0.52, 0.68));
        colE = seg(prog, 0.5, 0.78);
      } else {
        var set = seg(prog, 0, 0.42);
        colE = 1 - set; beamE = 0;
        ovlA = 0; oFront = 0; dims = set; sweepZ = 99;
        baseB = mix(0.6, 1, set);
        gridA = mix(0.7, 0.85, set);
        footA = mix(0.75, 0.95, set);
        nodeA = mix(0.5, 0.9, set);
        roofA = mix(0.18, 0.4, set);
      }
      var inspE = Math.max(beamE, colE);
      var othersDim = 1 - 0.33 * inspE;

      /* view */
      var az = BASE_AZ + yaw;
      var ca = Math.cos(az), sa = Math.sin(az);
      var pitch = stage === 0 && !reduced ? PITCH + 0.42 * (1 - seg(prog, 0.12, 0.82)) : PITCH;
      var cp = Math.cos(pitch), sp = Math.sin(pitch);
      var w = canvas.width, h = canvas.height;

      function project(x, y, z, out) {
        out[0] = ox + s * (-sa * x + ca * y);
        out[1] = oy - s * (-ca * sp * x - sa * sp * y + cp * z);
      }

      /* fit: model box (+ deflection allowance while the overlay is up) */
      var fitA = Math.max(ovlA, inspE * 0.2);
      var mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9, c, i;
      for (i = 0; i < 8; i++) {
        var x = (i & 1) ? XMAX : 0, y = (i & 2) ? YMAX : 0, z = (i & 4) ? ZMAX : 0;
        var sx = -sa * x + ca * y, sy = -ca * sp * x - sa * sp * y + cp * z;
        if (sx < mnx) mnx = sx; if (sx > mxx) mxx = sx;
        if (sy < mny) mny = sy; if (sy > mxy) mxy = sy;
      }
      mnx -= 0.7; mxx += 0.7; mxy += 0.7;
      /* 150x stays inside the box (max sag 1.845 m at mid-height); the small
       * allowance only covers UX/UY x 150 and the marker leaders. */
      mny -= 0.7 + 0.12 * fitA;  /* UX/UY x 150 ~ 0.05 m + marker room */
      var pad = Math.max(14, Math.min(w, h) * 0.075);
      var s = Math.min((w - 2 * pad) / (mxx - mnx), (h - 2 * pad) / (mxy - mny));
      var ox = w / 2 - s * (mnx + mxx) / 2;
      var oy = h / 2 + s * (mny + mxy) / 2;
      var sf = Math.max(0.55, Math.min(1.7, s / 4.7));

      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      /* ---- ground: shadow, footprint, blueprint grid ------------------- */

      if (footA > 0.004) {
        project(0, 0, 0, pr); var f00 = [pr[0], pr[1]];
        project(XMAX, 0, 0, pr); var fx0 = [pr[0], pr[1]];
        project(XMAX, YMAX, 0, pr); var fxy = [pr[0], pr[1]];
        project(0, YMAX, 0, pr); var f0y = [pr[0], pr[1]];
        ctx.beginPath();
        ctx.moveTo(f00[0], f00[1]); ctx.lineTo(fx0[0], fx0[1]);
        ctx.lineTo(fxy[0], fxy[1]); ctx.lineTo(f0y[0], f0y[1]);
        ctx.closePath();
        ctx.fillStyle = rgba([4, 12, 17], 0.34 * footA);
        ctx.fill();
        var fcx = (f00[0] + fxy[0]) / 2, fcy = (f00[1] + fxy[1]) / 2;
        var fr = Math.max(40, Math.hypot(fxy[0] - fcx, fxy[1] - fcy) * 1.05);
        var gr = ctx.createRadialGradient(fcx, fcy, 0, fcx, fcy, fr);
        gr.addColorStop(0, rgba([8, 26, 34], 0.30 * footA));
        gr.addColorStop(1, 'rgba(8,26,34,0)');
        ctx.fillStyle = gr;
        ctx.fill();
      }

      if (gridA > 0.004) {
        ctx.lineWidth = 0.6 * sf;
        ctx.beginPath();
        for (i = 0; i <= XMAX; i += GRID) {
          if (i === 0 || i === XMAX) continue;
          project(i, 0, 0, pr); ctx.moveTo(pr[0], pr[1]);
          project(i, YMAX, 0, pr); ctx.lineTo(pr[0], pr[1]);
        }
        for (i = 0; i <= YMAX; i += GRID) {
          if (i === 0 || i === YMAX) continue;
          project(0, i, 0, pr); ctx.moveTo(pr[0], pr[1]);
          project(XMAX, i, 0, pr); ctx.lineTo(pr[0], pr[1]);
        }
        ctx.strokeStyle = 'rgba(' + GRIDC + ',' + (0.11 * gridA) + ')';
        ctx.stroke();
        ctx.beginPath();
        project(0, 0, 0, pr); ctx.moveTo(pr[0], pr[1]);
        project(XMAX, 0, 0, pr); ctx.lineTo(pr[0], pr[1]);
        project(XMAX, YMAX, 0, pr); ctx.lineTo(pr[0], pr[1]);
        project(0, YMAX, 0, pr); ctx.lineTo(pr[0], pr[1]);
        ctx.closePath();
        ctx.strokeStyle = 'rgba(' + GRIDC + ',' + (0.22 * gridA) + ')';
        ctx.stroke();
      }

      /* ---- axis triad + dimensions (letters and metres only) ------------- */

      if (dims > 0.01 && w >= 520) {
        var inkA = 0.55 * dims;
        ctx.strokeStyle = 'rgba(' + GRIDC + ',' + inkA + ')';
        ctx.fillStyle = 'rgba(' + GRIDC + ',' + inkA + ')';
        ctx.lineWidth = 0.9 * sf;
        ctx.font = Math.max(9, Math.round(10 * sf)) + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        /* triad outside the front-left corner */
        project(-2.6, -2.6, 0, pr); var t0 = [pr[0], pr[1]];
        project(1.6, -2.6, 0, pr); ctx.beginPath(); ctx.moveTo(t0[0], t0[1]); ctx.lineTo(pr[0], pr[1]); ctx.stroke();
        project(3.0, -2.6, 0, pr); ctx.fillText('X', pr[0], pr[1] + 3);
        project(-2.6, 1.6, 0, pr); ctx.beginPath(); ctx.moveTo(t0[0], t0[1]); ctx.lineTo(pr[0], pr[1]); ctx.stroke();
        project(-2.6, 3.0, 0, pr); ctx.fillText('Y', pr[0] + 8, pr[1] + 3);
        project(-2.6, -2.6, 3.0, pr); ctx.beginPath(); ctx.moveTo(t0[0], t0[1]); ctx.lineTo(pr[0], pr[1]); ctx.stroke();
        ctx.fillText('Z', pr[0] - 6, pr[1] - 4);
        /* X dimension under the front facade */
        ctx.beginPath();
        project(0, -2.6, 0, pr); var dA = [pr[0], pr[1]];
        project(XMAX, -2.6, 0, pr); var dB = [pr[0], pr[1]];
        ctx.moveTo(dA[0], dA[1]); ctx.lineTo(dB[0], dB[1]);
        project(0, -2.2, 0, pr); ctx.moveTo(pr[0], pr[1]);
        project(0, -3.0, 0, pr); ctx.lineTo(pr[0], pr[1]);
        project(XMAX, -2.2, 0, pr); ctx.moveTo(pr[0], pr[1]);
        project(XMAX, -3.0, 0, pr); ctx.lineTo(pr[0], pr[1]);
        ctx.stroke();
        project(XMAX / 2, -2.6, 0, pr);
        ctx.fillText(XMAX + ' m', pr[0], pr[1] + 11 * sf + 3);
        /* Y dimension along the left */
        ctx.beginPath();
        project(-2.6, 0, 0, pr); var eA = [pr[0], pr[1]];
        project(-2.6, YMAX, 0, pr); var eB = [pr[0], pr[1]];
        ctx.moveTo(eA[0], eA[1]); ctx.lineTo(eB[0], eB[1]);
        project(-2.2, 0, 0, pr); ctx.moveTo(pr[0], pr[1]);
        project(-3.0, 0, 0, pr); ctx.lineTo(pr[0], pr[1]);
        project(-2.2, YMAX, 0, pr); ctx.moveTo(pr[0], pr[1]);
        project(-3.0, YMAX, 0, pr); ctx.lineTo(pr[0], pr[1]);
        ctx.stroke();
        project(-2.6, YMAX / 2, 0, pr);
        ctx.fillText(YMAX + ' m', pr[0] - 12 * sf, pr[1] + 3);
      }

      /* ---- inspection spotlights (under the frame) ---------------------- */

      function spotlight(mi, E) {
        if (E < 0.02) return;
        var m = MEM[mi];
        project(m.mid[0], m.mid[1], m.mid[2], pr);
        var len = Math.hypot(m.b[0] - m.a[0], m.b[1] - m.a[1], m.b[2] - m.a[2]) * s;
        var r = Math.max(30, len * 0.85);
        var g = ctx.createRadialGradient(pr[0], pr[1], 0, pr[0], pr[1], r);
        g.addColorStop(0, rgba([255, 160, 70], 0.14 * E));
        g.addColorStop(1, 'rgba(255,160,70,0)');
        ctx.beginPath(); ctx.arc(pr[0], pr[1], r, 0, 6.2832);
        ctx.fillStyle = g; ctx.fill();
      }
      spotlight(INSP_BEAM, beamE);
      spotlight(INSP_COL, colE);

      /* ---- roof plane --------------------------------------------------- */

      if (roofA > 0.004) {
        ctx.beginPath();
        project(0, 0, ZMAX, pr); ctx.moveTo(pr[0], pr[1]);
        project(XMAX, 0, ZMAX, pr); ctx.lineTo(pr[0], pr[1]);
        project(XMAX, YMAX, ZMAX, pr); ctx.lineTo(pr[0], pr[1]);
        project(0, YMAX, ZMAX, pr); ctx.lineTo(pr[0], pr[1]);
        ctx.closePath();
        ctx.fillStyle = rgba([126, 214, 201], 0.05 * roofA);
        ctx.fill();
        ctx.strokeStyle = 'rgba(' + GRIDC + ',' + (0.18 * roofA) + ')';
        ctx.lineWidth = 0.7 * sf;
        ctx.stroke();
      }

      /* ---- members, painter-sorted -------------------------------------- */

      var dMin = 1e9, dMax = -1e9, k;
      for (i = 0; i < MEM.length; i++) {
        var m2 = MEM[i];
        var dep = ca * cp * m2.mid[0] + sa * cp * m2.mid[1] + sp * m2.mid[2];
        depths[i] = dep;
        if (dep < dMin) dMin = dep;
        if (dep > dMax) dMax = dep;
        order[i] = i;
      }
      order.sort(function (a, b) { return depths[a] - depths[b]; });
      var dSpan = Math.max(1e-6, dMax - dMin);
      var dvx = ca * cp, dvy = sa * cp, dvz = sp;

      var FACEI = [[1, 2, 6, 5, 1, 0], [3, 0, 4, 7, -1, 0], [2, 3, 7, 6, 0, 1], [0, 1, 5, 4, 0, -1]];

      for (k = 0; k < order.length; k++) {
        var mi = order[k], m = MEM[mi];
        var insp = mi === INSP_BEAM ? beamE : (mi === INSP_COL ? colE : 0);
        var t0 = sweepZ >= 99 ? 0 : clamp01((m.midZ - (sweepZ - 1.4)) / 2.8);
        var rev = sweepZ >= 99 ? 1 : 1 - t0 * t0 * (3 - 2 * t0);
        var bright = baseB * (0.62 + 0.38 * rev) * (insp > 0 ? 1 : othersDim);
        if (insp > 0) bright = Math.max(bright, 0.72 + 0.28 * insp);  /* spotlighted member stays lit */
        if (bright < 0.02) continue;

        var fogT = 0.42 * (1 - (depths[mi] - dMin) / dSpan) * (1 - 0.75 * insp);
        var role = ROLE[m.role];
        var cb = role.base, cd = role.dark;
        if (insp > 0) { cb = mix3(cb, AMBER.base, insp); cd = mix3(cd, AMBER.dark, insp); }

        /* 8 corners */
        var q;
        for (q = 0; q < 4; q++) {
          var su = (q === 1 || q === 2) ? m.bh : -m.bh;
          var sv = (q === 2 || q === 3) ? m.hh : -m.hh;
          project(m.a[0] + su * m.u[0] + sv * m.v[0], m.a[1] + su * m.u[1] + sv * m.v[1], m.a[2] + su * m.u[2] + sv * m.v[2], pr);
          P[q] = [pr[0], pr[1]];
          project(m.b[0] + su * m.u[0] + sv * m.v[0], m.b[1] + su * m.u[1] + sv * m.v[1], m.b[2] + su * m.u[2] + sv * m.v[2], pr);
          P[q + 4] = [pr[0], pr[1]];
        }

        /* side faces, backface-culled and lit */
        for (q = 0; q < 4; q++) {
          var f = FACEI[q];
          var nx = m.u[0] * f[4] + m.v[0] * f[5], ny = m.u[1] * f[4] + m.v[1] * f[5], nz = m.u[2] * f[4] + m.v[2] * f[5];
          if (nx * dvx + ny * dvy + nz * dvz <= 0) continue;
          var diff = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
          var shade = (0.40 + 0.60 * diff) * (1 - 0.25 * insp) + 0.25 * insp;
          var col = mix3(mix3(cd, cb, shade), FOG, fogT);
          ctx.beginPath();
          ctx.moveTo(P[f[0]][0], P[f[0]][1]); ctx.lineTo(P[f[1]][0], P[f[1]][1]);
          ctx.lineTo(P[f[2]][0], P[f[2]][1]); ctx.lineTo(P[f[3]][0], P[f[3]][1]);
          ctx.closePath();
          ctx.fillStyle = rgba([col[0] * bright, col[1] * bright, col[2] * bright], 1);
          ctx.fill();
        }
        /* end caps when they face the camera */
        if (m.d[0] * dvx + m.d[1] * dvy + m.d[2] * dvz < 0) {
          ctx.beginPath();
          ctx.moveTo(P[0][0], P[0][1]); ctx.lineTo(P[1][0], P[1][1]);
          ctx.lineTo(P[2][0], P[2][1]); ctx.lineTo(P[3][0], P[3][1]);
          ctx.closePath();
          ctx.fillStyle = rgba(mix3(mix3(cd, cb, 0.34), FOG, fogT).map(function (c) { return c * bright; }), 1);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(P[4][0], P[4][1]); ctx.lineTo(P[7][0], P[7][1]);
          ctx.lineTo(P[6][0], P[6][1]); ctx.lineTo(P[5][0], P[5][1]);
          ctx.closePath();
          ctx.fillStyle = rgba(mix3(mix3(cd, cb, 0.34), FOG, fogT).map(function (c) { return c * bright; }), 1);
          ctx.fill();
        }

        /* silhouette edge weight */
        var hp = hull(P);
        ctx.beginPath();
        ctx.moveTo(hp[0][0], hp[0][1]);
        for (q = 1; q < hp.length; q++) ctx.lineTo(hp[q][0], hp[q][1]);
        ctx.closePath();
        ctx.strokeStyle = 'rgba(' + role.edge + ',' + (0.30 * bright + 0.42 * insp) + ')';
        ctx.lineWidth = m.lw * sf * (0.85 + 0.55 * insp);
        ctx.stroke();
      }

      /* ---- joints -------------------------------------------------------- */

      for (i = 0; i < NODES.length; i++) {
        var nd = NODES[i], z = nd.p[2];
        var tn = sweepZ >= 99 ? 0 : clamp01((z - (sweepZ - 1.4)) / 2.8);
        var revn = sweepZ >= 99 ? 1 : 1 - tn * tn * (3 - 2 * tn);
        var na = nodeA * revn;
        if (na < 0.02) continue;
        project(nd.p[0], nd.p[1], z, pr);
        if (nd.sup) {
          if (footA < 0.02) continue;
          ctx.beginPath();
          ctx.rect(pr[0] - 2.2 * sf, pr[1] - 2.2 * sf, 4.4 * sf, 4.4 * sf);
          ctx.strokeStyle = 'rgba(' + GRIDC + ',' + (0.5 * footA) + ')';
          ctx.lineWidth = 0.9 * sf;
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.arc(pr[0], pr[1], Math.max(0.8, 1.4 * sf), 0, 6.2832);
          ctx.fillStyle = rgba([240, 235, 220], 0.85 * na);
          ctx.fill();
        }
      }

      /* ---- deflected overlay, 150x display magnification ------------------ */

      if (ovlA > 0.012) {
        var core = 'rgba(255,180,96,', halo = 'rgba(255,150,60,';
        for (k = 0; k < order.length; k++) {
          var mi2 = order[k], mm = MEM[mi2];
          var locA = ovlA * clamp01((oFront - mm.midX) / 6);
          if (locA < 0.015) continue;
          var da = dispXYZ(M[mi2 * 3] + 0), db = dispXYZ(M[mi2 * 3 + 1] + 0);
          project(mm.a[0] + da[0] * DEFLECT_SCALE, mm.a[1] + da[1] * DEFLECT_SCALE, mm.a[2] + da[2] * DEFLECT_SCALE, pr);
          var ax = pr[0], ay = pr[1];
          project(mm.b[0] + db[0] * DEFLECT_SCALE, mm.b[1] + db[1] * DEFLECT_SCALE, mm.b[2] + db[2] * DEFLECT_SCALE, pr);
          if (!reduced) {
            ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(pr[0], pr[1]);
            ctx.strokeStyle = halo + (0.13 * locA) + ')';
            ctx.lineWidth = 3.4 * sf;
            ctx.stroke();
          }
          ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(pr[0], pr[1]);
          ctx.strokeStyle = core + (0.95 * locA) + ')';
          ctx.lineWidth = 1.5 * sf;
          ctx.stroke();
        }
        /* deflected joints on the upper levels */
        ctx.fillStyle = core + (0.55 * ovlA) + ')';
        for (i = 0; i < NODES.length; i++) {
          if (NODES[i].sup || NODES[i].p[2] < 1) continue;
          var ndd = NODES[i];
          var locN = clamp01((oFront - ndd.p[0]) / 6);
          if (locN < 0.05) continue;
          var dd = dispXYZ(i + 1);
          project(ndd.p[0] + dd[0] * DEFLECT_SCALE, ndd.p[1] + dd[1] * DEFLECT_SCALE, ndd.p[2] + dd[2] * DEFLECT_SCALE, pr);
          ctx.beginPath(); ctx.arc(pr[0], pr[1], Math.max(0.7, 1.1 * sf), 0, 6.2832);
          ctx.fill();
        }
      }

      /* ---- inspection: hot core + marker ---------------------------------- */

      function inspectGlow(mi, E) {
        if (E < 0.02) return;
        var m = MEM[mi];
        ctx.beginPath();
        project(m.a[0], m.a[1], m.a[2], pr); ctx.moveTo(pr[0], pr[1]);
        project(m.b[0], m.b[1], m.b[2], pr); ctx.lineTo(pr[0], pr[1]);
        if (!reduced) {
          ctx.save();
          ctx.shadowColor = 'rgba(255,150,50,' + (0.8 * E) + ')';
          ctx.shadowBlur = 12 * sf * E;
        }
        ctx.strokeStyle = 'rgba(255,176,92,' + (0.85 * E) + ')';
        ctx.lineWidth = 1.7 * sf;
        ctx.stroke();
        if (!reduced) ctx.restore();
        /* marker diamond + leader ring (captions belong to the host) */
        project(m.mid[0], m.mid[1], m.mid[2], pr);
        var mx = pr[0], my = pr[1];
        var vx = mx - w / 2, vy = my - h / 2;
        var vl = Math.hypot(vx, vy) || 1;
        var lx = mx + vx / vl * 20 * sf, ly = my + vy / vl * 20 * sf;
        var r = 4.2 * sf;
        ctx.beginPath();
        ctx.moveTo(mx, my - r); ctx.lineTo(mx + r, my); ctx.lineTo(mx, my + r); ctx.lineTo(mx - r, my);
        ctx.closePath();
        ctx.fillStyle = 'rgba(10,24,36,' + (0.85 * E) + ')';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,208,150,' + (0.95 * E) + ')';
        ctx.lineWidth = 1.1 * sf;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(mx + vx / vl * r, my + vy / vl * r); ctx.lineTo(lx, ly);
        ctx.strokeStyle = 'rgba(255,208,150,' + (0.5 * E) + ')';
        ctx.stroke();
        ctx.beginPath(); ctx.arc(lx, ly, 2.4 * sf, 0, 6.2832);
        ctx.stroke();
      }
      inspectGlow(INSP_BEAM, beamE);
      inspectGlow(INSP_COL, colE);
    }

    function destroy() {
      alive = false;
      ctx = null;
    }

    return { draw: draw, destroy: destroy };
  }

  global.SidaStructure = { mount: mount };
})(typeof window !== 'undefined' ? window : this);
