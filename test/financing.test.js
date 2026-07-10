import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildLoanSchedule, applyFinancing } from '../src/engine/financing.js';
import { runModel } from '../src/engine/model.js';
import { coffeeShop } from '../src/niches/coffeeShop.js';
import { loadTaxRules } from '../src/data/loadTaxRules.js';

const taxRules = loadTaxRules();

test('аннуитет: ставка 0% — платёж равен доле тела', () => {
  const l = buildLoanSchedule({ principal: 1_200_000, annualRate: 0, termMonths: 12 });
  assert.equal(l.payment, 100000);
  assert.equal(l.totalInterest, 0);
  assert.equal(l.schedule[11].balance, 0);
});

test('аннуитет: классический эталон 1 млн / 12% годовых / 12 мес', () => {
  // Аннуитетный коэффициент для i=1%, n=12: 0.0888488 -> платёж 88 849
  const l = buildLoanSchedule({ principal: 1_000_000, annualRate: 0.12, termMonths: 12 });
  assert.equal(l.payment, 88849);
  // проценты за первый месяц ровно 1% от тела
  assert.equal(l.schedule[0].interest, 10000);
});

test('график: тело гасится полностью, платёж = проценты + тело', () => {
  const l = buildLoanSchedule({ principal: 8_654_100, annualRate: 0.21, termMonths: 36 });
  const last = l.schedule[l.schedule.length - 1];
  assert.equal(last.balance, 0);
  const principalSum = l.schedule.reduce((s, r) => s + r.principal, 0);
  // сумма тела сходится с точностью до округления копеек по месяцам
  assert.ok(Math.abs(principalSum - 8_654_100) <= l.schedule.length);
  for (const r of l.schedule) {
    assert.ok(Math.abs(r.payment - (r.interest + r.principal)) <= 1);
  }
  assert.equal(l.totalPaid, round2(l));
  function round2(loan) {
    return loan.schedule.reduce((s, r) => s + r.payment, 0);
  }
});

test('валидация параметров кредита', () => {
  assert.throws(() => buildLoanSchedule({ principal: 0, annualRate: 0.2, termMonths: 12 }), /больше нуля/);
  assert.throws(() => buildLoanSchedule({ principal: 1e6, annualRate: -0.1, termMonths: 12 }), /отрицательной/);
  assert.throws(() => buildLoanSchedule({ principal: 1e6, annualRate: 0.2, termMonths: 0 }), /минимум 1/);
});

test('applyFinancing: собственные средства, DSCR и денежный поток', () => {
  const result = runModel(coffeeShop, {}, { regime: 'simplified', legalForm: 'ip', horizonMonths: 36, taxRules });
  const principal = 6_000_000;
  const fin = applyFinancing(result, { principal, annualRate: 0.21, termMonths: 36 });

  // своих денег нужно: 8 654 100 − 6 000 000
  assert.equal(fin.ownFunds, 2_654_100);
  // DSCR = чистая прибыль устойчивого месяца / платёж
  const steady = result.months[result.months.length - 1];
  assert.equal(fin.dscr, Math.round((steady.netProfit / fin.loan.payment) * 100) / 100);
  assert.ok(fin.dscr > 1); // кофейня на дефолтах уверенно обслуживает такой кредит

  // первый месяц: прибыль минус платёж, накопленный поток от -ownFunds
  const m1 = fin.months[0];
  assert.equal(m1.debtService, fin.loan.payment);
  assert.equal(m1.cumulativeCashFlow, -fin.ownFunds + result.months[0].netProfit - fin.loan.payment);

  // с кредитом стартовый минус меньше -> окупаемость своих денег наступает не позже
  assert.ok(fin.paybackMonth !== null);
  assert.ok(fin.paybackMonth <= result.summary.paybackMonth);
});

test('applyFinancing: после срока кредита платежа нет', () => {
  const result = runModel(coffeeShop, {}, { regime: 'simplified', legalForm: 'ip', horizonMonths: 36, taxRules });
  const fin = applyFinancing(result, { principal: 3_000_000, annualRate: 0.21, termMonths: 12 });
  assert.ok(fin.months[11].debtService > 0);
  assert.equal(fin.months[12].debtService, 0);
});
