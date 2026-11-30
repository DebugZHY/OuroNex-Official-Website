// Mount the homepage and expose the scene and navigation controls.
import { initPointerLight } from './shared/pointer-light.js';
import { AVAILABLE_SOON_SELECTOR, COMING_SOON_SELECTOR, handleAvailableSoon, handleComingSoon, showAvailableSoon, showComingSoon } from './pages/home/availability.js';
import { BACKGROUND_HOST_SELECTOR, BACKGROUND_SOURCES, initSectionBackgrounds, initUnifiedBackgrounds, loadSectionBackgrounds, planSectionBackgrounds, selectBackgroundSource, selectHeroSource } from './pages/home/backgrounds.js';
import { initBusinessFlow } from './pages/home/business-flow.js';
import { DEMO_INTERVAL_MS, initHeroDemo, nextDemoIndex } from './pages/home/carousel.js';
import { initFeatureTabs } from './pages/home/feature-tabs.js';
import { initSectionMotion } from './pages/home/scene-controller.js';
import { MOTION_ITEM_SELECTOR, motionVariantFor } from './pages/home/scene-elements.js';
import { clampIndex, motionDelayFor, motionWindowFor, sceneIndexFor, sceneItemProgressFor, sceneWindowFor, sectionIndexFor, shouldUseNativeScroll, transformTranslationY } from './pages/home/scene-metrics.js';
import { collectSections, decodeHash, shouldIgnoreWheel } from './pages/home/sections.js';

var NAV_LINK_SELECTOR = '.nav-primary a[href], .footer-nav a[href]';
const HERO_SOURCES = BACKGROUND_SOURCES;
let booted = false;

function init() {
  if (booted) return;
  if (typeof document === 'undefined') return;

  var doc = document;
  var home = doc.querySelector('main#main.home-scroll');
  if (!home) return;
  booted = true;
  initFeatureTabs(doc);

  var view = doc.defaultView || window;
  var header = doc.querySelector('.site-header');
  const workspaceWidth = 1140;
  home.querySelectorAll('.hero-demo--app, .feature-panels:has(.feature-embed)').forEach(workspace => {
    workspace.style.setProperty('--workspace-width', `${workspaceWidth}px`);
    const fitWorkspace = () => {
      const width = workspace.clientWidth;
      if (!width) return;
      workspace.style.setProperty('--workspace-scale', Math.min(1, width / workspaceWidth));
    };
    fitWorkspace();
    if (view.ResizeObserver) new view.ResizeObserver(fitWorkspace).observe(workspace);
    else view.addEventListener('resize', fitWorkspace);
  });

  var sections = collectSections(doc);
  var unifiedBackgrounds = initUnifiedBackgrounds(doc);
  initSectionBackgrounds(doc, view);
  var backgroundEntries = unifiedBackgrounds ? unifiedBackgrounds.entries : [];
  var theatre = null;

  var reduced = view.matchMedia
    ? view.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false, addEventListener: function () {}, removeEventListener: function () {} };

  var raf = view.requestAnimationFrame
    ? view.requestAnimationFrame.bind(view)
    : function (callback) { return view.setTimeout(callback, 16); };
  var caf = view.cancelAnimationFrame
    ? view.cancelAnimationFrame.bind(view)
    : function (handle) { view.clearTimeout(handle); };

  // Hero headline: a restrained cursor tilt plus a sheen that follows the pointer.
  var heroTitle = doc.getElementById('hero-title');
  var finePointer = view.matchMedia ? view.matchMedia('(hover: hover)') : { matches: false };
  if (heroTitle && finePointer.matches && !reduced.matches) {
    var tiltFrame = 0;
    var tiltState = null;
    var TILT_MAX_DEG = 20;
    var paintTilt = function () {
      tiltFrame = 0;
      if (!tiltState) return;
      heroTitle.style.setProperty('--tilt-y', (tiltState.x * TILT_MAX_DEG).toFixed(2) + 'deg');
      heroTitle.style.setProperty('--tilt-x', (-tiltState.y * TILT_MAX_DEG).toFixed(2) + 'deg');
      heroTitle.style.setProperty('--glare-x', (tiltState.gx * 100).toFixed(1) + '%');
      heroTitle.style.setProperty('--glare-y', (tiltState.gy * 100).toFixed(1) + '%');
      heroTitle.style.setProperty('--glare-a', '0.9');
    };
    var resetTilt = function () {
      if (tiltFrame) { caf(tiltFrame); tiltFrame = 0; }
      tiltState = null;
      heroTitle.style.setProperty('--tilt-x', '0deg');
      heroTitle.style.setProperty('--tilt-y', '0deg');
      heroTitle.style.setProperty('--glare-a', '0');
    };
    heroTitle.addEventListener('pointermove', function (event) {
      var box = heroTitle.getBoundingClientRect();
      if (!box.width || !box.height) return;
      var gx = (event.clientX - box.left) / box.width;
      var gy = (event.clientY - box.top) / box.height;
      tiltState = { x: gx - 0.5, y: gy - 0.5, gx: gx, gy: gy };
      if (!tiltFrame) tiltFrame = raf(paintTilt);
    });
    heroTitle.addEventListener('pointerleave', resetTilt);
    heroTitle.addEventListener('blur', resetTilt);
  }

  function sectionIdFromLink(link) {
    var href = link.getAttribute('href') || '';
    var hashIndex = href.indexOf('#');
    if (hashIndex === -1) return '';
    var before = href.slice(0, hashIndex);
    if (before) {
      try {
        var url = new URL(link.href, view.location.href);
        if (url.origin !== view.location.origin || url.pathname !== view.location.pathname) return '';
      } catch (error) {
        return '';
      }
    }
    return decodeHash(href.slice(hashIndex + 1));
  }

  var navLinks = Array.prototype.slice.call(doc.querySelectorAll(NAV_LINK_SELECTOR)).filter(function (link) {
    var id = sectionIdFromLink(link);
    return !!id && sections.some(function (section) { return section.id === id; });
  });

  function indexOfSection(id) {
    if (!id) return -1;
    for (var index = 0; index < sections.length; index += 1) {
      if (sections[index].id === id) return index;
    }
    return -1;
  }

  function sectionTop(section) {
    if (theatre) return theatre.sectionTop(section);
    var homeRect = home.getBoundingClientRect();
    var rect = section.getBoundingClientRect();
    return home.scrollTop + rect.top - (homeRect.top + (home.clientTop || 0));
  }

  var tops = [];

  function measure() {
    tops = sections.map(sectionTop);
  }

  function currentIndex() {
    return theatre ? theatre.currentIndex() : sectionIndexFor(home.scrollTop, tops);
  }

  function updateActive() {
    if (!sections.length) return;
    var active = currentIndex();
    var section = sections[active];
    var activeId = section && section.id ? section.id : '';
    if (header) header.classList.toggle('is-scrolled', active > 0);
    navLinks.forEach(function (link) {
      if (section && section.id && sectionIdFromLink(link) === section.id) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
    home.dataset.activeSection = activeId;
    backgroundEntries.forEach(function (entry) {
      if (!entry.host.classList) return;
      entry.host.classList.toggle('is-active', entry.id === activeId);
    });
  }

  function navigate(index, options) {
    var settings = options || {};
    if (!sections.length) return false;
    var target = clampIndex(index, sections.length);
    if (!settings.force && target === currentIndex()) return false;
    var behavior = settings.behavior || (reduced.matches ? 'auto' : 'smooth');
    if (theatre) return theatre.navigate(target, behavior);
    var top = sectionTop(sections[target]);
    if (typeof home.scrollTo === 'function') {
      try { home.scrollTo({ top: top, behavior: behavior }); }
      catch (error) { home.scrollTop = top; }
    } else home.scrollTop = top;
    updateActive();
    return true;
  }

  var sectionLinks = navLinks.concat(Array.prototype.slice.call(doc.querySelectorAll('.brand[href], .hero-actions a[href]')));
  sectionLinks.forEach(function (link) {
    link.addEventListener('click', function (event) {
      if (event.defaultPrevented) return;
      if (event.button !== undefined && event.button !== 0) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      var id = sectionIdFromLink(link);
      var target = indexOfSection(id);
      if (target < 0) return;
      event.preventDefault();
      var nextHash = '#' + encodeURIComponent(id);
      if (view.location.hash !== nextHash) {
        try {
          view.history.pushState(null, '', nextHash);
        } catch (error) {
          /* The scroll still happens if history is unavailable. */
        }
      }
      navigate(target, { force: true });
    });
  });

  function scrollToHash(behavior) {
    var raw = view.location.hash || '';
    if (!raw) {
      if (sections.length) navigate(0, { force: true, behavior: behavior });
      return;
    }
    var target = indexOfSection(decodeHash(raw.slice(1)));
    if (target >= 0) navigate(target, { force: true, behavior: behavior });
  }

  view.addEventListener('hashchange', function () {
    scrollToHash(reduced.matches ? 'auto' : 'smooth');
  });

  function refresh() {
    if (theatre) { theatre.refresh(); return; }
    measure();
    updateActive();
  }

  view.addEventListener('pageshow', function (event) {
    refresh();
    if (!event.persisted && view.location.hash) scrollToHash('auto');
  });

  /* ---- Native availability alerts --------------------------------- */

  function initAvailableSoon() {
    doc.addEventListener('click', function (event) {
      if (!handleAvailableSoon(event, view)) handleComingSoon(event, view);
    });
  }

  if (header) {
    function updateHeaderBackdrop() {
      header.classList.toggle('has-scroll-backdrop', home.scrollTop > 8);
    }
    home.addEventListener('scroll', updateHeaderBackdrop, { passive: true });
    view.addEventListener('pageshow', updateHeaderBackdrop);
    updateHeaderBackdrop();
  }
  theatre = initSectionMotion(doc, view, { onChange: updateActive });
  measure();
  updateActive();
  initPointerLight(doc.querySelectorAll('.hero-actions .button, .hero-actions .early-access, .sida-section .download-actions .button'), reduced, view);
  initPointerLight(doc.querySelectorAll('.plan-mini .plan-action'), reduced, view, true);
  initAvailableSoon();

  raf(function () {
    measure();
    updateActive();
    if (view.location.hash) scrollToHash('auto');
  });
}

const api = Object.freeze({
  HERO_SOURCES,
  BACKGROUND_SOURCES,
  BACKGROUND_HOST_SELECTOR,
  AVAILABLE_SOON_SELECTOR,
  COMING_SOON_SELECTOR,
  NAV_LINK_SELECTOR,
  MOTION_ITEM_SELECTOR,
  clampIndex,
  motionDelayFor,
  nextDemoIndex,
  motionVariantFor,
  motionWindowFor,
  sceneWindowFor,
  sceneItemProgressFor,
  sceneIndexFor,
  transformTranslationY,
  selectBackgroundSource,
  selectHeroSource,
  planSectionBackgrounds,
  showAvailableSoon,
  handleAvailableSoon,
  showComingSoon,
  handleComingSoon,
  sectionIndexFor,
  shouldIgnoreWheel,
  shouldUseNativeScroll,
  loadSectionBackgrounds,
  initUnifiedBackgrounds,
  initSectionBackgrounds,
  initSectionMotion,
  initHeroDemo,
  DEMO_INTERVAL_MS,
  init
});

export { HERO_SOURCES, BACKGROUND_SOURCES, BACKGROUND_HOST_SELECTOR, AVAILABLE_SOON_SELECTOR, COMING_SOON_SELECTOR, NAV_LINK_SELECTOR, MOTION_ITEM_SELECTOR, clampIndex, motionDelayFor, nextDemoIndex, motionVariantFor, motionWindowFor, sceneWindowFor, sceneItemProgressFor, sceneIndexFor, transformTranslationY, selectBackgroundSource, selectHeroSource, planSectionBackgrounds, showAvailableSoon, handleAvailableSoon, showComingSoon, handleComingSoon, sectionIndexFor, shouldIgnoreWheel, shouldUseNativeScroll, loadSectionBackgrounds, initUnifiedBackgrounds, initSectionBackgrounds, initSectionMotion, initHeroDemo, DEMO_INTERVAL_MS, init };
export default api;

if (typeof document !== 'undefined') {
  globalThis.OuroHome = api;
  const start = () => { init(); initBusinessFlow(document, window); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();
}
