/* A Bot's current work state drives every instance of its Expert avatar. */
(() => {
  const group = window.sidaGroupChat;
  const root = document.documentElement;
  const working = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const selector = '.sc-expert-avatar';
  const allowed = () => !reduced.matches && !document.hidden && document.body?.dataset.btMotion !== 'quiet';
  const reactions = new Map();
  const last = new Map();
  const choose = options => options[Math.floor(Math.random() * options.length)];
  const idleReactions = ['glance','double-blink','nod','smile'];
  const hoverReactions = ['glance','wink','smile','curious','nod'];

  function play(avatar, trigger) {
    if (!allowed()) return;
    const key = `${avatar.dataset.expertBot}:${trigger}`;
    const options = trigger === 'hover' ? hoverReactions : idleReactions;
    const reaction = choose(options.filter(name => name !== last.get(key)));
    last.set(key,reaction);
    for (const animation of reactions.get(avatar) ?? []) animation.cancel();
    avatar.dataset.expertReaction = reaction;
    avatar.dataset.expertTrigger = trigger;
    const turn = avatar.querySelector('.bot-turn');
    const eyes = avatar.querySelector('.bot-eyes');

    const animations = [];
    const animate = (element,frames,duration,iterations=1) => {
      animations.push(element.animate(frames,{duration,iterations,easing:'ease-in-out'}));
    };
    const pose = (values,duration) => animate(turn,values.map(transform=>({transform})),duration);
    const eyeHooks = (selection,duration,iterations) => {
      const swap = (element,rest,closed) => animate(element,[
        {visibility:rest,easing:'steps(1, end)'},
        {visibility:closed,offset:.27,easing:'steps(1, end)'},
        {visibility:rest,offset:.72},
        {visibility:rest}
      ],duration,iterations);
      for (const eye of selection) {
        const open = eye.querySelector('rect');
        animate(open,[{transform:'scaleY(1)'},{transform:'scaleY(.17)',offset:.27},{transform:'scaleY(.17)',offset:.72},{transform:'scaleY(1)'}],duration,iterations);
        swap(open,'visible','hidden');
        swap(eye.querySelector('.sc-expert-eye-hook'),'hidden','visible');
      }
    };
    const hover = trigger === 'hover';
    switch (reaction) {
      case 'glance':
        pose(['none',hover?'translateX(-3.5px) rotate(-7deg)':'translateX(-1.5px) rotate(-4deg)',hover?'translateX(3.5px) rotate(7deg)':'translateX(1.5px) rotate(4deg)','none'],1200);
        break;
      case 'double-blink':
        eyeHooks([eyes.firstElementChild],340,2);
        break;
      case 'nod':
        pose(['none',hover?'translateY(4px) rotate(4deg)':'translateY(2px) rotate(2deg)',hover?'translateY(-2px) rotate(-2deg)':'translateY(-1px) rotate(-1deg)','none'],900);
        break;
      case 'smile':
        pose(['none',hover?'translateY(-3px) rotate(-5deg)':'translateY(-1px) rotate(-2deg)','none'],1100);
        eyeHooks(eyes.children,1100);
        break;
      case 'wink':
        pose(['none','translateY(-2px) rotate(-6deg)','none'],780);
        eyeHooks([eyes.firstElementChild],780);
        break;
      case 'curious':
        pose(['none','translateX(3px) rotate(7deg)','translateX(3px) rotate(7deg)','none'],1100);
        animate(eyes,[{transform:'none'},{transform:'translateY(-1px) scaleY(1.13)'},{transform:'none'}],1100);
        break;
    }
    reactions.set(avatar,animations);
    Promise.allSettled(animations.map(animation=>animation.finished)).then(()=>{
      if (reactions.get(avatar) !== animations) return;
      reactions.delete(avatar);
      delete avatar.dataset.expertReaction;
      delete avatar.dataset.expertTrigger;
    });
  }

  function reactToEntry(event) {
    const target = event.target.closest?.('button,a') ?? event.target.closest?.(selector);
    if (!target || target.contains(event.relatedTarget)) return;
    const avatars = target.matches(selector) ? [target] : target.querySelectorAll(selector);
    for (const avatar of avatars) play(avatar,'hover');
  }
  document.addEventListener('pointerover',event=>{
    if (event.pointerType !== 'touch') reactToEntry(event);
  });
  document.addEventListener('focusin',event=>{
    if (event.target.matches(':focus-visible')) reactToEntry(event);
  });

  function scheduleIdle() {
    setTimeout(()=>{
      if (allowed()) {
        const candidates = [...document.querySelectorAll(`:is(.bt-side [data-bot-id], .dsb-flow a[href^="#demo-"], .bt-head, .bt-group-msg > .bt-lead) ${selector}`)].filter(avatar=>{
          if (reactions.has(avatar) || avatar.closest(':is(button,a):is(:hover,:focus-visible)') || working.get(avatar.dataset.expertBot)) return false;
          const box = avatar.getBoundingClientRect();
          const viewport = avatar.closest('.bt-list,.dsb-scroll')?.getBoundingClientRect();
          return box.width && box.height && box.top >= Math.max(0,viewport?.top ?? 0) && box.bottom <= Math.min(innerHeight,viewport?.bottom ?? innerHeight);
        });
        if (candidates.length) play(choose(candidates),'idle');
      }
      scheduleIdle();
    },1800 + Math.random()*2200);
  }
  reduced.addEventListener('change',()=>{
    if (reduced.matches) for (const animations of reactions.values()) for (const animation of animations) animation.cancel();
  });
  function sync() {
    for (const id of Object.keys(window.SidaExpertAvatarArt)) {
      const active = group.status(id) === 'working';
      if (working.get(id) === active) continue;
      working.set(id,active);
      const slug = id.slice('global-bot:'.length);
      const cycle = `--sc-work-${slug}`;
      const props = `--sc-props-${slug}`;
      if (active) {
        for (const [avatar,animations] of reactions) {
          if (avatar.dataset.expertBot === id && avatar.dataset.expertTrigger === 'idle') {
            for (const animation of animations) animation.cancel();
          }
        }
        root.style.setProperty(cycle,'sc-expert-work 1.6s');
        root.style.setProperty(props,'visible');
      } else {
        root.style.removeProperty(cycle);
        root.style.removeProperty(props);
      }
    }
  }
  group.subscribeStatus(sync);
  sync();
  scheduleIdle();
})();
