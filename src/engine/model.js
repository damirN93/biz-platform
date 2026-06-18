// Расчётный движок финмодели. Чистая функция: из конфига ниши + переопределений
// допущений + налогового режима считает CAPEX, помесячный P&L, cash flow,
// окупаемость и точку безубыточности. Движок не знает про конкретные ниши —
// вся специфика в конфиге (см. src/niches/, docs/financial-model.md).

import { evaluate } from '../lib/expr.js';
import { payrollBurden, regimeTax, turnoverTaxRate, vatThresholdTenge, snFixedPerEmployee } from './tax.js';

function round(n) {
  return Math.round(n);
}

/** Базовые значения допущений: дефолты конфига, перекрытые overrides. */
function resolveAssumptions(niche, overrides) {
  const scope = {};
  for (const a of niche.assumptions) {
    scope[a.key] = a.default;
  }
  for (const [key, value] of Object.entries(overrides)) {
    if (!(key in scope)) {
      throw new Error(`Неизвестное допущение в overrides: "${key}"`);
    }
    if (typeof value !== 'number' || Number.isNaN(value)) {
      throw new Error(`Допущение "${key}" должно быть числом`);
    }
    scope[key] = value;
  }
  return scope;
}

/** Опекс-статья считается переменной, если её формула зависит от revenue. */
function isVariable(item) {
  return typeof item.formula === 'string' && /\brevenue\b/.test(item.formula);
}

function opexValue(item, scope) {
  if (typeof item.formula === 'string') return evaluate(item.formula, scope);
  if (typeof item.default === 'number') return item.default;
  throw new Error(`Опекс-статья "${item.key}" без formula и default`);
}

/**
 * @param {object} niche      конфиг ниши
 * @param {object} overrides  переопределения допущений (key -> number)
 * @param {object} opts       { regime, horizonMonths, taxRules }
 */
export function runModel(niche, overrides = {}, opts) {
  const { regime, taxRules } = opts;
  const legalForm = opts.legalForm ?? 'too';
  const horizonMonths = opts.horizonMonths ?? 36;
  if (!regime) throw new Error('Не задан налоговый режим (opts.regime)');
  if (!taxRules) throw new Error('Не заданы налоговые правила (opts.taxRules)');

  const scope = resolveAssumptions(niche, overrides);
  scope.payrollBurden = payrollBurden(regime, legalForm, taxRules);
  scope.snPerEmployee = snFixedPerEmployee(regime, legalForm, taxRules);

  // CAPEX (статьи можно переопределить через opts.capexOverrides)
  const capexOverrides = opts.capexOverrides ?? {};
  for (const key of Object.keys(capexOverrides)) {
    if (!niche.capex.some((c) => c.key === key)) throw new Error(`Неизвестная статья CAPEX: "${key}"`);
  }
  const capexBreakdown = niche.capex.map((c) => ({
    key: c.key,
    label: c.label,
    amount: round(capexOverrides[c.key] ?? c.default),
  }));
  const capexTotal = capexBreakdown.reduce((s, c) => s + c.amount, 0);
  const reserveRate = niche.reserveRate ?? 0;
  const reserve = round(capexTotal * reserveRate);
  const initialInvestment = capexTotal + reserve;

  // Плановая (выход на полную мощность) выручка
  const driver = niche.revenueDrivers[0];
  const plannedRevenue = evaluate(driver.formula, scope);
  const rampUpMonths = driver.rampUp ? scope[driver.rampUp] ?? 0 : 0;

  // Помесячный расчёт
  const months = [];
  let cumulativeCashFlow = -initialInvestment;
  let paybackMonth = null;

  for (let m = 1; m <= horizonMonths; m++) {
    const rampFactor = rampUpMonths > 0 ? Math.min(1, m / rampUpMonths) : 1;
    const revenue = plannedRevenue * rampFactor;
    const monthScope = { ...scope, revenue };

    let variableCosts = 0;
    let fixedCosts = 0;
    const opexBreakdown = {};
    for (const item of niche.opex) {
      const value = opexValue(item, monthScope);
      opexBreakdown[item.key] = round(value);
      if (isVariable(item)) variableCosts += value;
      else fixedCosts += value;
    }

    const grossProfit = revenue - variableCosts;
    const ebit = grossProfit - fixedCosts;
    const tax = regimeTax(regime, legalForm, { revenue, profitBeforeTax: ebit }, taxRules);
    const netProfit = ebit - tax;

    cumulativeCashFlow += netProfit;
    if (paybackMonth === null && cumulativeCashFlow >= 0) {
      paybackMonth = m;
    }

    months.push({
      month: m,
      revenue: round(revenue),
      variableCosts: round(variableCosts),
      fixedCosts: round(fixedCosts),
      grossProfit: round(grossProfit),
      ebit: round(ebit),
      tax: round(tax),
      netProfit: round(netProfit),
      cumulativeCashFlow: round(cumulativeCashFlow),
      opex: opexBreakdown,
    });
  }

  // Точка безубыточности (на устойчивом режиме)
  const steadyScope = { ...scope, revenue: plannedRevenue };
  let steadyVariable = 0;
  let steadyFixed = 0;
  for (const item of niche.opex) {
    const value = opexValue(item, steadyScope);
    if (isVariable(item)) steadyVariable += value;
    else steadyFixed += value;
  }
  const variableCostRate =
    (plannedRevenue > 0 ? steadyVariable / plannedRevenue : 0) +
    turnoverTaxRate(regime, taxRules);
  const contributionRate = 1 - variableCostRate;
  const breakEvenRevenue = contributionRate > 0 ? steadyFixed / contributionRate : null;

  let breakEvenUnits = null;
  if (breakEvenRevenue !== null && niche.breakEvenUnit) {
    const perUnit = evaluate(niche.breakEvenUnit.formula, scope);
    if (perUnit > 0) {
      breakEvenUnits = {
        label: niche.breakEvenUnit.label,
        value: Math.round((breakEvenRevenue / perUnit) * 10) / 10,
      };
    }
  }

  // НДС: попадает ли плановый годовой оборот под обязательную постановку
  const annualRevenue = plannedRevenue * 12;
  const vatThreshold = vatThresholdTenge(taxRules);

  const steadyMonth = months[months.length - 1];

  return {
    inputs: { regime, legalForm, horizonMonths, assumptions: scope },
    capex: { breakdown: capexBreakdown, total: capexTotal, reserve, initialInvestment },
    plannedRevenue: round(plannedRevenue),
    months,
    summary: {
      initialInvestment,
      plannedMonthlyRevenue: round(plannedRevenue),
      steadyStateNetProfit: steadyMonth.netProfit,
      steadyStateMargin:
        steadyMonth.revenue > 0
          ? Math.round((steadyMonth.netProfit / steadyMonth.revenue) * 1000) / 1000
          : 0,
      paybackMonth,
      breakEvenRevenueMonthly: breakEvenRevenue === null ? null : round(breakEvenRevenue),
      breakEvenUnits,
      vat: {
        annualRevenue: round(annualRevenue),
        thresholdTenge: vatThreshold,
        registrationRequired: annualRevenue > vatThreshold,
      },
    },
  };
}
