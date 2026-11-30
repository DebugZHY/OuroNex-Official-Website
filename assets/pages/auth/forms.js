document.querySelectorAll('.password-toggle').forEach(button => {
  const input = document.getElementById(button.getAttribute('aria-controls'));
  button.hidden = false;
  button.addEventListener('click', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    button.setAttribute('aria-pressed', String(show));
  });
});

const loginForm = document.querySelector('[data-account-login]');
if (loginForm) {
  const agreement = loginForm.elements.accept_terms;
  const submit = loginForm.querySelector('button[type="submit"]');
  const syncAgreement = () => { submit.disabled = !agreement.checked; };
  syncAgreement();
  agreement.addEventListener('change', syncAgreement);
  window.addEventListener('pageshow', syncAgreement);
}

document.querySelectorAll('.auth-error-dismiss').forEach(button => {
  button.hidden = false;
  button.addEventListener('click', () => {
    const error = button.closest('.auth-error');
    const card = error.closest('.card');
    const field = error.querySelector('.password-errors') ? '#new-password' : 'input:not([type="hidden"])';
    error.remove();
    card.querySelector(field)?.focus();
  });
});

const authCards = document.querySelectorAll('.auth-main .card');
if (authCards.length) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  import('../../shared/pointer-light.js').then(({ initPointerLight }) => {
    initPointerLight(authCards, reducedMotion, window);
  });
}

const passwordForm = document.querySelector('[data-password-check]');
if (passwordForm) {
  const sendButton = passwordForm.querySelector('button[data-code-expires-at]');
  if (sendButton) {
    const { codeEmail, codeExpiresAt, codeServerTime } = sendButton.dataset;
    const deadline = Date.now() + Number(codeExpiresAt) - Number(codeServerTime);
    const sendLabel = sendButton.querySelector('[data-i18n="shared.send-code"]');
    const resendLabel = sendButton.querySelector('[data-i18n="account-register.resend-code"]');
    const countdown = sendButton.querySelector('[data-code-countdown]');
    const emailInput = passwordForm.elements.email;
    let timer;

    function updateCountdown() {
      clearTimeout(timer);
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      const sameEmail = emailInput.value.trim().toLowerCase() === codeEmail;
      const counting = sameEmail && remaining > 0;
      sendButton.disabled = counting;
      sendLabel.hidden = sameEmail;
      resendLabel.hidden = !sameEmail || counting;
      countdown.hidden = !counting;
      if (counting) {
        countdown.textContent = `${remaining}s`;
        timer = setTimeout(updateCountdown, 250);
      }
    }

    emailInput.addEventListener('input', updateCountdown);
    window.addEventListener('pageshow', updateCountdown);
    updateCountdown();
  }

  passwordForm.addEventListener('submit', event => {
    if (event.submitter?.value === 'send' && !passwordForm.elements.email.reportValidity()) {
      event.preventDefault();
    }
  });
  passwordForm.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.isComposing || !event.target.matches('input')) return;
    event.preventDefault();
    passwordForm.requestSubmit();
  });
  passwordForm.addEventListener('formdata', ({ formData }) => {
    if (formData.get('action') === 'send') {
      for (const field of ['code', 'password', 'password2', 'confirmation']) formData.delete(field);
    }
  });

  const { password, username, email, code, csrfmiddlewaretoken } = passwordForm.elements;
  const confirmation = passwordForm.elements.confirmation || passwordForm.elements.password2;
  const submit = passwordForm.querySelector('button[type="submit"]:not([value="send"])');
  const policyFields = [password, username, email, passwordForm.hasAttribute('data-password-reset') ? code : null].filter(Boolean);
  let check;
  let confirmationTouched = false;

  function feedbackFor(field) {
    const feedback = document.createElement('ul');
    feedback.id = `${field.id}-feedback`;
    feedback.className = 'password-check-feedback';
    feedback.setAttribute('aria-live', 'polite');
    const descriptions = [field.getAttribute('aria-describedby'), feedback.id];
    field.setAttribute('aria-describedby', descriptions.filter(Boolean).join(' '));
    field.closest('.password-field').after(feedback);
    return feedback;
  }
  const passwordFeedback = feedbackFor(password);
  const confirmationFeedback = feedbackFor(confirmation);

  function showErrors(feedback, errors) {
    feedback.replaceChildren(...errors.map(message => {
      const item = document.createElement('li');
      item.setAttribute('data-i18n-dynamic', '');
      item.textContent = message;
      return item;
    }));
  }

  function checkData() {
    const data = new URLSearchParams({ action: 'check-password', csrfmiddlewaretoken: csrfmiddlewaretoken.value });
    for (const field of policyFields) data.set(field.name, field.value);
    return data;
  }

  function syncSubmit() {
    const matches = Boolean(password.value) && password.value === confirmation.value;
    submit.disabled = !matches || !check?.approved || check.key !== checkData().toString();
    return matches;
  }

  async function validatePassword() {
    if (!password.value) return;
    const data = checkData();
    const key = data.toString();
    if (check?.key === key) return;
    const pending = { key, approved: false };
    check = pending;
    syncSubmit();
    try {
      const response = await fetch(passwordForm.getAttribute('action') || window.location.pathname, { method: 'POST', body: data, cache: 'no-store' });
      if (!response.ok) throw new Error('Password check failed');
      const result = await response.json();
      if (check !== pending || key !== checkData().toString()) return;
      pending.approved = result.approved;
      showErrors(passwordFeedback, result.errors);
    } catch {
      if (check !== pending) return;
      check = undefined;
      showErrors(passwordFeedback, ['Could not check the password. Try again.']);
    }
    syncSubmit();
  }

  passwordForm.addEventListener('input', event => {
    if (policyFields.includes(event.target)) {
      check = undefined;
      if (passwordFeedback.childElementCount) showErrors(passwordFeedback, []);
    }
    if (event.target === confirmation && confirmationFeedback.childElementCount) showErrors(confirmationFeedback, []);
    syncSubmit();
  });

  passwordForm.addEventListener('focusout', event => {
    if (event.target === confirmation) confirmationTouched = true;
    if (confirmationTouched && (event.target === password || event.target === confirmation)) {
      const mismatch = confirmation.value && !syncSubmit();
      showErrors(confirmationFeedback, mismatch ? ['Passwords do not match.'] : []);
    }
    if (event.relatedTarget?.matches('button[value="send"]')) return;
    if (policyFields.includes(event.target) || event.target === confirmation) validatePassword();
  });

  passwordForm.addEventListener('submit', event => {
    syncSubmit();
    if (event.submitter?.value !== 'send' && submit.disabled) event.preventDefault();
  });
  syncSubmit();
}
