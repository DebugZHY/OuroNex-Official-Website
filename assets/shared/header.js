// Wire the responsive menu and the active scroll container.
export function initHeader() {
  const root = document.documentElement;
  root.classList.add('js');
  root.dataset.siteRevision = 'engineering-01';
  const header = document.querySelector('.site-header');
  const toggle = document.querySelector('.menu-toggle');
  const menu = document.querySelector('#site-nav');
  const mobile = matchMedia('(max-width: 760px)');

  if (toggle && menu) {
    const setMenu = (open, restoreFocus = false) => {
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
      menu.classList.toggle('is-open', open);
      header?.classList.toggle('menu-open', open);
      if (restoreFocus) toggle.focus();
    };
    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', event => {
      if (event.target.closest('a')) setMenu(false);
    });
    document.addEventListener('pointerdown', event => {
      if (toggle.getAttribute('aria-expanded') === 'true' && !header?.contains(event.target)) setMenu(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') setMenu(false, true);
    });
    document.addEventListener('focusin', event => {
      if (mobile.matches && toggle.getAttribute('aria-expanded') === 'true' && !header?.contains(event.target)) setMenu(false);
    });
    mobile.addEventListener('change', () => setMenu(false));
  }

  const scrollContainer = document.querySelector('[data-site-scroll]');
  const progress = document.querySelector('.reading-progress');
  let scrollFrame = 0;
  const updateScroll = () => {
    scrollFrame = 0;
    const scrollTop = scrollContainer ? scrollContainer.scrollTop : window.scrollY;
    if (!scrollContainer) header?.classList.toggle('is-scrolled', window.scrollY > 24);
    if (document.body.classList.contains('legal-page')) header?.classList.toggle('has-scroll-backdrop', scrollTop > 8);
    const distance = scrollContainer
      ? scrollContainer.scrollHeight - scrollContainer.clientHeight
      : root.scrollHeight - window.innerHeight;
    const value = distance > 0 ? Math.min(1, Math.max(0, scrollTop / distance)) : 0;
    if (progress) progress.style.transform = `scaleX(${value})`;
  };
  const queueScroll = () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  };
  window.addEventListener('scroll', queueScroll, { passive: true });
  scrollContainer?.addEventListener('scroll', queueScroll, { passive: true });
  window.addEventListener('resize', queueScroll, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(queueScroll).observe(document.body);
  updateScroll();
}
