/* Bot status for the showcase: a colour dot on every sidebar avatar and a working-activity
 * card above the group composer.
 *
 * Status truth is the showcase's single stream lifecycle. mock.js calls
 * sidaGroupChat.setStatus(id, 'working') when a turn starts and 'done' or 'attention' when
 * it ends, for group members and single Bots alike, so sidaGroupChat.status(id) covers every
 * Bot and always returns idle | working | done | attention. This file only reads that state
 * through its status subscription, and keeps in step through the page's public events:
 * 'sida-showcase:turn-end', 'sida-showcase:select-bot' and the roster's 'storage' refresh.
 *
 * Sidebar decorations use attributes. The child-list observer reapplies them when the
 * sidebar is mounted, without observing the attribute writes.
 *
 * The bundle renders window.projectActivityCard(React, Avatar, roster) as the first child of
 * .dsb-composer-root for the project room only; it returns the card, or null when no
 * specialist is working.
 */
(() => {
  const group = window.sidaGroupChat;
  if (!group || typeof group.status !== 'function' || typeof group.subscribeStatus !== 'function') return;

  const STATES = ['idle', 'working', 'done', 'attention'];
  const LABEL = { idle: 'Idle', working: 'Working', done: 'Done', attention: 'Needs attention' };
  const LABELS = new Set(STATES.map(state => LABEL[state]));
  const SEP = ' · ';
  const workingLabel = count => `${count} ${count === 1 ? 'bot' : 'bots'} working`;

  const room = () => window.SIDA_PROJECT_ROOM || null;
  const catalogue = id => (window.SIDA_SHOWCASE_BOTS || []).find(bot => bot.botId === id) || {};

  /* Four states only: an unknown value reads as idle. */
  const status = id => {
    const state = String(group.status(id) || '');
    return STATES.indexOf(state) === -1 ? 'idle' : state;
  };

  /* ---- sidebar rows ------------------------------------------------------- */

  const rows = () => document.querySelectorAll('.bt-side [data-bot-id]');

  const visibleName = row => {
    const node = row.querySelector('.bt-row-title, .bt-tile-name');
    return node ? node.textContent.trim() : '';
  };

  /* The bundle writes its own label (name, Main Bot, Pinned, Working, Waiting…). Replace
   * any status word with the current one, keep everything else, so the name stays a
   * superset of what the bundle said and repeating the call is idempotent. */
  const accessibleName = (row, state) => {
    const current = row.getAttribute('aria-label') || row.title || visibleName(row) || '';
    const parts = current.split(/,\s*/).filter(part => part && !LABELS.has(part));
    parts.push(LABEL[state]);
    return parts.join(', ');
  };

  const paint = row => {
    const id = row.getAttribute('data-bot-id');
    if (!id) return;
    const state = status(id);
    if (row.getAttribute('data-project-status') !== state) row.setAttribute('data-project-status', state);
    /* The same state in words, under the name, for readers and for anyone who cannot pick the
       colour out at a glance. The text comes from CSS, so re-writing it is idempotent. */
    const caption = row.querySelector('.sc-main-caption, .bt-row-body, .bt-tile-name');
    if (caption && caption.getAttribute('data-status-label') !== LABEL[state]) {
      caption.setAttribute('data-status-label', LABEL[state]);
    }
    const name = accessibleName(row, state);
    if (row.getAttribute('aria-label') !== name) row.setAttribute('aria-label', name);
  };

  function paintRoom() {
    const project = room();
    if (!project) return;
    const row = document.querySelector(`.bt-side [data-room-id="${CSS.escape(project.id)}"]`);
    if (!row) return;
    const count = group.started ? project.members.filter(id => status(id) === 'working').length : 0;
    const state = group.finished ? 'done' : count ? 'working' : 'idle';
    const text = state === 'working' ? workingLabel(count)
      : state === 'done' ? 'All work completed' : 'Idle';
    if (row.dataset.roomStatus !== state) row.dataset.roomStatus = state;
    if (row.getAttribute('aria-description') !== text) row.setAttribute('aria-description', text);
    const caption = row.querySelector('.bt-row-body');
    if (caption && caption.dataset.statusLabel !== text) caption.dataset.statusLabel = text;
  }
  const paintAll = () => { rows().forEach(paint); paintRoom(); };

  /* ---- working set shared with the room card ------------------------------ */

  /* The room card lists the specialists doing the work, not the lead that runs the room. */
  const working = () => {
    const project = room();
    if (!project || !Array.isArray(project.members)) return [];
    const lead = project.admin;
    return project.members.filter(id => id !== lead && status(id) === 'working');
  };

  let painted = null;
  let asking = false;

  /* The roster is the bundle's state: a storage event is the public way to have it rebuilt,
   * which is what mock.js used before. Only sent when the working set really changed. */
  const askForCard = () => {
    if (asking) return;
    asking = true;
    try {
      window.dispatchEvent(new StorageEvent('storage', { key: null }));
    } finally {
      asking = false;
    }
  };

  const sync = () => {
    paintAll();
    const next = working().join('|');
    if (next === painted) return;
    const first = painted === null;
    painted = next;
    if (!first) askForCard();
  };

  /* ---- room activity card ------------------------------------------------- */

  const nameAndRole = (roster, id) => {
    const bot = roster.byId[id] || {};
    const name = bot.name || catalogue(id).displayName || id;
    const role = catalogue(id).role || bot.role || '';
    return role ? name + SEP + role : name;
  };

  window.projectActivityCard = (React, Avatar, roster) => {
    if (!React || typeof React.createElement !== 'function') return null;
    if (!roster || !roster.byId) return null;
    const ids = working().filter(id => roster.byId[id]);
    if (!ids.length) return null;
    const h = React.createElement;
    const count = workingLabel(ids.length);
    const botId = ids.length === 1 ? ids[0] : null;
    const action = botId ? {
      type: 'button',
      'aria-label': 'Open chat with ' + (roster.byId[botId].name || catalogue(botId).displayName),
      onClick: () => window.dispatchEvent(new CustomEvent('sida-showcase:select-bot', { detail: { botId } }))
    } : { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' };
    return h(botId ? 'button' : 'div', {
      ...action,
      className: 'sc-room-status',
      'data-sc-working': ids.length
    },
      h('span', { className: 'sc-working-spinner', 'aria-hidden': 'true' }),
      h('span', { className: 'sc-workers', 'aria-hidden': 'true' },
        ids.map(id => h(Avatar, { key: id, bot: roster.byId[id], size: 24, state: 'working' }))),
      h('strong', { className: 'sc-room-count' }, count),
      h('span', { className: 'sc-room-names' }, ids.map(id => nameAndRole(roster, id)).join(SEP)));
  };

  /* ---- wiring ------------------------------------------------------------- */

  group.subscribeStatus(sync);
  window.addEventListener('storage', sync);
  window.addEventListener('resize', sync);
  window.addEventListener('load', sync);
  window.addEventListener('sida-showcase:turn-end', sync);
  window.addEventListener('sida-showcase:select-bot', sync);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) sync(); });

  /* The compact layout remounts the sidebar whenever the conversation list opens. */
  const sidebarContent = '.bt-side, [data-room-id], .bt-row-body';
  new MutationObserver(records => {
    if (records.some(record => [...record.addedNodes].some(node => node.nodeType === 1 &&
        (node.matches(sidebarContent) || node.querySelector(sidebarContent))))) paintAll();
  }).observe(document.documentElement, {childList:true, subtree:true});

  sync();

  window.SidaBotStatus = { status, states: STATES.slice(), sync };
})();