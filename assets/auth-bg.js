// Pick one shared background for the public account forms.
import { BACKGROUND_SOURCES, loadBackground } from './shared/backgrounds.js';

const host = document.querySelector('[data-auth-background]');
if (host) {
  const source = BACKGROUND_SOURCES[Math.floor(Math.random() * BACKGROUND_SOURCES.length)];
  loadBackground(host, `/${source}`, document, window);
}
