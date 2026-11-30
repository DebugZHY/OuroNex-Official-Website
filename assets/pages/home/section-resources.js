// Load each scene’s visible frames and images once.
// A resource reports its state through data-home-src-state (loading, then ready or error)
// so the stylesheet can hold its box with a panel surface until the document is there.
export function createSectionResources(view, home, isEnhanced, activeSection) {
  var resourceGroups = new Map();
  var visibleSections = new Set();
  var resourceObserver = view.IntersectionObserver && new view.IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) visibleSections.add(entry.target);
      else visibleSections.delete(entry.target);
      if (!isEnhanced() && entry.isIntersecting) loadSectionResources(entry.target);
    });
  }, { root: home, rootMargin: '300px 0px' });

  function settleState(resource, state) {
    if (resource.getAttribute('data-home-src-state') !== state) {
      resource.setAttribute('data-home-src-state', state);
    }
  }

  function loadSectionResources(section) {
    var pending = resourceGroups.get(section);
    if (!pending) return;
    pending.forEach(function (resource) {
      if (resource.closest('[hidden]')) return;
      if (resource.getAttribute('src')) { pending.delete(resource); return; }
      settleState(resource, 'loading');
      // A warmed scene is one the reader is on or about to reach: fetch its pictures now
      // rather than leaving them to the browser’s lazy heuristics.
      if (resource.tagName === 'IMG' && resource.loading === 'lazy') resource.loading = 'eager';
      if (resource.tagName === 'IFRAME' || resource.tagName === 'IMG') {
        resource.addEventListener('load', function () { settleState(resource, 'ready'); }, { once: true });
        resource.addEventListener('error', function () { settleState(resource, 'error'); }, { once: true });
      }
      resource.src = resource.dataset.homeSrc;
      pending.delete(resource);
    });
    if (!pending.size) resourceGroups.delete(section);
  }
  function watch(section) {
    resourceGroups.set(section, new Set(section.querySelectorAll('[data-home-src]')));
    if (resourceObserver) resourceObserver.observe(section);
    section.addEventListener('ouronex:tabchange', function () {
      if (activeSection() === section || (!isEnhanced() && visibleSections.has(section))) {
        loadSectionResources(section);
      }
    });
  }
  /* Warm the scene under the reader, then the neighbour a fling would reach next, so a jump
     in either direction lands on a document that is already there. */
  function warm(scenes, index, scrollTop, viewportHeight, isEnhanced) {
    var scene = scenes[index];
    if (!scene) return;
    loadSectionResources(scene.section);
    if (!isEnhanced) return;
    var near = viewportHeight * 0.5;
    var previous = scenes[index - 1];
    var next = scenes[index + 1];
    if (previous && scrollTop - scene.start <= near) loadSectionResources(previous.section);
    if (next && (next.start - scrollTop <= near || scene.start + scene.duration - scrollTop <= near)) {
      loadSectionResources(next.section);
    }
  }

  return {
    watch,
    load: loadSectionResources,
    warm,
    loadVisible: () => visibleSections.forEach(loadSectionResources),
    observesVisibility: Boolean(resourceObserver),
  };
}
