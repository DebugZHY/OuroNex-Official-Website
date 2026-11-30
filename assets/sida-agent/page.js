(() => {
  'use strict';
  const $ = (selector) => document.querySelector(selector);
  const all = (selector) => Array.from(document.querySelectorAll(selector));
  const content = window.SidaAgentContent;
  const supported = (value) => content.locales.includes(value);
  const stored = (() => {
    try {
      return localStorage.getItem('ouronex.language');
    } catch (_) {
      return null;
    }
  })();
  const requested = new URL(location.href).searchParams.get('lang');
  let locale = supported(requested) ? requested : supported(stored) ? stored : 'zh-CN';
  const t = (key) => content.t(key, locale);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const stageBox = $('#stage-art');
  const studio = $('#story');
  const stage = window.SidaAgentStage?.mount(stageBox);
  if (stage) stageBox.querySelector('.fallback-mascot')?.remove();
  const workspace = window.SidaAgentWorkspace?.mount($('#workbench'), { locale });
  const modeButtons = all('[data-mode]');
  const chapterButtons = all('[data-chapter]');
  const caseButtons = all('[data-case]');
  const playButton = $('#play');
  const resultButton = $('#open-result');
  const filesDialog = $('#files-dialog');
  const planDialog = $('#plan-dialog');
  const durations = [6000, 6000, 7000, 6000];
  const ends = durations.map((_, i) => durations.slice(0, i + 1).reduce((a, b) => a + b, 0));
  const total = ends.at(-1);
  const chosenPose = [0.68, 0.84, 0.88, 0.85];
  let mode = 'chat',
    currentChapter = -1,
    elapsed = 0,
    playing = !reduce.matches;
  let sceneVisible = false,
    lastFrame = null,
    raf = 0,
    chapterTimer = 0;
  let caseName = 'feedback',
    fileCase = 'feedback',
    fileTab = 'brief';
  let modalOpener = null,
    modalOrigin = null;
  let captionEffect = null,
    caseEffect = null;

  // Reserve enough room for each translation before the visitor changes language.
  for (const block of all('.intro-body[data-t], .section-head h2[data-t], .section-head > p[data-t]')) {
    block.classList.add('language-block');
    block.replaceChildren(...content.locales.map((language) => {
      const line = document.createElement('span');
      line.lang = language;
      line.textContent = content.t(block.dataset.t, language);
      return line;
    }));
  }

  function translateShell() {
    document.documentElement.lang = { 'zh-CN': 'zh-Hans', 'zh-TW': 'zh-Hant', en: 'en' }[locale];
    document.documentElement.dataset.language = locale;
    all('[data-t]:not(.language-block)').forEach((el) => {
      el.textContent = t(el.dataset.t);
    });
    all('.language-block > span').forEach((line) => line.setAttribute('aria-hidden', String(line.lang !== locale)));
    all('[data-a]').forEach((el) => {
      el.setAttribute('aria-label', t(el.dataset.a));
    });
    all('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === locale)));
    $('#locale-name').textContent = { 'zh-CN': '简中', 'zh-TW': '繁中', en: 'EN' }[locale];
  }
  function updateTransport() {
    const key = elapsed >= total ? 'replay' : playing ? 'pause' : 'play';
    playButton.setAttribute('aria-label', t(key));
    playButton.title = t(key);
    playButton.querySelector('use').setAttribute('href', '#a-' + key);
    studio.dataset.playing = String(playing);
  }
  function frameOfStory() {
    const upcoming = ends.findIndex((end) => elapsed < end);
    const i = upcoming < 0 ? durations.length - 1 : upcoming;
    return { i, p: Math.min(1, Math.max(0, (elapsed - (ends[i] - durations[i])) / durations[i])) };
  }
  function paint(refresh = false, animate = false) {
    const { i, p } = frameOfStory();
    if (i !== currentChapter || refresh) {
      currentChapter = i;
      studio.dataset.activeChapter = String(i);
      studio.dataset.entry = mode;
      const entry = mode === 'chat' ? 'Chat' : 'Bot';
      const titleKey = [mode + 'Line', 'assignLine', 'teamLine', 'doneLine'][i];
      const cueKey = [mode + 'Cue', 'assignCue', 'teamCue', mode === 'bot' ? 'botDoneCue' : 'doneCue'][i];
      $('#speaker').textContent = [
        `${t('you')} → ${entry}`,
        `${entry} → Tasks`,
        'Workflows · Experts · Market',
        `Files → ${entry}`,
      ][i];
      $('#line').textContent = t(titleKey);
      $('#cue').textContent = t(cueKey);
      resultButton.hidden = i !== 3;
      chapterButtons.forEach((b, index) => {
        b.setAttribute('aria-pressed', String(index === i));
        b.style.setProperty('--fill', index < i ? '1' : '0');
      });
      modeButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
      if (animate && !reduce.matches) {
        captionEffect?.cancel();
        captionEffect = $('.dialogue').animate(
          [
            { opacity: 0.52, transform: 'translateY(4px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 280, easing: 'cubic-bezier(.2,.7,.2,1)' },
        );
      }
    }
    chapterButtons[i].style.setProperty('--fill', p.toFixed(3));
    stage?.draw({ stage: i, progress: p, mode, locale, reduced: reduce.matches });
  }
  function stopClock() {
    cancelAnimationFrame(raf);
    clearTimeout(chapterTimer);
    raf = 0;
    chapterTimer = 0;
    lastFrame = null;
  }
  function visibleForPlayback() {
    return playing && sceneVisible && !document.hidden && !filesDialog.open && !planDialog.open;
  }
  function schedule() {
    if (!visibleForPlayback() || raf || chapterTimer) return;
    if (reduce.matches) {
      lastFrame = performance.now();
      chapterTimer = setTimeout(
        () => {
          chapterTimer = 0;
          tick(performance.now());
        },
        Math.max(16, ends[currentChapter] - elapsed),
      );
    } else raf = requestAnimationFrame(tick);
  }
  function tick(stamp) {
    raf = 0;
    if (!visibleForPlayback()) {
      lastFrame = null;
      return;
    }
    if (lastFrame !== null) elapsed = Math.min(total, elapsed + Math.max(0, stamp - lastFrame));
    lastFrame = stamp;
    paint(false, true);
    if (elapsed >= total) {
      playing = false;
      stopClock();
      updateTransport();
    } else schedule();
  }
  function setPlaying(next, restart = false) {
    stopClock();
    captionEffect?.cancel();
    if (restart || (next && elapsed >= total)) elapsed = 0;
    playing = next;
    paint();
    updateTransport();
    schedule();
  }
  function goChapter(i, focus = false) {
    stopClock();
    playing = false;
    elapsed = ends[i] - durations[i] + chosenPose[i] * durations[i];
    paint(false, true);
    updateTransport();
    if (focus) chapterButtons[i].focus({ preventScroll: true });
  }
  chapterButtons.forEach((b, i) => {
    b.addEventListener('click', () => goChapter(i));
    b.addEventListener('keydown', (e) => {
      const dest = { ArrowLeft: (i + 3) % 4, ArrowRight: (i + 1) % 4, Home: 0, End: 3 }[e.key];
      if (dest !== undefined) {
        e.preventDefault();
        goChapter(dest, true);
      }
    });
  });
  modeButtons.forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.mode === mode && currentChapter === 0) return;
      if (elapsed >= total && !reduce.matches) playing = true;
      mode = b.dataset.mode;
      stopClock();
      elapsed = playing ? 0 : chosenPose[0] * durations[0];
      paint(true, true);
      updateTransport();
      schedule();
    }),
  );
  stageBox.addEventListener('click', (event) => {
    const door = event.target.closest('.sas-door');
    if (door && currentChapter === 0) {
      modeButtons[door.classList.contains('sas-door-bot') ? 1 : 0].click();
      return;
    }
    if (currentChapter === 3 && event.target.closest('.sas-ffront,.sas-deliv')) resultButton.click();
  });
  playButton.addEventListener('click', () => setPlaying(!playing));
  $('#watch').addEventListener('click', (event) => {
    event.preventDefault();
    setPlaying(true, true);
    const bounds = studio.getBoundingClientRect();
    if (bounds.top < 65 || bounds.bottom > innerHeight)
      studio.scrollIntoView({ block: 'start', behavior: reduce.matches ? 'instant' : 'smooth' });
    studio.focus({ preventScroll: true });
  });
  new IntersectionObserver(
    ([e]) => {
      sceneVisible = e.isIntersecting && e.intersectionRatio >= 0.08;
      if (sceneVisible) schedule();
      else {
        stopClock();
        captionEffect?.cancel();
      }
    },
    { threshold: [0, 0.08] },
  ).observe(studio);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopClock();
    else schedule();
  });
  reduce.addEventListener('change', () => {
    stopClock();
    if (reduce.matches) {
      playing = false;
      captionEffect?.cancel();
      caseEffect?.cancel();
    }
    paint();
    updateTransport();
    schedule();
  });
  new ResizeObserver(() => {
    if (!document.hidden) paint();
  }).observe(stageBox);
  window.addEventListener('pagehide', stopClock);
  window.addEventListener('pageshow', schedule);
  all('[data-jump]').forEach((a) =>
    a.addEventListener('click', () => {
      workspace?.selectModule(a.dataset.jump);
    }),
  );

  // Examples share one reader. Both its preview and its download use the same localized source.
  function setCase(which, animate = false) {
    caseName = which;
    caseButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.case === which)));
    const engineering = which === 'engineering';
    const card = $('#case-sheet');
    card.dataset.case = which;
    $('#case-meta').textContent = {
      feedback: 'Chat / Files',
      meeting: 'Bot / Workflows',
      engineering: 'Experts / SODA',
    }[which];
    $('#case-title').textContent = t(which + 'Title');
    $('#case-summary').textContent = t(which + 'Body');
    $('#case-action').setAttribute(
      'href',
      engineering ? 'sida-preview.html?lang=' + locale : '#files-' + which,
    );
    $('#case-link-text').textContent = t(engineering ? 'openSteel' : 'openExample');
    $('.engineering-plate').hidden = !engineering;
    $('.file-object').hidden = engineering;
    if (!engineering) {
      $('#object-name').textContent = content.examples[which].filename;
      $('#object-summary').textContent = t(which + 'Cover');
    }
    if (animate && !reduce.matches) {
      caseEffect?.cancel();
      caseEffect = $('.case-main').animate(
        [
          { opacity: 0.45, transform: 'translateY(5px)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 280, easing: 'ease-out' },
      );
    }
  }
  caseButtons.forEach((b, i) => {
    b.addEventListener('click', () => setCase(b.dataset.case, true));
    b.addEventListener('keydown', (event) => {
      const j = {
        ArrowRight: (i + 1) % 3,
        ArrowLeft: (i + 2) % 3,
        ArrowDown: (i + 1) % 3,
        ArrowUp: (i + 2) % 3,
      }[event.key];
      if (j !== undefined) {
        event.preventDefault();
        setCase(caseButtons[j].dataset.case, true);
        caseButtons[j].focus({ preventScroll: true });
      }
    });
  });
  const element = (tag, text) => {
    const el = document.createElement(tag);
    el.textContent = text;
    return el;
  };
  function activeFile() {
    const set = content.examples[fileCase];
    const copy = set.copies[content.locales.indexOf(locale)];
    const filename = { brief: set.filename, actions: set.tasks, source: set.input }[fileTab];
    return { copy, filename };
  }
  function renderReader() {
    const { copy, filename } = activeFile();
    const target = $('#reader');
    target.replaceChildren(element('code', filename));
    all('[data-file]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.file === fileTab)));
    if (fileTab === 'actions') {
      target.append(element('h3', t('actionsTitle')));
      const table = document.createElement('table');
      const head = table.createTHead().insertRow();
      copy.columns.forEach((v) => {
        const th = element('th', v);
        th.scope = 'col';
        head.append(th);
      });
      const body = table.createTBody();
      copy.rows.forEach((row) => {
        const tr = body.insertRow();
        row.forEach((v) => (tr.insertCell().textContent = v));
      });
      target.append(table);
    } else if (fileTab === 'brief') {
      target.append(element('h3', copy.title), element('p', copy.summary));
      const ul = document.createElement('ul');
      copy.points.forEach((v) => ul.append(element('li', v)));
      target.append(ul);
    } else {
      target.append(element('h3', t('sourceTitle')));
      copy.sources.forEach((v) => target.append(element('p', v)));
    }
    target.scrollTop = 0;
  }
  all('[data-file]').forEach((b) =>
    b.addEventListener('click', () => {
      fileTab = b.dataset.file;
      renderReader();
    }),
  );
  $('#download').addEventListener('click', () => {
    const { copy, filename } = activeFile();
    const csvCell = (s) => '"' + s.replaceAll('"', '""') + '"';
    const data = {
      brief: () => `# ${copy.title}\n\n${copy.summary}\n\n${copy.points.map((p) => '- ' + p).join('\n')}\n`,
      actions: () =>
        '\uFEFF' + [copy.columns, ...copy.rows].map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n',
      source: () => copy.sources.join('\n\n') + '\n',
    }[fileTab]();
    const mime = { brief: 'text/markdown', actions: 'text/csv', source: 'text/plain' }[fileTab];
    const url = URL.createObjectURL(new Blob([data], { type: mime + ';charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });

  function dialogRoute() {
    const hash = location.hash;
    return hash === '#plan' ? planDialog : /^#files-(feedback|meeting)$/.test(hash) ? filesDialog : null;
  }
  function syncDialog() {
    const wanted = dialogRoute();
    for (const dialog of [planDialog, filesDialog]) if (dialog.open && dialog !== wanted) dialog.close();
    if (!wanted) {
      schedule();
      return;
    }
    stopClock();
    if (wanted === filesDialog) {
      const target = location.hash.slice('#files-'.length);
      if (!wanted.open || fileCase !== target) {
        fileCase = target;
        fileTab = 'brief';
        renderReader();
      }
    }
    if (!wanted.open) {
      wanted.showModal();
      wanted.querySelector('[data-close]').focus({ preventScroll: true });
    }
  }
  function openRoute(hash, trigger) {
    modalOpener = trigger;
    modalOrigin = location.href;
    try {
      history.pushState(null, '', hash);
    } catch (_) {
      location.hash = hash;
    }
    syncDialog();
  }
  function closeDialog(dialog) {
    if (!dialog.open) return;
    dialog.close();
    const returnTo = modalOrigin || (dialog === planDialog ? '#agent' : '#uses');
    if (dialogRoute()) {
      try {
        history.replaceState(null, '', returnTo);
      } catch (_) {
        location.hash = dialog === planDialog ? 'agent' : 'uses';
      }
    }
    modalOpener?.focus({ preventScroll: true });
    modalOrigin = null;
    modalOpener = null;
    schedule();
  }
  [planDialog, filesDialog].forEach((dialog) => {
    dialog.querySelector('[data-close]').addEventListener('click', () => closeDialog(dialog));
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      closeDialog(dialog);
    });
    dialog.addEventListener('click', (e) => {
      const r = dialog.getBoundingClientRect();
      if (
        e.target === dialog &&
        (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      )
        closeDialog(dialog);
    });
  });
  $('#plan-link').addEventListener('click', (e) => {
    e.preventDefault();
    openRoute('#plan', e.currentTarget);
  });
  resultButton.addEventListener('click', (e) => openRoute('#files-feedback', e.currentTarget));
  $('#case-action').addEventListener('click', (e) => {
    if (caseName !== 'engineering') {
      e.preventDefault();
      openRoute('#files-' + caseName, e.currentTarget);
    }
  });
  window.addEventListener('hashchange', syncDialog);
  window.addEventListener('popstate', syncDialog);
  const languageMenu = $('#language'),
    mobileMenu = $('.mobile-menu');
  all('[data-lang]').forEach((button) =>
    button.addEventListener('click', () => {
      if (!supported(button.dataset.lang)) return;
      locale = button.dataset.lang;
      translateShell();
      workspace?.setLocale(locale);
      paint(true);
      updateTransport();
      setCase(caseName);
      if (filesDialog.open) renderReader();
      try {
        localStorage.setItem('ouronex.language', locale);
      } catch (_) {}
      if (new URL(location.href).searchParams.has('lang')) {
        const url = new URL(location.href);
        url.searchParams.set('lang', locale);
        try {
          history.replaceState(null, '', url);
        } catch (_) {}
      }
      languageMenu.open = false;
      languageMenu.querySelector('summary').focus({ preventScroll: true });
    }),
  );
  document.addEventListener('click', (e) => {
    for (const menu of [languageMenu, mobileMenu])
      if (menu.open && (!menu.contains(e.target) || e.target.closest('.mobile-menu a'))) menu.open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      for (const menu of [languageMenu, mobileMenu])
        if (menu.open) {
          menu.open = false;
          menu.querySelector('summary').focus();
        }
    }
  });
  if (location.protocol === 'file:')
    all('[data-site]').forEach((a) => (a.href = new URL(a.getAttribute('href'), 'https://ouronex.com/').href));
  translateShell();
  setCase(caseName);
  paint(true);
  updateTransport();
  syncDialog();
  if (!reduce.matches && !dialogRoute()) {
    ['.signature', '#headline>span:first-child', '.headline-end', '.intro-body', '.hero-links'].forEach(
      (sel, i) =>
        $(sel).animate(
          [
            { opacity: 0.64, transform: 'translateY(9px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 540, delay: i * 48, easing: 'cubic-bezier(.18,.78,.2,1)' },
        ),
    );
  }
})();
