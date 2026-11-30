// Keep the optional slideshow timing and its controls together.
import { clampIndex } from './scene-metrics.js';

var DEMO_INTERVAL_MS = 10000;
var DEMO_SLIDE_SELECTOR = '.hero-demo__slide';
var DEMO_CONTROL_SELECTOR = '.hero-demo__control';

function nextDemoIndex(index, count) {
  var total = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  if (!total) return 0;
  return (clampIndex(index, total) + 1) % total;
}

function initHeroDemo(doc, view) {
  if (!doc || !view) return null;
  var root = doc.querySelector('[data-demo-carousel]');
  if (!root) return null;

  var slides = Array.prototype.slice.call(root.querySelectorAll(DEMO_SLIDE_SELECTOR));
  var controls = Array.prototype.slice.call(root.querySelectorAll(DEMO_CONTROL_SELECTOR));
  if (!slides.length) return null;

  var current = 0;
  for (var index = 0; index < slides.length; index += 1) {
    if (slides[index].classList && slides[index].classList.contains('is-active')) {
      current = index;
      break;
    }
  }

  var toggle = root.querySelector('[data-demo-toggle]');
  var configured = Number(root.getAttribute('data-demo-interval'));
  var interval = Number.isFinite(configured) && configured > 0 ? configured : DEMO_INTERVAL_MS;
  var timer = 0;
  var remaining = interval;
  var startedAt = 0;
  var playing = true;

  function now() {
    return view.Date && view.Date.now ? view.Date.now() : new Date().getTime();
  }

  function stop() {
    if (!timer) return;
    view.clearTimeout(timer);
    timer = 0;
  }

  /* Focus pauses the countdown instead of restarting it: the slice already spent is
     booked so the same slide keeps its remaining time when focus leaves. */
  function pause() {
    if (!timer) return;
    view.clearTimeout(timer);
    timer = 0;
    remaining = Math.max(0, remaining - (now() - startedAt));
  }

  function start() {
    stop();
    if (!playing) return;
    if (doc.hidden === true) return;
    if (!(remaining > 0)) remaining = interval;
    startedAt = now();
    timer = view.setTimeout(function tick() {
      paint(nextDemoIndex(current, slides.length));
      remaining = interval;
      startedAt = now();
      timer = view.setTimeout(tick, interval);
    }, remaining);
  }

  function paint(index) {
    var total = slides.length;
    current = ((Number(index) || 0) % total + total) % total;
    slides.forEach(function (slide, slideIndex) {
      var active = slideIndex === current;
      if (slide.classList) slide.classList.toggle('is-active', active);
      slide.setAttribute('aria-hidden', active ? 'false' : 'true');
    });
    controls.forEach(function (control, controlIndex) {
      var active = controlIndex === current;
      if (control.classList) control.classList.toggle('is-active', active);
      control.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    root.setAttribute('data-demo-index', String(current));
  }

  controls.forEach(function (control, controlIndex) {
    control.addEventListener('click', function (event) {
      if (event && typeof event.preventDefault === 'function') event.preventDefault();
      paint(controlIndex);
      remaining = interval;
      start();
    });
  });

  /* The fill is a CSS animation, so lifting the pause attribute resumes it where it
     stopped. A resume therefore restarts both clocks: the bar from zero and the timer
     from a full interval. Trusting the frozen pair instead left a filled bar waiting
     out a fresh countdown before the next slide appeared. */
  function restartFill() {
    var active = root.querySelector('.hero-demo__control.is-active');
    if (!active || !active.classList) return;
    // Both the class and the pressed state arm the fill, so both have to drop before
    // the flush, or the running animation simply resumes instead of starting over.
    active.classList.remove('is-active');
    active.setAttribute('aria-pressed', 'false');
    void active.offsetWidth;
    active.classList.add('is-active');
    active.setAttribute('aria-pressed', 'true');
  }

  /* The play/pause pill owns the countdown; the picture itself stays inert so a click
     on the artwork neither parks the slideshow nor paints a frame around it. */
  function setPlaying(next) {
    playing = !!next;
    root.setAttribute('data-demo-playing', playing ? 'true' : 'false');
    if (toggle) {
      // Both labels live in the markup, translated by the shared dictionary.
      toggle.setAttribute('aria-labelledby', playing ? 'demo-pause-label' : 'demo-play-label');
    }
    if (playing) {
      remaining = interval;
      restartFill();
      start();
    } else {
      pause();
    }
  }

  if (toggle) {
    toggle.addEventListener('click', function (event) {
      if (event && typeof event.preventDefault === 'function') event.preventDefault();
      setPlaying(!playing);
    });
  }

  doc.addEventListener('visibilitychange', function () {
    if (doc.hidden === true) {
      stop();
      return;
    }
    if (!playing) return;
    // The fill kept animating while the tab was hidden, so both clocks start over.
    remaining = interval;
    restartFill();
    start();
  });

  root.setAttribute('data-demo-playing', 'true');
  paint(current);
  start();
  return {
    show: function (index) {
      paint(index);
      remaining = interval;
      start();
    },
    stop: stop,
    start: start,
    pause: pause,
    play: function () { setPlaying(true); },
    playing: function () { return playing; },
    current: function () { return current; }
  };
}

export { DEMO_INTERVAL_MS, initHeroDemo, nextDemoIndex };
