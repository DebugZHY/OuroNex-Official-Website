(() => {
  const demo = document.querySelector('iframe.hero-demo__app');
  if (!demo) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const specs = {
    chat: ['SIDA Chat', '.Sixlwa_userRow', '.hWmORq_body > div', '.EvIC1a_scroll'],
    bot: ['SIDA Bot', '.bt-urow', '.bt-bubble > .md_markdown', '.dsb-scroll']
  };
  let cleanup = () => {};

  function connect() {
    cleanup();
    const shell = demo.contentDocument;
    if (!shell?.querySelector('.snap[data-mod="chat"]')) return;
    const panes = new Map();
    let active = null;
    let inView = false;
    let raf = 0;
    let elapsed = 0;
    let previousTime = 0;
    let lastBudget = 0;
    let chatPlayed = false;
    let botEntered = false;

    function readPane(name) {
      const [title, questionSelector, answerSelector, scrollSelector] = specs[name];
      const doc = shell.querySelector(`.snap[data-mod="${name}"] iframe[title="${title}"]`)?.contentDocument;
      const bubble = doc?.querySelector(questionSelector);
      const answer = doc?.querySelector(answerSelector);
      const scroller = doc?.querySelector(scrollSelector);
      if (!bubble || !answer || !scroller) return;
      const narrow = doc.createElement('style');
      narrow.textContent = `@media (max-width: 520px) {
        .pI_x6G_frame, .dsb-frame { grid-template-columns: minmax(0, 1fr) !important; }
        .pI_x6G_sidebarCol, .pI_x6G_rightbarCol, .dsb-side, .bt-leftcol { display: none !important; }
        .pI_x6G_centerCol { grid-column: 1; }
        .dsb-main { margin-inline: 0 !important; }
        .dsb-scroll { min-width: 0; }
        :root:not([data-demo-bot-details]) .bt-panel { display: none !important; }
        .bt-panel { max-width: 100%; }
      }`;
      doc.head.append(narrow);
      if (name === 'bot') {
        const details = doc.querySelector('[aria-label="View conversation details"]');
        const close = doc.querySelector('[aria-label="Close details"]');
        details?.addEventListener('click', () => doc.documentElement.setAttribute('data-demo-bot-details', ''));
        close?.addEventListener('click', () => doc.documentElement.removeAttribute('data-demo-bot-details'));
      }
      const question = name === 'chat' ? bubble.closest('.EvIC1a_flowItem') : bubble;
      const answerRow = name === 'chat' ? answer.closest('.EvIC1a_flowItem') : answer.closest('.bt-astack');
      if (!question || !answerRow || question.parentElement !== answerRow.parentElement) return;
      const rows = [...question.parentElement.children].filter(row => row !== question && row !== answerRow);
      let wordCount = 0;
      const blocks = [...answer.children].map(element => {
        const nodes = [];
        const walker = doc.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const words = node.data.match(/\s*\S+\s*|\s+/g) || [];
          nodes.push({ node, value: node.data, words, start: wordCount });
          wordCount += words.length;
        }
        return { element, nodes, start: nodes[0]?.start ?? wordCount, end: wordCount };
      });
      return { question, answerRow, rows, blocks, wordCount, scroller };
    }

    function show(element, visible) {
      if (visible) {
        element.style.removeProperty('display');
      } else {
        element.style.setProperty('display', 'none', 'important');
      }
    }

    function restore(pane) {
      [pane.question, pane.answerRow, ...pane.rows].forEach(element => show(element, true));
      pane.blocks.forEach(({ element, nodes }) => {
        show(element, true);
        nodes.forEach(({ node, value }) => { node.data = value; });
      });
    }

    function prepare(pane) {
      [pane.question, pane.answerRow, ...pane.rows].forEach(element => show(element, false));
      pane.scroller.scrollTop = 0;
    }

    function stop() {
      cancelAnimationFrame(raf);
      raf = 0;
      if (active) restore(active);
      active = null;
    }

    function paint(now) {
      raf = 0;
      if (!active) return;
      const track = demo.closest('.home-scene-track');
      if (!inView || document.hidden || document.body.classList.contains('gate-locked') || track?.dataset.sceneActive === 'false') {
        previousTime = 0;
        return;
      }
      if (Number(getComputedStyle(demo).opacity) < .95) {
        previousTime = 0;
        schedule();
        return;
      }
      if (previousTime) elapsed += Math.min(now - previousTime, 100);
      previousTime = now;
      const pane = active;
      const follow = pane.scroller.scrollHeight - pane.scroller.clientHeight - pane.scroller.scrollTop < 48;
      if (elapsed >= 240) show(pane.question, true);
      const budget = Math.floor(Math.max(0, elapsed - 850) * pane.wordCount / 8500);
      if (budget > lastBudget) {
        lastBudget = budget;
        show(pane.answerRow, true);
        pane.blocks.forEach(({ element, nodes, start, end }) => {
          // Reveal tables as complete blocks so column widths stay stable.
          const visible = element.tagName === 'TABLE' || element.querySelector('table') ? budget >= end : budget > start;
          show(element, visible);
          if (!visible) return;
          nodes.forEach(({ node, value, words, start: offset }) => {
            const count = budget - offset;
            const next = count >= words.length ? value : words.slice(0, Math.max(count, 0)).join('');
            if (node.data !== next) node.data = next;
          });
        });
      }
      if (budget >= pane.wordCount) {
        stop();
        if (follow) pane.scroller.scrollTop = pane.scroller.scrollHeight;
        return;
      }
      if (follow) pane.scroller.scrollTop = pane.scroller.scrollHeight;
      schedule();
    }

    function schedule() {
      if (active && !raf) raf = requestAnimationFrame(paint);
    }

    function select() {
      const name = [...shell.querySelectorAll('.snap[data-mod]')].find(section => section.getClientRects().length)?.dataset.mod;
      if (name !== 'bot') botEntered = false;
      if (active && active !== panes.get(name)) stop();
      if (!specs[name] || (name === 'chat' ? chatPlayed : botEntered)) return;
      const pane = panes.get(name) || readPane(name);
      if (!pane) return;
      panes.set(name, pane);
      if (name === 'chat') chatPlayed = true;
      else botEntered = true;
      if (reduced.matches) return;
      active = pane;
      elapsed = previousTime = 0;
      lastBudget = 0;
      prepare(pane);
      schedule();
    }

    const visible = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting && entry.intersectionRatio >= .15;
      schedule();
    }, { threshold: [.15] });
    visible.observe(demo);
    const state = new MutationObserver(schedule);
    state.observe(document.body, { attributes: true, attributeFilter: ['class'] });
    const track = demo.closest('.home-scene-track');
    if (track) state.observe(track, { attributes: true, attributeFilter: ['data-scene-active', 'data-scene-phase'] });
    // The product rail changes the active snapshot class, including navigation from a nested frame.
    const navigation = new MutationObserver(select);
    shell.querySelectorAll('.snap[data-mod]').forEach(section => navigation.observe(section, { attributes: true, attributeFilter: ['class', 'hidden', 'style'] }));
    const preference = () => { if (reduced.matches) stop(); };
    reduced.addEventListener('change', preference);
    document.addEventListener('visibilitychange', schedule);
    demo.addEventListener('animationend', schedule);
    shell.addEventListener('load', select, true);
    cleanup = () => {
      stop();
      visible.disconnect();
      state.disconnect();
      navigation.disconnect();
      reduced.removeEventListener('change', preference);
      document.removeEventListener('visibilitychange', schedule);
      demo.removeEventListener('animationend', schedule);
      shell.removeEventListener('load', select, true);
    };
    select();
  }

  demo.addEventListener('load', connect);
  if (demo.contentDocument?.readyState === 'complete') connect();
})();
