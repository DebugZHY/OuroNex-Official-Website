// Mount the larger business diagram when its fallback approaches the viewport.
export function initBusinessFlow(doc, view) {
  const host = doc.querySelector('[data-flow-root]');
  const canvas = host?.querySelector('[data-flow-canvas]');
  if (!canvas) return;

  const root = doc.documentElement;
  const track = host.closest('.home-scene-track');
  const fitCanvas = () => {
    if (canvas.offsetWidth) host.style.setProperty('--flow-scale', Math.min(1, host.clientWidth / canvas.offsetWidth));
  };
  root.setAttribute('data-flow', 'loading');
  fitCanvas();
  if (view.ResizeObserver) new view.ResizeObserver(fitCanvas).observe(host);
  else view.addEventListener('resize', fitCanvas);

  const refreshTimeout = () => {
    view.clearTimeout(view.__ouroFlowTimer);
    view.__ouroFlowTimer = view.setTimeout(() => {
      if (!host.dataset.flowLive) root.removeAttribute('data-flow');
    }, 45000);
  };

  function load() {
    if (view.OuroNexBusinessFlow) return;
    root.setAttribute('data-flow', 'loading');
    refreshTimeout();
    const script = doc.createElement('script');
    script.src = 'assets/business-flow.js';
    script.fetchPriority = 'high';
    script.onerror = () => {
      view.clearTimeout(view.__ouroFlowTimer);
      if (!host.dataset.flowLive) root.removeAttribute('data-flow');
    };
    script.onload = () => view.clearTimeout(view.__ouroFlowTimer);
    doc.head.appendChild(script);
  }

  if (!('IntersectionObserver' in view)) {
    load();
    return;
  }
  let nearViewport = false;
  function loadWhenNear() {
    // Sticky stages share one viewport even while their sections are hidden.
    const enhanced = track && doc.body.dataset.homeTheatre === 'on';
    if (enhanced ? track.dataset.sceneActive !== 'true' : !nearViewport) return;
    observer.disconnect();
    sceneState?.disconnect();
    load();
  }
  const observer = new view.IntersectionObserver(entries => {
    nearViewport = entries.some(entry => entry.isIntersecting);
    loadWhenNear();
  }, { rootMargin: '150% 0px' });
  const sceneState = track && new view.MutationObserver(loadWhenNear);
  if (sceneState) sceneState.observe(track, { attributes: true, attributeFilter: ['data-scene-active'] });
  observer.observe(host);
}
