// Coordinate scroll, focus and scene clocks for the homepage.
import { create as createSceneClock } from '../../home-scene-clock.js';
import { applicationTabs } from './application-tabs.js';
import { createSectionResources } from './section-resources.js';
import { collectSections, decodeHash } from './sections.js';
import { MOTION_ITEM_SELECTOR, motionLayerFor, motionVariantFor } from './scene-elements.js';
import { SCENE_SCROLL_SCALE, clampIndex, sceneHoldStageStart, sceneIndexFor, sceneItemProgressFor, sceneStaggerFor, sceneStep, sceneUnit, sceneWindowFor, transformTranslationY } from './scene-metrics.js';

/* Scrolling selects complete part animations; clocks own their playback.
   The displayed stage stays mounted until its current part and exit finish. */
export function initSectionMotion(doc, view, options) {
  if (!doc || !view) return null;
  var home = doc.querySelector('main#main.home-scroll');
  if (!home || !doc.body) return null;
  if (home.__ouroTheatre) return home.__ouroTheatre;
  var sections = collectSections(doc);
  if (!sections.length) return null;
  var settings = options || {};
  var header = doc.querySelector('.site-header');
  var media = view.matchMedia ? view.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  var supportsStage = !view.CSS || !view.CSS.supports || view.CSS.supports('position', 'sticky');
  var raf = view.requestAnimationFrame ? view.requestAnimationFrame.bind(view) : function (fn) { return view.setTimeout(fn, 16); };
  var caf = view.cancelAnimationFrame ? view.cancelAnimationFrame.bind(view) : view.clearTimeout.bind(view);
  var now = function () { return view.performance ? view.performance.now() : Date.now(); };
  var scenes = [];
  var enabled = null;
  var vh = 1;
  var headerHeight = 0;
  var frame = 0;
  var dirty = true;
  var ready = false;
  var total = 0;
  var activeIndex = -1;
  var notifiedIndex = -1;
  var bookmark = null;
  var previousScroll = home.scrollTop;
  var direction = 1;
  var initialHash = decodeHash((view.location.hash || '').slice(1));
  var initialIndex = sections.findIndex(function (section) { return section.id === initialHash; });
  var initialScroll = home.scrollTop;
  var scrollRange = doc.createElement('div');
  scrollRange.className = 'home-scene-range';
  scrollRange.setAttribute('aria-hidden', 'true');

  function property(element, name, value) {
    if (element.style.getPropertyValue(name) === value) return;
    if (value === '') element.style.removeProperty(name);
    else element.style.setProperty(name, value);
  }
  function attribute(element, name, value) {
    if (value === null) element.removeAttribute(name);
    else if (element.getAttribute(name) !== value) element.setAttribute(name, value);
  }
  function layoutTop(element) {
    var top = 0;
    for (var node = element; node; node = node.offsetParent) {
      top += node.offsetTop || 0;
      if (node.offsetParent) top += node.offsetParent.clientTop || 0;
    }
    return top;
  }
  function instantScroll(top) {
    if (typeof home.scrollTo === 'function') {
      try { home.scrollTo({ top: top, behavior: 'instant' }); return; } catch (error) { /* Older engines. */ }
    }
    home.scrollTop = top;
  }
  function firstEnter(scene) { return scene.first ? 0 : 1.25 * sceneStep(vh); }
  function windowFor(scene, scrollTop) {
    return sceneWindowFor({ scrollTop: scrollTop, start: scene.start, viewportHeight: vh,
      overflow: scene.overflow, first: scene.first, last: scene.last, holdStageCount: scene.holdStageCount,
      casePan: scene.casePan });
  }
  function holdTopFor(scene, stageIndex, state) {
    return scene.start + firstEnter(scene) + sceneHoldStageStart(stageIndex, state.holdStageSpan, state.holdStageLead);
  }
  function scrollIndex() {
    return sceneIndexFor(home.scrollTop, scenes.map(function (scene) { return enabled ? scene.start : scene.plainTop; }));
  }
  function currentIndex() {
    return enabled && activeIndex >= 0 ? activeIndex : scrollIndex();
  }
  function readingTop(scene, pan, holdStageIndex) {
    if (!enabled) return scene.plainTop + Math.min(scene.overflow, Math.max(0, pan || 0));
    var stageIndex = clampIndex(holdStageIndex, scene.holdStageCount);
    var state = windowFor(scene, scene.start);
    var holdTop = holdTopFor(scene, stageIndex, state);
    if (scene.caseAnchor && stageIndex > 0) return holdTop + (pan > scene.casePan
      ? state.holdStageSpan + (pan - scene.casePan) * SCENE_SCROLL_SCALE : state.holdStageSpan * 0.5);
    if (scene.first) return holdTop + Math.min(scene.overflow, Math.max(0, pan || 0)) * SCENE_SCROLL_SCALE;
    return holdTop
      + (pan > 0 ? sceneStep(vh) + Math.min(scene.overflow, pan) * SCENE_SCROLL_SCALE : sceneStep(vh) * 0.5);
  }
  function capture() {
    var scene = scenes[scrollIndex()];
    var position = home.scrollTop - (enabled ? scene.start : scene.plainTop);
    if (!enabled) {
      var selected = scene.tabs ? scene.tabs.currentIndex() : 0;
      var saved = scene.reducedReading;
      // Ordinary flow cannot encode the stationary top/bottom hold distance.
      // Keep that precise bookmark until the reader actually scrolls or picks
      // another tab; a preference round trip then loses neither stage nor place.
      if (saved && saved.holdStageIndex === selected
        && Math.abs(position - Math.min(scene.overflow, saved.pan)) < 1) return Object.assign({}, saved);
      scene.reducedReading = null;
      return { index: scene.index, phase: 'reading', holdStageIndex: selected,
        pan: Math.max(0, Math.min(scene.overflow, position)) };
    }
    var state = windowFor(scene, home.scrollTop);
    var hold = state.holdStagePosition;
    var step = sceneStep(vh);
    var overflowSpan = scene.caseAnchor ? state.holdStageLead : scene.overflow * SCENE_SCROLL_SCALE;
    var part;
    var holdRatio;
    if (scene.caseAnchor && state.holdStageIndex > 0) {
      part = hold > state.holdStageSpan ? 'tail' : 'shared';
      holdRatio = hold / state.holdStageSpan;
    } else if (scene.first) {
      // No top hold: the whole pre-overflow span is the pan.
      part = overflowSpan > 0 && hold <= overflowSpan ? 'pan' : 'bottom';
      holdRatio = part === 'bottom'
        ? (hold - overflowSpan) / step : 0;
    } else {
      part = hold < step ? 'top' : hold <= step + overflowSpan ? 'pan' : 'bottom';
      holdRatio = part === 'top' ? hold / step : part === 'bottom' ? (hold - step - overflowSpan) / step : 0;
    }
    return { index: scene.index, phase: state.phase, holdStageIndex: state.holdStageIndex,
      pan: state.pan, part: part,
      ratio: state.phase === 'enter' ? position / firstEnter(scene) : state.phase === 'leave' ? state.exit
        : holdRatio };
  }
  function restore(point) {
    var scene = scenes[clampIndex(point.index, scenes.length)];
    if (!enabled) return scene.plainTop + Math.min(scene.overflow, point.pan);
    var stageIndex = clampIndex(point.holdStageIndex, scene.holdStageCount);
    if (point.phase === 'reading') return readingTop(scene, point.pan, stageIndex);
    if (point.phase === 'enter') return scene.start + firstEnter(scene) * sceneUnit(point.ratio);
    var step = sceneStep(vh);
    var state = windowFor(scene, scene.start);
    if (point.phase === 'leave' || point.phase === 'after') return scene.start + firstEnter(scene)
      + state.holdSpan + (scene.last ? 0 : sceneUnit(point.ratio) * step);
    var holdTop = holdTopFor(scene, stageIndex, state);
    if (point.part === 'shared') return holdTop + sceneUnit(point.ratio) * state.holdStageSpan;
    if (point.part === 'tail') return holdTop + state.holdStageSpan
      + Math.max(0, Math.min(scene.overflow, point.pan) - scene.casePan) * SCENE_SCROLL_SCALE;
    var overflowSpan = scene.caseAnchor ? state.holdStageLead : scene.overflow * SCENE_SCROLL_SCALE;
    if (scene.first) return holdTop + (point.part === 'bottom'
      ? overflowSpan + sceneUnit(point.ratio) * step
      : Math.min(scene.overflow, Math.max(0, point.pan || 0)) * SCENE_SCROLL_SCALE);
    return holdTop
      + (point.part === 'top' ? sceneUnit(point.ratio) * step
        : point.part === 'bottom' ? step + overflowSpan + sceneUnit(point.ratio) * step
          : step + Math.min(scene.overflow, point.pan) * SCENE_SCROLL_SCALE);
  }
  var resources = createSectionResources(view, home, function () { return enabled; }, function () { return sections[scrollIndex()]; });
  sections.forEach(function (section, index) {
    var track = doc.createElement('div');
    var stage = doc.createElement('div');
    track.className = 'home-scene-track';
    stage.className = 'home-scene-stage';
    track.setAttribute('data-scene-id', section.id);
    section.parentNode.insertBefore(track, section);
    track.appendChild(stage);
    stage.appendChild(section);
    resources.watch(section);
    var business = section.querySelector('.business-flow');
    var fallback = business && business.querySelector(':scope > .flow');
    var tabGroup = section.querySelector('[data-tabs]');
    var tabs = tabGroup && tabGroup.__ouroTabs;
    var declaredStages = Math.max(1, Math.floor(Number(section.getAttribute('data-scene-hold-stages')) || 1));
    var applicationFrame = section.id === 'application' && section.querySelector('iframe[data-application-workflow]');
    var bridge = applicationFrame && declaredStages > 1 ? applicationTabs(applicationFrame, declaredStages, view, media) : null;
    if (bridge) tabs = bridge;
    var holdStageCount = tabs ? Math.max(1, Math.min(tabs.count, declaredStages)) : 1;
    var partCount = Math.max(1, Math.min(3, Number(section.getAttribute('data-scene-parts')) || 1));
    var parts = Array.from({ length: partCount }, function (_, partIndex) {
      return { index: partIndex, roots: [], top: 0, bottom: 0, desired: false };
    });
    scenes.push({ section: section, track: track, stage: stage, index: index,
      first: index === 0, last: index === sections.length - 1, start: 0, plainTop: 0, overflow: 0, duration: 0,
      business: business, fallback: fallback, parts: parts, pan: 0, reverseEntry: false,
      tabs: holdStageCount > 1 ? tabs : null, tabGroup: tabGroup, bridge: bridge, holdStageCount: holdStageCount,
      caseAnchor: holdStageCount > 1 && section.querySelector(bridge ? '.enterprise-examples__title' : '.feature-tab-list'),
      manualStage: null, reducedReading: null,
      clock: createSceneClock({ count: partCount, enterDuration: 920, exitDuration: 760, lead: 60 }),
      records: Array.prototype.slice.call(section.querySelectorAll(MOTION_ITEM_SELECTOR)).map(function (item, order) {
        var partRoot = item.closest('[data-scene-part]');
        var partIndex = Math.max(0, Math.min(partCount - 1,
          (Number(partRoot && partRoot.getAttribute('data-scene-part')) || 1) - 1));
        return { item: item, order: order, layer: motionLayerFor(item),
          variant: motionVariantFor(item), partIndex: partIndex, managed: false };
      })
    });
  });
  home.appendChild(scrollRange);
  doc.body.removeAttribute('data-section-motion');
  function measure() {
    var previousMode = enabled;
    var previousVh = vh;
    var previousTotal = total;
    var oldDurations = scenes.map(function (scene) { return scene.duration; });
    var point = ready ? bookmark : null;
    enabled = supportsStage && !media.matches;
    if (previousMode === true && !enabled && point && point.phase === 'hold'
      && scenes[point.index].tabs) scenes[point.index].reducedReading = Object.assign({}, point);
    vh = Math.max(1, home.clientHeight);
    headerHeight = Math.min(vh * 0.4, header ? header.offsetHeight : 0);
    attribute(doc.body, 'data-home-theatre', enabled ? 'on' : 'reduced');
    if (header) property(header, '--home-scrollbar-width', (home.offsetWidth - home.clientWidth) + 'px');
    scenes.forEach(function (scene) {
      if (scene.bridge) scene.bridge.setReduced(!enabled);
      property(scene.track, '--scene-vh', enabled ? vh + 'px' : '');
      property(scene.track, '--scene-width', enabled ? home.clientWidth + 'px' : '');
      if (!enabled) {
        property(scene.track, 'height', '');
        property(scene.track, 'margin-bottom', '');
        property(scene.section, '--scene-pan-y', '0px');
      }
    });
    var origin = layoutTop(home) + (home.clientTop || 0);
    total = 0;
    scenes.forEach(function (scene) {
      var sectionTop = layoutTop(scene.section);
      var splitBusiness = !!(scene.fallback && scene.fallback.offsetHeight > vh - headerHeight);
      var bottom = scene.section.offsetHeight;
      scene.records.forEach(function (record) {
        var item = record.item;
        record.enabled = item === scene.business ? !splitBusiness
          : scene.fallback && scene.fallback.contains(item) ? splitBusiness : true;
        record.rendered = !item.closest('[hidden]') && !!(item.offsetHeight || item.offsetWidth);
        var localY = record.rendered && view.getComputedStyle
          ? transformTranslationY(view.getComputedStyle(item).transform) : 0;
        record.top = layoutTop(item) - sectionTop + localY;
        record.bottom = record.top + item.offsetHeight;
        if (record.enabled && record.rendered) bottom = Math.max(bottom, record.bottom);
        record.entryIndex = record.exitIndex = 0;
        record.entryCount = record.exitCount = 1;
      });
      scene.height = Math.max(vh, bottom);
      scene.overflow = Math.max(0, scene.height - vh);
      if (scene.caseAnchor) scene.casePan = Math.max(0, Math.min(scene.overflow,
        layoutTop(scene.caseAnchor) - sectionTop - headerHeight - 16));
      scene.plainTop = sectionTop - origin;
      scene.start = total;
      scene.duration = windowFor(scene, scene.start).duration;
      total += scene.duration;
      scene.parts.forEach(function (part) {
        part.roots = scene.section.getAttribute('data-scene-part') === String(part.index + 1) ? [scene.section]
          : Array.prototype.slice.call(scene.section.querySelectorAll('[data-scene-part="' + (part.index + 1) + '"]'));
        var live = scene.records.filter(function (record) {
          return record.partIndex === part.index && record.enabled && record.rendered;
        });
        part.top = live.length ? Math.min.apply(null, live.map(function (record) { return record.top; })) : 0;
        part.bottom = live.length ? Math.max.apply(null, live.map(function (record) { return record.bottom; })) : 0;
        var entry = live.slice().sort(function (a, b) { return a.layer - b.layer || a.order - b.order; });
        var exit = live.slice().sort(function (a, b) { return b.layer - a.layer || b.order - a.order; });
        entry.forEach(function (record, i) { record.entryIndex = i; record.entryCount = entry.length; });
        exit.forEach(function (record, i) { record.exitIndex = i; record.exitCount = exit.length; });
      });
    });
    var changed = previousMode !== enabled || previousVh !== vh || previousTotal !== total
      || scenes.some(function (scene, i) { return scene.duration !== oldDurations[i]; });
    property(scrollRange, 'height', enabled ? (total + vh) + 'px' : '');
    scenes.forEach(function (scene) {
      scene.records.forEach(function (record) {
        if (record.enabled) {
          attribute(record.item, 'data-motion-item', '');
          attribute(record.item, 'data-motion-variant', record.variant);
          attribute(record.item, 'data-motion-part', String(record.partIndex + 1));
        } else if (record.managed) {
          record.item.removeAttribute('data-motion-item');
          record.item.removeAttribute('data-motion-variant');
          record.item.removeAttribute('data-motion-part');
          record.item.removeAttribute('inert');
          property(record.item, '--scene-enter', '');
          property(record.item, '--scene-exit', '');
        }
        record.item.removeAttribute('data-motion-state');
        record.managed = record.enabled;
      });
    });
    if (ready && changed && point) {
      var maximum = enabled ? total : Math.max(0, scenes.at(-1).plainTop + scenes.at(-1).height - vh);
      instantScroll(Math.max(0, Math.min(maximum, restore(point))));
    } else if (!ready && initialIndex >= 0) {
      instantScroll(readingTop(scenes[initialIndex], 0));
    } else if (!ready && enabled && initialScroll > 0) {
      instantScroll(Math.min(total, initialScroll));
    }
    if (previousMode !== enabled) {
      activeIndex = scrollIndex();
      scenes.forEach(function (scene) {
        var visible = !enabled || (previousMode === false && scene.index === activeIndex);
        scene.clock.settle(scene.parts.map(function () { return visible; }));
      });
    }
    ready = true;
    dirty = false;
    if (changed) notifiedIndex = -1;
  }
  function releaseFocus(scene) {
    var focused = doc.activeElement;
    if (!focused || !scene.stage.contains(focused)) return;
    if (typeof focused.blur === 'function') focused.blur();
    var tabIndex = home.getAttribute('tabindex');
    home.setAttribute('tabindex', '-1');
    home.focus({ preventScroll: true });
    if (tabIndex === null) home.removeAttribute('tabindex');
    else home.setAttribute('tabindex', tabIndex);
  }
  function targetsFor(scene, state, position) {
    var count = scene.parts.length;
    if (position === undefined) position = home.scrollTop - scene.start;
    var enterSpan = firstEnter(scene);
    var exitStart = enterSpan + state.holdSpan;
    var slack = Math.min(24, vh * 0.025) * SCENE_SCROLL_SCALE;
    if (state.phase !== 'leave') scene.reverseEntry = false;
    return scene.parts.map(function (part, index) {
      var partSpan = (count - 1 - index) * vh * SCENE_SCROLL_SCALE / count;
      var entryAt = scene.first ? index * vh * 0.55 * SCENE_SCROLL_SCALE : index * enterSpan / count;
      var exitAt = exitStart + partSpan;
      var visible = position >= entryAt - (part.desired ? slack : 0);
      // Part zero is the last to leave. Keep it readable until the next scene takes over.
      if (!scene.last && index > 0 && position >= exitAt + (part.desired ? slack : 0)) visible = false;
      if (scene.reverseEntry && state.phase === 'leave') {
        visible = state.duration - position >= partSpan;
      }
      part.desired = visible;
      return visible;
    });
  }
  function paint() {
    var scrollTop = enabled ? Math.max(0, Math.min(total, home.scrollTop)) : home.scrollTop;
    var time = now();
    var requestedIndex = scrollIndex();
    if (enabled && requestedIndex < scenes.length - 1
      && windowFor(scenes[requestedIndex], scrollTop).exit > 0.5) requestedIndex += 1;
    var requestedScene = scenes[requestedIndex];
    if (enabled || !resources.observesVisibility) resources.warm(scenes, requestedIndex, scrollTop, vh, enabled);
    else resources.loadVisible();
    var scrollStep = Math.abs(home.scrollTop - previousScroll);
    if (scrollStep > 1) direction = home.scrollTop > previousScroll ? 1 : -1;
    previousScroll = home.scrollTop;
    var running = false;
    if (!enabled) activeIndex = requestedIndex;
    if (enabled) {
      var readingScene = scenes[requestedIndex];
      if (readingScene.tabs) {
        var holdIndex = windowFor(readingScene, scrollTop).holdStageIndex;
        if (readingScene.manualStage !== holdIndex) {
          readingScene.manualStage = null;
          readingScene.tabs.select(holdIndex, { source: 'scroll' });
        }
      }
      var displayed = scenes[activeIndex];
      if (activeIndex !== requestedIndex) {
        // The reader has left the displayed scene: hide it and take the new one in the same
        // frame, because waiting for its exit clock showed an empty stage on a fast jump.
        displayed.clock.settle(displayed.parts.map(function () { return false; }));
        // Reading pace keeps its staged entrance; a fling or a multi-scene jump is a landing.
        var jumped = scrollStep > vh * 0.6 || Math.abs(requestedIndex - activeIndex) > 1;
        activeIndex = requestedIndex;
        displayed = scenes[activeIndex];
        displayed.reverseEntry = direction < 0;
        // Taken inside the previous scene's exit, this one opens where the reader already is and
        // plays its entrance, so a stop there fills in by itself instead of staying empty.
        displayed.clock.settle(displayed.parts.map(function () { return jumped; }));
      }
      var localTop = Math.max(scrollTop, displayed.start);
      displayed.clock.setTarget(targetsFor(displayed, windowFor(displayed, localTop), localTop - displayed.start));
      var snapshot = displayed.clock.tick(time);
      running = snapshot.running;
    }
    scenes.forEach(function (scene) {
      var active = !enabled || scene.index === activeIndex;
      if (!active && !scene.stage.hasAttribute('inert')) releaseFocus(scene);
      attribute(scene.track, 'data-scene-active', active ? 'true' : 'false');
      attribute(scene.stage, 'inert', active ? null : '');
      attribute(scene.stage, 'aria-hidden', active ? null : 'true');
      var state = windowFor(scene, scrollTop);
      var poses = scene.clock.snapshot();
      var exiting = poses.parts.some(function (part) { return part.phase === 'exiting'; });
      if (active && scene.index === requestedIndex && !exiting) scene.pan = state.pan;
      property(scene.section, '--scene-pan-y', enabled ? -scene.pan + 'px' : '0px');
      var presence = Math.max.apply(null, poses.parts.map(function (part) { return part.enter * (1 - part.exit); }));
      property(scene.section, '--scene-enter', enabled ? String(presence) : '1');
      property(scene.section, '--scene-exit', '0');
      var phase = poses.running && poses.activePart >= 0 ? poses.parts[poses.activePart].phase : state.phase;
      if (phase === 'entering') phase = 'enter';
      if (phase === 'exiting') phase = 'leave';
      attribute(scene.track, 'data-scene-phase', enabled ? phase : 'hold');
      attribute(scene.track, 'data-scene-part-active', String(poses.activePart + 1));
      if (scene.tabs) attribute(scene.track, 'data-scene-hold-stage', String(scene.tabs.currentIndex() + 1));
      scene.parts.forEach(function (part, partIndex) {
        var pose = poses.parts[partIndex];
        part.roots.forEach(function (root) {
          attribute(root, 'data-scene-part-state', enabled ? pose.phase : 'visible');
          property(root, '--scene-divider-alpha', enabled ? String(pose.enter * (1 - pose.exit)) : '1');
        });
      });
      scene.records.forEach(function (record) {
        if (!record.managed) return;
        var part = poses.parts[record.partIndex];
        var enter = enabled ? sceneStaggerFor(part.enter, record.entryIndex, record.entryCount) : 1;
        var exit = enabled ? sceneStaggerFor(part.exit, record.exitIndex, record.exitCount) : 0;
        if (enabled && active && scene.section.id === 'pricing' && scene.overflow > 0) {
          var reading = sceneItemProgressFor({
            window: { enter: 1, exit: 0, pan: scene.pan },
            top: record.top, bottom: record.bottom, overflow: scene.overflow,
            viewportHeight: vh, headerHeight: headerHeight
          });
          enter = Math.min(enter, reading.enter);
          exit = Math.max(exit, reading.exit);
        }
        property(record.item, '--scene-enter', String(enter));
        property(record.item, '--scene-exit', String(exit));
        var hidden = enabled && (part.phase === 'hidden' || !record.rendered);
        attribute(record.item, 'inert', hidden ? '' : null);
        attribute(record.item, 'data-motion-state', hidden ? 'hidden' :
          enabled && (part.phase === 'entering' || part.phase === 'exiting') ? 'moving' : 'visible');
      });
    });
    bookmark = capture();
    if (notifiedIndex !== activeIndex) {
      notifiedIndex = activeIndex;
      if (typeof settings.onChange === 'function') settings.onChange(activeIndex);
    }
    attribute(home, 'data-scene-clock-running', enabled && running ? 'true' : 'false');
    if (running) schedule();
  }
  function flush() {
    frame = 0;
    if (doc.hidden) return;
    // CSS can collapse the tracks and emit scroll before the MQL change
    // callback. Reconcile modes before paint/capture can overwrite the last
    // reading bookmark with a scroll position from the other coordinate space.
    if (enabled !== (supportsStage && !media.matches)) dirty = true;
    if (dirty) measure();
    paint();
  }
  function schedule() { if (!frame && !doc.hidden) frame = raf(flush); }
  function refresh() { dirty = true; schedule(); }
  function navigate(index, behavior) {
    if (dirty || enabled !== (supportsStage && !media.matches)) measure();
    var top = readingTop(scenes[clampIndex(index, scenes.length)], 0);
    if (behavior === 'smooth' && enabled && typeof home.scrollTo === 'function') {
      home.scrollTo({ top: top, behavior: 'smooth' });
      schedule();
    } else {
      instantScroll(top);
      paint();
    }
    return true;
  }
  var adapter = {
    enabled: function () { return enabled; },
    sectionTop: function (section) { return readingTop(scenes[sections.indexOf(section)], 0); },
    currentIndex: currentIndex,
    navigate: navigate,
    refresh: refresh,
    getState: function () { return { enabled: enabled, active: sections[currentIndex()].id,
      requested: sections[scrollIndex()].id, direction: direction, scenes: scenes.map(function (scene) {
        var state = windowFor(scene, home.scrollTop);
        return { id: scene.section.id, start: scene.start, duration: scene.duration, overflow: scene.overflow,
          holdStageCount: scene.holdStageCount, holdStageIndex: enabled ? state.holdStageIndex : scene.tabs ? scene.tabs.currentIndex() : 0,
          holdStageSpan: state.holdStageSpan, holdStageLead: state.holdStageLead, holdStagePosition: enabled ? state.holdStagePosition : null,
          holdStart: scene.start + firstEnter(scene), selectedTabIndex: scene.tabs ? scene.tabs.currentIndex() : null,
          stageBridge: scene.bridge ? scene.bridge.snapshot() : null,
          pan: scene.pan, clock: scene.clock.snapshot(), parts: scene.parts.map(function (part) {
            return { top: part.top, bottom: part.bottom, desired: part.desired };
          }) };
      }) }; }
  };
  home.__ouroTheatre = adapter;
  scenes.forEach(function (scene) {
    if (!scene.tabs) return;
    function stageChanged(detail) {
      if (detail.source === 'scroll') { refresh(); return; }
      if (enabled !== (supportsStage && !media.matches)) measure();
      if (!enabled) { refresh(); return; }
      if (scene.caseAnchor) {
        var reading = windowFor(scene, home.scrollTop);
        if (reading.phase === 'hold' && reading.pan === scene.casePan) {
          scene.manualStage = null;
          var caseIndex = detail.index;
          instantScroll(holdTopFor(scene, caseIndex, reading)
            + (caseIndex === 0 ? reading.holdStageLead + sceneStep(vh) * 1.5 : reading.holdStageSpan * 0.5));
        } else {
          scene.manualStage = reading.holdStageIndex;
        }
        paint();
        return;
      }
      bookmark = capture();
      measure();
      var state = windowFor(scene, home.scrollTop);
      var index = clampIndex(detail.index, scene.holdStageCount);
      if (scrollIndex() !== scene.index || state.phase !== 'hold' || state.holdStageIndex !== index) {
        instantScroll(readingTop(scene, 0, index));
      }
      paint();
    }
    if (scene.bridge) scene.bridge.bind(stageChanged);
    else scene.tabGroup.addEventListener('ouronex:tabchange', function (event) {
      if (event.target === scene.tabGroup) stageChanged(event.detail);
    });
  });
  home.addEventListener('scroll', schedule, { passive: true });
  home.addEventListener('focusin', function (event) {
    if (enabled !== (supportsStage && !media.matches)) { refresh(); return; }
    if (!enabled) return;
    var scene = scenes.find(function (entry) { return entry.section.contains(event.target); });
    if (!scene) return;
    if (scene.index !== activeIndex) { releaseFocus(scene); return; }
    var state = windowFor(scene, home.scrollTop);
    var record = scene.records.find(function (entry) { return entry.managed && entry.item.contains(event.target); });
    if (state.phase !== 'hold' || record && (record.bottom - state.pan <= headerHeight || record.top - state.pan >= vh)) {
      var pan = record ? Math.max(0, Math.min(scene.overflow, record.top - headerHeight - 24)) : state.pan;
      instantScroll(readingTop(scene, pan, state.holdStageIndex));
    }
    schedule();
  });
  view.addEventListener('resize', refresh, { passive: true });
  view.addEventListener('pageshow', refresh);
  doc.addEventListener('ouronex:languagechange', refresh);
  doc.addEventListener('load', refresh, true);
  doc.addEventListener('visibilitychange', function () {
    var time = now();
    if (doc.hidden) {
      scenes.forEach(function (scene) { scene.clock.pause(time); });
      if (frame) caf(frame);
      frame = 0;
    } else {
      scenes.forEach(function (scene) { scene.clock.resume(time); });
      refresh();
    }
  });
  if (typeof view.ResizeObserver === 'function') {
    var resizeObserver = new view.ResizeObserver(refresh);
    resizeObserver.observe(home);
    if (header) resizeObserver.observe(header);
    // Never observe a track or stage whose dimensions this owner sets.
    scenes.forEach(function (scene) {
      resizeObserver.observe(scene.section);
      scene.records.forEach(function (record) { resizeObserver.observe(record.item); });
    });
  }
  if (typeof view.MutationObserver === 'function') {
    var mutationObserver = new view.MutationObserver(refresh);
    scenes.forEach(function (scene) {
      if (scene.business) mutationObserver.observe(scene.business, { attributes: true, attributeFilter: ['data-flow-live'] });
    });
    mutationObserver.observe(doc.documentElement, { attributes: true, attributeFilter: ['lang', 'data-flow'] });
  }
  if (doc.fonts) {
    if (doc.fonts.ready && typeof doc.fonts.ready.then === 'function') doc.fonts.ready.then(refresh).catch(function () {});
    if (doc.fonts.addEventListener) doc.fonts.addEventListener('loadingdone', refresh);
  }
  if (media.addEventListener) media.addEventListener('change', refresh);
  else if (media.addListener) media.addListener(refresh);
  measure();
  paint();
  return adapter;
}
