(function () {
  var PASSCODE = 'SIDA2026';
  var gate = document.getElementById('site-gate');
  if (!gate) return;

  var form = gate.querySelector('.gate-form');
  var input = gate.querySelector('#gate-code');
  var lockedSiblings = [];

  Array.prototype.forEach.call(document.body.children, function (node) {
    if (node === gate) return;
    lockedSiblings.push({
      node: node,
      inert: node.hasAttribute('inert'),
      ariaHidden: node.getAttribute('aria-hidden')
    });
    node.setAttribute('inert', '');
    node.setAttribute('aria-hidden', 'true');
  });

  function openSite() {
    document.documentElement.classList.remove('gate-locked');
    document.body.classList.remove('gate-locked');
    lockedSiblings.forEach(function (item) {
      if (!item.inert) item.node.removeAttribute('inert');
      if (item.ariaHidden === null) item.node.removeAttribute('aria-hidden');
      else item.node.setAttribute('aria-hidden', item.ariaHidden);
    });
    gate.remove();
    var main = document.getElementById('main');
    if (main) {
      main.tabIndex = -1;
      main.focus({ preventScroll: true });
    }
  }

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    if (input.value === PASSCODE) {
      openSite();
      return;
    }
    input.setAttribute('aria-invalid', 'true');
    input.focus();
  });
  input.addEventListener('input', function () {
    input.removeAttribute('aria-invalid');
  });
})();
