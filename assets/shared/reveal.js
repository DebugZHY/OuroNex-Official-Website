// Provide a reveal fallback on pages without the motion engine.
export function initReveal() {
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const hasMotionEngine = [...document.scripts].some(script => /(?:^|\/)motion\.js(?:[?#]|$)/.test(script.src));
  if ('IntersectionObserver' in window && !reducedMotion.matches && !hasMotionEngine) {
    const revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.remove('reveal-pending');
        entry.target.classList.add('is-revealed');
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: .06 });
    document.querySelectorAll('[data-reveal]').forEach(element => {
      if (element.getBoundingClientRect().top < window.innerHeight) return;
      element.classList.add('reveal-pending');
      revealObserver.observe(element);
    });
    document.addEventListener('focusin', event => {
      event.target.closest('.reveal-pending')?.classList.remove('reveal-pending');
    });
    reducedMotion.addEventListener('change', () => {
      if (reducedMotion.matches) {
        revealObserver.disconnect();
        document.querySelectorAll('.reveal-pending').forEach(element => element.classList.remove('reveal-pending'));
      }
    });
  }
}
