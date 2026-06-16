import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runModel } from '../src/engine/model.js';
import { coffeeShop } from '../src/niches/coffeeShop.js';
import { loadTaxRules } from '../src/data/loadTaxRules.js';

const taxRules = loadTaxRules();

function runCoffee(overrides = {}, opts = {}) {
  return runModel(coffeeShop, overrides, {
    regime: 'simplified',
    horizonMonths: 36,
    taxRules,
    ...opts,
  });
}

test('CAPEX и стартовые инвестиции с резервом', () => {
  const r = runCoffee();
  assert.equal(r.capex.total, 6657000);
  assert.equal(r.capex.reserve, 1997100); // 30%
  assert.equal(r.capex.initialInvestment, 8654100);
});

test('плановая выручка из драйверов', () => {
  const r = runCoffee();
  // 1300 * 100 * 30
  assert.equal(r.plannedRevenue, 3900000);
});

test('устойчивый P&L (упрощёнка)', () => {
  const r = runCoffee();
  const steady = r.months[r.months.length - 1];
  assert.equal(steady.revenue, 3900000);
  assert.equal(steady.variableCosts, 1170000); // фудкост 30%
  assert.equal(steady.fixedCosts, 950600); // аренда 320к + ФОТ 490.6к + комм 80к + марк 60к
  assert.equal(steady.tax, 156000); // 4% с оборота
  assert.equal(steady.netProfit, 1623400);
});

test('ramp-up: первый месяц = плановая / rampUpMonths', () => {
  const r = runCoffee();
  // rampUpMonths=5 -> месяц 1 = 1/5 от плана
  assert.equal(r.months[0].revenue, 780000);
  assert.equal(r.months[4].revenue, 3900000); // на 5-м месяце полная мощность
});

test('окупаемость наступает на 9-м месяце (дефолты)', () => {
  const r = runCoffee();
  assert.equal(r.summary.paybackMonth, 9);
  assert.ok(r.months[7].cumulativeCashFlow < 0);
  assert.ok(r.months[8].cumulativeCashFlow >= 0);
});

test('точка безубыточности', () => {
  const r = runCoffee();
  // contributionRate = 1 - (0.30 + 0.04) = 0.66; fixed 950600 / 0.66
  assert.equal(r.summary.breakEvenRevenueMonthly, 1440303);
  assert.equal(r.summary.breakEvenUnits.label, 'чеков в день');
  assert.equal(r.summary.breakEvenUnits.value, 36.9);
});

test('НДС: плановый годовой оборот превышает порог', () => {
  const r = runCoffee();
  // 3.9M * 12 = 46.8M > 43.25M
  assert.equal(r.summary.vat.registrationRequired, true);
  // при низком трафике порог не превышается
  const low = runCoffee({ checksPerDay: 50 });
  assert.equal(low.summary.vat.registrationRequired, false);
});

test('overrides меняют результат; неизвестный ключ — ошибка', () => {
  const base = runCoffee();
  const cheaper = runCoffee({ rentPerSqm: 5000 });
  assert.ok(cheaper.summary.steadyStateNetProfit > base.summary.steadyStateNetProfit);
  assert.throws(() => runCoffee({ notAKey: 1 }), /Неизвестное допущение/);
});

test('переопределение статьи CAPEX меняет старт; неизвестная статья — ошибка', () => {
  const r = runModel(coffeeShop, {}, { regime: 'simplified', taxRules, capexOverrides: { equipment: 1_500_000 } });
  assert.equal(r.capex.total, 4_725_000); // 6 657 000 − 3 432 000 + 1 500 000
  assert.equal(r.capex.initialInvestment, 6_142_500); // +30% резерв
  assert.throws(
    () => runModel(coffeeShop, {}, { regime: 'simplified', taxRules, capexOverrides: { nope: 1 } }),
    /Неизвестная статья CAPEX/,
  );
});

test('редактируемые коммуналка/маркетинг как допущения', () => {
  const base = runCoffee();
  const cut = runCoffee({ utilities: 40000, marketing: 0 });
  // снизили постоянные на 100 000 -> прибыль выше ровно на 100 000
  assert.equal(cut.summary.steadyStateNetProfit - base.summary.steadyStateNetProfit, 100000);
});

test('режим ОУР даёт другой налог (с прибыли)', () => {
  const r = runModel(coffeeShop, {}, { regime: 'general', horizonMonths: 36, taxRules });
  const steady = r.months[r.months.length - 1];
  // КПН 20% с EBIT, payrollBurden выше (вкл. СН) -> налог и ФОТ отличаются
  assert.notEqual(steady.tax, 156000);
  assert.ok(steady.tax > 0);
});
