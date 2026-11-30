// Map homepage elements onto scene motion variants and layers.
var MOTION_ITEM_SELECTOR = [
  '.hero-copy > *',
  '.hero-demo',
  '.feature-tab-list > button',
  '.feature-panels',
  '.sida-3d-host',
  '.download-actions > .button',
  '.download-actions > .button-outline',
  '.download-actions > .release-note',
  '.application-panel__header > h2',
  '.application-panel__header > .plan-description',
  '.plan-mini > .plan-details',
  '.application-workflow-stage',
  '.pricing-free',
  '.pricing-controls',
  '.pricing-tier',
  '.pricing-footnotes',
  '.business-intro > h2',
  '.business-flow',
  '.business-flow > .flow > .flow-stage > .flow-card',
  '.business-flow > .flow > .flow-band',
  '.business-flow > .flow > .flow-final',
  '.about-intro > h2',
  '.about-intro > .about-lede',
  '.about-founder > .about-founder__card',
  '.site-footer .footer-brand',
  '.site-footer .footer-nav',
  '.site-footer .footer-socials',
  '.site-footer .footer-copyright',
  '.site-footer .footer-legal'
].join(', ');

/* One classification for both the exported helper and every runtime target.
   Headings and the feature rail take priority; legacy selectors remain for
   callers outside the current homepage markup. */
function motionVariantFor(element) {
  if (!element || typeof element.matches !== 'function') return 'rise';
  if (element.matches('h1, h2')) return 'headline';
  if (element.matches('.hero-copy h1')) return 'headline';
  if (element.matches('.hero-copy .hero-actions')) return 'actions';
  if (element.matches('.hero-copy > *')) return 'copy';
  if (element.matches('.hero-demo')) return 'perspective';
  if (element.matches('.feature-tab-list > button')) return 'rail';
  if (element.matches('.feature-panels')) return 'mask';
  if (element.matches('.pricing-free')) return 'depth';
  if (element.matches('.pricing-controls')) return 'actions';
  if (element.matches('.pricing-tier')) return 'rise';
  if (element.matches('.pricing-footnotes')) return 'fade';
  if (element.matches('.download-actions > .button')) return 'pop';
  if (element.matches('.download-actions > .button-outline')) return 'pop';
  if (element.matches('.download-actions > .release-note')) return 'fade';
  if (element.matches('.plan-strip > .plan-mini')) return 'fade';
  if (element.matches('.delivery > h2')) return 'slide';
  if (element.matches('.process > h2')) return 'slide';
  if (element.matches('.delivery-grid > article')) return 'depth';
  if (element.matches('.process-list > article')) return 'drift';
  if (element.matches('.about-intro > h2')) return 'slide';
  if (element.matches('.home-footer > .footer-brand-block')) return 'fade';
  if (element.matches('.home-footer > .footer-copyright')) return 'fade';
  if (element.matches('.home-footer > .footer-content')) return 'drift';
  if (element.matches('.application-panel__header > h2, .business-intro > h2')) return 'slide';
  if (element.matches('.plan-description, .about-lede')) return 'copy';
  if (element.matches('.plan-details, .footer-copyright, .footer-brand')) return 'fade';
  if (element.matches('.footer-nav, .footer-socials, .footer-legal')) return 'actions';
  if (element.matches('.application-workflow-stage, .business-flow, .about-founder__card, .sida-3d-host')) return 'depth';
  if (element.matches('.flow-card, .flow-band, .flow-final')) return 'drift';
  return 'rise';
}

function motionLayerFor(item) {
  if (item.matches('.release-note')) return 4;
  if (item.matches('h1, h2, .footer-brand')) return 0;
  if (item.matches('.hero-description, .plan-description, .about-lede, .footer-copyright')) return 1;
  if (item.matches('.hero-actions, .feature-tab-list > button, .download-actions > .button, .download-actions > .button-outline, .footer-nav, .footer-socials, .footer-legal')) return 2;
  return 3;
}

export { MOTION_ITEM_SELECTOR, motionVariantFor, motionLayerFor };
