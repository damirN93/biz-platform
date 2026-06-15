import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recommend } from '../src/engine/legalWizard.js';
import { loadTaxRules } from '../src/data/loadTaxRules.js';

const tax = loadTaxRules();
const r = (answers) => recommend(answers, tax);

test('соло-кофейня: ИП + упрощёнка + НДС обязателен', () => {
  const res = r({ annualRevenue: 46_800_000, employees: 2, isCitizen: true });
  assert.equal(res.legalForm, 'ip');
  assert.equal(res.regime, 'simplified');
  assert.equal(res.vatRequired, true);
  assert.equal(res.estimatedAnnualTax, 1_872_000); // 4%
});

test('малый оборот без сотрудников: самозанятый', () => {
  const res = r({ annualRevenue: 10_000_000, employees: 0, isCitizen: true });
  assert.equal(res.legalForm, 'ip');
  assert.equal(res.regime, 'self_employed');
  assert.equal(res.vatRequired, false);
});

test('сотрудники исключают самозанятого -> упрощёнка', () => {
  const res = r({ annualRevenue: 10_000_000, employees: 1, isCitizen: true });
  assert.equal(res.regime, 'simplified');
});

test('не гражданин -> самозанятый недоступен', () => {
  const res = r({ annualRevenue: 5_000_000, employees: 0, isCitizen: false });
  assert.equal(res.regime, 'simplified');
});

test('соучредители -> ТОО, самозанятый недоступен', () => {
  const res = r({ annualRevenue: 5_000_000, employees: 0, isCitizen: true, hasCoFounders: true });
  assert.equal(res.legalForm, 'too');
  assert.equal(res.regime, 'simplified');
});

test('инвестиции -> ТОО', () => {
  const res = r({ annualRevenue: 5_000_000, wantsInvestment: true });
  assert.equal(res.legalForm, 'too');
});

test('запрещённый вид деятельности -> ОУР', () => {
  const res = r({ annualRevenue: 5_000_000, activityRestricted: true });
  assert.equal(res.regime, 'general');
  assert.equal(res.estimatedAnnualTax, null);
});

test('оборот выше лимита упрощёнки -> ОУР', () => {
  const res = r({ annualRevenue: 3_000_000_000 });
  assert.equal(res.regime, 'general');
});

test('предупреждение про бухучёт на ОУР', () => {
  const res = r({ annualRevenue: 3_000_000_000, readyForAccounting: false });
  assert.ok(res.warnings.some((w) => /бухучёт/.test(w)));
});

test('всегда есть дисклеймер', () => {
  const res = r({ annualRevenue: 1_000_000 });
  assert.match(res.disclaimer, /не является/);
});
