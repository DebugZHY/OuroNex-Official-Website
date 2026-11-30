/* Keep a live conversation in view while messages, previews and code rows grow. */
window.sidaChatMotion = (() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const controllers = new WeakMap();
  const entrances = '.bt-group-msg, .bt-bubble, .lc-card, .lc-line, .lc-command, .lc-stdout, .bt-q, a[href^="#file-"]';

  function mount(scroller) {
    const column = scroller.querySelector('.dsb-column');
    const feed = column.querySelector('.dsb-flow');
    let following = true;
    let frame = 0;
    let lastTime = 0;
    let writtenTop = scroller.scrollTop;
    let touchY = null;
    const seen = new WeakSet();
    const menuLink = 'a[href^="#demo-"]';
    const knownMenuLinks = new Set([...feed.querySelectorAll(menuLink)].map(link=>link.hash));
    const menuAlreadyShown = window.sidaGroupChat?.view(MAIN_ID)?.some(item=>item.phase==='menu' && !item.streaming);
    function revealMenu() {
      if (menuAlreadyShown) return;
      for (const link of feed.querySelectorAll(menuLink)) {
        if (knownMenuLinks.has(link.hash)) continue;
        knownMenuLinks.add(link.hash);
        if (reduced.matches || !following) continue;
        const card=link.closest('li');
        if (!card) continue;
        const options={duration:260,easing:'cubic-bezier(.2,.7,.3,1)',fill:'backwards'};
        const heading=card.parentElement.previousElementSibling;
        if (!card.previousElementSibling && heading) heading.animate([{opacity:0},{opacity:1}],options);
        card.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{...options,delay:card.previousElementSibling?50:0});
      }
    }
    function stop() { cancelAnimationFrame(frame); frame = 0; lastTime = 0; }
    function setFollow(value) {
      following = value;
      scroller.toggleAttribute('data-follow-output', value);
      if (!value) stop();
    }
    function step(now) {
      frame = 0;
      const target = scroller.scrollHeight - scroller.clientHeight;
      const distance = target - scroller.scrollTop;
      const dt = Math.min(48, lastTime ? now-lastTime : 16);
      const advance = Math.max(1, Math.abs(distance) * (1-Math.exp(-dt/75)));
      scroller.scrollTop = reduced.matches || Math.abs(distance)<2 ? target : scroller.scrollTop + Math.sign(distance)*advance;
      writtenTop = scroller.scrollTop;
      lastTime = now;
      if (following && Math.abs(target-writtenTop)>1) frame = requestAnimationFrame(step);
      else lastTime = 0;
    }
    function follow() { if (following && !frame) frame = requestAnimationFrame(step); }
    function onScroll() {
      const top = scroller.scrollTop;
      const gap = scroller.scrollHeight - scroller.clientHeight - top;
      if (gap <= 2 && top > writtenTop) setFollow(true);
      else if (gap>2 && top < writtenTop-1) setFollow(false);
      writtenTop = top;
    }
    const onWheel = event => {
      if (event.target.closest('.lc-diff,.lc-output')) return;
      if (event.deltaY<0) setFollow(false);
      if (event.deltaY>0 && scroller.scrollHeight-scroller.clientHeight-scroller.scrollTop<=2) setFollow(true);
    };
    const onKeys = event => { if (['PageUp','Home','ArrowUp'].includes(event.key)) setFollow(false); };
    const onTouch = event => { touchY = event.touches[0]?.clientY; };
    const onMove = event => {
      const y = event.touches[0]?.clientY;
      if (touchY != null && y>touchY+2) setFollow(false);
      touchY = y;
    };
    const events = {scroll:onScroll, wheel:onWheel, keydown:onKeys, touchstart:onTouch, touchmove:onMove};
    for (const [type,fn] of Object.entries(events)) scroller.addEventListener(type,fn,{passive:true});
    function enter(node) {
      if (seen.has(node)) return;
      seen.add(node);
      if (!following || reduced.matches || node.querySelector(menuLink)) return;
      const line = node.matches('.lc-line,.lc-command,.lc-stdout');
      const card = node.matches('.lc-card,.bt-q,a[href^="#file-"]');
      node.animate([
        {opacity:0, transform:`translateY(${line?4:8}px) scale(${card?0.986:1})`},
        {opacity:1, transform:'translateY(0) scale(1)'}
      ],{duration:line?140:215,easing:'cubic-bezier(.2,.75,.25,1)'});
    }
    let bubble = null;
    let priorBox;
    let priorViewportWidth = 0;
    const lineResize = new ResizeObserver(entries => {
      const entry = entries.find(item=>item.target===bubble);
      if (!entry) return;
      const box = entry.contentRect;
      if (following && !reduced.matches && priorBox && !bubble.querySelector(menuLink) && scroller.clientWidth===priorViewportWidth && box.height>priorBox.height+2) {
        bubble.animate([{clipPath:`inset(0 0 ${box.height-priorBox.height}px 0)`},{clipPath:'inset(0)'}],
          {duration:145,easing:'ease-out'});
      }
      priorBox = box; priorViewportWidth = scroller.clientWidth;
    });
    const mutations = new MutationObserver(records => {
      if (feed.querySelector(menuLink)) revealMenu();
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType !== 1) continue;
        const candidates = node.matches(entrances) ? [node] : node.querySelectorAll(entrances);
        for (const el of candidates) if (!node.contains(el.parentElement?.closest(entrances))) enter(el);
      }
      const bubbles = feed.querySelectorAll('.bt-bubble');
      const last = bubbles[bubbles.length-1];
      if (bubble!==last) {
        lineResize.disconnect(); bubble=last; priorBox=null;
        if (bubble) lineResize.observe(bubble);
      }
    });
    mutations.observe(feed,{childList:true,subtree:true});
    const resize = new ResizeObserver(follow);
    resize.observe(column); resize.observe(scroller);
    setFollow(true);
    scroller.scrollTop = scroller.scrollHeight; writtenTop = scroller.scrollTop;
    controllers.set(scroller,{follow});
    return () => {
      stop(); resize.disconnect(); lineResize.disconnect(); mutations.disconnect(); controllers.delete(scroller);
      for (const [type,fn] of Object.entries(events)) scroller.removeEventListener(type,fn);
    };
  }
  return {mount,follow:scroller=>controllers.get(scroller)?.follow()};
})();
