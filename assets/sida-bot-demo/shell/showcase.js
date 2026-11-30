/* Rail tooltips for the static shell. SIDA draws them with Radix Tooltip (side right, offset 8,
 * no delay); this rebuilds the same DOM and classes so shell.css animates and styles them. */
(() => {
  'use strict';

  const CONTENT_CLASS = 'z-50 w-fit origin-(--radix-tooltip-content-transform-origin) animate-in rounded-md bg-foreground px-3 py-1.5 text-xs text-balance text-background fade-in-0 zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95';
  const ARROW_CLASS = 'z-50 size-2.5 translate-y-[calc(-50%_-_2px)] rotate-45 rounded-[2px] bg-foreground fill-foreground';
  const GAP = 18; // distance from the button's right edge to the tooltip, as measured in SIDA

  let open = null; // { button, wrapper, content }

  function show(button) {
    if (open && open.button === button) return;
    hide(true);
    const label = button.getAttribute('aria-label');
    const wrapper = document.createElement('div');
    wrapper.setAttribute('data-radix-popper-content-wrapper', '');
    wrapper.style.cssText = 'position:fixed;left:0;top:0;min-width:max-content;z-index:50;--radix-popper-transform-origin:-10px 14px;';
    const content = document.createElement('div');
    content.setAttribute('data-side', 'right');
    content.setAttribute('data-align', 'center');
    content.setAttribute('data-state', open ? 'instant-open' : 'delayed-open');
    content.setAttribute('role', 'tooltip');
    content.setAttribute('data-slot', 'tooltip-content');
    content.className = CONTENT_CLASS;
    content.style.setProperty('--radix-tooltip-content-transform-origin', 'var(--radix-popper-transform-origin)');
    content.textContent = label;
    const arrowBox = document.createElement('span');
    arrowBox.style.cssText = 'position:absolute;left:0;transform-origin:0 0;transform:translateY(50%) rotate(90deg) translateX(-50%);';
    arrowBox.innerHTML = `<svg class="${ARROW_CLASS}" width="10" height="5" viewBox="0 0 30 10" preserveAspectRatio="none" style="display:block"><polygon points="0,0 30,0 15,10"></polygon></svg>`;
    content.append(arrowBox);
    wrapper.append(content);
    document.body.append(wrapper);
    const r = button.getBoundingClientRect();
    const h = content.offsetHeight;
    arrowBox.style.top = `${h / 2 - 5}px`;
    wrapper.style.transform = `translate(${Math.round(r.right + GAP)}px, ${Math.round(r.top + (r.height - h) / 2)}px)`;
    button.setAttribute('aria-describedby', 'showcase-rail-tip');
    content.id = 'showcase-rail-tip';
    open = { button, wrapper, content };
  }

  function hide(instant) {
    if (!open) return;
    const { button, wrapper, content } = open;
    open = null;
    button.removeAttribute('aria-describedby');
    if (instant) { wrapper.remove(); return; }
    content.setAttribute('data-state', 'closed');
    content.addEventListener('animationend', () => wrapper.remove(), { once: true });
    setTimeout(() => wrapper.remove(), 300);
  }

  /* Provider usage carries a native title in SIDA instead of a tooltip, so it is left alone. */
  const target = (el) => el && el.closest && el.closest('[data-project-rail] button[aria-label]:not([data-nav-usage])');

  document.addEventListener('pointerover', (e) => { const b = target(e.target); if (b) show(b); });
  document.addEventListener('pointerout', (e) => {
    const b = target(e.target);
    if (b && open && open.button === b && !b.contains(e.relatedTarget)) hide(false);
  });
  document.addEventListener('focusin', (e) => { const b = target(e.target); if (b && b.matches(':focus-visible')) show(b); });
  document.addEventListener('focusout', (e) => { if (target(e.target)) hide(false); });
  document.addEventListener('pointerdown', () => hide(true));
  window.addEventListener('blur', () => hide(true));
})();
