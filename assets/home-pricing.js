/* ==========================================================================
   OuroNex pricing selector

   Drives the licence block inside #pricing from its static markup: the
   monthly/yearly switch, the HKD base prices, the currency selector and the
   licence cards. HKD is the base price; a year is exactly twelve months with
   no annual discount. Reference rates are fetched from Frankfurter only when
   a non-HKD currency is selected, including the default USD. A failed
   request leaves the cards in the pending state with the status line
   explaining why.
   ========================================================================== */

(function () {
  'use strict';

  var root = document.getElementById('pricing');
  if (!root) return;

  var HKD_MONTHLY = {starter: 120, team: 500};
  var MONTHS_PER_YEAR = 12;
  var BASE_CURRENCY = 'HKD';
  var FOREIGN_CURRENCIES = ['CNY', 'USD', 'EUR'];
  var CURRENCIES = [BASE_CURRENCY].concat(FOREIGN_CURRENCIES);
  var CURRENCY_MARKS = {HKD: 'HK$', CNY: 'CN¥', USD: 'US$', EUR: '€'};
  var FX_ENDPOINT = 'https://api.frankfurter.dev/v2/rates?base=HKD&quotes=CNY,USD,EUR';
  var FX_TIMEOUT_MS = 10000;

  var currencyInputs = root.querySelectorAll('input[name="pricing-currency"]');
  var periodButtons = root.querySelectorAll('[data-period]');
  var tierRows = root.querySelectorAll('.pricing-tier[data-tier]');
  var licenceInputs = root.querySelectorAll('input[name="licence"]');
  var priceList = root.querySelector('.pricing-list');
  var statusText = root.querySelector('#fx-status-text');
  var statusVariants = {};
  if (statusText) {
    Object.keys(window.OuroNexI18n || {}).filter(key => /^pricing\.fx(Base|Loading|Ready|Error)$/.test(key)).forEach(key => {
      Object.entries(window.OuroNexI18n[key]).forEach(([locale, template]) => {
        var placeholder = document.createElement('span');
        placeholder.lang = locale;
        placeholder.setAttribute('aria-hidden', 'true');
        statusText.parentElement.appendChild(placeholder);
        statusVariants[template] = placeholder;
      });
    });
  }
  var freeCurrencyMark = root.querySelector('.pricing-free__amount span');
  var priceNodes = {
    none: root.querySelector('[data-price="none"]'),
    starter: root.querySelector('[data-price="starter"]'),
    team: root.querySelector('[data-price="team"]')
  };
  var billNodes = {
    starter: root.querySelector('[data-bill="starter"]'),
    team: root.querySelector('[data-bill="team"]')
  };

  var period = 'monthly';
  var tier = 'none';
  var currency = BASE_CURRENCY;
  var rates = {HKD: 1};
  var rateDate = '';
  var rateState = 'idle';
  var activeRequest = null;

  function language() {
    var runtime = window.OuroNexLanguage;
    return (runtime && runtime.current) || 'en';
  }

  function text(key) {
    var full = 'pricing.' + key;
    var runtime = window.OuroNexLanguage;
    if (runtime && typeof runtime.t === 'function') {
      var translated = runtime.t(full);
      if (translated) return translated;
    }
    var entry = (window.OuroNexI18n || {})[full];
    if (!entry) return '';
    return entry[language()] || entry.en || '';
  }

  function interpolate(template, values) {
    return template.replace(/\{(\w+)\}/g, function (match, name) {
      return values[name] == null ? '' : String(values[name]);
    });
  }

  function format(value, code) {
    var digits = period === 'yearly' ? 0 : 2;
    try {
      return new Intl.NumberFormat(language(), {
        style: 'currency',
        currency: code,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits
      }).format(value);
    } catch (error) {
      return code + ' ' + value.toFixed(digits);
    }
  }

  function rateFor(code) {
    if (code === BASE_CURRENCY) return 1;
    var rate = rates[code];
    return Number.isFinite(rate) && rate > 0 ? rate : null;
  }

  function billText(name) {
    return interpolate(text(period === 'monthly' ? 'monthUnit' : 'yearUnit'), {
      unit: text(name === 'starter' ? 'memberUnit' : 'teamUnit')
    });
  }

  function updateStatus() {
    if (!statusText) return;
    var key = 'fxLoading';
    if (rateState === 'ready') key = 'fxReady';
    else if (currency === BASE_CURRENCY) key = 'fxBase';
    else if (rateState === 'error') key = 'fxError';
    Object.keys(statusVariants).forEach(function (template) {
      var sample = interpolate(template, {date: rateDate || '0000-00-00', source: 'Frankfurter'});
      if (statusVariants[template].textContent !== sample) statusVariants[template].textContent = sample;
    });
    var parts = text(key).replace('{date}', rateDate).split('{source}');
    var prefix = statusText.querySelector('.fx-prefix');
    var suffix = statusText.querySelector('.fx-suffix');
    if (prefix.textContent !== parts[0]) prefix.textContent = parts[0];
    if (suffix.textContent !== (parts[1] || '')) suffix.textContent = parts[1] || '';
  }

  function render() {
    if (freeCurrencyMark) freeCurrencyMark.textContent = CURRENCY_MARKS[currency] || currency;
    if (priceNodes.none) priceNodes.none.textContent = format(0, currency);

    ['starter', 'team'].forEach(function (name) {
      var node = priceNodes[name];
      if (!node) return;
      var rate = rateFor(currency);
      var amount = rate === null ? null : HKD_MONTHLY[name] * (period === 'yearly' ? MONTHS_PER_YEAR : 1) * rate;
      node.dataset.pending = String(amount === null);
      node.textContent = amount === null
        ? text('pending')
        : (currency === BASE_CURRENCY ? '' : '≈ ') + format(amount, currency);
      var bill = billNodes[name];
      if (bill) bill.textContent = amount === null ? text('pendingBill') : billText(name);
    });

    periodButtons.forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.period === period));
    });

    tierRows.forEach(function (row) {
      row.classList.toggle('is-selected', row.dataset.tier === tier);
    });
    if (priceList) priceList.dataset.selected = tier;

    updateStatus();
  }

  function needsRates(code) {
    return code !== BASE_CURRENCY && rateFor(code) === null;
  }

  function requestRates() {
    if (activeRequest) {
      render();
      return;
    }
    if (typeof window.fetch !== 'function') {
      rateState = 'error';
      render();
      return;
    }

    rateState = 'loading';
    render();

    var controller = typeof window.AbortController === 'function' ? new window.AbortController() : null;
    var timer = 0;
    var options = {cache: 'no-store'};
    if (controller) {
      options.signal = controller.signal;
      timer = window.setTimeout(function () { controller.abort(); }, FX_TIMEOUT_MS);
    }
    var request = {};
    activeRequest = request;

    window.fetch(FX_ENDPOINT, options)
      .then(function (response) {
        if (!response.ok) throw new Error('FX request failed: ' + response.status);
        return response.json();
      })
      .then(function (payload) {
        if (!Array.isArray(payload)) throw new Error('Unexpected FX payload');
        var next = {HKD: 1};
        var date = '';
        FOREIGN_CURRENCIES.forEach(function (code) {
          var row = null;
          payload.some(function (item) {
            if (item && item.base === BASE_CURRENCY && item.quote === code &&
                Number.isFinite(item.rate) && item.rate > 0) {
              row = item;
              return true;
            }
            return false;
          });
          if (!row) throw new Error('Missing FX rate for ' + code);
          next[code] = row.rate;
          if (!date && row.date) date = row.date;
        });
        if (!date) throw new Error('Missing FX rate date');
        rates = next;
        rateDate = date;
        rateState = 'ready';
      })
      .catch(function () {
        if (activeRequest !== request) return;
        rateState = 'error';
      })
      .then(function () {
        if (timer) window.clearTimeout(timer);
        if (activeRequest === request) activeRequest = null;
        render();
      });
  }

  function chooseCurrency(event) {
    var next = event.target.value;
    currency = CURRENCIES.indexOf(next) === -1 ? BASE_CURRENCY : next;
    if (needsRates(currency)) requestRates();
    else render();
  }

  function chooseTier(name) {
    tier = name;
    licenceInputs.forEach(function (input) {
      if (input.value === name && !input.checked) input.checked = true;
    });
    render();
  }

  function start() {
    currencyInputs.forEach(function (input) {
      if (input.checked && CURRENCIES.indexOf(input.value) !== -1) currency = input.value;
      input.addEventListener('change', chooseCurrency);
    });

    periodButtons.forEach(function (button) {
      button.addEventListener('click', function () {
        var next = button.dataset.period;
        if (next !== 'monthly' && next !== 'yearly') return;
        period = next;
        render();
      });
    });

    licenceInputs.forEach(function (input) {
      input.addEventListener('change', function () {
        if (input.checked) chooseTier(input.value);
      });
    });

    tierRows.forEach(function (row) {
      row.addEventListener('click', function (event) {
        if (event.target.closest('a, label, input')) return;
        var input = row.querySelector('input[name="licence"]');
        if (!input || input.checked) return;
        input.checked = true;
        input.dispatchEvent(new Event('change', {bubbles: true}));
      });
    });

    var checked = root.querySelector('input[name="licence"]:checked');
    if (checked) tier = checked.value;

    document.addEventListener('ouronex:languagechange', render);

    render();
    if (needsRates(currency)) requestRates();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, {once: true});
  } else {
    start();
  }
})();
