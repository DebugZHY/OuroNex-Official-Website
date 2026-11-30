// Handle native availability prompts for homepage controls.
var AVAILABLE_SOON_SELECTOR = '[data-download], [data-available-soon]';
var COMING_SOON_SELECTOR = '[data-coming-soon]';

/* Native, never translated: the alert text is intentionally a literal. */
function showAvailableSoon(view) {
  if (!view || typeof view.alert !== 'function') return false;
  view.alert('Available soon');
  return true;
}

function availableSoonTrigger(event) {
  if (!event || !event.target) return null;
  var target = event.target;
  if (typeof target.closest !== 'function') return null;
  return target.closest(AVAILABLE_SOON_SELECTOR) || null;
}

/* Shared by every [data-download] and [data-available-soon] control; modified
   clicks on a real link are left to the browser so navigation is not stolen. */
function handleAvailableSoon(event, view) {
  var trigger = availableSoonTrigger(event);
  if (!trigger) return false;
  if (trigger.tagName === 'A') {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
    if (event.button !== undefined && event.button !== 0) return false;
  }
  if (typeof event.preventDefault === 'function') event.preventDefault();
  showAvailableSoon(view);
  return true;
}

/* Social placeholders use the browser's native alert with their own message. */
function showComingSoon(view) {
  if (!view || typeof view.alert !== 'function') return false;
  view.alert('Coming soon');
  return true;
}

function handleComingSoon(event, view) {
  if (!event || !event.target || typeof event.target.closest !== 'function') return false;
  var trigger = event.target.closest(COMING_SOON_SELECTOR);
  if (!trigger) return false;
  if (trigger.tagName === 'A') {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return false;
    if (event.button !== undefined && event.button !== 0) return false;
  }
  if (typeof event.preventDefault === 'function') event.preventDefault();
  showComingSoon(view);
  return true;
}

export { AVAILABLE_SOON_SELECTOR, COMING_SOON_SELECTOR, handleAvailableSoon, handleComingSoon, showAvailableSoon, showComingSoon };
