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

/** Ставка налога с оборота для режима (0 для ОУР — там налог с прибыли). */
export function turnoverTaxRate(regime, taxRules) {
  const r = taxRules.regimes;
  if (regime === 'simplified') return r.simplified.rate;
  if (regime === 'self_employed') return r.self_employed.rate;
  return 0;
}
