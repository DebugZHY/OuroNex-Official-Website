// Load the shared SVG backgrounds used by the homepage and account forms.
export const BACKGROUND_SOURCES = Object.freeze([
  'assets/backgrounds/perspective-grid.svg',
  'assets/backgrounds/contour-field.svg',
  'assets/backgrounds/facade-lines.svg',
  'assets/backgrounds/isometric-frame.svg',
  'assets/backgrounds/vertical-city.svg',
  'assets/backgrounds/wave-mesh.svg'
]);

function parseSvg(markup, doc) {
  if (typeof markup !== 'string' || !markup.trim()) return null;
  var svg = null;
  var view = doc.defaultView;
  if (view && typeof view.DOMParser === 'function') {
    try {
      var parsed = new view.DOMParser().parseFromString(markup.trim(), 'image/svg+xml');
      var root = parsed && parsed.documentElement;
      if (root && root.tagName && root.tagName.toLowerCase() === 'svg') svg = root;
    } catch (error) {
      svg = null;
    }
  }
  if (!svg) {
    var template = doc.createElement('template');
    template.innerHTML = markup.trim();
    svg = template.content && template.content.querySelector('svg');
  }
  return svg ? doc.importNode(svg, true) : null;
}

export async function loadBackground(host, source, doc, view, svgClass) {
  if (!view || typeof view.fetch !== 'function') return;
  try {
    const response = await view.fetch(source);
    if (!response || !response.ok) return;
    const svg = parseSvg(await response.text(), doc);
    if (!svg) return;
    if (svgClass) svg.classList.add(svgClass);
    svg.querySelectorAll('script').forEach(script => script.remove());
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('aria-hidden', 'true');
    host.dataset.background = source;
    host.replaceChildren(svg);
  } catch {
    // Keep the page background when the image cannot be loaded.
  }
}
