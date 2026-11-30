/* Completion cards: when a Bot finishes a task, a small named card appears at the top right of the
 * demo, newest below the older ones, and leaves after a few seconds — the cards under it slide up.
 *
 * Truth is the same single stream lifecycle group-status.js reads: sidaGroupChat keeps one state
 * per Bot (idle | working | done | attention), so a card can only follow a real finish, for the
 * group's specialists and for the single Bots alike. This module only reacts to transitions into
 * 'done'; it never sets state and never inserts anything into the conversation.
 *
 * One card per finish. A Bot that finishes twice (the group sends Alex and Kai back for a second
 * round) gets a second card, because that is a second thing that happened. "No duplicates" means
 * the same finish signalled twice — a status change plus the turn-end event, or a host that
 * repeats the transition — collapses into the card already on screen. A Bot that starts working
 * again loses its card, and the stack is capped so a long group run cannot fill the viewport.
 */
(() => {
  'use strict';

  const group = window.sidaGroupChat;
  if (!group || typeof group.subscribeStatus !== 'function' || typeof group.status !== 'function') return;

  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const HOLD_MS = 10000;     /* a card lives this long after its finish */
  const LEAVE_MS = 220;      /* fade + collapse before it leaves the stack */
  const MAX_CARDS = 4;       /* a full stack drops its oldest card */
  const DEDUPE_MS = 600;     /* two signals for one finish are one card */

  const catalogue = id => (window.SIDA_SHOWCASE_BOTS || []).find(bot => bot.botId === id) || {};
  const nameOf = id => catalogue(id).displayName || id;
  const roleOf = id => catalogue(id).role || '';

  let stack = null;
  const cards = [];                  /* { el, botId, timer } in stack order, oldest first */
  const lastShownAt = new Map();     /* botId -> time of its latest card */
  let previous = new Map();

  function home() {
    if (stack && stack.isConnected) return stack;
    stack = document.createElement('div');
    stack.className = 'sc-done-stack';
    stack.setAttribute('aria-label', 'Finished tasks');
    document.body.append(stack);
    return stack;
  }

  const recordOf = id => cards.find(card => card.botId === id && card.el.isConnected);

  /* Keep the cards that stay exactly where they were and slide them up to fill the gap. */
  function reflow(tops) {
    if (reduce.matches) return;
    for (const card of cards) {
      const before = tops.get(card.el);
      if (before === undefined || !card.el.isConnected) continue;
      const delta = before - card.el.getBoundingClientRect().top;
      if (Math.abs(delta) < 1) continue;
      card.el.animate([{ transform: `translateY(${delta}px)` }, { transform: 'translateY(0)' }],
        { duration: 200, easing: 'cubic-bezier(.2,.7,.3,1)' });
    }
  }

  function drop(record, { animate = true } = {}) {   /* every path fades; only dismissAll skips it */
    if (!record || record.leaving) return;
    clearTimeout(record.timer);
    const index = cards.indexOf(record);
    if (index >= 0) cards.splice(index, 1);
    if (!animate || reduce.matches) {
      record.el.remove();
      return;
    }
    record.el.classList.add('is-leaving');
    record.leaving = true;
    setTimeout(() => {
      const tops = new Map(cards.map(card => [card.el, card.el.getBoundingClientRect().top]));
      record.el.remove();
      reflow(tops);
    }, LEAVE_MS);
  }

  const dropBot = (id, options) => drop(recordOf(id), options);

  function arm(record) {
    clearTimeout(record.timer);
    record.timer = setTimeout(() => drop(record), HOLD_MS);
  }

  function build(id) {
    const el = document.createElement('div');
    el.className = 'sc-done-card';
    el.setAttribute('data-completion-card', '');
    el.setAttribute('data-bot-id', id);
    /* Each card is its own polite status: a reader hears this finish once, in order. */
    el.setAttribute('role', 'status');

    const mark = document.createElement('span');
    mark.className = 'sc-done-check';
    mark.setAttribute('aria-hidden', 'true');
    mark.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
      + 'stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12.5 5 5L20 6.5"></path></svg>';

    const portrait = document.createElement('span');
    portrait.className = 'sc-done-portrait';
    portrait.setAttribute('aria-hidden', 'true');
    const art = window.SidaExpertAvatarArt?.[id];
    if (art) {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 64 64');
      svg.setAttribute('focusable', 'false');
      svg.innerHTML = art.markup;
      portrait.append(svg);
    }
    portrait.append(mark);

    const body = document.createElement('div');
    body.className = 'sc-done-text';
    const name = document.createElement('strong');
    name.className = 'sc-done-name';
    name.textContent = nameOf(id);
    const role = document.createElement('span');
    role.className = 'sc-done-role';
    const label = roleOf(id);
    role.textContent = label ? `${label} · finished` : 'Finished';
    body.append(name, role);

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'sc-done-x';
    close.setAttribute('aria-label', `Dismiss ${nameOf(id)} completion`);
    close.title = 'Dismiss';
    close.innerHTML = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
      + 'stroke-width="2.4" stroke-linecap="round"><path d="M5 5l14 14M19 5 5 19"></path></svg>';

    el.append(portrait, body, close);

    const record = { el, botId: id, timer: 0, leaving: false };
    close.addEventListener('click', () => drop(record));

    /* Hold the card while it is being read or reached for. */
    const hold = () => clearTimeout(record.timer);
    const release = () => { if (!record.leaving) arm(record); };
    el.addEventListener('pointerenter', hold);
    el.addEventListener('pointerleave', release);
    el.addEventListener('focusin', hold);
    el.addEventListener('focusout', release);

    return record;
  }

  function show(id) {
    const now = performance.now();
    const last = lastShownAt.get(id);
    const live = recordOf(id);
    if (live && last !== undefined && now - last < DEDUPE_MS) {
      /* The same finish, signalled twice: one card, re-armed and pulsed. */
      clearTimeout(live.timer);
      arm(live);
      if (!reduce.matches) {
        live.el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }],
          { duration: 260, easing: 'ease-out' });
      }
      lastShownAt.set(id, now);
      return;
    }

    const record = build(id);
    cards.push(record);
    lastShownAt.set(id, now);
    home().append(record.el);
    window.frameElement?.dispatchEvent(new CustomEvent('sida-showcase:completion-card', {
      bubbles: true, detail: { title: nameOf(id), body: record.el.querySelector('.sc-done-role').textContent },
    }));
    if (!reduce.matches) {
      record.el.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'translateY(0)' }],
        { duration: 190, easing: 'cubic-bezier(.2,.7,.3,1)' });
    }
    arm(record);

    /* Newest at the bottom: only the oldest leaves when the stack is full. */
    const live2 = cards.filter(card => !card.leaving);
    if (live2.length > MAX_CARDS) drop(live2[0]);
  }

  function sync() {
    const seen = new Set();
    for (const [id, state] of previous) {
      seen.add(id);
      const next = group.status(id);
      if (next === state) continue;
      if (next === 'done') show(id);
      /* Busy or stopped again: the card is stale, and leaves the way a timed-out one does. */
      else if (next === 'working' || next === 'attention') dropBot(id);
    }
    /* A Bot that finished before this module saw it (a host that sets state early). */
    for (const bot of window.SIDA_SHOWCASE_BOTS || []) {
      if (seen.has(bot.botId)) continue;
      if (group.status(bot.botId) === 'done') show(bot.botId);
    }
    previous = new Map((window.SIDA_SHOWCASE_BOTS || []).map(bot => [bot.botId, group.status(bot.botId)]));
  }

  group.subscribeStatus(sync);
  window.addEventListener('sida-showcase:turn-end', sync);
  window.addEventListener('load', sync);
  sync();

  window.SidaDoneCards = {
    get count() { return cards.length; },
    dismiss: id => dropBot(id),
    dismissAll: () => cards.slice().forEach(card => drop(card, { animate: false })),
    holdMs: HOLD_MS,
    max: MAX_CARDS,
  };
})();