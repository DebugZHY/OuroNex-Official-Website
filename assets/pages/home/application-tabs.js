// Bridge homepage solution stages to the embedded application tabs.
import { clampIndex } from './scene-metrics.js';

/* Same-origin iframe adapter. Its declared count exists before lazy load;
   the iframe never owns section geometry, scroll ranges or scene clocks. */
export function applicationTabs(iframe, count, view, media) {
  var selected = 0;
  var child = null;
  var unsubscribe = null;
  var reduced = !!media.matches;
  var changed = null;
  function disconnect(api) {
    if (api && child !== api) return;
    if (unsubscribe) unsubscribe();
    unsubscribe = null;
    child = null;
  }
  function connect(source, api) {
    try {
      if (source !== iframe.contentWindow || source.location.origin !== view.location.origin
        || !api || api.version !== 1 || api.count !== count || typeof api.select !== 'function'
        || typeof api.subscribe !== 'function' || typeof api.setReduced !== 'function') return false;
      if (child === api) return true;
      disconnect();
      child = api;
      child.setReduced(reduced);
      child.select(selected, { source: 'scroll' });
      unsubscribe = child.subscribe(function (event) {
        if (child !== api || !event || event.source === 'scroll' || !Number.isInteger(event.index)
          || event.index < 0 || event.index >= count) return;
        selected = event.index;
        if (changed) changed(event);
      });
      return true;
    } catch (_) { disconnect(); return false; }
  }
  function attach() {
    try { if (!connect(iframe.contentWindow, iframe.contentWindow.OuroApplicationStages)) disconnect(); } catch (_) { disconnect(); }
  }
  var host = { connect: connect, disconnect: disconnect };
  iframe.__ouroApplicationHost = host;
  iframe.addEventListener('load', attach);
  var tabs = {
    count: count,
    currentIndex: function () { return selected; },
    select: function (index) {
      selected = clampIndex(index, count);
      if (child) child.select(selected, { source: 'scroll' });
    },
    setReduced: function (value) {
      reduced = !!value;
      if (child) child.setReduced(reduced);
    },
    bind: function (listener) { changed = listener; attach(); },
    snapshot: function () { return { ready: !!child, selectedIndex: selected,
      transition: child && typeof child.getState === 'function' ? child.getState() : null }; }
  };
  return tabs;
}
