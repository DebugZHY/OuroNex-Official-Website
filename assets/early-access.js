/* Validate the application and confirm receipt after the server saves it. */
(function () {
  'use strict';

  var form = document.querySelector('[data-access-form]');
  if (!form) return;

  var done = document.querySelector('[data-access-done]');
  var doneCopy = document.querySelector('[data-access-done-copy]');
  var again = document.querySelector('[data-access-again]');
  var button = form.querySelector('.access-button');
  var label = form.querySelector('[data-access-label]');
  var status = form.querySelector('[data-access-status]');
  var dialCode = form.querySelector('#access-dial-code');
  var phone = form.elements.phone;
  var dialOptions = Array.from(dialCode.options);
  var formFields = form.querySelectorAll('input[name], select[name], textarea[name]');
  var idleLabel = label ? label.textContent : 'Request early access';
  var idleKey = label && label.dataset.i18n ? label.dataset.i18n : 'early-access.form.submit';
  var pending = false;
  var confirmation = null;
  var statusState = { key: '', fallback: '', isError: false };

  var FALLBACKS = {
    'early-access.validation.name-required': 'Tell us your name.',
    'early-access.validation.email-required': 'Enter your email address.',
    'early-access.validation.email-invalid': 'That email address looks incomplete.',
    'early-access.validation.phone-invalid': 'Use digits, spaces, brackets or a leading +.',
    'early-access.validation.check-fields': 'Please check the highlighted fields.',
    'early-access.form.sending': 'Sending…',
    'early-access.validation.invalid-field': 'Please check this field.',
    'early-access.validation.save-failed': 'We couldn’t confirm your request. Please try again.',
    'early-access.success.confirmation': 'Thank you, {name}. Your SIDA early access request has been recorded.'
  };

  function t(key, fallback) {
    var api = window.OuroNexLanguage;
    var value = api && typeof api.t === 'function' ? api.t(key) : '';
    return value || fallback;
  }

  // Stack the translations in one grid cell so the longest wrapping sets its height.
  function reserveTranslations(element, getText) {
    element.classList.add('access-sized');
    ['en', 'zh-CN', 'zh-TW'].forEach(function (lang) {
      var text = getText(lang);
      if (!text) return;
      var sample = document.createElement('span');
      sample.lang = lang;
      sample.setAttribute('aria-hidden', 'true');
      sample.textContent = text;
      element.appendChild(sample);
    });
  }

  function localized(key, lang) {
    var entry = (window.OuroNexI18n || {})[key];
    return entry && (entry[lang] || entry.en);
  }

  function renderMessage(element, key, fallback, name) {
    element.replaceChildren();
    if (!key) return;
    function format(text) { return name ? text.replace('{name}', function () { return name; }) : text; }
    var visible = document.createElement('span');
    visible.textContent = format(t(key, fallback));
    element.appendChild(visible);
    reserveTranslations(element, function (lang) { return format(localized(key, lang) || fallback); });
  }

  document.querySelectorAll('.access-panel .access-sized').forEach(function (element) {
    var keys = Array.from(element.querySelectorAll('[data-i18n]'), function (el) { return el.dataset.i18n; });
    reserveTranslations(element, function (lang) {
      return keys.map(function (key) { return localized(key, lang); }).join('');
    });
  });

  var RULES = {
    name: {
      required: 'early-access.validation.name-required'
    },
    email: {
      required: 'early-access.validation.email-required',
      check: function (value, input) { return !input.validity.typeMismatch; },
      message: 'early-access.validation.email-invalid'
    },
    phone: {
      required: null,
      check: function (value) {
        if (!value) return true;
        var digits = value.replace(/\D/g, '');
        return /^[()\d\s.-]+$/.test(value) && digits.length >= 6 && digits.length <= 20;
      },
      message: 'early-access.validation.phone-invalid'
    }
  };

  function fieldOf(input) {
    return input.closest('.field');
  }

  function messageKey(input) {
    var rule = RULES[input.name];
    if (!rule) return '';
    var value = input.value.trim();
    if (!value) return rule.required || '';
    return !rule.check || rule.check(value, input) ? '' : rule.message;
  }

  function showError(input, key) {
    var field = fieldOf(input);
    var slot = document.getElementById(input.id + '-error');
    var text = key ? t(key, FALLBACKS[key] || '') : '';
    input.dataset.errorKey = key || '';
    if (field) field.classList.toggle('has-error', Boolean(text));
    if (slot) {
      renderMessage(slot, key, FALLBACKS[key] || '');
      slot.hidden = !text;
    }
    input.setAttribute('aria-invalid', text ? 'true' : 'false');
  }

  function validate(input) {
    var key = messageKey(input);
    showError(input, key);
    return !key;
  }

  function renderStatus() {
    if (!status) return;
    renderMessage(status, statusState.key, statusState.fallback);
    status.classList.toggle('is-error', Boolean(statusState.isError));
  }

  function setStatus(key, fallback, isError) {
    statusState = { key: key || '', fallback: fallback || '', isError: Boolean(isError) };
    renderStatus();
  }

  function clearResolvedStatus() {
    if (statusState.isError && !form.querySelector('.field.has-error')) setStatus('', '', false);
  }

  function renderButton() {
    if (!label) return;
    var key = pending ? 'early-access.form.sending' : idleKey;
    var fallback = pending ? FALLBACKS['early-access.form.sending'] : idleLabel;
    label.textContent = t(key, fallback);
  }

  function renderConfirmation() {
    if (!doneCopy || !confirmation) return;
    renderMessage(doneCopy, 'early-access.success.confirmation', FALLBACKS['early-access.success.confirmation'], confirmation.name);
  }

  function refreshTranslations() {
    localizeDialCodes();
    formFields.forEach(function (input) {
      if (input.dataset.errorKey) showError(input, input.dataset.errorKey);
    });
    renderStatus();
    renderButton();
    renderConfirmation();
  }

  var dialRegionNames = {
    'zh-Hans': { HK: '中国香港特别行政区', MO: '中国澳门特别行政区' },
    'zh-Hant': { HK: '中國香港特別行政區', MO: '中國澳門特別行政區' }
  };

  function localizeDialCodes() {
    if (!window.Intl || !Intl.DisplayNames) return;
    var language = document.documentElement.lang;
    var regions = new Intl.DisplayNames(language, {type: 'region', style: 'short'});
    var fullNames = dialRegionNames[language];
    dialOptions.forEach(function (option) {
      var region = option.dataset.region;
      var label = option.value + ' ' + (fullNames?.[region] || regions.of(region));
      if (option.textContent !== label) option.textContent = label;
    });
  }

  // Split a complete international number supplied by paste or browser autofill.
  function splitInternationalPhone() {
    var value = phone.value.trim();
    if (!value.startsWith('+')) return;
    var option = dialOptions.find(function (item) { return value.startsWith(item.value); });
    if (!option) return;
    var local = value.slice(option.value.length).trim();
    if (!local) return;
    if (dialCode.value !== option.value) option.selected = true;
    phone.value = local;
  }
  localizeDialCodes();
  phone.addEventListener('change', splitInternationalPhone);

  formFields.forEach(function (input) {
    input.addEventListener('blur', function () {
      if (input.value.trim()) {
        validate(input);
        clearResolvedStatus();
      }
    });
    input.addEventListener('input', function () {
      if (fieldOf(input).classList.contains('has-error')) {
        validate(input);
        clearResolvedStatus();
      }
    });
  });

  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    if (pending) return;
    splitInternationalPhone();
    var invalid = null;
    formFields.forEach(function (input) {
      if (!RULES[input.name]) return;
      var ok = validate(input);
      if (!ok && !invalid) invalid = input;
    });

    if (invalid) {
      setStatus('early-access.validation.check-fields', FALLBACKS['early-access.validation.check-fields'], true);
      invalid.focus();
      return;
    }

    setStatus('', '', false);
    pending = true;
    if (button) button.disabled = true;
    renderButton();

    var fields = new URLSearchParams(new FormData(form));
    fields.set('phone', phone.value.trim() ? dialCode.value + ' ' + phone.value.trim() : '');
    try {
      var csrf = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
      var response = await fetch(form.action, {
        method: 'POST', credentials: 'same-origin',
        headers: { 'X-CSRFToken': csrf ? decodeURIComponent(csrf[1]) : '', 'Accept': 'application/json' },
        body: fields
      });
      var result = await response.json();
      if (response.status === 400 && result.errors) {
        var firstError = null;
        formFields.forEach(function (input) {
          if (!Object.prototype.hasOwnProperty.call(result.errors, input.name)) return;
          var key = messageKey(input) || (input.name === 'email' ? RULES.email.message : 'early-access.validation.invalid-field');
          showError(input, key);
          if (!firstError) firstError = input;
        });
        setStatus('early-access.validation.check-fields', FALLBACKS['early-access.validation.check-fields'], true);
        if (firstError) firstError.focus();
        return;
      }
      if (!response.ok || result.ok !== true) throw new Error('Request not confirmed');
      confirmation = { name: fields.get('name').trim() };
      renderConfirmation();
      form.hidden = true;

      if (done) {
        done.hidden = false;
        var heading = done.querySelector('h2');
        if (heading) {
          heading.setAttribute('tabindex', '-1');
          heading.focus();
        }
      }
    } catch {
      setStatus('early-access.validation.save-failed', FALLBACKS['early-access.validation.save-failed'], true);
    } finally {
      pending = false;
      if (button) button.disabled = false;
      renderButton();
    }
  });

  document.addEventListener('ouronex:languagechange', refreshTranslations);

  if (again) {
    again.addEventListener('click', function () {
      pending = false;
      confirmation = null;
      form.reset();
      formFields.forEach(function (input) {
        showError(input, '');
      });
      setStatus('', '', false);
      renderButton();
      if (done) done.hidden = true;
      form.hidden = false;

      var first = form.querySelector('[name="name"]');
      if (first) first.focus();
    });
  }
})();
