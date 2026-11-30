/* Start the group once the welcome menu is on screen. */
(() => {
  'use strict';

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  /* The Team group's card: the main Bot's own demo, which opens the project room and starts it. */
  const GROUP_CARD = '.dsb-flow a[href="#demo-sida"]';
  const MENU_CARDS = '.dsb-flow a[href^="#demo-"]';
  const FADE_MS = 340;
  const TRAVEL_MS = 1050;
  const SETTLE_MS = 240;
  const PRESS_MS = 320;
  const REDUCED_MOTION_HOLD_MS = 850;
  const MAX_WAIT = 6000;

  let armed = true;          // false once the sequence ran, was cancelled, or is not allowed
  let started = false;       // begin() runs once, whatever order the event and the poll arrive in
  let cursor = null;
  let cancelled = false;

  const room = () => window.SIDA_PROJECT_ROOM || null;
  const mark = value => { document.documentElement.dataset.showcaseAutoDemo = value; };

  /* ---- cancellation: any real interaction, or a Bot the visitor opened ---- */

  function cancel(reason) {
    if (!armed || cancelled) return;
    selection.disconnect();
    cancelled = true;
    armed = false;
    stopCursor();
    mark('cancelled:' + reason);
  }

  // Sidebar, keyboard and menu navigation all update the active conversation.
  const selection = new MutationObserver(() => {
    const active = activeBot();
    if (active && active !== room()?.admin) cancel('selection');
  });
  selection.observe(document.documentElement, { subtree: true, childList: true,
    attributes: true, attributeFilter: ['data-showcase-bot-id'] });
  window.addEventListener('sida-showcase:select-bot', event => {
    if (event.detail?.botId && event.detail.botId !== room()?.admin) cancel('selection');
  });

  /* ---- the cursor ---- */

  function stopCursor() {
    if (!cursor) return;
    cursor.getAnimations().forEach(animation => animation.cancel());
    cursor.remove();
    cursor = null;
  }

  function makeCursor() {
    const node = document.createElement('div');
    node.className = 'sc-auto-cursor';
    node.setAttribute('data-demo-cursor', '');
    node.setAttribute('aria-hidden', 'true');
    node.innerHTML = '<svg width="20" height="24" viewBox="0 0 20 24" fill="none" aria-hidden="true">'
      + '<path d="M2 2.2 17.4 12.1l-6.6 1.2-2.9 6-5.9-17.1Z" fill="#182344" stroke="#ffffff" stroke-width="1.4" stroke-linejoin="round"/>'
      + '</svg><span class="sc-auto-ripple"></span>';
    document.body.append(node);
    return node;
  }

  const activeBot = () => document.querySelector('.dsb-chat[data-showcase-bot-id]')?.dataset.showcaseBotId || '';

  const centre = el => {
    const r = el.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  };
  const pause = ms => new Promise(resolve => setTimeout(resolve, ms));

  /* The main Bot's menu item is the source of truth: it is marked not streaming only after the
   * last group has been appended, which is the moment the options have finished appearing. */
  function menuComplete() {
    const admin = room()?.admin;
    const items = (admin && window.sidaGroupChat?.view?.(admin)) || [];
    const menu = items.find(item => item.phase === 'menu');
    if (!menu || menu.streaming) return false;
    const cards = [...document.querySelectorAll(MENU_CARDS)];
    const expected = menu.text.match(/\]\(#demo-/g)?.length;
    if (!expected || cards.length !== expected) return false;
    /* chat-motion.js animates each card in; wait for the last of them to stop moving. */
    return !cards.some(link => (link.closest('li')?.getAnimations?.() || [])
      .some(animation => animation.playState === 'running'));
  }

  /* true -> ready, false -> gave up, null -> keep waiting */
  const settle = deadline => {
    if (cancelled) return false;
    if (menuComplete()) return true;
    return performance.now() < deadline ? null : false;
  };

  function whenReady(deadline) {
    return new Promise(resolve => {
      const tick = () => {
        const state = settle(deadline);
        if (state === null) requestAnimationFrame(tick);
        else resolve(state);
      };
      tick();
    });
  }

  async function pointAt(card) {
    const target = centre(card);
    const dx = Math.min(180, innerWidth * .2);
    const fromX = target.x + dx + 24 < innerWidth ? target.x + dx : Math.max(8, target.x - dx);
    const fromY = target.y + 78 < innerHeight ? target.y + 54 : Math.max(8, target.y - 54);
    const start = `translate(${fromX}px, ${fromY}px)`;
    const end = `translate(${target.x}px, ${target.y}px)`;
    const node = cursor = makeCursor();
    node.style.transform = start;
    // Finish the fade in place before moving the pointer tip directly onto the option.
    await node.animate([{opacity: 0}, {opacity: 1}], {duration: FADE_MS, easing: 'ease-out'}).finished;
    await pause(150);
    if (node !== cursor) return;
    node.style.transform = end;
    await node.animate([{transform: start}, {transform: end}], {
      duration: TRAVEL_MS, easing: 'cubic-bezier(.36,0,.22,1)'
    }).finished;
    await pause(SETTLE_MS);
    if (node !== cursor) return;
    node.classList.add('is-press');
    await pause(PRESS_MS);
  }

  async function run() {
    if (!await whenReady(performance.now() + MAX_WAIT) || cancelled) return cancel('options');
    // Without a cursor animation, leave time to choose a card before the automatic click.
    if (reduce.matches) await pause(REDUCED_MOTION_HOLD_MS);
    const card = document.querySelector(GROUP_CARD);
    if (cancelled || activeBot() !== room()?.admin || !card) return cancel('selection');
    if (!reduce.matches) {
      const box = card.getBoundingClientRect();
      if (box.top < 0 || box.bottom > innerHeight) card.scrollIntoView({ block: 'center', behavior: 'instant' });
      try {
        await pointAt(card);
      } catch (error) {
        if (error.name !== 'AbortError') throw error;
      }
    }
    stopCursor();
    if (cancelled || !card.isConnected || activeBot() !== room()?.admin) return cancel('selection');
    armed = false;
    selection.disconnect();
    mark('clicked');
    card.click();
  }

  function begin() {
    if (!armed || cancelled || started) return;
    started = true;
    mark('running');
    run().catch(() => cancel('error'));
  }

  /* group-chat.js announces the finished menu; the poll is the fallback for a host that replays it. */
  window.addEventListener('sida-showcase:menu-ready', begin, { once: true });
  whenReady(performance.now() + MAX_WAIT).then(found => { if (found) begin(); });
  reduce.addEventListener?.('change', () => { if (reduce.matches) stopCursor(); });

  window.SidaAutoDemo = {
    get state() { return document.documentElement.dataset.showcaseAutoDemo || 'idle'; },
    cancel,
  };
})();