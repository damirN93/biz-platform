import { test } from 'node:test';
import assert from 'node:assert/strict';
import { payrollBurden, regimeTax, turnoverTaxRate, payrollBreakdown, snFixedPerEmployee, progressiveTax } from '../src/engine/tax.js';
import { loadTaxRules } from '../src/data/loadTaxRules.js';

const tax = loadTaxRules();

test('payrollBurden: упрощёнка без соцналога', () => {
  // ОПВР 3.5% + СО 5% + ООСМС 3% = 11.5%
  assert.ok(Math.abs(payrollBurden('simplified', 'too', tax) - 1.115) < 1e-9);
  assert.ok(Math.abs(payrollBurden('simplified', 'ip', tax) - 1.115) < 1e-9);
});

test('payrollBurden: ОУР — у ТОО соцналог 6%, у ИП в множитель не входит', () => {
  assert.ok(Math.abs(payrollBurden('general', 'too', tax) - 1.175) < 1e-9);
  assert.ok(Math.abs(payrollBurden('general', 'ip', tax) - 1.115) < 1e-9);
});

test('snFixedPerEmployee: только ИП на ОУР = 1 МРП', () => {
  assert.equal(snFixedPerEmployee('general', 'ip', tax), 4325);
  assert.equal(snFixedPerEmployee('general', 'too', tax), 0);
  assert.equal(snFixedPerEmployee('simplified', 'ip', tax), 0);
});

test('налог с оборота для упрощёнки и самозанятого', () => {
  assert.equal(turnoverTaxRate('simplified', tax), 0.04);
  assert.equal(turnoverTaxRate('self_employed', tax), 0.04);
  assert.equal(turnoverTaxRate('general', tax), 0);
});

test('payrollBreakdown: на руки, удержания и стоимость для работодателя', () => {
  const b = payrollBreakdown(220000, 'simplified', 'too', tax);
  assert.equal(b.opv, 22000); // 10%
  assert.equal(b.vosms, 4400); // 2%
  assert.equal(b.ipn, 6385); // 10% от (220000 − 22000 − 4400 − 129750)
  assert.equal(b.net, 187215); // на руки
  assert.equal(b.employeeTotal, 32785);
  assert.equal(b.employerTotal, 25300); // 11.5% сверху
  assert.equal(b.totalCost, 245300); // полная стоимость = gross × 1.115
});

// Выверенные значения из калькулятора mybuh.kz 2026 (Python-эталон).
// Проверяем удержания работника (на них наша разбивка точна).
test('payrollBreakdown совпадает с эталоном mybuh.kz: 85 000 (минималка)', () => {
  const b = payrollBreakdown(85000, 'general', 'too', tax);
  assert.equal(b.opv, 8500);
  assert.equal(b.vosms, 1700);
  assert.equal(b.ipn, 0); // база после вычета 30 МРП отрицательна
  assert.equal(b.net, 74800);
});

test('payrollBreakdown совпадает с эталоном mybuh.kz: 300 000', () => {
  const b = payrollBreakdown(300000, 'general', 'too', tax);
  assert.equal(b.opv, 30000);
  assert.equal(b.vosms, 6000);
  assert.equal(b.ipn, 13425); // 10% от (300000 − 30000 − 6000 − 129750)
  assert.equal(b.net, 250575);
});

test('progressiveTax: до порога low, выше high', () => {
  assert.equal(progressiveTax(100, 1000, 0.1, 0.15), 10);
  assert.equal(progressiveTax(2000, 1000, 0.1, 0.15), 1000 * 0.1 + 1000 * 0.15);
  assert.equal(progressiveTax(0, 1000, 0.1, 0.15), 0);
});

test('regimeTax: упрощёнка с оборота', () => {
  assert.equal(regimeTax('simplified', 'ip', { revenue: 1000000, profitBeforeTax: 500000 }, tax), 40000);
});

test('regimeTax ОУР: ТОО платит КПН 20%, ИП — ИПН 10% (ниже порога)', () => {
  // ТОО: 20% с прибыли
  assert.equal(regimeTax('general', 'too', { revenue: 0, profitBeforeTax: 500000 }, tax), 100000);
  // ИП: 10% с предпринимательского дохода (прибыль ниже порога 230 000 МРП)
  assert.equal(regimeTax('general', 'ip', { revenue: 0, profitBeforeTax: 500000 }, tax), 50000);
  // убыток -> 0 у обоих
  assert.equal(regimeTax('general', 'too', { revenue: 0, profitBeforeTax: -50000 }, tax), 0);
  assert.equal(regimeTax('general', 'ip', { revenue: 0, profitBeforeTax: -50000 }, tax), 0);
});

// Эталон mybuh.kz: налог с дохода бизнеса на ОУР
test('regimeTax ОУР совпадает с эталоном: ТОО прибыль 20 млн -> КПН 4 млн', () => {
  assert.equal(regimeTax('general', 'too', { revenue: 0, profitBeforeTax: 20_000_000 }, tax), 4_000_000);
});

test('regimeTax ОУР совпадает с эталоном: ИП прибыль 20 млн -> ИПН 2 млн', () => {
  assert.equal(regimeTax('general', 'ip', { revenue: 0, profitBeforeTax: 20_000_000 }, tax), 2_000_000);
});

test('regimeTax ОУР ИП выше порога прогрессии (эталон 1.2 млрд)', () => {
  const threshold = 230000 * tax.baseUnits.mrp.value; // 994 750 000
  const expected = threshold * 0.1 + (1_200_000_000 - threshold) * 0.15; // 130 262 500
  assert.equal(regimeTax('general', 'ip', { revenue: 0, profitBeforeTax: 1_200_000_000 }, tax), expected);
});
