// Спецификация Excel-выгрузки финмодели: чистая функция без зависимостей от
// exceljs и браузера. Из конфига ниши + результата runModel + налоговых правил
// строит данные листов (Сводка, P&L, Инвестиции, Допущения); рендер в .xlsx —
// в app/src/lib/exportExcel.js.
//
// Формат ячейки: примитив (строка/число) или { v, fmt, bold, wrap }.
// fmt: 'money' | 'int' | 'percent' — числовые форматы Excel подставляет рендер.

import { FORM_LABEL, REGIME_LABEL } from '../lib/labels.js';

const CONF_LABEL = { high: 'высокая', medium: 'средняя', low: 'низкая' };

const money = (v, extra = {}) => ({ v, fmt: 'money', ...extra });
const pct = (v, extra = {}) => ({ v, fmt: 'percent', ...extra });
const bold = (v) => ({ v, bold: true });

function header(cells) {
  return cells.map((v) => ({ v, bold: true }));
}

/** Значение допущения для листа «Допущения» с учётом единицы измерения. */
function assumptionCell(unit, v) {
  if (unit === 'tenge') return money(v);
  if (unit === 'rate') return pct(v);
  return v;
}

function summarySheet(niche, result, taxRules, exportedOn) {
  const s = result.summary;
  const rows = [
    [bold(`${niche.name} — финансовая модель`)],
    [],
    ['Организационная форма', FORM_LABEL[result.inputs.legalForm]],
    ['Налоговый режим', REGIME_LABEL[result.inputs.regime]],
    ['Горизонт расчёта, мес', result.inputs.horizonMonths],
    ['Дата выгрузки', exportedOn],
    [],
    [bold('Ключевые показатели')],
    ['Стартовые вложения (с резервом)', money(s.initialInvestment)],
    ['Плановая выручка, ₸/мес', money(s.plannedMonthlyRevenue)],
    ['Чистая прибыль (устойчивый месяц), ₸/мес', money(s.steadyStateNetProfit)],
    ['Рентабельность по чистой прибыли', pct(s.steadyStateMargin)],
    ['Окупаемость, мес', s.paybackMonth ?? 'не окупается на горизонте'],
    ['Точка безубыточности, ₸/мес', s.breakEvenRevenueMonthly === null ? '—' : money(s.breakEvenRevenueMonthly)],
  ];
  if (s.breakEvenUnits) {
    rows.push([`Точка безубыточности, ${s.breakEvenUnits.label}`, s.breakEvenUnits.value]);
  }
  rows.push(
    [],
    [bold('НДС')],
    ['Плановый оборот, ₸/год', money(s.vat.annualRevenue)],
    ['Порог обязательной постановки на учёт, ₸/год', money(s.vat.thresholdTenge)],
    [
      s.vat.registrationRequired
        ? 'Оборот превышает порог — потребуется постановка на учёт по НДС'
        : 'Оборот ниже порога — обязательной постановки на учёт по НДС нет',
    ],
    [],
    [{ v: taxRules._meta.disclaimer, wrap: true }],
  );
  return { name: 'Сводка', widths: [44, 22], rows };
}

function pnlSheet(niche, result) {
  const rows = [
    header([
      'Месяц',
      'Выручка',
      ...niche.opex.map((o) => o.label),
      'Налог',
      'Чистая прибыль',
      'Накопленный денежный поток',
    ]),
  ];
  for (const m of result.months) {
    rows.push([
      m.month,
      money(m.revenue),
      ...niche.opex.map((o) => money(m.opex[o.key])),
      money(m.tax),
      money(m.netProfit),
      money(m.cumulativeCashFlow),
    ]);
  }
  const widths = [8, 14, ...niche.opex.map(() => 14), 14, 16, 18];
  return { name: 'P&L по месяцам', widths, rows };
}

function capexSheet(niche, result) {
  const sourceByKey = Object.fromEntries(niche.capex.map((c) => [c.key, c.source ?? '']));
  const rows = [header(['Статья', 'Сумма, ₸', 'Источник оценки'])];
  for (const item of result.capex.breakdown) {
    rows.push([item.label, money(item.amount), sourceByKey[item.key]]);
  }
  rows.push(
    [`Резерв на непредвиденное (${Math.round((niche.reserveRate ?? 0) * 100)}%)`, money(result.capex.reserve)],
    [bold('Итого стартовых вложений'), money(result.capex.initialInvestment, { bold: true })],
  );
  return { name: 'Инвестиции', widths: [36, 16, 60], rows };
}

function assumptionsSheet(niche, result, taxRules) {
  const used = result.inputs.assumptions;
  const rows = [
    [bold('Допущения модели')],
    header(['Параметр', 'В расчёте', 'По умолчанию', 'Диапазон', 'Источник / обоснование', 'Уверенность']),
  ];
  for (const a of niche.assumptions) {
    rows.push([
      a.label,
      assumptionCell(a.unit, used[a.key]),
      assumptionCell(a.unit, a.default),
      `${a.min} – ${a.max}`,
      { v: a.source ?? '', wrap: true },
      CONF_LABEL[a.confidence] ?? '',
    ]);
  }

  const m = taxRules._meta;
  const p = taxRules.payroll;
  rows.push(
    [],
    [bold(`Налоговые параметры — Казахстан, ${m.year}`)],
    header(['Показатель', 'Значение', 'Примечание']),
    ['МРП', money(taxRules.baseUnits.mrp.value)],
    ['МЗП', money(taxRules.baseUnits.mzp.value), 'нижняя граница зарплаты'],
    ['Упрощёнка', pct(taxRules.regimes.simplified.rate), 'с оборота (выручки)'],
    ['Самозанятый', pct(taxRules.regimes.self_employed.rate), `с оборота, лимит ${taxRules.regimes.self_employed.limitMrpPerMonth} МРП/мес`],
    ['ОУР — КПН', pct(taxRules.regimes.general.kpn.base), 'с прибыли (ТОО)'],
    ['НДС', pct(taxRules.vat.rate), `порог учёта ${taxRules.vat.registrationThresholdTenge} ₸/год`],
    ['ОПВ (из зарплаты)', pct(p.fromEmployee.opv.rate)],
    ['ВОСМС (из зарплаты)', pct(p.fromEmployee.vosms.rate)],
    ['ИПН (из зарплаты)', pct(p.fromEmployee.ipn.rate), `после вычета ${p.deductions.standardDeductionMrp} МРП`],
    ['ОПВР (работодатель)', pct(p.fromEmployer.opvr.rate)],
    ['СО (работодатель)', pct(p.fromEmployer.so.rate)],
    ['ООСМС (работодатель)', pct(p.fromEmployer.oosms.rate)],
    ['Соцналог (работодатель)', pct(p.fromEmployer.sn.rate), 'только на ОУР'],
    [],
    ['Правовая основа', { v: m.legalBasis, wrap: true }],
    ['Действует с', m.validFrom],
    ['Данные собраны', m.researchedOn],
    ['Источники', { v: m.sources.join('\n'), wrap: true }],
    [{ v: m.disclaimer, wrap: true }],
  );
  return { name: 'Допущения', widths: [34, 14, 14, 16, 70, 12], rows };
}

/** Лист «Финансирование»: параметры кредита, банковские метрики, график платежей. */
function financingSheet(financing) {
  const { params, loan, ownFunds, dscr, paybackMonth } = financing;
  const rows = [
    [bold('Финансирование проекта — аннуитетный кредит')],
    [],
    ['Сумма кредита', money(params.principal)],
    ['Ставка, годовых', pct(params.annualRate)],
    ['Срок, мес', params.termMonths],
    ['Собственные средства', money(ownFunds)],
    [],
    [bold('Показатели для банка')],
    ['Платёж, ₸/мес', money(loan.payment)],
    ['Переплата за срок', money(loan.totalInterest)],
    ['Покрытие платежа прибылью (DSCR)', dscr ?? '—'],
    ['Окупаемость собственных средств, мес', paybackMonth ?? 'не окупается на горизонте'],
    [],
    header(['Месяц', 'Платёж', 'Проценты', 'Тело', 'Остаток долга']),
  ];
  for (const r of loan.schedule) {
    rows.push([r.month, money(r.payment), money(r.interest), money(r.principal), money(r.balance)]);
  }
  return { name: 'Финансирование', widths: [38, 16, 14, 14, 16], rows };
}

/**
 * @param {object} niche     конфиг ниши
 * @param {object} result    результат runModel
 * @param {object} taxRules  налоговые правила (data/tax-rules-*.json)
 * @param {object} [opts]    { exportedOn: 'YYYY-MM-DD' (для детерминизма в тестах),
 *                             financing: { params, ...результат applyFinancing } }
 */
export function buildExcelSpec(niche, result, taxRules, opts = {}) {
  const exportedOn = opts.exportedOn ?? new Date().toISOString().slice(0, 10);
  const sheets = [
    summarySheet(niche, result, taxRules, exportedOn),
    pnlSheet(niche, result),
    capexSheet(niche, result),
  ];
  if (opts.financing) sheets.push(financingSheet(opts.financing));
  sheets.push(assumptionsSheet(niche, result, taxRules));
  return {
    filename: `finmodel-${niche.slug}-${result.inputs.regime}.xlsx`,
    sheets,
  };
}
