/* Scripted SIDA backend for the Bot showcase.
 * The ds-bot bundle is the shipped SIDA Bot frontend; it reaches SIDA only through fetch()
 * and EventSource. This file answers those calls in the browser so the real UI renders a
 * typed request, a streamed reply and the final result for each demo bot. */
(() => {
  'use strict';

  const WORKSPACE = 'sida:bot-workspace';
  const MAIN_BOT = 'global-bot:sida';
  const MODEL = { provider: 'deepseek', modelId: 'deepseek-flash' };
  const BOTS = window.SIDA_SHOWCASE_BOTS.map(({ botId, displayName, brief }) => ({ botId, displayName, brief }));

  /* Sidebar sections: one per category, in the order the Bots are listed. The bundle reads these
   * two globals when it builds its roster, and calls the save hook when a section is folded. */
  const sectionId = name => `section-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  const categories = [...new Set(window.SIDA_SHOWCASE_BOTS.map(b => b.section).filter(Boolean))];
  window.SIDA_SHOWCASE_SECTIONS = categories.map(name => ({ id: sectionId(name), name, collapsed: false }));
  window.SIDA_SHOWCASE_SECTION_OF = Object.fromEntries(
    window.SIDA_SHOWCASE_BOTS.filter(b => b.section).map(b => [b.botId, sectionId(b.section)]));
  window.sidaShowcaseSaveSection = change => {
    if (change?.id && typeof change.collapsed === 'boolean') {
      window.SIDA_SHOWCASE_SECTIONS = window.SIDA_SHOWCASE_SECTIONS.map(
        s => (s.id === change.id ? { ...s, collapsed: change.collapsed } : s));
    }
    return null;
  };

  /* The main Bot's second message: a question, then one demo per specialist, grouped by category. */
  function demoMenu() {
    const own = window.SIDA_SHOWCASE_BOTS.filter(b => !b.section && b.demo)
      .map(b => `- [**${b.demo.title}** *${b.demo.by ?? b.displayName}*](#demo-${b.botId.split(':')[1]} "${b.demo.text}")`);
    const groups = (own.length ? [`${window.SIDA_SHOWCASE_TEAM_LABEL ?? 'Team'}\n\n${own.join('\n')}`] : []).concat(categories.map(name => {
      const links = window.SIDA_SHOWCASE_BOTS.filter(b => b.section === name && b.demo && !window.sidaGroupChat.isMember(b.botId))
        .map(b => `- [**${b.demo.title}** *${b.displayName} · ${b.role}*](#demo-${b.botId.split(':')[1]} "${b.demo.text}")`);
      return links.length ? `${name}\n\n${links.join('\n')}` : '';
    }));
    return groups.filter(Boolean);
  }

  const conversations = new Map();   // conversationId -> record
  const turns = new Map();           // sessionId -> pending stream
  let seq = 0;
  const now = () => new Date().toISOString();

  const reply = (body, status = 200) => Promise.resolve(new Response(JSON.stringify(body), {
    status, headers: { 'Content-Type': 'application/json' },
  }));

  function scriptFor(botId, text) {
    const all = window.SIDA_SHOWCASE_SCRIPTS || {};
    const own = all[botId];
    if (own && own.prompt.trim() === text.trim()) return own;
    return { segments: [] };
  }

  function createConversation(botId, projectId) {
    seq += 1;
    const record = {
      conversationId: `showcase-${botId.split(':')[1]}-${seq}`, projectId, botId,
      createdAt: now(), updatedAt: now(), title: '', contextRevision: 1, turns: [], messages: [],
    };

    conversations.set(record.conversationId, record);
    return record;
  }

  function assistantMessage(text) {
    return { role: 'assistant', content: [{ type: 'text', text }], timestamp: Date.now(), stopReason: 'stop' };
  }

  const mainConversation = createConversation(MAIN_BOT, WORKSPACE);

  function publicRecord(r) {
    const { messages, ...rest } = r;
    return { ...rest, turns: r.turns.map(t => ({ turnId: t.turnId, state: t.state })) };
  }

  async function handle(url, init) {
    const u = new URL(url, location.href);
    const path = u.pathname.replace(/^.*?(?=\/api\/)/, '');
    const method = (init && init.method) || 'GET';
    const body = init && init.body ? JSON.parse(init.body) : null;

    if (path === '/api/bots/catalog' && method === 'GET') {
      return reply({ bots: BOTS.map(b => ({ ...b, model: MODEL })) });
    }
    /* Edits in the details panel (About, name) stay in this page. */
    if (path === '/api/bots/catalog' && method === 'PATCH') {
      const bot = BOTS.find(b => b.botId === body.botId);
      if (!bot) return reply({ message: 'Unknown Bot' }, 404);
      if (typeof body.displayName === 'string' && body.displayName.trim()) bot.displayName = body.displayName.trim();
      if (typeof body.brief === 'string') bot.brief = body.brief;
      return reply({ bot: { ...bot, model: MODEL } });
    }
    if (path === '/api/models') {
      return reply({
        models: { 'deepseek:deepseek-flash': 'DeepSeek V4.1 Flash' },
        modelList: [{ id: 'deepseek-flash', name: 'DeepSeek V4.1 Flash', provider: 'deepseek', input: ['text', 'image'] }],
        defaultModel: MODEL, defaultThinkingLevel: null, savedDefaultThinkingLevel: null,
        thinkingLevels: { 'deepseek:deepseek-flash': ['off', 'low', 'high', 'max'] }, thinkingLevelPins: {},
      });
    }
    if (path === '/api/bots/conversations' && method === 'GET') {
      const projectId = u.searchParams.get('projectId');
      const rows = [...conversations.values()].filter(r => r.projectId === projectId).map(publicRecord);
      return reply({ projectId, mainConversationId: projectId === WORKSPACE ? mainConversation.conversationId : null, conversations: rows });
    }
    if (path === '/api/bots/conversations' && method === 'POST') {
      return reply({ conversation: publicRecord(createConversation(body.botId, body.projectId || WORKSPACE)) });
    }
    let m = path.match(/^\/api\/bots\/conversations\/([^/]+)(\/messages|\/turns|\/team)?$/);
    if (m) {
      const record = conversations.get(decodeURIComponent(m[1]));
      if (!record) return reply({ message: 'Conversation not found', code: 'CONVERSATION_SESSION_NOT_FOUND' }, 404);
      if (m[2] === '/messages') return reply({ messages: record.messages });
      if (m[2] === '/team') return reply({ workers: [] });
      if (m[2] === '/turns' && method === 'POST') return startTurn(record, body.message);
      if (m[2] === '/turns' && method === 'PATCH') {
        const turn = record.turns.find(t => t.turnId === body.turnId);
        if (turn && turn.state === 'running') finishTurn(record, turn, true);
        return reply({ accepted: true });
      }
      if (u.searchParams.get('view') === 'memory-summary') return reply({ noteCount: 0, hasSummary: false });
      return reply({ conversation: publicRecord(record) });
    }
    if (/^\/api\/agent\//.test(path)) return reply({ ok: true });
    return reply({ message: `Not part of the showcase: ${path}` }, 404);
  }

  function startTurn(record, text) {
    const turnId = `turn-${record.turns.length + 1}`;
    const sessionId = `${record.conversationId}:${turnId}`;
    const script = scriptFor(record.botId, text);
    const turn = { turnId, state: 'running', sessionId, script, text: '' };
    record.turns.push(turn);
    const message = { role: 'user', content: text, timestamp: Date.now() };
    if (script.inputs?.length) message.showcaseItem = {kind:'user', text, uploads:script.inputs};
    record.messages.push(message);
    record.contextRevision += 1;
    turns.set(sessionId, { record, turn });
    window.sidaGroupChat.setStatus(record.botId,'working');
    return reply({
      accepted: true, conversationId: record.conversationId, sessionId, turnId,
      contextRevision: record.contextRevision, disposition: 'queued',
    });
  }

  function finishTurn(record, turn, stopped) {
    turn.state = stopped ? 'cancelled' : 'completed';
    window.sidaGroupChat.setStatus(record.botId,stopped?'attention':'done');
    const full = turn.script.segments.map(s => s.text ?? '').join('');
    const text = stopped || turn.parted ? turn.text : full;
    if (record.botId === MAIN_BOT) endTeam();
    if (text) record.messages.push(assistantMessage(text));
    if (!stopped && turn.script.files?.length) {
      const links = turn.script.files.map(id => `- [${SHOWCASE_FILES[id].name}](#file-${id})`);
      record.messages.push(assistantMessage(`**Files**\n\n${links.join('\n')}`));
    }
    record.updatedAt = now();
    window.dispatchEvent(new CustomEvent('sida-showcase:turn-end', { detail: { botId: record.botId } }));
  }

  /* Pacing for the whole showcase. The scripts give each segment's relative pause and pace; these
   * factors set the overall speed of the reply stream and of the typed request. */
  const STREAM = { think: 0.5, pause: 0.4, chunk: 2, gap: 0.65 };
  const TYPE = { chars: 3, tickMs: 16, holdMs: 250 };

  /* Streams a turn's segments as text_delta events, honouring each segment's pause and pace. */
  class ShowcaseEventSource {
    constructor(url) {
      this.url = url; this.readyState = 1; this.onmessage = null; this.onerror = null; this.onopen = null;
      const sessionId = decodeURIComponent(new URL(url, location.href).pathname.split('/')[3] || '');
      const entry = turns.get(sessionId);
      this.closed = false;
      if (entry) this.play(entry);
    }
    emit(delta) {
      if (this.closed || !this.onmessage) return;
      this.onmessage({ data: JSON.stringify({ type: 'message_update', assistantMessageEvent: { type: 'text_delta', delta } }) });
    }
    /* Sends a finished item (a reply part or an answered question) into the running turn. */
    emitItem(item) {
      if (!this.closed && this.onmessage) this.onmessage({ data: JSON.stringify({ type: 'showcase_item', item }) });
    }
    async play({ record, turn }) {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      await wait((turn.script.thinkMs ?? 1400) * STREAM.think);
      if (await this.playSegments(record, turn, turn.script.segments) && turn.state === 'running') finishTurn(record, turn, false);
    }
    async playSegments(record, turn, segments) {
      const wait = ms => new Promise(r => setTimeout(r, ms));
      for (const seg of segments) {
        if (this.closed || turn.state !== 'running') return false;
        if (seg.pause) await wait(seg.pause * STREAM.pause);
        /* A question stops the reply: what has streamed becomes its own message, the question card waits
         * for the visitor's choice (or picks the first option after a while), and the chosen branch follows. */
        if (seg.ask) {
          turn.parted = true;
          if (turn.text) {
            const msg = assistantMessage(turn.text);
            record.messages.push(msg);
            this.emitItem({ kind: 'bot', text: turn.text, time: msg.timestamp });
            turn.text = '';
          }
          const choice = await askVisitor(record, seg.ask, () => !this.closed && turn.state === 'running');
          if (choice === null) return false;
          const answer = { role: 'user', content: [], timestamp: Date.now(),
            showcaseItem: { kind: 'answer', questions: [seg.ask], answers: [{ id: seg.ask.id, selected: [choice] }] } };
          record.messages.push(answer);
          this.emitItem({ ...answer.showcaseItem, time: answer.timestamp });
          if (!await this.playSegments(record, turn, seg.branches[choice] ?? [])) return false;
          continue;
        }
        /* Commit the current reply before inserting a change card at this point in the conversation. */
        if (seg.run) {
          await runScene(seg.run,()=>!this.closed && turn.state==='running',turn.sessionId,id=>{
            if(turn.text){
              const msg=assistantMessage(turn.text);record.messages.push(msg);
              this.emitItem({kind:'bot',text:turn.text,time:msg.timestamp});turn.text='';
            }
            turn.parted=true;
            const item={kind:'code-edit',id,text:id,time:Date.now()};
            record.messages.push({role:'assistant',timestamp:item.time,showcaseItem:item});this.emitItem(item);
          });
        }
        if (!seg.text) continue;
        const step = (seg.chunk ?? 4) * STREAM.chunk, gap = (seg.gap ?? 26) * STREAM.gap;
        /* A markdown link counts as one unit, so citation markers and chips never appear half-typed. */
        const units = seg.text.match(/\[[^\]\n]*\]\([^)\s]*\)|[\s\S]/g) || [];
        for (let i = 0; i < units.length && !this.closed && turn.state === 'running'; i += step) {
          const piece = units.slice(i, i + step).join('');
          turn.text += piece;
          this.emit(piece);
          await wait(gap + Math.random() * gap * 0.6);
        }
      }
      return true;
    }
    addEventListener() {}
    removeEventListener() {}
    close() { this.closed = true; this.readyState = 2; }
  }

  const realFetch = window.fetch.bind(window);
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input.url;
    if (/\/api\//.test(new URL(url, location.href).pathname)) return handle(url, init);
    return realFetch(input, init);
  };
  window.EventSource = ShowcaseEventSource;

  /* Each bot's script runs from the first visit; later visits show the finished conversation. */
  const played = new Set();
  let autoSending = false;   // only the scripted request may leave the composer
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const setValue = (el, v) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(el, v);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  async function autoplay(botId) {
    const script = (window.SIDA_SHOWCASE_SCRIPTS || {})[botId];
    if (!script || played.has(botId)) return;
    played.add(botId);
    await sleep(700);
    const box = document.querySelector('[data-composer-input]');
    if (!box || activeBot() !== botId) {
      played.delete(botId);
      return;
    }
    box.focus();
    if (script.inputs?.length) box.dataset.uploadBot = botId;
    const text = script.prompt;
    for (let i = Math.min(TYPE.chars, text.length); ; i = Math.min(i + TYPE.chars, text.length)) {
      if (!box.isConnected || activeBot() !== botId) { played.delete(botId); return; }
      setValue(box, text.slice(0, i));
      if (i === text.length) break;
      await sleep(TYPE.tickMs + Math.random() * TYPE.tickMs * 0.5);
    }
    await sleep(TYPE.holdMs);
    if (!box.isConnected || activeBot() !== botId) { played.delete(botId); return; }
    autoSending = true;
    try { document.querySelector('.dsb-send')?.click(); } finally { autoSending = false; delete box.dataset.uploadBot; }
  }
  function activeBot() {
    return document.querySelector('.dsb-chat[data-showcase-bot-id]')?.dataset.showcaseBotId ?? null;
  }
  /* The bundle focuses the composer on mount; the resting desktop view shows it unfocused. */
  const settle = new MutationObserver(() => {
    const box = document.querySelector('[data-composer-input]');
    if (box && document.activeElement === box) { box.blur(); settle.disconnect(); }
  });
  settle.observe(document.documentElement, { childList: true, subtree: true });
  const greeting=new MutationObserver(()=>{
    if (activeBot()!==MAIN_BOT) return;
    greeting.disconnect();window.sidaGroupChat.greet(window.SIDA_SHOWCASE_WELCOME,demoMenu());
  });
  greeting.observe(document.documentElement,{childList:true,subtree:true});
  setTimeout(() => settle.disconnect(), 4000);

  /* Chat layout follows content changes through the conversation resize observer. */

  /* The + menu shows Files and Workflow beside SIDA's own Scheduled task, drawn with the rail's icons. */
  const MENU_ICONS = {
    Files: '<path d="M15 2h-4a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"></path><path d="M16.706 2.706A2.4 2.4 0 0 0 15 2v5a1 1 0 0 0 1 1h5a2.4 2.4 0 0 0-.706-1.706z"></path><path d="M5 7a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h8a2 2 0 0 0 1.732-1"></path>',
    Workflow: '<rect width="8" height="8" x="3" y="3" rx="2"></rect><path d="M7 11v4a2 2 0 0 0 2 2h4"></path><rect width="8" height="8" x="13" y="13" rx="2"></rect>',
  };
  const extendPlusMenu = () => {
    const menu = document.querySelector('.bt-plus-menu');
    if (!menu || menu.querySelector('[data-showcase-item]')) return;
    for (const [label, paths] of Object.entries(MENU_ICONS)) {
      const item = document.createElement('button');
      item.type = 'button';
      item.setAttribute('role', 'menuitem');
      item.setAttribute('data-showcase-item', '');
      /* 24-unit Lucide paths padded to a 28-unit box, so they draw at the clock's size and 1.1 px stroke. */
      item.innerHTML = `<svg width="15" height="15" viewBox="-2 -2 28 28" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg><span class="bt-menu-label">${label}</span>`;
      menu.append(item);
    }
  };
  document.addEventListener('DOMContentLoaded', () => {
    new MutationObserver(extendPlusMenu).observe(document.body, { childList: true });
  });

  /* Visitors can type in the composer, but nothing they type is sent: Enter and the composer's
   * buttons (dictate, voice, send) do nothing outside the scripted request. The + menu opens,
   * and picking any of its items just closes it. */
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || autoSending) return;
    if (!event.target.closest || !event.target.closest('[data-composer-input]')) return;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  /* While a reply runs, SIDA puts a Stop pill above the composer. The showcase hides it and turns the
   * composer's send slot into a stop button instead (a filled square, as in SIDA's Chat composer). It
   * follows the pill, so it shows exactly while the product considers the turn running; clicks do nothing. */
  const STOP_ICON = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2"></rect></svg>';
  const syncStop = () => {
    const card = document.querySelector('[data-composer-card]');
    if (!card) return;
    const root = card.closest('.dsb-composer-root') || document;
    const pills = [...root.querySelectorAll('.dsb-composer-root > .bt-soft')].filter((b) => b.textContent.trim() === 'Stop');
    pills.forEach((b) => b.setAttribute('data-showcase-hidden', ''));
    const running = pills.length > 0 || (activeBot() === GROUP_ID && window.sidaGroupChat.running);
    if (running !== card.hasAttribute('data-showcase-running')) card.toggleAttribute('data-showcase-running', running);
    const trailing = card.querySelector('.dsb-composer-trailing');
    let stop = card.querySelector('.showcase-stop');
    if (running && trailing && !stop) {
      stop = document.createElement('button');
      stop.type = 'button';
      stop.className = 'showcase-stop';
      stop.setAttribute('aria-label', 'Stop');
      stop.title = 'Stop';
      stop.innerHTML = STOP_ICON;
      trailing.append(stop);
    } else if (!running && stop) {
      stop.remove();
    }
  };
  document.addEventListener('DOMContentLoaded', () => {
    new MutationObserver(syncStop).observe(document.body, { childList: true, subtree: true });
  });

  /* The Locator: SIDA's documentation-app rail (LocatorRail.tsx) for one source of the reply — code,
   * clause and page badges, title, excerpt, and a button to the issuing authority's own copy. */
  const ICON = {
    book: '<path d="M12 7v14"></path><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"></path>',
    x: '<path d="M18 6 6 18"></path><path d="m6 6 12 12"></path>',
    external: '<path d="M15 3h6v6"></path><path d="M10 14 21 3"></path><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>',
    upRight: '<path d="M7 7h10v10"></path><path d="M7 17 17 7"></path>',
    expand: '<path d="M15 3h6v6"></path><path d="m21 3-7 7"></path><path d="M9 21H3v-6"></path><path d="m3 21 7-7"></path>',
  };
  const svg = (name, cls) => `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[name]}</svg>`;
  const esc = (t) => String(t).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  let locator = null;
  function locatorEl() {
    if (locator) return locator;
    locator = document.createElement('aside');
    locator.className = 'sc-locator';
    locator.setAttribute('aria-label', 'Locator');
    locator.setAttribute('aria-hidden', 'true');
    locator.inert = true;
    locator.innerHTML = `<div class="sc-loc-head"><div class="sc-loc-title">${svg('book', 'sc-i16 sc-dim')}<h2>Locator</h2></div>`
      + `<div class="sc-loc-actions"><button type="button" class="sc-loc-close sc-loc-expand" aria-label="Open in window" title="Open in window">${svg('expand', 'sc-i16')}</button>`
      + `<button type="button" class="sc-loc-close" data-close aria-label="Close" title="Close">${svg('x', 'sc-i16')}</button></div></div><div class="sc-loc-body"></div>`;
    locator.querySelector('[data-close]').addEventListener('click', closeLocator);
    locator.querySelector('.sc-loc-expand').addEventListener('click', () => {
      if (previewFile) openFileWindow(previewFile, previewTrigger);
    });
    document.body.append(locator);
    return locator;
  }
  let previewTrigger = null;
  let previewBot = null;
  let previewFile = null;
  let releasePreview = null;
  let fileWindow = null;

  function openPreviewRail(el, title, kind) {
    el.querySelector('h2').textContent = title;
    el.setAttribute('aria-label', title);
    el.dataset.kind = kind;
    delete el.dataset.live;
    el.dataset.open = 'true';
    el.setAttribute('aria-hidden', 'false');
    el.inert = false;
    el.querySelector('.sc-loc-body').scrollTop = 0;
    document.body.toggleAttribute('data-locator-open', kind === 'source');
    document.body.toggleAttribute('data-file-preview-open', kind === 'file');
  }

  const fileHead = file => `<span class="sc-file-type" data-type="${esc(file.type)}">${esc(file.type)}</span>`
    + `<div class="sc-file-title"><h3>${esc(file.name)}</h3><p>${esc(file.description)}</p></div>`
    + `<a class="sc-file-download" href="../media/${esc(file.path)}" download="${esc(file.name)}">Download</a>`;

  function dropPreview() {
    releasePreview?.();
    releasePreview = null;
  }

  /* A delivery file opens in the side rail, or in a window when it needs the room (3D models,
   * slide decks, workbooks, live pages). The rail's expand button moves its file to the window. */
  window.sidaProjectOpenFile = (id, trigger) => openDeliveryFile(SHOWCASE_FILES[id], trigger);
  function openDeliveryFile(file, trigger) {
    if (file.window) openFileWindow(file, trigger);
    else openFileRail(file, trigger);
  }

  function openFileRail(file, trigger) {
    document.querySelector('.bt-panel button[aria-label="Close details"]')?.click();
    closeFileWindow(false);
    dropPreview();
    const el = locatorEl();
    const body = el.querySelector('.sc-loc-body');
    body.innerHTML = `<div class="sc-file-head">${fileHead(file)}</div>`;
    releasePreview = showcaseFilePreview(file, body);
    previewTrigger = trigger;
    previewFile = file;
    previewBot = activeBot();
    openPreviewRail(el, 'File preview', 'file');
    el.querySelector('[data-close]').focus({ preventScroll: true });
  }

  function openFileWindow(file, trigger) {
    closeLocator(false);
    closeFileWindow(false);
    const backdrop = document.createElement('div');
    backdrop.className = 'sc-window-backdrop';
    backdrop.innerHTML = `<section class="sc-window" role="dialog" aria-modal="true" aria-label="${esc(file.name)}">`
      + `<header class="sc-window-bar">${fileHead(file)}<button type="button" class="sc-loc-close" data-close aria-label="Close" title="Close">${svg('x', 'sc-i16')}</button></header>`
      + '<div class="sc-window-body"></div></section>';
    document.body.append(backdrop);
    fileWindow = backdrop;
    previewTrigger = trigger;
    previewFile = file;
    previewBot = activeBot();
    releasePreview = showcaseFilePreview(file, backdrop.querySelector('.sc-window-body'));
    backdrop.addEventListener('mousedown', event => { if (event.target === backdrop) closeFileWindow(true); });
    backdrop.querySelector('[data-close]').addEventListener('click', () => closeFileWindow(true));
    /* Tab stays inside the window while it is open. */
    backdrop.addEventListener('keydown', event => {
      if (event.key !== 'Tab') return;
      const stops = [...backdrop.querySelectorAll('a[href], button:not([disabled]), input, [tabindex="0"]')].filter(node => node.offsetParent);
      const first = stops[0], last = stops[stops.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    });
    backdrop.querySelector('[data-close]').focus({ preventScroll: true });
  }

  function closeFileWindow(restoreFocus) {
    if (!fileWindow) return false;
    dropPreview();
    fileWindow.remove();
    fileWindow = null;
    if (restoreFocus && previewTrigger?.isConnected) previewTrigger.focus({ preventScroll: true });
    previewTrigger = null;
    previewFile = null;
    previewBot = null;
    return true;
  }

  let liveData;
  async function runScene(name, alive, sessionId, post) {
    if (name.startsWith('team-')) return teamScene(name);
    liveData ??= realFetch('../media/code/live-edit.json').then(response => {
      if (!response.ok) throw new Error('Cannot load the recorded code changes');
      return response.json();
    });
    await window.SidaLiveCode.play(name, await liveData, sessionId, post, alive);
  }

  /* The main Bot's team demo. The specialist it has handed work to shows as working in the sidebar, with what it
   * is doing; the bundle reads this map as each Bot's live work and activity. `team-work:<bot>|<activity>` starts a
   * specialist, `team-done:<bot>` ends it. A question for the visitor is the roster's pending question for the main
   * conversation, and the card's answer comes back through sidaShowcaseAnswer. A storage event makes the bundle
   * rebuild its roster at once. */
  window.SIDA_SHOWCASE_WORK = {};
  window.SIDA_SHOWCASE_ASKING = {};
  const refreshRoster = () => window.dispatchEvent(new StorageEvent('storage', { key: null }));
  const setWork = (botId, work) => {
    const next = { ...window.SIDA_SHOWCASE_WORK };
    if (work) next[botId] = work; else delete next[botId];
    window.SIDA_SHOWCASE_WORK = next;
  };
  const botName = botId => (window.SIDA_SHOWCASE_BOTS || []).find(b => b.botId === botId)?.displayName ?? botId;
  function teamScene(name) {
    const [verb, arg = ''] = name.split(/:(.*)/s);
    const [bot, said] = arg.split('|');
    if (verb === 'team-work') setWork(`global-bot:${bot}`, { tool: 'bash', said });
    else if (verb === 'team-done') setWork(`global-bot:${bot}`, null);
    const busy = Object.keys(window.SIDA_SHOWCASE_WORK).filter(id => id !== MAIN_BOT);
    setWork(MAIN_BOT, busy.length ? { tool: 'message_bot', said: `Waiting for ${busy.map(botName).join(', ')}` } : null);
    refreshRoster();
  }
  let pendingAnswer = null;
  window.sidaShowcaseAnswer = (sessionId, questionId, answer) => {
    const label = answer?.selected?.[0];
    if (sessionId === GROUP_ID) { window.sidaGroupChat.answer(label); return {}; }
    if (pendingAnswer?.sessionId === sessionId && pendingAnswer.questionId === questionId && label) pendingAnswer.resolve(label);
    return {};
  };
  async function askVisitor(record, question, alive) {
    const sessionId = record.conversationId;
    window.SIDA_SHOWCASE_ASKING = { ...window.SIDA_SHOWCASE_ASKING, [sessionId]: question };
    setWork(MAIN_BOT, { tool: 'ask_user_question', said: 'Waiting for your answer' });
    refreshRoster();
    const first = typeof question.options[0] === 'string' ? question.options[0] : question.options[0].label;
    const choice = await new Promise(resolve => {
      pendingAnswer = { sessionId, questionId: question.id, resolve };
      /* Left alone, the demo takes the recommended option so an unattended screen keeps playing. */
      let quietSince = Date.now();
      const tick = setInterval(() => {
        if (document.querySelector('.dsb-flow .bt-q:hover')) quietSince = Date.now();
        if (!alive()) resolve(null);
        else if (question.autoMs && Date.now() - quietSince > question.autoMs) resolve(first);
      }, 250);
      pendingAnswer.stop = () => clearInterval(tick);
    });
    pendingAnswer.stop();
    pendingAnswer = null;
    const { [sessionId]: _, ...rest } = window.SIDA_SHOWCASE_ASKING;
    window.SIDA_SHOWCASE_ASKING = rest;
    setWork(MAIN_BOT, null);
    refreshRoster();
    return choice;
  }
  function endTeam() {
    pendingAnswer?.resolve(null);
    if (!Object.keys(window.SIDA_SHOWCASE_WORK).length && !Object.keys(window.SIDA_SHOWCASE_ASKING).length) return;
    window.SIDA_SHOWCASE_WORK = {};
    window.SIDA_SHOWCASE_ASKING = {};
    refreshRoster();
  }

  function openLocator(botId, n) {
    const src = (((window.SIDA_SHOWCASE_SCRIPTS || {})[botId] || {}).sources || []).find((x) => x.n === n);
    if (!src) return;
    const el = locatorEl();
    el.querySelector('.sc-loc-body').innerHTML =
      `<div class="sc-loc-id"><div class="sc-badges"><span class="sc-badge sc-mono">${esc(src.code)}</span>`
      + (src.clause ? `<span class="sc-badge sc-outline">§${esc(src.clause)}</span>` : '')
      + (src.page ? `<span class="sc-badge sc-outline">p.${src.page}</span>` : '')
      + `</div>${src.title ? `<p class="sc-loc-name">${esc(src.title)}</p>` : ''}</div>`
      + `<div class="sc-loc-excerpt"><h3>Excerpt</h3><p>${esc(src.excerpt)}</p></div><hr>`
      + `<div class="sc-loc-links"><a class="sc-official" href="${esc(src.href)}" target="_blank" rel="noreferrer noopener" data-official-link>`
      + `<span>${svg('external', 'sc-i16')}<span>${src.page && !src.statute ? `Open the official document (p.${src.page})` : 'Open the official document'}</span></span>${svg('upRight', 'sc-i16 sc-soft')}</a>`
      + (src.statute ? '<p class="sc-loc-small">The link opens directly at that provision.</p>' : '')
      + '</div><p class="sc-loc-small">The official document opens in your browser on the issuing authority’s website.</p>';
    closeFileWindow(false);
    dropPreview();
    previewTrigger = null;
    previewFile = null;
    previewBot = activeBot();
    openPreviewRail(el, 'Locator', 'source');
  }
  function closeLocator(restoreFocus) {
    if (locator?.dataset.open !== 'true') return;
    if (restoreFocus && previewTrigger?.isConnected) previewTrigger.focus({ preventScroll: true });
    else if (locator.contains(document.activeElement)) document.activeElement.blur();
    dropPreview();
    previewTrigger = null;
    previewFile = null;
    previewBot = null;
    locator.dataset.open = 'false';
    locator.inert = true;
    locator.setAttribute('aria-hidden', 'true');
    document.body.removeAttribute('data-locator-open');
    document.body.removeAttribute('data-file-preview-open');
  }
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !closeFileWindow(true)) closeLocator(true);
  });
  document.addEventListener('click', (event) => {
    if (event.target.closest('.bt-list [data-bot-id], .bt-list [data-room-id], .bt-pill')) { closeFileWindow(false); closeLocator(false); }
  }, true);
  document.addEventListener('DOMContentLoaded', () => {
    new MutationObserver(() => {
      if (previewBot && previewBot !== activeBot()) { closeFileWindow(false); closeLocator(false); }
    }).observe(document.getElementById('root'), { childList: true, subtree: true });
  });

  /* Each delivery card shows its file's thumbnail (or its type, when it has no picture) and a one-line
   * description. The rules are generated from the file table so cards and previews cannot drift. */
  const cardCss = Object.entries(SHOWCASE_FILES).map(([id, file]) => {
    const card = `body .bt-bubble a[href="#file-${id}"]`;
    const face = file.thumb
      ? `${card}::before{background-image:url("../media/${file.thumb}")}`
      : `${card}::before{content:"${file.type}";background-color:${SHOWCASE_TYPE_COLOURS[file.type] ?? '#475569'}}`;
    return `${face}\n${card}::after{content:"${file.type} · ${file.description.replace(/"/g, '\\"')}"}`;
  }).concat(Object.entries(SHOWCASE_TYPE_COLOURS).map(([type, colour]) => `body .sc-file-type[data-type="${type}"]{background:${colour}}`)).join('\n');
  document.head.append(Object.assign(document.createElement('style'), { textContent: cardCss }));

  /* Each demo option in the main Bot's menu carries the mascot of the Bot it opens, copied from the sidebar. */
  const dressDemoLinks = () => {
    for (const link of document.querySelectorAll('.dsb-flow :is(a[href^="#demo-"], a[href^="#team-"]):not(:has(.sc-demo-mark))')) {
      const mark = document.querySelector(`.bt-side [data-bot-id="global-bot:${link.hash.replace(/^#(demo|team)-/, '')}"] .bt-mark`);
      if (!mark) continue;
      const holder = document.createElement('span');
      holder.className = 'sc-demo-mark';
      holder.setAttribute('aria-hidden', 'true');
      holder.append(mark.cloneNode(true));
      link.prepend(holder);
    }
  };
  document.addEventListener('DOMContentLoaded', () => {
    new MutationObserver(dressDemoLinks).observe(document.body, { childList: true, subtree: true });
  });

  /* Keep controls for unavailable Bot features visible. */
  const INERT_PANEL_LABELS = new Set(['Browser', 'New browser tab', 'Open browser', 'Edit Bot', 'Side chat', 'No scheduled tasks yet. Add one']);
  const INERT_BOT_ACTIONS = new Set(['Pin', 'Unpin', 'Move to new section…', 'Duplicate', 'Edit Bot', 'Make Main Bot', 'Remove Main Bot role', 'Hide from sidebar', 'Delete']);
  const PALETTE_COMMAND = '.bt-palette-row[data-flip^="cmd:"]';
  const INERT_CONTROLS = [
    '.bt-side button[aria-label="New section"]',
    '.bt-side .bt-sec-acts',
    '.bt-side button[aria-label="New…"]',
    '.bt-panel .bt-drawer-role-input',
    '.bt-panel .bt-agent-sessions-new',
    '.bt-panel button[aria-label^="Working folder:"]',
    '.dsb-flow .bt-q-x',
    PALETTE_COMMAND,
  ].join(', ');
  const isInertControl = (el) => {
    if (el.closest(INERT_CONTROLS)) return true;
    const btn = el.closest('button');
    if (!btn) return false;
    const label = (btn.getAttribute('aria-label') || btn.textContent).trim();
    const menu = btn.closest('.bt-menu[role="menu"]');
    if (menu?.getAttribute('aria-label')?.endsWith(' actions') && INERT_BOT_ACTIONS.has(label)) return true;
    return Boolean(btn.closest('.bt-panel, .bt-pane, .bt-ptabs, .bt-pmenu'))
      && (INERT_PANEL_LABELS.has(label) || btn.classList.contains('bt-browser-retry'));
  };
  for (const type of ['pointerdown', 'mousedown', 'click']) {
    document.addEventListener(type, event => {
      if (!isInertControl(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }
  document.addEventListener('keydown', event => {
    const palette = event.target.closest('.bt-palette input[role="combobox"]');
    const selectsCommand = event.key === 'Enter' && !event.isComposing
      && palette?.closest('.bt-palette').querySelector(`${PALETTE_COMMAND}[aria-selected="true"]`);
    if (selectsCommand || ((event.key === 'Enter' || event.key === ' ') && isInertControl(event.target))) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);

  document.addEventListener('beforeinput', event => {
    if (event.target.matches('.bt-panel .bt-drawer-role-input')) event.preventDefault();
  }, true);
  /* Sections fold and unfold; renaming and their menus are not part of the showcase. */
  for (const type of ['dblclick', 'contextmenu']) {
    document.addEventListener(type, event => {
      if (!event.target.closest?.('.bt-side .bt-sec-head, .bt-side .bt-rail-sec')) return;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  }
  document.addEventListener('dragstart', event => {
    if (event.target.closest('.bt-list [data-bot-id]')) event.preventDefault();
  }, true);

  document.addEventListener('click', event => {
    if (event.target.closest('.bt-plus-menu [role="menuitem"]')) {
      event.preventDefault();
      event.stopPropagation();
      document.querySelector('.bt-plus')?.click();
      return;
    }
    if (!autoSending && event.target.closest('.dsb-composer button:not(.bt-plus)')) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const row = event.target.closest('.bt-side [data-bot-id]');
    if (event.target.closest('.bt-list [data-room-id]')?.dataset.roomId === GROUP_ID) window.sidaGroupChat.start();
    const origin = event.target.closest('a[href="#project-room"]');
    if (origin) {
      event.preventDefault();event.stopPropagation();
      window.dispatchEvent(new CustomEvent('sida-showcase:select-bot',{detail:{botId:GROUP_ID}}));return;
    }
    const mention=event.target.closest('.bt-group-msg a[href^="https://bots.local/"]');
    const author=event.target.closest('.bt-group-name, .bt-group-msg > .bt-lead');
    const botId=row?.dataset.botId ?? (mention ? decodeURIComponent(new URL(mention.href).pathname.slice(1)) : author?.closest('.bt-group-msg')?.dataset.botId);
    if (window.sidaGroupChat.isMember(botId)) {
      event.preventDefault();event.stopPropagation();
      if (window.sidaGroupChat.view(botId)?.some(item=>item.text)) {
        window.dispatchEvent(new CustomEvent('sida-showcase:select-bot',{detail:{botId}}));return;
      }
      return;
    }
    if (row && row.dataset.botId !== MAIN_BOT && window.sidaGroupChat.view(row.dataset.botId) === null) setTimeout(() => autoplay(row.dataset.botId), 60);
    const demo = event.target.closest('.dsb-flow a[href^="#demo-"], .dsb-flow a[href^="#team-"]');
    if (demo && activeBot() === MAIN_BOT) {
      event.preventDefault();
      event.stopPropagation();
      const botId = `global-bot:${demo.hash.replace(/^#(demo|team)-/, '')}`;
      if (botId === MAIN_BOT) {
        window.sidaGroupChat.start();
        window.dispatchEvent(new CustomEvent('sida-showcase:select-bot', {detail:{botId:GROUP_ID}}));
        return;
      }

      window.dispatchEvent(new CustomEvent('sida-showcase:select-bot', { detail: { botId } }));
      setTimeout(() => autoplay(botId), 60);
      return;
    }
    /* Citation markers [n](#cite-n) and source chips [..](#src-n) open the Locator for that source. */
    const cite = event.target.closest('a[href^="#cite-"], a[href^="#src-"]');
    if (cite) {
      event.preventDefault();
      event.stopPropagation();
      openLocator(activeBot(), Number(cite.getAttribute('href').replace(/^#(cite|src)-/, '')));
      return;
    }
    const fileCard = event.target.closest('.dsb-flow a[href^="#file-"]');
    const fileId = fileCard?.hash.slice('#file-'.length);
    if (fileId && Object.hasOwn(SHOWCASE_FILES, fileId)) {
      event.preventDefault();
      event.stopPropagation();
      openDeliveryFile(SHOWCASE_FILES[fileId], fileCard);
      return;
    }
    /* Links leave the frame: official sources open in a new tab, deliverables download. */
    const a = event.target.closest('a[href]');
    if (a && !a.hasAttribute('download')) {
      const href = a.getAttribute('href');
      if (/^https?:/.test(href) || /\.(png|jpe?g|svg|pdf|html)(#.*)?$/i.test(href)) {
        event.preventDefault();
        window.open(new URL(href, location.href).href, '_blank', 'noopener');
      }
    }
  }, true);
})();
