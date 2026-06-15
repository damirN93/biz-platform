// Юридический опросник: рекомендация формы (ИП/ТОО) и налогового режима
// для РК 2026. Чистые функции; пороги/ставки берутся из tax-rules (данные),
// логика — из docs/legal-wizard.md. Это информационная рекомендация, не
// юридическая консультация.

/** Определение вопросов опросника (для UI). */
export const wizardQuestions = [
  { key: 'annualRevenue', type: 'number', label: 'Планируемый годовой оборот, ₸', default: 0 },
  { key: 'employees', type: 'number', label: 'Сколько наёмных сотрудников планируете?', default: 0 },
  { key: 'isCitizen', type: 'boolean', label: 'Вы гражданин РК или кандас?', default: true },
  { key: 'hasCoFounders', type: 'boolean', label: 'Есть соучредители или партнёры по бизнесу?', default: false },
  { key: 'wantsInvestment', type: 'boolean', label: 'Планируете привлекать инвестиции или продавать долю?', default: false },
  { key: 'clientsB2B', type: 'boolean', label: 'Будете работать с юрлицами или участвовать в госзакупках?', default: false },
  {
    key: 'activityRestricted',
    type: 'boolean',
    label: 'Ваш вид деятельности входит в список запрещённых для спецрежимов?',
    help: 'Например, подакцизные товары, финансовая деятельность и др. Если не уверены — оставьте «нет» и уточните по ОКЭД.',
    default: false,
  },
  { key: 'readyForAccounting', type: 'boolean', label: 'Готовы вести полноценный бухучёт?', default: false },
];

function mrp(taxRules) {
  return taxRules.baseUnits.mrp.value;
}

/** Рекомендация организационной формы. */
function recommendLegalForm(a) {
  if (a.hasCoFounders || a.wantsInvestment) {
    return {
      legalForm: 'too',
      reason: a.hasCoFounders
        ? 'Есть соучредители — нужна доля в уставном капитале, это возможно только в ТОО.'
        : 'Планируете привлекать инвестиции или продавать долю — для этого подходит ТОО.',
    };
  }
  return {
    legalForm: 'ip',
    reason:
      'Для соло-предпринимателя достаточно ИП: проще и дешевле в регистрации и учёте. ' +
      'Учтите: ИП отвечает по обязательствам всем личным имуществом.',
  };
}

/** Рекомендация налогового режима. */
function recommendRegime(a, legalForm, taxRules) {
  const m = mrp(taxRules);
  const selfEmployedLimitAnnual = taxRules.regimes.self_employed.limitMrpPerMonth * m * 12;
  const simplifiedLimitAnnual = taxRules.regimes.simplified.limitMrpPerYear * m;

  if (a.activityRestricted) {
    return {
      regime: 'general',
      reason: 'Выбранный вид деятельности недоступен для спецрежимов — остаётся общеустановленный режим (ОУР).',
    };
  }

  const selfEmployedEligible =
    legalForm === 'ip' &&
    a.isCitizen &&
    a.employees === 0 &&
    a.annualRevenue <= selfEmployedLimitAnnual;

  if (selfEmployedEligible) {
    return {
      regime: 'self_employed',
      reason:
        `Подходит режим для самозанятых: единая ставка ${taxRules.regimes.self_employed.rate * 100}% ` +
        'без наёмных работников и при небольшом обороте — минимальная нагрузка.',
    };
  }

  if (a.annualRevenue <= simplifiedLimitAnnual) {
    return {
      regime: 'simplified',
      reason:
        `Упрощённая декларация — обычно оптимальна для МСБ: ставка ${taxRules.regimes.simplified.rate * 100}% ` +
        'с оборота, без соцналога, отчётность раз в полгода.',
    };
  }

  return {
    regime: 'general',
    reason: `Оборот превышает лимит упрощёнки (${simplifiedLimitAnnual.toLocaleString('ru-RU')} ₸) — нужен ОУР.`,
  };
}

/**
 * Главная функция опросника.
 * @param {object} answers   ответы (см. wizardQuestions)
 * @param {object} taxRules
 */
export function recommend(answers, taxRules) {
  if (!taxRules) throw new Error('Не заданы налоговые правила');
  const a = {
    annualRevenue: 0,
    employees: 0,
    isCitizen: true,
    hasCoFounders: false,
    wantsInvestment: false,
    clientsB2B: false,
    activityRestricted: false,
    readyForAccounting: false,
    ...answers,
  };

  const { legalForm, reason: formReason } = recommendLegalForm(a);
  const { regime, reason: regimeReason } = recommendRegime(a, legalForm, taxRules);

  const vatThreshold = taxRules.vat.registrationThresholdTenge;
  const vatRequired = a.annualRevenue > vatThreshold;

  const warnings = [];
  if (vatRequired) {
    warnings.push(
      `Оборот превышает порог НДС (${vatThreshold.toLocaleString('ru-RU')} ₸) — обязательна ` +
        `постановка на учёт по НДС (${taxRules.vat.rate * 100}%), даже на упрощёнке.`,
    );
  }
  if (a.clientsB2B && legalForm === 'ip') {
    warnings.push('При работе с юрлицами и в госзакупках контрагенты часто предпочитают ТОО — взвесьте.');
  }
  if (regime === 'general' && !a.readyForAccounting) {
    warnings.push('ОУР требует полноценного бухучёта — заложите расходы на бухгалтера.');
  }

  // Грубая оценка годовой налоговой нагрузки с оборота (для спецрежимов)
  let estimatedAnnualTax = null;
  if (regime === 'simplified') estimatedAnnualTax = Math.round(a.annualRevenue * taxRules.regimes.simplified.rate);
  else if (regime === 'self_employed') estimatedAnnualTax = Math.round(a.annualRevenue * taxRules.regimes.self_employed.rate);

  return {
    legalForm,
    legalFormReason: formReason,
    regime,
    regimeReason,
    vatRequired,
    estimatedAnnualTax, // для ОУР null — зависит от прибыли
    warnings,
    disclaimer:
      'Информационная рекомендация, не является юридической или налоговой консультацией. ' +
      'Данные актуальны на дату ресёрча (см. data/tax-rules-2026.json).',
  };
}
