(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => Array.from(document.querySelectorAll(selector));
  const { t } = window.SidaCaseCopy;
  const film = $('#case');
  const canvas = $('#structure');
  const inputSheet = $('.input-sheet');
  const reportSheet = $('.paper-insert');
  const memberDetail = $('#member-detail');
  const sectionShape = $('.section-cut path');
  const chapters = $$('[data-chapter]');
  const play = $('#playback');
  const dialog = $('#desk-dialog');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const duration = [5700, 7600, 7300, 5600];
  const settled = [0.28, 0.9, 0.51, 0.88];
  const start = duration.map((_, index) => duration.slice(0, index).reduce((a, b) => a + b, 0));
  const end = start.at(-1) + duration.at(-1);
  const model = window.SidaStructure?.mount(canvas);
  const contextOK = model && canvas.getContext('2d');
  let time = reduced.matches ? settled[0] * duration[0] : 0;
  let running = !reduced.matches;
  let lastTick = null,
    frame = 0,
    quietTimer = 0,
    visible = false,
    active = -1;
  let yaw = 0,
    angleMotion = null,
    drag = null;
  let method = 0,
    alternate = false,
    claim = 0,
    boardVisible = false,
    flowSeen = false;
  let opener;
  const board = $('#proof-board');
  const claimMessages = [
    ['holds', 'ready', 'claim0', 'tryClaim'],
    ['holds', 'conflict', 'claim1', 'retryClaim'],
    ['released', 'holds', 'claim2', 'resetClaim'],
  ];
  const plates = ['SODA / AXON', 'SODA / Δ ×150', 'SODA / MB · C', 'SIDA / DOCX'];
  const effects = new Map();
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (x) => 1 - (1 - x) ** 3;

  function addEffect(group, element, keyframes, options) {
    if (reduced.matches || !element.animate) return;
    const animation = element.animate(keyframes, {
      duration: 380,
      easing: 'cubic-bezier(.2,.73,.15,1)',
      ...options,
    });
    if (!effects.has(group)) effects.set(group, new Set());
    effects.get(group).add(animation);
    const remove = () => effects.get(group)?.delete(animation);
    animation.onfinish = remove;
    animation.oncancel = remove;
  }
  function cancel(group) {
    for (const animation of effects.get(group) || []) animation.cancel();
  }
  function resize() {
    const scale = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * scale));
    const h = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (w !== canvas.width || h !== canvas.height) {
      canvas.width = w;
      canvas.height = h;
    }
    render(false);
  }
  function playLabel() {
    const key = time >= end ? 'replay' : running ? 'pause' : 'play';
    play.setAttribute('aria-label', t(key));
    play.title = t(key);
    play
      .querySelector('use')
      .setAttribute('href', '#i-' + (key === 'replay' ? 'replay' : key === 'pause' ? 'pause' : 'play'));
  }
  function chapterCopy(stage, animate) {
    film.dataset.stage = String(stage);
    $('#drawing-label').textContent = plates[stage];
    $('#chapter-index').textContent = String(stage + 1).padStart(2, '0');
    $('#chapter-title').textContent = t('st' + stage);
    $('#chapter-note').textContent = t('sn' + stage);
    $('#film-download').hidden = stage !== 3;
    memberDetail.hidden = stage !== 2;
    reportSheet.inert = stage !== 3;
    reportSheet.tabIndex = stage === 3 ? 0 : -1;
    reportSheet.setAttribute('aria-hidden', String(stage !== 3));
    for (const [index, button] of chapters.entries()) {
      button.setAttribute('aria-pressed', String(stage === index));
      button.style.setProperty('--fraction', index < stage ? 1 : 0);
    }
    if (animate) {
      cancel('caption');
      addEffect(
        'caption',
        $('.caption-copy'),
        [
          { opacity: 0.36, transform: 'translateY(5px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 330 },
      );
    }
  }
  // Draw both sections to a common scale using the reference dimensions in millimetres.
  function drawSection(progress) {
    const blend = clamp((progress - 0.52) / 0.18, 0, 1);
    const k = blend * blend * (3 - 2 * blend);
    const interpolate = (beam, column) => (beam + (column - beam) * k) * 0.056;
    const h = interpolate(921, 419) / 2,
      w = interpolate(420.5, 407) / 2;
    const web = interpolate(21.4, 30.6) / 2,
      flange = interpolate(36.6, 49.2);
    sectionShape.setAttribute(
      'd',
      `M${50 - w} ${32 - h}h${2 * w}v${flange}h${web - w}v${2 * (h - flange)}h${w - web}v${flange}h${-2 * w}v${-flange}h${w - web}v${-2 * (h - flange)}h${web - w}Z`,
    );
    const column = progress >= 0.58;
    const name = column ? 'C / 70' : 'MB1 / 13';
    if ($('#member-name').textContent !== name) {
      $('#member-name').textContent = name;
      $('#section-name').textContent = column ? 'UC356×406×393' : 'UB914×419×388';
    }
  }
  function render(animate, refresh = false) {
    const stage = time < start[1] ? 0 : time < start[2] ? 1 : time < start[3] ? 2 : 3;
    const progress = clamp((time - start[stage]) / duration[stage], 0, 1);
    if (stage !== active || refresh) {
      chapterCopy(stage, animate && active >= 0);
      active = stage;
    }
    const member = progress < 0.58 ? [t('beamMark'), '838.7 kN·m'] : [t('columnMark'), '625.0 kN'];
    if (stage === 2) drawSection(progress);
    if (stage === 0) {
      const fold = reduced.matches ? 0 : clamp((progress - 0.32) / 0.46, 0, 1);
      inputSheet.style.opacity = String(1 - fold);
      inputSheet.style.transform = `translate(${-57 * fold}%,${24 * fold}%) perspective(440px) rotateX(${47 * fold}deg) rotate(${-4 - 14 * fold}deg) scale(${1 - 0.13 * fold})`;
      inputSheet.style.setProperty('--scan', String(reduced.matches ? 1 : clamp(progress / 0.38, 0, 1)));
    }
    const reading = [
      ['X × Y', '48 × 18 m'],
      ['Δmax / N35', '12.30 mm'],
      member,
      ['DOCX / EN', 'steel-frame-results'],
    ][stage];
    if ($('#tech-id').textContent !== reading[0]) {
      $('#tech-id').textContent = reading[0];
      $('#tech-reading').textContent = reading[1];
    }
    chapters[stage].style.setProperty('--fraction', progress.toFixed(4));
    if (contextOK) {
      const camera = reduced.matches ? 0 : 0.17 * Math.sin((2 * Math.PI * time) / end - 0.55);
      const still = stage === 0 ? 0.95 : stage === 2 ? (progress < 0.58 ? 0.46 : 0.84) : settled[stage];
      model.draw({
        stage,
        progress: reduced.matches ? still : progress,
        yaw: clamp(yaw + camera, -0.6, 0.6),
        reduced: reduced.matches,
      });
      film.classList.add('has-model');
    }
  }
  function cancelFrame() {
    cancelAnimationFrame(frame);
    clearTimeout(quietTimer);
    frame = 0;
    quietTimer = 0;
    lastTick = null;
  }
  function schedule() {
    if (frame || quietTimer || !visible || document.hidden || dialog.open || !(running || angleMotion))
      return;
    if (reduced.matches && running) {
      lastTick = performance.now();
      quietTimer = setTimeout(
        () => {
          quietTimer = 0;
          tick(performance.now());
        },
        Math.max(16, start[active] + duration[active] - time),
      );
    } else frame = requestAnimationFrame(tick);
  }
  function tick(stamp) {
    frame = 0;
    if (!visible || document.hidden || dialog.open) {
      lastTick = null;
      return;
    }
    if (running && lastTick !== null) time = Math.min(end, time + Math.max(0, stamp - lastTick));
    lastTick = stamp;
    if (angleMotion) {
      const k = clamp((stamp - angleMotion.started) / 420, 0, 1);
      yaw = angleMotion.from + (angleMotion.to - angleMotion.from) * ease(k);
      if (k === 1) angleMotion = null;
    }
    if (time === end && running) {
      running = false;
      playLabel();
    }
    render(true);
    schedule();
  }
  function setPlaying(value) {
    if (value && time >= end) time = 0;
    running = value;
    lastTick = null;
    if (!value) {
      angleMotion = null;
      cancelFrame();
      cancel('caption');
    }
    render(false);
    playLabel();
    schedule();
  }
  function selectStage(index, focus = false, progress = settled[index]) {
    time = start[index] + duration[index] * progress;
    running = false;
    angleMotion = null;
    cancelFrame();
    render(true);
    playLabel();
    if (focus) chapters[index].focus({ preventScroll: true });
  }
  memberDetail.addEventListener('click', () =>
    selectStage(2, false, (time - start[2]) / duration[2] < 0.58 ? 0.84 : 0.46),
  );
  play.addEventListener('click', () => setPlaying(!running));
  $('#watch').addEventListener('click', () => {
    cancelFrame();
    time = 0;
    setPlaying(true);
    film.focus({ preventScroll: true });
  });
  for (const [index, button] of chapters.entries()) {
    button.addEventListener('click', () => selectStage(index));
    button.addEventListener('keydown', (event) => {
      const target = { ArrowLeft: (index + 3) % 4, ArrowRight: (index + 1) % 4, Home: 0, End: 3 }[event.key];
      if (target !== undefined) {
        event.preventDefault();
        selectStage(target, true);
      }
    });
  }
  let orbitIndex = 0;
  $('#orbit').addEventListener('click', () => {
    const angles = [0, 0.35, -0.32];
    orbitIndex = (orbitIndex + 1) % angles.length;
    if (reduced.matches) {
      yaw = angles[orbitIndex];
      render(false);
      return;
    }
    angleMotion = { from: yaw, to: angles[orbitIndex], started: performance.now() };
    schedule();
  });
  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, base: yaw, moving: false };
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!drag || drag.id !== event.pointerId) return;
    const dx = event.clientX - drag.x,
      dy = event.clientY - drag.y;
    if (!drag.moving) {
      if (Math.abs(dx) < 6 || Math.abs(dx) < Math.abs(dy)) return;
      drag.moving = true;
      setPlaying(false);
      canvas.setPointerCapture(event.pointerId);
    }
    yaw = clamp(drag.base + (dx / canvas.clientWidth) * 1.6, -0.53, 0.53);
    render(false);
  });
  function finishDrag(event) {
    if (drag?.id === event.pointerId) drag = null;
  }
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((name) =>
    canvas.addEventListener(name, finishDrag),
  );
  canvas.addEventListener('pointerleave', (event) => {
    if (!drag?.moving) finishDrag(event);
  });

  function animateFlow() {
    if (!boardVisible || document.hidden || method !== 0) return;
    cancel('proof');
    flowSeen = true;
    addEffect(
      'proof',
      $('.pipe-trace'),
      [
        { strokeDashoffset: 1, opacity: 1 },
        { strokeDashoffset: 0, opacity: 1, offset: 0.8 },
        { strokeDashoffset: 0, opacity: 0 },
      ],
      { duration: 1450 },
    );
    $$('.pipeline circle').forEach((circle, index) =>
      addEffect(
        'proof',
        circle,
        [{ fill: '#f9faf4' }, { fill: '#ffce9c', offset: 0.45 }, { fill: '#f9faf4' }],
        { delay: index * 180, duration: 600 },
      ),
    );
  }
  function updateProofCopy() {
    $('#flow-copy').textContent = t(alternate ? 'flowSwapped' : 'flowInitial');
    $('#input-file').textContent = alternate ? 'Brief-B.docx' : 'Brief-A.docx';
    const [a, b, description, action] = claimMessages[claim];
    $('#claim-a').textContent = t(a);
    $('#claim-b').textContent = t(b);
    $('#claim-copy').textContent = t(description);
    $('#claim-action').textContent = t(action);
    $('#claim-art').dataset.state = String(claim);
  }
  const panels = [$('#proof-flow'), $('#proof-claim'), $('#proof-files')];
  const methods = $$('[data-method]');
  function selectMethod(index) {
    if (index === method) return;
    cancel('proof');
    method = index;
    methods.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(index === i));
      panels[i].hidden = index !== i;
    });
    if (index === 0) animateFlow();
    addEffect(
      'proof',
      panels[index],
      [
        { opacity: 0.65, transform: 'translateY(5px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 300 },
    );
  }
  methods.forEach((button, index) => {
    button.addEventListener('click', () => selectMethod(index));
    button.addEventListener('keydown', (event) => {
      const next = {
        ArrowRight: (index + 1) % 3,
        ArrowLeft: (index + 2) % 3,
        ArrowDown: (index + 1) % 3,
        ArrowUp: (index + 2) % 3,
      }[event.key];
      if (next !== undefined) {
        event.preventDefault();
        selectMethod(next);
        methods[next].focus({ preventScroll: true });
      }
    });
  });
  $('#swap').addEventListener('click', () => {
    alternate = !alternate;
    updateProofCopy();
    animateFlow();
    addEffect(
      'proof',
      $('.flow-input'),
      [
        { opacity: 0.3, transform: 'translateX(-12px)' },
        { opacity: 1, transform: 'none' },
      ],
      {},
    );
  });
  $('#claim-action').addEventListener('click', () => {
    claim = (claim + 1) % 3;
    updateProofCopy();
    cancel('proof');
    addEffect(
      'proof',
      $('.claim-lines>div:last-child'),
      [
        { transform: 'translateY(4px)', opacity: 0.48 },
        { transform: 'none', opacity: 1 },
      ],
      { duration: 300 },
    );
  });
  function openDesk(event) {
    if (!dialog.showModal) {
      if (event.currentTarget.tagName === 'BUTTON') location.href = $('#open-workspace').href;
      return;
    }
    event.preventDefault();
    opener = event.currentTarget;
    cancelFrame();
    cancel('proof');
    dialog.showModal();
    const iframe = document.createElement('iframe');
    iframe.title = t('deskPreview');
    iframe.src = $('#open-workspace').href;
    $('#desk-body').replaceChildren(iframe);
    $('#close-desk').focus();
  }
  $('#open-workspace').addEventListener('click', openDesk);
  $('#desk-poster').addEventListener('click', openDesk);
  function closeDesk() {
    if (!dialog.open) return;
    dialog.close();
    $('#desk-body').replaceChildren();
    opener?.focus({ preventScroll: true });
    schedule();
  }
  $('#close-desk').addEventListener('click', closeDesk);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    closeDesk();
  });
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) {
      const r = dialog.getBoundingClientRect();
      if (
        event.clientX < r.left ||
        event.clientY < r.top ||
        event.clientX > r.right ||
        event.clientY > r.bottom
      )
        closeDesk();
    }
  });

  const mobileMenu = $('.mobile-index');
  document.addEventListener('click', (event) => {
    if (mobileMenu.open && (!mobileMenu.contains(event.target) || event.target.closest('.mobile-index a')))
      mobileMenu.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && mobileMenu.open) {
      mobileMenu.open = false;
      mobileMenu.querySelector('summary').focus();
    }
  });
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.08;
      if (visible) schedule();
      else {
        cancelFrame();
        cancel('caption');
      }
    },
    { threshold: [0, 0.08] },
  ).observe(film);
  new IntersectionObserver(
    ([entry]) => {
      boardVisible = entry.isIntersecting;
      if (boardVisible && !flowSeen) animateFlow();
      else if (!boardVisible) cancel('proof');
    },
    { threshold: 0.06 },
  ).observe(board);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelFrame();
      cancel('proof');
      cancel('caption');
    } else schedule();
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {
      setPlaying(false);
      cancel('proof');
      cancel('intro');
      time = start[active] + settled[active] * duration[active];
      render(false);
    }
  });
  document.addEventListener('showcase:locale', () => {
    render(false, true);
    playLabel();
    updateProofCopy();
  });
  new ResizeObserver(resize).observe(canvas);
  window.addEventListener('resize', resize, { passive: true });
  // A directly opened file still needs the site's HTTP routes for application and legal pages.
  if (location.protocol === 'file:')
    $$('[data-site-link]').forEach(
      (link) => (link.href = new URL(link.getAttribute('href'), 'https://ouronex.com/')),
    );
  updateProofCopy();
  resize();
  playLabel();
  if (!reduced.matches) {
    [
      '.product-signature',
      '.hero-copy h1 span:first-child',
      '.hero-copy h1 span:last-child',
      '.hero-deck',
      '.hero-actions',
    ].forEach((selector, i) => {
      addEffect(
        'intro',
        $(selector),
        [
          { opacity: 0.5, transform: 'translateY(9px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 480, delay: i * 42 },
      );
    });
  }
})();
