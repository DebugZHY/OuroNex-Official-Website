// Find homepage sections and decode their fragment identifiers.
export function decodeHash(value) {
  try {
    return decodeURIComponent(value);
  } catch (error) {
    return value;
  }
}

export function collectSections(doc) {
  var home = doc.querySelector('main#main.home-scroll');
  return Array.prototype.slice.call((home || doc).querySelectorAll('[data-home-section]'));
}

export function shouldIgnoreWheel(target, home) {
  if (!target || typeof target.closest !== 'function') return false;
  var doc = target.ownerDocument;
  if (doc && doc.querySelector && doc.querySelector('dialog[open]')) return true;
  if (target.closest('dialog[open]')) return true;
  if (target.closest('input, textarea, select, option, table, [contenteditable]:not([contenteditable="false"])')) return true;

  var boundary = home && home.contains && home.contains(target) ? home : null;
  var node = target;
  while (node && node !== boundary) {
    if (node.nodeType === 1) {
      var owner = node.ownerDocument;
      var view = owner && owner.defaultView;
      var style = view && typeof view.getComputedStyle === 'function' ? view.getComputedStyle(node) : null;
      var overflow = (style && style.overflowX) || (node.style && node.style.overflowX) || '';
      if ((overflow === 'auto' || overflow === 'scroll') &&
          Number(node.scrollWidth) > Number(node.clientWidth) + 1) {
        return true;
      }
    }
    node = node.parentElement;
  }
  return false;
}
