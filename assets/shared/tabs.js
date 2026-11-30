// Handle tab selection, keyboard focus and linked panels.
export function initTabs(group, { transitionFor, revealTab } = {}) {
  const tabs = [...group.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  if (!tabs.length || panels.some(panel => !panel)) return;
  let selected = -1;
  const transition = transitionFor?.(group, panels);
  // One owner for tab/panel state. Scroll clients use source: 'scroll' and
  // never move focus; user changes are announced before keyboard focus moves.
  const select = (index, { moveFocus = false, source = 'api' } = {}) => {
    if (!Number.isInteger(index) || index < 0 || index >= tabs.length) return false;
    const previous = selected;
    const changed = selected !== index;
    selected = index;
    if (changed) transition?.start(previous, index);
    tabs.forEach((tab, current) => {
      const active = current === index;
      if (tab.getAttribute('aria-selected') !== String(active)) tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      if (panels[current].hidden === active) panels[current].hidden = !active;
    });
    if (changed || source === 'user' || source === 'hash') {
      group.dispatchEvent(new CustomEvent('ouronex:tabchange', { bubbles: true, detail: { index, source } }));
    }
    if (changed) revealTab?.(tabs[index]);
    if (moveFocus) tabs[index].focus({ preventScroll: true });
    return changed;
  };
  group.__ouroTabs = Object.freeze({ select, currentIndex: () => selected, count: tabs.length });
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => select(index, { source: 'user' }));
    tab.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next !== undefined) {
        event.preventDefault();
        select(next, { moveFocus: true, source: 'user' });
      }
    });
  });
  select(Math.max(0, tabs.findIndex(tab => tab.getAttribute('aria-selected') === 'true')), { source: 'init' });
  group.classList.add('tabs-ready');
  const revealLinkedPanel = () => {
    if (!location.hash) return;
    let target;
    try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch { return; }
    const index = panels.findIndex(panel => panel === target || panel.contains(target));
    if (index >= 0) select(index, { source: 'hash' });
  };
  window.addEventListener('hashchange', revealLinkedPanel);
  revealLinkedPanel();
}
