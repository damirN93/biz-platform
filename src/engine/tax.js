// Налоговая логика поверх data/tax-rules-2026.json.
// Все ставки берутся из данных, не зашиты в код.

/**
 * Коэффициент полной стоимости сотрудника к gross-зарплате.
 * Работодатель сверх gross платит взносы: ОПВР + СО + ООСМС, а на ОУР
 * ещё соцналог (СН). ОПВ/ВОСМС/ИПН удерживаются ИЗ gross — не добавляются.
 * Возвращает множитель: fullCost = gross * burden.
 */
export function payrollBurden(regime, taxRules) {
  const e = taxRules.payroll.fromEmployer;
  let rate = e.opvr.rate + e.so.rate + e.oosms.rate;
  if (e.sn.appliesTo.includes(regime)) {
    rate += e.sn.rate;
  }
  return 1 + rate;
}

/** Порог постановки на учёт по НДС в тенге (годовой оборот). */
export function vatThresholdTenge(taxRules) {
  return taxRules.vat.registrationThresholdTenge;
}

/**
 * Налог по выбранному режиму.
 * Для упрощёнки и самозанятого налог считается от оборота (revenue),
 * для ОУР — от прибыли до налога (profitBeforeTax).
 * Возвращает сумму налога за период.
 */
export function regimeTax(regime, { revenue, profitBeforeTax }, taxRules) {
  const r = taxRules.regimes;
  switch (regime) {
    case 'self_employed':
      return revenue * r.self_employed.rate;
    case 'simplified':
      return revenue * r.simplified.rate;
    case 'general':
      // Упрощённо: КПН с положительной прибыли (для ТОО). ИПН для ИП на
      // ОУР моделируется отдельно при необходимости.
      return Math.max(0, profitBeforeTax) * r.general.kpn.base;
    default:
      throw new Error(`Неизвестный налоговый режим: ${regime}`);
  }
}

/**
 * Разбивка одной зарплаты: что получает сотрудник на руки, сколько удержано
 * и сколько работодатель платит сверху. gross — начисленная зарплата.
 * Упрощённо: без предельных баз (потолков) взносов — для прикидки.
 */
export function payrollBreakdown(gross, regime, taxRules) {
  const m = taxRules.baseUnits.mrp.value;
  const emp = taxRules.payroll.fromEmployee;
  const opv = gross * emp.opv.rate;
  const vosms = gross * emp.vosms.rate;
  const deduction = taxRules.payroll.deductions.standardDeductionMrp * m;
  const ipnBase = Math.max(0, gross - opv - vosms - deduction);
  const ipn = ipnBase * emp.ipn.rate;
  const net = gross - opv - vosms - ipn;
  const employeeTotal = opv + vosms + ipn;
  const employerTotal = gross * (payrollBurden(regime, taxRules) - 1);
  return {
    gross,
    opv: Math.round(opv),
    vosms: Math.round(vosms),
    ipn: Math.round(ipn),
    net: Math.round(net),
    employeeTotal: Math.round(employeeTotal),
    employerTotal: Math.round(employerTotal),
    totalCost: Math.round(gross + employerTotal),
  };
}

/** Ставка налога с оборота для режима (0 для ОУР — там налог с прибыли). */
export function turnoverTaxRate(regime, taxRules) {
  const r = taxRules.regimes;
  if (regime === 'simplified') return r.simplified.rate;
  if (regime === 'self_employed') return r.self_employed.rate;
  return 0;
}
