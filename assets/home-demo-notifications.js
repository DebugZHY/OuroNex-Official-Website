(() => {
  'use strict';
  const demo = document.querySelector('iframe.hero-demo__app');
  if (!demo || !window.isSecureContext || !('Notification' in window)) return;

  let registrationPromise;

  async function registerWorker() {
    const registration = await navigator.serviceWorker.register('/assets/demo-notifications/worker.js');
    const worker = registration.installing || registration.waiting;
    if (!registration.active && worker) {
      await new Promise((resolve, reject) => {
        function check() {
          if (worker.state !== 'activated' && worker.state !== 'redundant') return;
          worker.removeEventListener('statechange', check);
          if (worker.state === 'activated') resolve();
          else reject(new Error('Notification worker failed to activate'));
        }
        worker.addEventListener('statechange', check);
        check();
      });
    }
    return registration;
  }

  async function notify(event) {
    if (Notification.permission !== 'granted' || !event.target.matches('iframe[data-global-bot-preview]')) return;
    const { title, body } = event.detail;
    const options = { body, icon: '/assets/sida-bot-demo/shell/sida-mark.png' };
    try {
      if ('serviceWorker' in navigator) {
        const registration = await (registrationPromise ??= registerWorker());
        if (Notification.permission === 'granted') await registration.showNotification(title, options);
      } else {
        new Notification(title, options);
      }
    } catch (error) {
      registrationPromise = undefined;
      console.warn('Could not show the demo notification.', error);
    }
  }

  function connect() {
    demo.contentDocument?.addEventListener('sida-showcase:completion-card', notify);
  }
  demo.addEventListener('load', connect);
  connect();
})();
