"""The homepage presents three licence choices, with accessible price controls."""

import json
import unittest
from pathlib import Path

from test_home_content import descendants, find_by_id, has_class, normalised_text, parse
from test_home_section_motion import assert_node

ROOT = Path(__file__).resolve().parents[3]


class HomePricingMarkupTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.page = parse((ROOT / 'index.html').read_text(encoding='utf-8'))
        cls.pricing = find_by_id(cls.page, 'pricing')
        cls.tiers = [node for node in descendants(cls.pricing) if has_class(node, 'pricing-tier')]

    def test_tiers_offer_one_personal_and_two_commercial_choices(self):
        self.assertEqual([node['attrs']['data-tier'] for node in self.tiers], ['none', 'starter', 'team'])
        for index, tier in enumerate(self.tiers):
            with self.subTest(tier=tier['attrs']['data-tier']):
                nodes = list(descendants(tier))
                radio, = [node for node in nodes if node['tag'] == 'input']
                label, = [node for node in nodes if node['tag'] == 'label']
                price, = [node for node in nodes if 'data-price' in node['attrs']]
                self.assertEqual(radio['attrs']['type'], 'radio')
                self.assertEqual(radio['attrs']['name'], 'licence')
                self.assertEqual(label['attrs']['for'], radio['attrs']['id'])
                self.assertEqual(price['attrs']['data-price'], radio['attrs']['value'])
                self.assertEqual('checked' in radio['attrs'], index == 0)
                self.assertEqual(has_class(tier, 'is-selected'), index == 0)
                self.assertTrue(normalised_text(label))
                self.assertEqual(price['attrs'].get('data-pending'), None if index == 0 else 'true')

    def test_billing_and_currency_have_labelled_controls_and_defaults(self):
        nodes = list(descendants(self.pricing))
        periods = [node for node in nodes if 'data-period' in node['attrs']]
        self.assertEqual([(p['attrs']['data-period'], p['attrs']['aria-pressed']) for p in periods],
                         [('monthly', 'true'), ('yearly', 'false')])
        currencies = [node['attrs'] for node in nodes if node['attrs'].get('name') == 'pricing-currency']
        self.assertEqual([c['value'] for c in currencies], ['USD', 'HKD', 'CNY', 'EUR'])
        self.assertEqual([c['value'] for c in currencies if 'checked' in c], ['USD'])
        for group in (node for node in nodes if node['attrs'].get('role') in ('group', 'radiogroup')):
            with self.subTest(label=group['attrs']['aria-labelledby']):
                label = find_by_id(self.pricing, group['attrs']['aria-labelledby'])
                self.assertTrue(normalised_text(label))

    def test_pricing_content_and_status_are_localized(self):
        dictionary = json.loads((ROOT / 'assets/i18n/home.json').read_text(encoding='utf-8'))
        nodes = list(descendants(self.pricing))
        keys = {value for node in nodes for key, value in node['attrs'].items() if key.startswith('data-i18n')}
        keys.update(f'pricing.fx{state}' for state in ('Base', 'Loading', 'Ready', 'Error'))
        for key in keys:
            with self.subTest(key=key):
                self.assertEqual(set(dictionary[key]), {'en', 'zh-CN', 'zh-TW'})
                self.assertTrue(all(dictionary[key].values()))
        self.assertEqual(find_by_id(self.pricing, 'fx-status-text')['attrs']['role'], 'status')


class HomePricingBehaviourTests(unittest.TestCase):
    def test_currency_billing_and_licence_controls_recalculate_with_or_without_reference_rates(self):
        assert_node(self, r"""
          import assert from 'node:assert/strict';
          import { readFileSync } from 'node:fs';
          import { runInNewContext } from 'node:vm';
          const source = readFileSync('assets/home-pricing.js', 'utf8');
          const copy = JSON.parse(readFileSync('assets/i18n/home.json', 'utf8'));
          function element(initial = {}) {
            const events = new Map();
            const attrs = new Map();
            const classes = new Set();
            return {dataset: {}, textContent: '', attrs, classes, ...initial,
              addEventListener(type, listener) { events.set(type, listener); },
              fire(type) { events.get(type)({ target: this }); },
              setAttribute(name, value) { attrs.set(name, value); },
              classList: {toggle(name, selected) { if (selected) classes.add(name); else classes.delete(name); }},
            };
          }
          function load(fetch) {
            const starter = element();
            const team = element();
            const bill = element();
            const list = element();
            const period = [element({dataset: {period: 'monthly'}}), element({dataset: {period: 'yearly'}})];
            const currencies = [element({value: 'USD', checked: true}), element({value: 'HKD'})];
            const licences = [element({value: 'none', checked: true}), element({value: 'team'})];
            const tiers = ['none', 'starter', 'team'].map(tier => element({dataset: {tier}}));
            const singles = new Map([
              ['[data-price="starter"]', starter], ['[data-price="team"]', team],
              ['[data-bill="starter"]', bill], ['.pricing-list', list],
              ['input[name="licence"]:checked', licences[0]],
            ]);
            const groups = new Map([
              ['input[name="pricing-currency"]', currencies], ['[data-period]', period],
              ['.pricing-tier[data-tier]', tiers], ['input[name="licence"]', licences],
            ]);
            const root = {querySelector: selector => singles.get(selector), querySelectorAll: selector => groups.get(selector)};
            const document = {readyState: 'complete', addEventListener() {}, getElementById(id) {
              assert.equal(id, 'pricing'); return root;
            }};
            runInNewContext(source, {document, window: {fetch, OuroNexI18n: copy}});
            return {starter, team, bill, list, period, currencies, licences, tiers};
          }
          const offline = load();
          assert.equal(offline.starter.dataset.pending, 'true');
          assert.equal(offline.starter.textContent, copy['pricing.pending'].en);
          offline.currencies[1].fire('change');
          assert.equal(offline.starter.dataset.pending, 'false');
          assert.match(offline.starter.textContent, /120\.00$/);
          assert.match(offline.team.textContent, /500\.00$/);
          offline.period[1].fire('click');
          assert.equal(offline.period[0].attrs.get('aria-pressed'), 'false');
          assert.equal(offline.period[1].attrs.get('aria-pressed'), 'true');
          assert.match(offline.starter.textContent, /1,440$/);
          assert.match(offline.team.textContent, /6,000$/);
          assert.match(offline.bill.textContent, /year/i);
          offline.licences[1].checked = true;
          offline.licences[1].fire('change');
          assert.equal(offline.list.dataset.selected, 'team');
          assert.deepEqual(offline.tiers.map(row => row.classes.has('is-selected')), [false, false, true]);

          let requests = 0;
          const online = load(async url => {
            requests++;
            assert.equal(new URL(url).hostname, 'api.frankfurter.dev');
            return {ok: true, json: async () => [['USD', .125], ['CNY', .9], ['EUR', .12]]
              .map(([quote, rate]) => ({base: 'HKD', quote, rate, date: '2026-11-26'}))};
          });
          assert.equal(online.starter.dataset.pending, 'true');
          await new Promise(setImmediate);
          assert.equal(online.starter.dataset.pending, 'false');
          assert.match(online.starter.textContent, /^≈ .*15\.00$/);
          online.currencies[1].fire('change');
          assert.match(online.starter.textContent, /120\.00$/);
          online.currencies[0].fire('change');
          assert.match(online.starter.textContent, /^≈ .*15\.00$/);
          assert.equal(requests, 1);
        """)
