// Translate pointer coordinates into CSS positions for the hover light.
export function initPointerLight(buttons, reducedMotion, view, resetOnLeave = false) {
  buttons.forEach(button => {
    let frame = 0;
    let point;
    const paint = () => {
      frame = 0;
      const rect = button.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = Math.max(0, Math.min(100, (point.clientX - rect.left) / rect.width * 100));
      const y = Math.max(0, Math.min(100, (point.clientY - rect.top) / rect.height * 100));
      button.style.setProperty('--mx', `${x.toFixed(2)}%`);
      button.style.setProperty('--my', `${y.toFixed(2)}%`);
    };
    button.addEventListener('pointermove', event => {
      if (reducedMotion.matches || event.pointerType === 'touch') return;
      point = event;
      if (!frame) frame = view.requestAnimationFrame(paint);
    }, { passive: true });
    if (resetOnLeave) {
      button.addEventListener('pointerleave', () => {
        if (frame) view.cancelAnimationFrame(frame);
        frame = 0;
        button.style.setProperty('--mx', '50%');
        button.style.setProperty('--my', '50%');
      });
    }
  });
}
