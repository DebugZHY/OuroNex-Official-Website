// Plan, move and initialize the backgrounds for the homepage sections.
import { BACKGROUND_SOURCES, loadBackground } from '../../shared/backgrounds.js';
import { collectSections } from './sections.js';

export const BACKGROUND_HOST_SELECTOR = '[data-section-background]';
var BACKGROUND_CONTAINER_CLASS = 'home-backgrounds';
var BACKGROUND_CONTAINER_SELECTOR = '.home-backgrounds';
var MOVED_BACKGROUND_HOST_SELECTOR = '[data-section-background][data-background-section]';

function backgroundPool() {
  return BACKGROUND_SOURCES.slice();
}

function selectBackgroundSource(random, allowGrid) {
  var pool = backgroundPool();
  var value = typeof random === 'number' && Number.isFinite(random) ? random : 0;
  var index = Math.floor(value * pool.length);
  index = Math.max(0, Math.min(pool.length - 1, index));
  return pool[index];
}

/* Kept for callers that still speak about the single random hero. */
function selectHeroSource(random, allowGrid) {
  return selectBackgroundSource(random, allowGrid);
}

/* Each section draws its own source; unused engines are preferred so two
   sections do not show the identical animation while alternatives remain. */
function planSectionBackgrounds(random, allowGrid, count) {
  var total = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  var base = backgroundPool();
  var remaining = base.slice();
  var plan = [];
  for (var index = 0; index < total; index += 1) {
    if (!remaining.length) remaining = base.slice();
    var value = typeof random === 'function' ? random() : random;
    var pick = Math.floor((Number.isFinite(value) ? value : 0) * remaining.length);
    pick = Math.max(0, Math.min(remaining.length - 1, pick));
    plan.push(remaining[pick]);
    remaining.splice(pick, 1);
  }
  return plan;
}

function sectionBackgroundHost(section) {
  return section ? section.querySelector(BACKGROUND_HOST_SELECTOR) || section.querySelector('.hero-media') : null;
}

/* Pair every section with its background host, including hosts that already
   live in the shared layer after being moved out of their section. */
function backgroundHostEntries(doc) {
  var moved = Array.prototype.slice.call(doc.querySelectorAll(MOVED_BACKGROUND_HOST_SELECTOR));
  var entries = [];
  collectSections(doc).forEach(function (section) {
    var host = sectionBackgroundHost(section);
    if (!host && section.id) {
      host = moved.filter(function (candidate) {
        return candidate.getAttribute('data-background-section') === section.id;
      })[0] || null;
    }
    if (host) entries.push({ id: section.id || '', host: host });
  });
  return entries;
}

/* Create the shared background layer in front of the scroller and move every
   section host into it. Hosts keep their existing attributes and any fetch
   already running against them, because the element itself is moved. */
function initUnifiedBackgrounds(doc) {
  if (!doc || !doc.body) return null;
  var home = doc.querySelector('main#main.home-scroll');
  if (!home || !home.parentNode || !doc.body.contains(home)) return null;

  var container = doc.querySelector(BACKGROUND_CONTAINER_SELECTOR);
  if (!container) {
    container = doc.createElement('div');
    container.className = BACKGROUND_CONTAINER_CLASS;
    container.setAttribute('aria-hidden', 'true');
  }
  if (container.parentNode !== home.parentNode || container.nextSibling !== home) {
    home.parentNode.insertBefore(container, home);
  }

  var entries = backgroundHostEntries(doc);
  entries.forEach(function (entry) {
    if (entry.id) entry.host.setAttribute('data-background-section', entry.id);
    if (entry.host.parentNode !== container) container.appendChild(entry.host);
  });
  return { container: container, entries: entries };
}

let backgroundsPrimed = false;

function applySectionBackground(host, source, doc, view) {
  if (!host || typeof source !== 'string' || !source || host.dataset.backgroundReady === '1') return;
  host.dataset.backgroundReady = '1';
  host.removeAttribute('data-motion-field');
  loadBackground(host, source, doc, view, 'hero-vector');
}

function initSectionBackgrounds(doc, view) {
  if (backgroundsPrimed || !doc) return;
  backgroundsPrimed = true;

  var hosts = backgroundHostEntries(doc).map(function (entry) {
    return entry.host;
  });
  if (!hosts.length) return;

  var plan = planSectionBackgrounds(Math.random, false, hosts.length);
  for (var index = 0; index < hosts.length; index += 1) {
    applySectionBackground(hosts[index], plan[index], doc, view);
  }
}

function loadSectionBackgrounds() {
  if (typeof document === 'undefined') return;
  initSectionBackgrounds(document, document.defaultView || window);
}

export { BACKGROUND_SOURCES, selectBackgroundSource, selectHeroSource, planSectionBackgrounds, initUnifiedBackgrounds, initSectionBackgrounds, loadSectionBackgrounds };
