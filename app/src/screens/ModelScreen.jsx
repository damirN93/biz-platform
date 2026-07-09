import { useMemo, useState } from 'react';
import { runModel } from '../../../src/engine/model.js';
import { payrollBreakdown } from '../../../src/engine/tax.js';
import { buildExcelSpec } from '../../../src/export/excelSpec.js';
import { coffeeShop } from '../../../src/niches/coffeeShop.js';
import taxRules from '../../../data/tax-rules-2026.json';
import AssumptionSlider from '../components/AssumptionSlider.jsx';
import NumberField from '../components/NumberField.jsx';
import CashflowChart from '../components/CashflowChart.jsx';
import { tenge, percent } from '../lib/format.js';
import { FORMS, REGIMES, REGIME_LABEL } from '../../../src/lib/labels.js';

const nf = new Intl.NumberFormat('ru-RU');

const DISPLAY = {
  avgCheck: { step: 50, unit: '₸', text: (v) => nf.format(v) },
  checksPerDay: { step: 1, unit: '', text: (v) => v },
  workDays: { step: 1, unit: '', text: (v) => v },
  areaSqm: { step: 1, unit: 'м²', text: (v) => v },
  rentPerSqm: { step: 500, unit: '₸/м²', text: (v) => nf.format(v) },
  staffCount: { step: 1, unit: '', text: (v) => v },
  salaryGross: { step: 5000, unit: '₸', text: (v) => nf.format(v) },
  foodcostRate: { step: 0.01, unit: '%', text: (v) => Math.round(v * 100) },
  utilities: { step: 5000, unit: '₸', text: (v) => nf.format(v) },
  marketing: { step: 5000, unit: '₸', text: (v) => nf.format(v) },
  rampUpMonths: { step: 1, unit: 'мес', text: (v) => v },
};

// Поля раскрываются группами, а не все сразу
const STEPS = [
  { title: 'Доход', keys: ['avgCheck', 'checksPerDay', 'workDays'] },
  { title: 'Помещение', keys: ['areaSqm', 'rentPerSqm'] },
  { title: 'Персонал', keys: ['staffCount', 'salaryGross'] },
  { title: 'Текущие расходы', keys: ['foodcostRate', 'utilities', 'marketing'] },
  { title: 'Стартовые вложения', keys: ['__capex__', 'rampUpMonths'] },
];

const defaults = Object.fromEntries(coffeeShop.assumptions.map((a) => [a.key, a.default]));
const capexDefaults = Object.fromEntries(coffeeShop.capex.map((c) => [c.key, c.default]));
const byKey = Object.fromEntries(coffeeShop.assumptions.map((a) => [a.key, a]));

export default function ModelScreen() {
  const [regime, setRegime] = useState('simplified');
  const [legalForm, setLegalForm] = useState('ip');
  const [values, setValues] = useState(defaults);
  const [capex, setCapex] = useState(capexDefaults);
  const [revealed, setRevealed] = useState(1);

  const overrides = useMemo(() => {
    const o = {};
    for (const a of coffeeShop.assumptions) if (values[a.key] !== a.default) o[a.key] = values[a.key];
    return o;
  }, [values]);

  const capexOverrides = useMemo(() => {
    const o = {};
    for (const c of coffeeShop.capex) if (capex[c.key] !== c.default) o[c.key] = capex[c.key];
    return o;
  }, [capex]);

  const result = useMemo(
    () => runModel(coffeeShop, overrides, { regime, legalForm, horizonMonths: 36, taxRules, capexOverrides }),
    [overrides, regime, legalForm, capexOverrides],
  );

  const s = result.summary;
  const steady = result.months[result.months.length - 1];
  const setVal = (key, v) => setValues((prev) => ({ ...prev, [key]: v }));
  const setCap = (key, v) => setCapex((prev) => ({ ...prev, [key]: v }));

  const bd = payrollBreakdown(values.salaryGross, regime, legalForm, taxRules);
  const foodcostAmount = result.plannedRevenue * values.foodcostRate;

  // exceljs тяжёлый (~900 КБ) — грузим его отдельным чанком только при выгрузке
  const onExport = async () => {
    const { downloadExcel } = await import('../lib/exportExcel.js');
    await downloadExcel(buildExcelSpec(coffeeShop, result, taxRules));
  };

  const renderField = (key) => {
    if (key === '__capex__') {
      return (
        <div key="capex" className="capex-block">
          {coffeeShop.capex.map((c) => (
            <div className="capex-row" key={c.key}>
              <label>{c.label}</label>
              <NumberField className="capex-input" value={capex[c.key]} onChange={(v) => setCap(c.key, v)} />
            </div>
          ))}
          <div className="capex-total"><span>Итого вложений (+резерв 30%)</span><span>{tenge(s.initialInvestment)}</span></div>
        </div>
      );
    }
    const a = byKey[key];
    const d = DISPLAY[key];
    let hint = null;
    if (key === 'checksPerDay' && s.breakEvenUnits) hint = `Безубыточность ≈ ${s.breakEvenUnits.value} ${s.breakEvenUnits.label}`;
    if (key === 'salaryGross') hint = `На руки ≈ ${tenge(bd.net)} · налоги/взносы ≈ ${tenge(bd.employeeTotal + bd.employerTotal)} · бизнесу ≈ ${tenge(bd.totalCost)}`;
    if (key === 'foodcostRate') hint = `Зёрна, молоко, стаканы, выпечка: ${percent(values.foodcostRate)} выручки ≈ ${tenge(foodcostAmount)}/мес`;
    return (
      <AssumptionSlider
        key={key}
        def={a}
        value={values[key]}
        display={{ step: d.step, unit: d.unit, text: d.text(values[key]) }}
        onChange={(v) => setVal(key, v)}
        hint={hint}
      />
    );
  };

  return (
    <>
      <div className="head">
        <div className="crumb">Ниши · Общепит</div>
        <h1>☕ Кофейня — финансовая модель</h1>
      </div>

      <div className="wrap">
        <div className="panel">
          <p className="pt">Форма</p>
          <div className="regime">
            {FORMS.map((f) => (
              <span key={f.key} className={`chip${legalForm === f.key ? ' on' : ''}`} onClick={() => setLegalForm(f.key)}>
                {f.label}
              </span>
            ))}
          </div>

          <p className="pt">Налоговый режим</p>
          <div className="regime">
            {REGIMES.map((r) => (
              <span key={r.key} className={`chip${regime === r.key ? ' on' : ''}`} onClick={() => setRegime(r.key)}>
                {r.label}
              </span>
            ))}
          </div>
          {regime === 'general' && (
            <div className="hint" style={{ marginTop: -8, marginBottom: 12 }}>
              На ОУР {legalForm === 'ip' ? 'ИП платит ИПН 10% с прибыли' : 'ТОО платит КПН 20% с прибыли'}. На упрощёнке форма на налог не влияет.
            </div>
          )}

          <div className="step-counter">Шаг {Math.min(revealed, STEPS.length)} из {STEPS.length} · заполняйте по порядку</div>

          {STEPS.slice(0, revealed).map((step, i) => (
            <div className="step-group" key={step.title}>
              <p className="step-title"><span className="n">{i + 1}</span>{step.title}</p>
              {step.keys.map(renderField)}
            </div>
          ))}

          {revealed < STEPS.length ? (
            <>
              <button className="next-btn" onClick={() => setRevealed((r) => r + 1)}>
                Далее: {STEPS[revealed].title} →
              </button>
              <button className="reveal-all" onClick={() => setRevealed(STEPS.length)}>показать все поля сразу</button>
            </>
          ) : null}
        </div>

        <div className="right">
          <div className="kgrid">
            <div className="kpi"><div className="c">Старт</div><div className="b">{tenge(s.initialInvestment)}</div></div>
            <div className="kpi"><div className="c">Прибыль/мес</div><div className="b">{tenge(s.steadyStateNetProfit)}</div></div>
            <div className="kpi acc"><div className="c">Окупаемость</div><div className="b">{s.paybackMonth ? `${s.paybackMonth} мес` : '—'}</div></div>
            <div className="kpi"><div className="c">Рентабельность</div><div className="b">{percent(s.steadyStateMargin)}</div></div>
          </div>

          <div className="card">
            <div className="cardh"><span className="t">Накопленный денежный поток</span><span className="l">18 мес · ₸</span></div>
            <CashflowChart months={result.months} paybackMonth={s.paybackMonth} initialInvestment={s.initialInvestment} />
          </div>

          <div className="card">
            <div className="cardh"><span className="t">P&L — устойчивый месяц</span><span className="l">{REGIME_LABEL[regime]}</span></div>
            <div className="pnl">
              <span className="k">Выручка</span><span className="n">{tenge(steady.revenue)}</span>
              <span className="k neg">Сырьё (фудкост)</span><span className="n neg">{tenge(-steady.opex.cogs)}</span>
              <span className="k neg">Аренда</span><span className="n neg">{tenge(-steady.opex.rent)}</span>
              <span className="k neg">ФОТ + взносы</span><span className="n neg">{tenge(-steady.opex.payroll)}</span>
              <span className="k neg">Коммуналка + маркетинг</span><span className="n neg">{tenge(-(steady.opex.utilities + steady.opex.marketing))}</span>
              <span className="k neg">Налог</span><span className="n neg">{tenge(-steady.tax)}</span>
              <span className="k tot">Чистая прибыль</span><span className="n tot">{tenge(steady.netProfit)}</span>
            </div>

            <details className="explain">
              <summary>Как считается налог?</summary>
              <p>
                Упрощёнка и самозанятый — {percent(taxRules.regimes.simplified.rate)} с оборота (выручки).
                ОУР — 20% КПН с прибыли (другая база), плюс соцналог 6% к ФОТ. Поэтому при смене режима строка налога меняется.
              </p>
            </details>

            {s.vat.registrationRequired && (
              <div className="warn">⚠ НДС обязателен при обороте {tenge(s.vat.annualRevenue)}/год (порог {tenge(s.vat.thresholdTenge)})</div>
            )}
            <div className="note">
              Затраты указаны как денежные суммы (с НДС, как платит неплательщик НДС). Полный расчёт НДС для оборотов выше порога — в работе; пока прибыль для таких сценариев слегка завышена.
            </div>
          </div>

          <button className="export-btn" onClick={onExport}>
            ⬇ Скачать модель в Excel
          </button>
          <div className="note" style={{ textAlign: 'center' }}>
            4 листа: сводка, P&L на 36 месяцев, инвестиции, допущения с источниками
          </div>
        </div>
      </div>
    </>
  );
}
