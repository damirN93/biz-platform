// Налоговая логика поверх data/tax-rules-2026.json.
// Все ставки берутся из данных, не зашиты в код.
// legalForm: 'ip' | 'too' — влияет на ОУР (налог с дохода и соцналог).

function mrpValue(taxRules) {
  return taxRules.baseUnits.mrp.value;
}

/**
 * Прогрессивный налог: часть суммы до порога по ставке low, выше — по high.
 * Используется для ИПН (ИП на ОУР, дивиденды, зарплата выше порога).
 */
export function progressiveTax(amount, threshold, low, high) {
  if (amount <= 0) return 0;
  const lowPart = Math.min(amount, threshold);
  const highPart = amount - lowPart;
  return lowPart * low + highPart * high;
}

/**
 * Коэффициент полной стоимости сотрудника к gross-зарплате.
 * Работодатель сверх gross платит взносы: ОПВР + СО + ООСМС, а на ОУР
 * ещё соцналог (СН) — но только у ТОО (у ИП на ОУР СН фиксированный за
 * работника, см. snFixedPerEmployee, и в множитель не входит).
 * ОПВ/ВОСМС/ИПН удерживаются ИЗ gross — не добавляются.
 */
export function payrollBurden(regime, legalForm = 'too', taxRules) {
  const e = taxRules.payroll.fromEmployer;
  let rate = e.opvr.rate + e.so.rate + e.oosms.rate;
  if (e.sn.appliesTo.includes(regime) && legalForm === 'too') {
    rate += e.sn.rate;
  }
  return 1 + rate;
}

/**
 * Фиксированный соцналог за одного работника (₸/мес).
 * Только ИП на ОУР: 1 МРП за работника. В остальных случаях 0
 * (у ТОО на ОУР СН — это процент, входит в payrollBurden; на упрощёнке СН нет).
 */
export function snFixedPerEmployee(regime, legalForm, taxRules) {
  if (regime === 'general' && legalForm === 'ip') {
    return taxRules.payroll.fromEmployer.snIpOurPerEmployeeMrp * mrpValue(taxRules);
  }
  return 0;
}

/** Порог постановки на учёт по НДС в тенге (годовой оборот). */
export function vatThresholdTenge(taxRules) {
  return taxRules.vat.registrationThresholdTenge;
}

/**
 * Налог по режиму и форме за период.
 * Упрощёнка/самозанятый — с оборота (revenue).
 * ОУР: ТОО — КПН с прибыли; ИП — прогрессивный ИПН с предпринимательского
 * дохода (порог 230 000 МРП/год; для МСБ это практически всегда базовая 10%).
 */
export function regimeTax(regime, legalForm = 'too', { revenue, profitBeforeTax }, taxRules) {
  const r = taxRules.regimes;
  switch (regime) {
    case 'self_employed':
      return revenue * r.self_employed.rate;
    case 'simplified':
      return revenue * r.simplified.rate;
    case 'general': {
      const profit = Math.max(0, profitBeforeTax);
      if (legalForm === 'ip') {
        const ie = r.general.ipnEntrepreneur;
        return progressiveTax(profit, ie.progressiveThresholdMrp * mrpValue(taxRules), ie.base, ie.high);
      }
      return profit * r.general.kpn.base;
    }
    default:
      throw new Error(`Неизвестный налоговый режим: ${regime}`);
  }
}

/**
 * Разбивка одной зарплаты: на руки, удержания и стоимость для работодателя.
 * Упрощённо: без предельных баз (потолков) взносов — для прикидки.
 */
export function payrollBreakdown(gross, regime, legalForm = 'too', taxRules) {
  const m = mrpValue(taxRules);
  const emp = taxRules.payroll.fromEmployee;
  const opv = gross * emp.opv.rate;
  const vosms = gross * emp.vosms.rate;
  const deduction = taxRules.payroll.deductions.standardDeductionMrp * m;
  const ipnBase = Math.max(0, gross - opv - vosms - deduction);
  const ipn = ipnBase * emp.ipn.rate;
  const net = gross - opv - vosms - ipn;
  const employeeTotal = opv + vosms + ipn;
  const employerTotal =
    gross * (payrollBurden(regime, legalForm, taxRules) - 1) + snFixedPerEmployee(regime, legalForm, taxRules);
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
