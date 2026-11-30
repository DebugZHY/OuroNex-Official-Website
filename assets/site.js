// Start shared website behavior on pages that use the public header.
import { initHeader } from './shared/header.js';
import { initReveal } from './shared/reveal.js';
import { loadSignedInUser } from './shared/session-link.js';
import { handleComingSoon } from './pages/home/availability.js';

initHeader();
if (document.body.classList.contains('legal-page')) {
  document.querySelector('.footer-socials')?.addEventListener('click', event => handleComingSoon(event, window));
}

/* Footer legal links open in a new tab; the current document stays put. */
document.querySelectorAll('.site-footer .footer-legal a').forEach(link => {
  link.target = '_blank';
  link.rel = 'noopener';
});

initReveal();
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', loadSignedInUser, { once: true });
else loadSignedInUser();
