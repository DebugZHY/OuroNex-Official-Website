/*!
 * SIDA agent storytelling stage — kinetic editorial paper scene.
 *
 * Contract: window.SidaAgentStage.mount(element) -> { draw(opts), destroy() }.
 *   draw({ stage, progress, mode, locale, reduced })
 *     stage .... 0..3   current chapter (integers)
 *     progress  0..1   through the current chapter; host drives the only RAF
 *     mode ..... 'chat' | 'bot'   which door opens the story
 *     locale ... 'zh-CN' | 'zh-TW' | 'en'
 *     reduced .. true -> show each stage's settled keyframe, no extra motion
 *   The stage is art only: transparent on the host's pale periwinkle
 *   (#ebeeff), sized by the host element (<= 640x312, mobile ~300x210),
 *   with the upper/lower 10px kept clear. No clocks, no fetch, no deps;
 *   classic deferred script. Every frame is a pure deterministic function of
 *   the draw arguments, so a paused frame is a valid still.
 *
 * Chapters (props are handoff-sanctioned: the two deliverables are brief.md
 * and actions.csv; the outgoing bubble carries a short mode token — the
 * parent supplies the concrete brief and Bot memory text elsewhere):
 *   0  Chat and Bot as two alternative doors; the selected one sends a small
 *      bubble to SIDA. Never Chat turning into Bot.
 *   1  Small task sheets split out; a write stakes its file (actions.csv).
 *   2  Three step nodes on one Workflow track; an Expert capsule docks from
 *      Market.
 *   3  brief.md + actions.csv file into the open Files folder; a bookmark
 *      ribbon ties back to the originating session chip.
 *
 * The character anchor is the official assets/illustrations/sida-transparent.png,
 * referenced by relative document URL and never modified.
 */
(function (global) {
  'use strict';

  var IMG_SRC = 'assets/illustrations/sida-transparent.png';
  var IMG_ASPECT = 365 / 443; /* width / height of the original */
  var LOCALES = ['en', 'zh-CN', 'zh-TW'];

  /* localized short functional labels, one per chapter — the hero host
     carries the dialogue and notes; these stay purely functional */
  var CAP = [
    { en: 'Choose Chat or Bot', 'zh-CN': '从 Chat 或 Bot 选择入口', 'zh-TW': '從 Chat 或 Bot 選擇入口' },
    { en: 'Confirm the write scope first', 'zh-CN': '先确认写入范围', 'zh-TW': '先確認寫入範圍' },
    {
      en: 'Pair an Expert with the drafting stage',
      'zh-CN': '给成文阶段配一个 Expert',
      'zh-TW': '給成文階段配一個 Expert',
    },
    { en: 'Review inputs and deliverables', 'zh-CN': '回看输入与交付', 'zh-TW': '回看輸入與交付' },
  ];

  /* outgoing bubble tokens per door (parent owns the concrete text) */
  var BUBBLE = {
    chat: { en: 'Review this feedback', 'zh-CN': '整理这两条反馈', 'zh-TW': '整理這兩則意見' },
    bot: { en: 'Use yesterday’s format', 'zh-CN': '沿用昨天的格式', 'zh-TW': '沿用昨天的格式' },
  };

  var FILE_A = 'brief.md';
  var FILE_B = 'actions.csv';
  var LABELS = {
    'zh-CN': {
      doors: ['多轮对话', '长期记忆'],
      prompts: ['这次的目标', '上次的约定'],
      tasks: ['整理原话', '列跟进项'],
      owner: 'Ben 的 Bot 已认领',
      steps: ['核对', '成文', '归档'],
      expert: '写作 Expert',
      receipt: '两份交付物',
      ready: '可以复核了',
    },
    'zh-TW': {
      doors: ['多輪對話', '長期記憶'],
      prompts: ['這次的目標', '上次的約定'],
      tasks: ['整理原話', '列跟進項'],
      owner: 'Ben 的 Bot 已認領',
      steps: ['核對', '成文', '歸檔'],
      expert: '寫作 Expert',
      receipt: '兩份交付物',
      ready: '可以覆核了',
    },
    en: {
      doors: ['Conversation', 'Memory'],
      prompts: ['New request', 'Saved note'],
      tasks: ['Read feedback', 'List actions'],
      owner: 'Claimed by Ben’s Bot',
      steps: ['Check', 'Draft', 'File'],
      expert: 'Writing Expert',
      receipt: 'Two files',
      ready: 'Ready to review',
    },
  };

  /* ---------------- helpers (pure, no clocks) ---------------- */

  function clamp01(v) {
    return v < 0 ? 0 : v > 1 ? 1 : v;
  }
  function seg(t, a, b) {
    var x = clamp01((t - a) / (b - a));
    return x * x * (3 - 2 * x);
  }
  function mix(a, b, t) {
    return t <= 0 ? a : t >= 1 ? b : a + (b - a) * t;
  }
  function pop(t) {
    /* ease-out-back, 0 -> 1 with a small overshoot */
    t = clamp01(t);
    var c = 1.2,
      u = t - 1;
    return 1 + (c + 1) * u * u * u + c * u * u;
  }
  function clampN(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }
  function hasCJK(s) {
    return /[\u3400-\u9fff]/.test(s);
  }

  function div(parent, cls) {
    var d = document.createElement('div');
    if (cls) d.className = cls;
    parent.appendChild(d);
    return d;
  }
  function svg(parent, tag, w, h, cls) {
    var s = document.createElementNS('http://www.w3.org/2000/svg', tag);
    if (cls) s.setAttribute('class', cls);
    if (w) s.setAttribute('width', w);
    if (h) s.setAttribute('height', h);
    parent.appendChild(s);
    return s;
  }
  function path(svgRoot, d, stroke, width, extra) {
    var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', d);
    p.setAttribute('fill', 'none');
    p.setAttribute('stroke', stroke);
    p.setAttribute('stroke-width', width);
    p.setAttribute('stroke-linecap', 'round');
    if (extra) for (var k in extra) p.setAttribute(k, extra[k]);
    svgRoot.appendChild(p);
    return p;
  }

  /* position helper: inline width/height + transform, optional opacity */
  function put(node, x, y, w, h, o) {
    var s = node.style;
    s.width = w + 'px';
    s.height = h + 'px';
    s.transform = 'translate(' + x + 'px,' + y + 'px)';
    if (o !== undefined) s.opacity = o;
  }
  function tr(node, x, y, rot, sc, o) {
    var s = node.style;
    s.transform =
      'translate(' +
      x +
      'px,' +
      y +
      'px)' +
      (rot ? ' rotate(' + rot + 'deg)' : '') +
      (sc !== undefined && sc !== 1 ? ' scale(' + sc + ')' : '');
    if (o !== undefined) s.opacity = o;
  }

  /* ---------------- DOM build (once per mount) ---------------- */

  function build(element) {
    var R = {};
    var root = div(element, 'sas-root');
    R.root = root;
    R.el = element;

    /* backdrop: editorial sheet + dotted paper grid */
    R.sheet = div(root, 'sas-sheet');
    R.grid = div(root, 'sas-grid');

    /* character anchor + grounded shadow */
    R.char = div(root, 'sas-char');
    R.charImg = document.createElement('img');
    R.charImg.setAttribute('src', IMG_SRC);
    R.charImg.setAttribute('alt', '');
    R.charImg.className = 'sas-char-img';
    R.char.appendChild(R.charImg);
    R.shadow = div(root, 'sas-shadow');

    /* caption slots (cross-fading, same spot) */
    R.capA = div(root, 'sas-cap sas-cap-a');
    R.capB = div(root, 'sas-cap sas-cap-b');

    /* ---- arrangement 0: two doors + outgoing bubble ---- */
    var a0 = div(root, 'sas-a sas-a0');
    R.a = [a0];
    R.doorC = buildDoor(a0, 'Chat', 'chat');
    R.doorB = buildDoor(a0, 'Bot', 'bot');
    R.bubble = div(a0, 'sas-bubble');
    R.bubbleText = div(R.bubble, 'sas-bubble-text');
    R.streakA = div(R.bubble, 'sas-streak sas-streak-a');
    R.streakB = div(R.bubble, 'sas-streak sas-streak-b');
    R.pulse = div(a0, 'sas-pulse');

    /* ---- arrangement 1: task sheets, file card, pen, stake ---- */
    var a1 = div(root, 'sas-a sas-a1');
    R.a.push(a1);
    R.chipT = buildChip(a1, 'Tasks', 'sas-chip-dot');
    R.tasks = [];
    R.taskTitles = [];
    for (var i = 0; i < 2; i++) {
      var task = buildTask(a1);
      R.tasks.push(task);
      R.taskTitles.push(div(task, 'sas-task-title'));
      div(task, 'sas-task-file').textContent = i ? FILE_B : FILE_A;
    }
    R.file = div(a1, 'sas-file');
    R.fileHead = div(R.file, 'sas-file-head');
    R.fileName = div(R.file, 'sas-file-name');
    R.fileName.textContent = FILE_B;
    R.claimLabel = div(R.file, 'sas-claim-label');
    var fl;
    for (i = 0; i < 3; i++) {
      fl = div(R.file, 'sas-line');
      fl.style.top = 46 + i * 17 + '%';
    }
    R.ink = div(R.file, 'sas-ink');
    R.pen = div(a1, 'sas-pen');
    R.penBody = div(R.pen, 'sas-pen-body');
    R.penNib = div(R.pen, 'sas-pen-nib');
    R.stake = div(a1, 'sas-stake');
    R.stakePole = div(R.stake, 'sas-stake-pole');
    R.stakeFlag = div(R.stake, 'sas-stake-flag');

    /* ---- arrangement 2: workflow track, three nodes, expert capsule ---- */
    var a2 = div(root, 'sas-a sas-a2');
    R.a.push(a2);
    R.chipW = buildChip(a2, 'Workflows', 'sas-chip-dot');
    R.chipM = buildChip(a2, 'Market', 'sas-chip-dot sas-chip-dot-t');
    R.track = div(a2, 'sas-track');
    R.nodes = [];
    R.ords = [];
    for (i = 0; i < 3; i++) {
      var nd = div(a2, 'sas-node');
      var od = div(nd, 'sas-ord');
      var nodeIcon = svg(nd, 'svg', 17, 17, 'sas-step-icon');
      nodeIcon.setAttribute('viewBox', '0 0 20 20');
      path(nodeIcon, ['M3 10l4 4 10-10', 'M3 16l1-5L13 2l4 4-9 9z', 'M2 6h6l2 2h8v8H2z'][i], '#304dc9', 1.8);
      R.nodes.push(nd);
      R.ords.push(od);
    }
    R.ring = div(a2, 'sas-ring');
    R.capsule = div(a2, 'sas-capsule');
    R.capsGlyph = div(R.capsule, 'sas-caps-glyph');
    R.capsText = div(R.capsule, 'sas-caps-text');
    R.capsText.textContent = 'Experts';
    R.pulse2 = div(a2, 'sas-pulse');

    /* ---- arrangement 3: folder, deliverables, ribbon bookmark ---- */
    var a3 = div(root, 'sas-a sas-a3');
    R.a.push(a3);
    R.session = div(a3, 'sas-session');
    R.sessChip = buildChip(R.session, '', 'sas-chip-dot');
    R.sessText = R.sessChip.label; /* text set per mode at draw */
    R.confirmation = div(R.session, 'sas-finish-msg');
    R.sessGlyph = svg(R.session, 'svg', 18, 18, 'sas-sess-glyph');
    path(
      R.sessGlyph,
      'M3 4.5h9a2.5 2.5 0 0 1 2.5 2.5v5a2.5 2.5 0 0 1-2.5 2.5H8l-3 2v-2H3a2.5 2.5 0 0 1-2.5-2.5v-5A2.5 2.5 0 0 1 3 4.5z',
      '#3454ce',
      1.5,
    );
    R.fback = div(a3, 'sas-fback');
    R.ffront = div(a3, 'sas-ffront');
    R.receipt = div(R.ffront, 'sas-receipt');
    R.chipF = buildChip(a3, 'Files', 'sas-chip-dot');
    R.deliv = [];
    R.delivHead = [];
    R.delivName = [];
    var names = [FILE_A, FILE_B];
    for (i = 0; i < 2; i++) {
      var dp = div(a3, 'sas-deliv');
      var dh = div(dp, 'sas-deliv-head' + (i ? ' sas-deliv-head-t' : ''));
      var dn = div(dp, 'sas-deliv-name');
      dn.textContent = names[i];
      for (var j = 0; j < 3; j++) {
        fl = div(dp, 'sas-line');
        fl.style.top = 38 + j * 15 + '%';
      }
      R.deliv.push(dp);
      R.delivHead.push(dh);
      R.delivName.push(dn);
    }
    R.rib = svg(a3, 'svg', 0, 0, 'sas-rib');
    R.ribPath = path(R.rib, '', '#ff9956', 3, {
      pathLength: '1',
      'stroke-dasharray': '1',
      'stroke-dashoffset': '1',
    });
    R.ribFlag = div(a3, 'sas-rib-flag');

    return R;
  }

  function buildDoor(parent, label, kind) {
    var d = div(parent, 'sas-door sas-door-' + kind);
    var icon = svg(d, 'svg', 26, 22, 'sas-door-icon');
    if (kind === 'chat') {
      path(
        icon,
        'M4 3h15a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3H10l-4 3.5V16H4a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z',
        '#182344',
        1.6,
      );
    } else {
      path(icon, 'M7.5 3v3M7.5 3h.01', '#182344', 1.6);
      path(icon, 'M2.5 8a5 5 0 0 1 10 0v4a5 5 0 0 1-10 0V8z', '#182344', 1.6);
      path(icon, 'M5.2 9.5h.01M9.8 9.5h.01', '#3454ce', 2.2);
      path(icon, 'M4.8 12.4h6', '#3454ce', 1.4);
    }
    var chip = buildChip(d, label, 'sas-chip-dot');
    var topic = div(d, 'sas-topic');
    var illustration = div(d, 'sas-session-mini');
    div(illustration, 'sas-mini-first');
    div(illustration, 'sas-mini-last');
    var note = div(d, 'sas-mini-label');
    return { box: d, chip: chip, topic: topic, note: note };
  }

  function buildChip(parent, label, dotCls) {
    var c = div(parent, 'sas-chip');
    div(c, dotCls);
    var t = div(c, 'sas-chip-text');
    t.textContent = label;
    return { box: c, label: t };
  }

  function buildTask(parent) {
    var t = div(parent, 'sas-task');
    var tick = div(t, 'sas-tick');
    return t;
  }

  /* ---------------- layout ---------------- */

  function charTarget(stage, w, h, mobile) {
    var cxs = mobile ? [0.78, 0.86, 0.84, 0.86] : [0.71, 0.74, 0.76, 0.8];
    var cbs = mobile ? [0.9, 0.88, 0.86, 0.84] : [0.9, 0.88, 0.86, 0.84];
    var chs = mobile ? [0.6, 0.46, 0.46, 0.36] : [0.6, 0.5, 0.46, 0.42];
    var ch = chs[stage] * h;
    return { cx: cxs[stage] * w, cb: cbs[stage] * h, ch: ch, cw: ch * IMG_ASPECT };
  }

  function sheetPose(stage) {
    return [
      { r: -1.2, y: 0.42 },
      { r: 1.0, y: 0.4 },
      { r: -0.8, y: 0.41 },
      { r: 1.3, y: 0.4 },
    ][stage];
  }

  /* font sizes depend only on the measured box — write them when it changes */
  function setFonts(R, fs, fsChip, h, mobile) {
    R.capA.style.fontSize = fs + 'px';
    R.capB.style.fontSize = fs + 'px';
    R.doorC.chip.label.style.fontSize = fsChip + 'px';
    R.doorB.chip.label.style.fontSize = fsChip + 'px';
    R.chipT.label.style.fontSize = fsChip + 'px';
    R.chipW.label.style.fontSize = fsChip + 'px';
    R.chipM.label.style.fontSize = fsChip + 'px';
    R.chipF.label.style.fontSize = fsChip + 'px';
    R.capsText.style.fontSize = fsChip + 'px';
    R.sessText.style.fontSize = fsChip + 'px';
    var fsFile = Math.max(10, Math.min(11, h * 0.04)) + 'px';
    R.fileName.style.fontSize = fsFile;
    R.delivName[0].style.fontSize = fsFile;
    R.delivName[1].style.fontSize = fsFile;
    R.bubbleText.style.fontSize = Math.max(10, Math.min(11.5, h * 0.042)) + 'px';
    var nd = Math.round(clampN(h * (mobile ? 0.15 : 0.14), 30, 44));
    for (var i = 0; i < 3; i++) R.ords[i].style.fontSize = Math.max(10.5, Math.min(13, nd * 0.34)) + 'px';
  }

  /* ---------------- draw ---------------- */

  function mount(element) {
    if (!element || element.nodeType !== 1 || typeof element.appendChild !== 'function') {
      return { draw: function () {}, destroy: function () {} };
    }
    var R = build(element);
    var alive = true;
    var cache = { stage: -1, locale: '', mode: '', w: 0, h: 0 };

    function draw(opts) {
      if (!alive || !R) return;
      opts = opts || {};
      var stage = Math.max(0, Math.min(3, Math.round(opts.stage || 0)));
      var t = clamp01(opts.progress || 0);
      var mode = opts.mode === 'bot' ? 'bot' : 'chat';
      var locale = LOCALES.indexOf(opts.locale) >= 0 ? opts.locale : 'en';
      var reduced = !!opts.reduced;
      if (reduced) t = 1; /* settled keyframe per stage */

      var w = element.clientWidth || 0,
        h = element.clientHeight || 0;
      if (w < 40 || h < 40) return;
      var mobile = w < 420;
      var fs = Math.max(10.5, Math.min(12.5, h * 0.045)); /* caption / label floor 10.5 */
      var fsChip = mobile ? 10.5 : 11.5;

      /* text content and font sizes only change when the inputs do */
      var prev = stage === 0 ? 0 : stage - 1;
      var txtDirty = cache.stage !== stage || cache.locale !== locale || cache.mode !== mode;
      var geoDirty = cache.w !== w || cache.h !== h;
      if (geoDirty) {
        setFonts(R, fs, fsChip, h, mobile);
        cache.w = w;
        cache.h = h;
      }
      if (txtDirty) {
        var words = LABELS[locale];
        R.doorC.topic.textContent = words.doors[0];
        R.doorB.topic.textContent = words.doors[1];
        R.doorC.note.textContent = words.prompts[0];
        R.doorB.note.textContent = words.prompts[1];
        R.taskTitles.forEach(function (node, index) {
          node.textContent = words.tasks[index];
        });
        R.ords.forEach(function (node, index) {
          node.textContent = words.steps[index];
        });
        R.claimLabel.textContent = words.owner;
        R.capsText.textContent = words.expert;
        R.receipt.textContent = words.receipt;
        R.confirmation.textContent = words.ready;
        R.capA.textContent = CAP[prev][locale];
        R.capB.textContent = CAP[stage][locale];
        R.bubbleText.textContent = BUBBLE[mode][locale];
        R.sessText.textContent = mode === 'bot' ? 'Bot' : 'Chat';
        cache.stage = stage;
        cache.locale = locale;
        cache.mode = mode;
      }

      /* container visibility: current + outgoing previous */
      var outT = reduced ? 1 : seg(t, 0.02, 0.16);
      var fadePrev = !reduced && stage > 0 && outT < 1;
      for (var i = 0; i < 4; i++) R.a[i].style.display = 'none';
      R.a[stage].style.display = 'block';
      R.a[stage].style.opacity = '1';
      R.a[stage].style.transform = 'none';
      if (fadePrev) {
        R.a[stage - 1].style.display = 'block';
        R.a[stage - 1].style.opacity = 1 - outT;
        R.a[stage - 1].style.transform = 'translateY(' + outT * 10 + 'px)';
      }
      var k = 1; /* opacity multiplier for outgoing content */

      /* ---- shared: sheet, character, captions ---- */
      var mv = reduced ? 1 : seg(t, 0.06, 0.36);
      var sp = sheetPose(stage),
        spp = sheetPose(prev);
      var shW = Math.round(w * 0.88),
        shH = Math.round(h * 0.74);
      var shy = Math.max(10, mix(spp.y, sp.y, mv) * h - shH / 2); /* keep the upper 10px clear */
      tr(R.sheet, w / 2 - shW / 2, shy, mix(spp.r, sp.r, mv), 1, 1);
      R.sheet.style.width = shW + 'px';
      R.sheet.style.height = shH + 'px';

      var c0 = charTarget(prev, w, h, mobile),
        c1 = charTarget(stage, w, h, mobile);
      var cx = mix(c0.cx, c1.cx, mv),
        cb = mix(c0.cb, c1.cb, mv),
        ch = mix(c0.ch, c1.ch, mv);
      var cw = ch * IMG_ASPECT;
      var bob = reduced ? 0 : Math.sin(Math.PI * seg(t, 0.3, 0.62)) * 3;
      var handoff = !reduced && stage === 0 && t > 0.64 && t < 0.91 ? Math.sin(Math.PI * seg(t, 0.64, 0.91)) : 0;
      R.charImg.style.transform = 'rotate(' + -4 * handoff + 'deg) scale(' + (1 + 0.045 * handoff) + ')';
      put(R.char, cx - cw / 2, cb - ch - bob, cw, ch, 1);
      put(R.shadow, cx - cw * 0.38, cb - 5, cw * 0.76, 8, 0.16);

      var capFs = fs;
      var capX = 12,
        capY = h - 10 - capFs * 1.3; /* text bottom lands on the reserved line */
      var aOut = stage === 0 ? 0 : reduced ? 0 : 1 - outT;
      var bIn = stage === 0 ? mix(0.45, 1, seg(t, 0, 0.15)) : reduced ? 1 : seg(t, 0.12, 0.36);
      tr(R.capA, capX, capY, 0, 1, aOut);
      tr(R.capB, capX, capY, 0, 1, bIn);

      /* ---- current arrangement ---- */
      if (stage === 0) apply0(R, w, h, mobile, t, mode, locale, 1, fsChip);
      else if (stage === 1) apply1(R, w, h, mobile, t, 1, fsChip);
      else if (stage === 2) apply2(R, w, h, mobile, t, 1, fsChip);
      else apply3(R, w, h, mobile, t, mode, locale, 1, fsChip);

      /* ---- outgoing previous arrangement (settled) ---- */
      if (fadePrev) {
        k = 1 - outT;
        if (prev === 0) apply0(R, w, h, mobile, 1, mode, locale, k, fsChip);
        else if (prev === 1) apply1(R, w, h, mobile, 1, k, fsChip);
        else if (prev === 2) apply2(R, w, h, mobile, 1, k, fsChip);
        else apply3(R, w, h, mobile, 1, mode, locale, k, fsChip);
      }
    }

    function destroy() {
      if (!alive) return;
      alive = false;
      if (R && R.root && R.root.parentNode) R.root.parentNode.removeChild(R.root);
      R = null;
    }

    /* good first paint even before the host's first draw call */
    draw({ stage: 0, progress: 0, mode: 'chat', locale: guessLocale(), reduced: guessReduced() });

    return { draw: draw, destroy: destroy };
  }

  function guessLocale() {
    try {
      var lang = (document.documentElement.lang || 'en').toLowerCase();
      if (lang.indexOf('zh') < 0) return 'en';
      return lang.indexOf('cn') >= 0 || lang.indexOf('hans') >= 0 ? 'zh-CN' : 'zh-TW';
    } catch (e) {
      return 'en';
    }
  }
  function guessReduced() {
    try {
      return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    } catch (e) {
      return false;
    }
  }

  /* ---------------- arrangement 0: two doors, one bubble ---------------- */

  function apply0(R, w, h, mobile, t, mode, locale, k, fsChip) {
    var dw = Math.round(clampN(h * (mobile ? 0.34 : 0.4), 58, 126));
    var dh = Math.round(dw / 0.77);
    var x0 = Math.round(w * (mobile ? 0.07 : 0.11));
    var x1 = Math.round(w * (mobile ? 0.33 : 0.3));
    var yD = Math.round(h * 0.86 - dh);
    var inA = seg(t, 0.02, 0.26);

    var selC = mode === 'chat',
      selB = mode === 'bot';
    R.doorC.box.classList.toggle('is-on', selC);
    R.doorB.box.classList.toggle('is-on', selB);

    var liftC = selC ? seg(t, 0.08, 0.24) : 0;
    var liftB = selB ? seg(t, 0.08, 0.24) : 0;
    put(R.doorC.box, x0, yD - 10 * liftC, dw, dh, k * mix(0.9, 1, inA) * (selC ? 1 : 0.84));
    put(R.doorB.box, x1, yD - 10 * liftB, dw, dh, k * mix(0.9, 1, inA) * (selB ? 1 : 0.84));

    /* outgoing bubble: from the selected door to the character */
    var c = charTarget(0, w, h, mobile);
    var bx0 = selC ? x0 + dw / 2 : x1 + dw / 2;
    var by0 = yD - 28;
    var ex = c.cx - c.cw * 0.55;
    var ey = c.cb - c.ch * 0.82;
    var ft = seg(t, 0.26, 0.75);
    var text = BUBBLE[mode][locale];
    var fsB = Math.max(10, Math.min(11.5, h * 0.042));
    var bw = Math.ceil(text.length * fsB * (hasCJK(text) ? 1.05 : 0.56)) + 26;
    var bh = Math.round(clampN(h * 0.11, 22, 30));
    var arc = h * 0.16 * Math.sin(Math.PI * ft);
    var bx = clampN(mix(bx0, ex, ft), bw / 2 + 6, w - bw / 2 - 6);
    var by = mix(by0, ey, ft) - arc;
    var bAlpha = k * seg(t, 0.14, 0.25) * (1 - seg(t, 0.87, 0.98));
    tr(R.bubble, bx - bw / 2, by - bh, -6 + 10 * ft, mix(0.92, 1, seg(t, 0.5, 0.62)), bAlpha);
    R.bubble.style.width = bw + 'px';
    R.bubble.style.height = bh + 'px';
    var streak = Math.sin(Math.PI * ft) * 0.55 * k;
    R.streakA.style.opacity = streak;
    R.streakB.style.opacity = streak * 0.6;

    /* arrival pulse at the character */
    var pt = seg(t, 0.87, 1);
    var pa = k * (pt > 0 && pt < 1 ? (1 - pt) * 0.9 : 0);
    tr(R.pulse, ex - 26, ey - 26, 0, mix(0.5, 1.35, pt), pa);
    R.pulse.style.width = '52px';
    R.pulse.style.height = '52px';
  }

  /* ---------------- arrangement 1: sheets, write, stake ---------------- */

  function apply1(R, w, h, mobile, t, k, fsChip) {
    var inA = seg(t, 0.03, 0.22);
    R.chipT.label.style.fontSize = fsChip + 'px';
    var chX = Math.round(w * 0.07),
      chY = Math.round(h * 0.09);
    tr(R.chipT.box, chX, chY, 0, pop(seg(t, 0.03, 0.18)), k * clamp01(seg(t, 0.02, 0.1)));

    var tw = Math.round(clampN(w * (mobile ? 0.27 : 0.21), 76, 146));
    var th = Math.round(clampN(tw * 0.55, 46, 70));
    var sx = [0.07, 0.095],
      sy = [0.26, 0.53],
      sr = [-5, 3];
    for (var i = 0; i < 2; i++) {
      var pi = pop(seg(t, 0.1 + 0.07 * i, 0.24 + 0.07 * i));
      tr(R.tasks[i], w * sx[i] + (1 - pi) * 12, h * sy[i], sr[i], 0.55 + 0.45 * pi, k * clamp01(pi * 2.5));
      R.tasks[i].style.width = tw + 'px';
      R.tasks[i].style.height = th + 'px';
    }

    var fw = Math.round(clampN(w * (mobile ? 0.34 : 0.26), 104, 176));
    var fh = Math.round(clampN(h * 0.36, 74, 122));
    var fx = Math.round(w * (mobile ? 0.38 : 0.34));
    var fy = Math.round(h * 0.42);
    var fa = seg(t, 0.12, 0.34);
    put(R.file, fx - (1 - fa) * 26, fy, fw, fh, k * fa);

    /* the write: pen sweeps, ink line grows, then the stake pops */
    var wt = seg(t, 0.52, 0.84);
    var inkY = fy + fh * 0.72;
    var inkX0 = fx + fw * 0.12,
      inkX1 = fx + fw * 0.86;
    R.ink.style.transform = 'scaleX(' + wt + ')';
    R.ink.style.opacity = k * clamp01(wt * 4);
    var penA = k * clamp01(seg(t, 0.46, 0.54)) * (1 - seg(t, 0.86, 0.94));
    tr(R.pen, mix(inkX0, inkX1, wt) + 10, inkY - 26, -32, 1, penA);

    var sp = pop(seg(t, 0.32, 0.48));
    R.claimLabel.style.opacity = seg(t, 0.35, 0.47);
    tr(R.stake, fx + fw - 14, fy - 20, 0, sp, k * clamp01(sp * 2.5));
    R.stake.style.width = '18px';
    R.stake.style.height = '26px';
  }

  /* ---------------- arrangement 2: track, nodes, capsule ---------------- */

  function apply2(R, w, h, mobile, t, k, fsChip) {
    tr(
      R.chipW.box,
      Math.round(w * 0.07),
      Math.round(h * 0.09),
      0,
      pop(seg(t, 0.03, 0.16)),
      k * clamp01(seg(t, 0.02, 0.1)),
    );
    tr(
      R.chipM.box,
      Math.round(w * (mobile ? 0.42 : 0.36)),
      Math.round(h * 0.07),
      0,
      pop(seg(t, 0.3, 0.42)),
      k * clamp01(seg(t, 0.28, 0.36)),
    );

    var tx0 = Math.round(w * 0.1),
      tx1 = Math.round(w * 0.56);
    var ty = Math.round(h * 0.6);
    var tw = tx1 - tx0;
    put(R.track, tx0, ty - 2, tw, 4, k * clamp01(seg(t, 0.05, 0.14)));
    R.track.style.transform = 'translate(' + tx0 + 'px,' + (ty - 2) + 'px) scaleX(' + seg(t, 0.06, 0.3) + ')';
    R.track.style.transformOrigin = 'left center';

    var nd = Math.round(clampN(h * (mobile ? 0.15 : 0.14), 30, 44));
    var nx = [0.16, 0.33, 0.5];
    for (var i = 0; i < 3; i++) {
      var ni = pop(seg(t, 0.16 + 0.07 * i, 0.3 + 0.07 * i));
      tr(R.nodes[i], Math.round(w * nx[i] - nd / 2), ty - nd / 2, 0, ni, k * clamp01(ni * 2));
      R.nodes[i].style.width = nd + 'px';
      R.nodes[i].style.height = nd + 'px';
    }

    /* Expert capsule: pops at Market, arcs onto the middle node, docks */
    var capW = Math.round(clampN(w * (mobile ? 0.3 : 0.17), 86, 128));
    var capH = Math.round(clampN(h * 0.11, 22, 28));
    var mx = Math.round(w * (mobile ? 0.42 : 0.36)) + 30,
      my = Math.round(h * 0.07) + 18;
    var dx = Math.round(w * 0.33) - capW / 2,
      dy = ty - nd / 2 - capH - 5;
    var show = clamp01(seg(t, 0.34, 0.42));
    var fly = seg(t, 0.44, 0.74);
    var dockB = 1 + 0.12 * Math.sin(Math.PI * seg(t, 0.74, 0.9));
    var cx = mix(mx, dx, fly),
      cy = mix(my, dy, fly) - h * 0.1 * Math.sin(Math.PI * fly);
    var capA = k * show;
    tr(
      R.capsule,
      cx,
      cy,
      fly > 0 && fly < 1 ? -8 + 14 * fly : 0,
      fly >= 1 ? dockB * pop(show) : pop(show),
      capA,
    );
    R.capsule.style.width = capW + 'px';
    R.capsule.style.height = capH + 'px';

    var rd = seg(t, 0.72, 0.82),
      rf = 1 - seg(t, 0.9, 1);
    tr(R.ring, Math.round(w * 0.33 - nd * 0.85), ty - nd * 0.85, 0, 1 + 0.35 * (1 - rd), k * rd * rf);
    R.ring.style.width = Math.round(nd * 1.7) + 'px';
    R.ring.style.height = Math.round(nd * 1.7) + 'px';

    var pt = seg(t, 0.86, 1);
    tr(
      R.pulse2,
      Math.round(w * 0.33 - 26),
      ty - 26,
      0,
      mix(0.5, 1.35, pt),
      k * (pt > 0 && pt < 1 ? (1 - pt) * 0.9 : 0),
    );
    R.pulse2.style.width = '52px';
    R.pulse2.style.height = '52px';
  }

  /* ---------------- arrangement 3: folder, deliverables, ribbon ---------------- */

  function apply3(R, w, h, mobile, t, mode, locale, k, fsChip) {
    /* originating session chip */
    var sp = pop(seg(t, 0.06, 0.2));
    var sessX = Math.round(w * 0.08),
      sessY = Math.round(h * 0.13);
    tr(R.session, sessX, sessY, 0, sp, k * clamp01(sp * 2.5));
    R.session.style.width = '150px';
    R.session.style.height = '30px';

    /* open folder */
    var fw = Math.round(clampN(w * (mobile ? 0.34 : 0.28), 104, 196));
    var fx = Math.round(w * (mobile ? 0.36 : 0.42));
    var fbY = Math.round(h * 0.3),
      ffH = Math.round(h * 0.24);
    var fa = seg(t, 0.05, 0.28);
    put(R.fback, fx + (1 - fa) * 34, fbY, fw, Math.round(h * 0.42), k * fa);
    var fb = seg(t, 0.08, 0.3);
    put(R.ffront, fx + (1 - fb) * 24, fbY + Math.round(h * 0.13) + (1 - fb) * 18, fw, ffH, k * fb);
    tr(
      R.chipF.box,
      fx + fw - (mobile ? 62 : 74),
      fbY + Math.round(h * 0.13) - 12,
      0,
      pop(seg(t, 0.2, 0.34)),
      k * clamp01(seg(t, 0.18, 0.26)),
    );

    /* two deliverables arc in and tuck behind the front pocket */
    var pw = Math.round(clampN(w * (mobile ? 0.24 : 0.15), 62, 104));
    var ph = Math.round(pw * 1.3);
    var slots = [
      { x: fx + fw * 0.14, y: fbY - ph * 0.28, r: -4 },
      { x: fx + fw * 0.42, y: fbY - ph * 0.18, r: 3 },
    ];
    var flights = [seg(t, 0.3, 0.56), seg(t, 0.46, 0.72)];
    for (var i = 0; i < 2; i++) {
      var f = flights[i];
      var sx = -pw - 14,
        sy = h * 0.1;
      var px = mix(sx, slots[i].x, f),
        py = mix(sy, slots[i].y, f) - h * 0.14 * Math.sin(Math.PI * f);
      tr(R.deliv[i], px, py, mix(i ? 10 : -14, slots[i].r, f), 1, k * clamp01(f * 4));
      R.deliv[i].style.width = pw + 'px';
      R.deliv[i].style.height = ph + 'px';
    }

    /* bookmark ribbon back to the session */
    var rt = seg(t, 0.76, 0.96);
    R.confirmation.style.opacity = seg(t, 0.77, 0.92);
    R.confirmation.style.transform = 'translateY(' + (1 - rt) * 5 + 'px)';
    R.rib.setAttribute('width', w);
    R.rib.setAttribute('height', h);
    var rx0 = fx + fw * 0.8,
      ry0 = fbY + Math.round(h * 0.13);
    var rx1 = sessX + 64,
      ry1 = sessY + 24;
    R.ribPath.setAttribute(
      'd',
      'M' +
        rx0 +
        ' ' +
        ry0 +
        ' Q' +
        Math.round((rx0 + rx1) / 2) +
        ' ' +
        Math.round(h * 0.06) +
        ' ' +
        rx1 +
        ' ' +
        ry1,
    );
    R.ribPath.setAttribute('stroke-dashoffset', 1 - rt);
    R.rib.style.opacity = k * clamp01(rt * 4);
    var fp = pop(seg(t, 0.93, 1));
    tr(R.ribFlag, rx1 - 5, ry1 - 16, 0, fp, k * clamp01(fp * 3));
    R.ribFlag.style.width = '11px';
    R.ribFlag.style.height = '15px';
  }

  global.SidaAgentStage = { mount: mount };
})(typeof window !== 'undefined' ? window : this);
