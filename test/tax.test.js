import { test } from 'node:test';
import assert from 'node:assert/strict';
import { payrollBurden, regimeTax, turnoverTaxRate } from '../src/engine/tax.js';
import { loadTaxRules } from '../src/data/loadTaxRules.js';

const tax = loadTaxRules();

test('payrollBurden: упрощёнка без соцналога', () => {
  // ОПВР 3.5% + СО 5% + ООСМС 3% = 11.5%
  assert.ok(Math.abs(payrollBurden('simplified', tax) - 1.115) < 1e-9);
});

test('payrollBurden: ОУР включает соцналог 6%', () => {
  // + СН 6% = 17.5%
  assert.ok(Math.abs(payrollBurden('general', tax) - 1.175) < 1e-9);
});

test('налог с оборота для упрощёнки и самозанятого', () => {
  assert.equal(turnoverTaxRate('simplified', tax), 0.04);
  assert.equal(turnoverTaxRate('self_employed', tax), 0.04);
  assert.equal(turnoverTaxRate('general', tax), 0);
});

test('regimeTax: упрощёнка с оборота, ОУР с прибыли', () => {
  assert.equal(regimeTax('simplified', { revenue: 1000000, profitBeforeTax: 500000 }, tax), 40000);
  assert.equal(regimeTax('general', { revenue: 1000000, profitBeforeTax: 500000 }, tax), 100000);
  // убыток на ОУР -> налог 0
  assert.equal(regimeTax('general', { revenue: 1000000, profitBeforeTax: -50000 }, tax), 0);
});
