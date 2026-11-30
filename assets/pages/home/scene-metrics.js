// Compute scene scroll ranges, active indexes and animation progress.
function clampIndex(index, count) {
  var total = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  if (!total) return 0;
  var value = Number.isFinite(index) ? Math.floor(index) : 0;
  return Math.min(total - 1, Math.max(0, value));
}

function motionDelayFor(index, step, cap) {
  var position = Number.isFinite(index) ? Math.max(0, Math.floor(index)) : 0;
  var increment = Number.isFinite(step) ? Math.max(0, step) : 0;
  var ceiling = Number.isFinite(cap) ? Math.max(0, cap) : 0;
  return Math.min(ceiling, position * increment);
}

/* Stable content coordinates, with a wider retention zone than entry zone.
   Direction describes the phase only; reversing never hides readable content. */
function motionWindowFor(metrics) {
  var m = metrics || {};
  var height = Math.max(1, Number(m.viewportHeight) || 1);
  var viewportTop = Number(m.viewportTop) || 0;
  var viewportBottom = viewportTop + height;
  var top = Number(m.top) || 0;
  var bottom = Math.max(top, Number(m.bottom) || top);
  var lead = Math.min(160, Math.max(48, height * 0.18));
  var retention = Math.min(360, Math.max(120, height * 0.4));
  var visible = bottom >= viewportTop && top <= viewportBottom;
  var near = bottom >= viewportTop - lead && top <= viewportBottom + lead;
  var retained = bottom >= viewportTop - retention && top <= viewportBottom + retention;
  var state = m.keepVisible || near || (m.previous === 'in' && retained) ? 'in' : 'out';
  var approaching = Number(m.direction) < 0 ? bottom < viewportTop : top > viewportBottom;
  return {
    state: state,
    phase: visible || m.keepVisible ? 'hold' : state === 'in' && approaching ? 'enter' : 'leave'
  };
}

/* Computed transform excludes the theatre's independent translate/scale.
   Preserve the 3D mark's original translateY(-50%) in its stable bounds. */
function transformTranslationY(transform) {
  var match = /^matrix(3d)?\(([^)]+)\)$/.exec(transform || '');
  if (!match) return 0;
  var values = match[2].split(',').map(Number);
  if (values.length !== (match[1] ? 16 : 6) || !values.every(Number.isFinite)) return 0;
  return values[match[1] ? 13 : 5];
}

function sceneUnit(value) {
  return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
}

function sceneEase(value) {
  var t = sceneUnit(value);
  return t * t * (3 - 2 * t);
}

var SCENE_STEP = 0.5;
var SCENE_SCROLL_SCALE = 0.5;
function sceneStep(viewport) {
  return Math.max(1, viewport || 1) * SCENE_STEP * SCENE_SCROLL_SCALE;
}

function sceneHoldStageStart(index, span, lead) {
  return index * span + (index > 0 ? lead : 0);
}

/* Distances are CSS pixels. The first scene has no stationary top hold: the
   taller hero pans from the first scrolled pixel, like an ordinary page, and
   its hold is shortened by that skipped screen so no extra tail is added.
   Entry, hold and exit use the same scroll scale. Pan is returned in
   content pixels so the full section remains reachable. */
function sceneWindowFor(metrics) {
  var m = metrics || {};
  var vh = Number.isFinite(m.viewportHeight) ? Math.max(1, m.viewportHeight) : 1;
  var step = sceneStep(vh);
  var overflow = Number.isFinite(m.overflow) ? Math.max(0, m.overflow) : 0;
  var start = Number.isFinite(m.start) ? m.start : 0;
  var position = (Number.isFinite(m.scrollTop) ? m.scrollTop : 0) - start;
  var enterSpan = m.first ? 0 : 1.25 * step;
  var holdStageCount = Number.isFinite(m.holdStageCount) ? Math.max(1, Math.floor(m.holdStageCount)) : 1;
  var overflowSpan = overflow * SCENE_SCROLL_SCALE;
  // Cases share a reading position at their controls, then panning resumes after the last case.
  var shared = Number.isFinite(m.casePan);
  var holdStageLead = shared ? Math.max(0, Math.min(overflow, m.casePan)) * SCENE_SCROLL_SCALE : 0;
  var holdStageTail = shared ? overflowSpan - holdStageLead : 0;
  var holdStageSpan = (m.first ? 1 : 2) * step + (shared ? 0 : overflowSpan);
  var holdPosition = position - enterSpan;
  var caseEnd = holdStageCount * holdStageSpan + holdStageLead;
  var holdSpan = caseEnd + holdStageTail;
  var holdStageIndex = clampIndex(Math.floor(Math.max(0, holdPosition - holdStageLead) / holdStageSpan), holdStageCount);
  var holdStagePosition = Math.max(0, Math.min(holdStageSpan + (holdStageIndex === 0 ? holdStageLead : 0)
    + (holdStageIndex === holdStageCount - 1 ? holdStageTail : 0),
    holdPosition - sceneHoldStageStart(holdStageIndex, holdStageSpan, holdStageLead)));
  var panPosition = shared
    ? Math.min(holdStageLead, Math.max(0, holdPosition - step)) + Math.max(0, holdPosition - caseEnd)
    : holdStagePosition - (m.first ? 0 : step);
  var exitSpan = m.last ? 0 : step;
  var duration = enterSpan + holdSpan + exitSpan;
  var phase = position < 0 ? 'before' : position < enterSpan ? 'enter'
    : position < enterSpan + holdSpan || m.last ? 'hold'
      : position < duration ? 'leave' : 'after';
  return {
    phase: phase,
    enter: position < 0 ? 0 : m.first ? 1 : sceneUnit((position / enterSpan - 0.12) / 0.88),
    exit: m.last ? 0 : sceneUnit((position - enterSpan - holdSpan) / exitSpan),
    pan: Math.max(0, Math.min(overflow, panPosition / SCENE_SCROLL_SCALE)),
    duration: duration,
    holdStageCount: holdStageCount,
    holdStageIndex: holdStageIndex,
    holdStageSpan: holdStageSpan,
    holdStageLead: holdStageLead,
    holdSpan: holdSpan,
    holdStagePosition: holdStagePosition
  };
}

/* Each ordered wave finishes within its allotted span, even with many items. */
function sceneStaggerFor(progress, index, count) {
  var spread = count > 1 ? 0.3 : 0;
  var offset = count > 1 ? clampIndex(index, count) / (count - 1) * spread : 0;
  return sceneEase((progress - offset) / (1 - spread));
}

/* An item below the initial viewport waits for the pan to bring it onstage.
   Upper items of long scenes exit while still above the header edge, not long
   after disappearing. The final scene has no exit at all. */
function sceneItemProgressFor(metrics) {
  var m = metrics || {};
  var windowState = m.window || { enter: 1, exit: 0, pan: 0 };
  var vh = Math.max(1, Number(m.viewportHeight) || 1);
  var overflow = Math.max(0, Number(m.overflow) || 0);
  var top = Number(m.top) || 0;
  var bottom = Math.max(top + 1, Number(m.bottom) || top + 1);
  var enter = sceneStaggerFor(windowState.enter, m.entryIndex || 0, m.entryCount || 1);
  if (top >= vh && overflow > 0) {
    var revealStart = Math.min(overflow, Math.max(0, top - vh));
    var revealEnd = Math.min(overflow, revealStart + Math.min(vh * 0.3, bottom - top));
    enter = revealEnd > revealStart ? sceneEase((windowState.pan - revealStart) / (revealEnd - revealStart))
      : windowState.pan >= revealEnd ? 1 : 0;
  }
  var exit = m.last ? 0 : sceneStaggerFor(windowState.exit, m.exitIndex || 0, m.exitCount || 1);
  if (!m.last && bottom <= overflow + (m.headerHeight || 0)) {
    var leaveEnd = Math.max(1, bottom - (m.headerHeight || 0));
    var leaveStart = Math.max(0, leaveEnd - Math.min(vh * 0.24, bottom - top));
    exit = Math.max(exit, sceneEase((windowState.pan - leaveStart) / (leaveEnd - leaveStart)));
  }
  return { enter: enter, exit: exit };
}

/* Half-open track intervals share their boundary; there is never a spacer
   viewport between scenes. The last scene also owns the maximum scroll. */
function sceneIndexFor(scrollTop, starts) {
  var index = 0;
  for (var i = 1; i < starts.length; i += 1) {
    if (scrollTop < starts[i]) break;
    index = i;
  }
  return index;
}

function sectionIndexFor(scrollTop, tops) {
  var value = Number(scrollTop) || 0;
  var list = Array.isArray(tops) ? tops : [];
  if (!list.length) return 0;
  var best = 0;
  var bestDistance = Infinity;
  for (var index = 0; index < list.length; index += 1) {
    var distance = Math.abs(value - (Number(list[index]) || 0));
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  }
  return best;
}

/* A section taller than the viewport (About, with three biographies) owns its
   own native scroll range. The predicate reports when the viewport still sits
   inside that range, so callers can leave the gesture to the browser. Pure
   numeric inputs keep the boundary behaviour deterministic for the Node
   harnesses. */
function shouldUseNativeScroll(metrics) {
  var m = metrics || {};
  var deltaY = Number(m.deltaY) || 0;
  var deltaX = Number(m.deltaX) || 0;
  if (!deltaY) return false;
  if (Math.abs(deltaY) <= Math.abs(deltaX)) return false;

  var viewport = Number(m.viewportHeight) || 0;
  var height = Number(m.sectionHeight) || 0;
  var top = Number(m.sectionTop) || 0;
  var scrollTop = Number(m.scrollTop) || 0;
  var room = height - viewport;
  if (!(room > 1)) return false;

  var bottom = top + room;
  var maxScroll = Number(m.maxScroll);
  if (Number.isFinite(maxScroll) && maxScroll < bottom) bottom = maxScroll;

  if (deltaY > 0) return scrollTop < bottom - 1;
  return scrollTop > top + 1;
}

export { SCENE_SCROLL_SCALE, clampIndex, motionDelayFor, motionWindowFor, transformTranslationY, sceneUnit, sceneStep, sceneHoldStageStart, sceneWindowFor, sceneStaggerFor, sceneItemProgressFor, sceneIndexFor, sectionIndexFor, shouldUseNativeScroll };
