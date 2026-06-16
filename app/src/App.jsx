import { useMemo, useState } from 'react';
import { runModel } from '../../src/engine/model.js';
import { coffeeShop } from '../../src/niches/coffeeShop.js';
import taxRules from '../../data/tax-rules-2026.json';
import AssumptionSlider from './components/AssumptionSlider.jsx';
import CashflowChart from './components/CashflowChart.jsx';
import { tenge, compact, percent } from './lib/format.js';

const nf = new Intl.NumberFormat('ru-RU');

// Как показывать значение каждого допущения на слайдере
const DISPLAY = {
  avgCheck: { step: 50, unit: '₸', text: (v) => nf.format(v) },
  checksPerDay: { step: 1, unit: '', text: (v) => v },
  workDays: { step: 1, unit: '', text: (v) => v },
  areaSqm: { step: 1, unit: 'м²', text: (v) => v },
  rentPerSqm: { step: 500, unit: '₸/м²', text: (v) => nf.format(v) },
  staffCount: { step: 1, unit: '', text: (v) => v },
  salaryGross: { step: 5000, unit: '₸', text: (v) => nf.format(v) },
  foodcostRate: { step: 0.01, unit: '%', text: (v) => Math.round(v * 100) },
  rampUpMonths: { step: 1, unit: 'мес', text: (v) => v },
};

const REGIMES = [
  { key: 'self_employed', label: 'Самозанятый' },
  { key: 'simplified', label: 'Упрощёнка' },
  { key: 'general', label: 'ОУР' },
];

const defaults = Object.fromEntries(coffeeShop.assumptions.map((a) => [a.key, a.default]));

export default function App() {
  const [regime, setRegime] = useState('simplified');
  const [values, setValues] = useState(defaults);

  const overrides = useMemo(() => {
    const o = {};
    for (const a of coffeeShop.assumptions) if (values[a.key] !== a.default) o[a.key] = values[a.key];
    return o;
  }, [values]);

  const result = useMemo(
    () => runModel(coffeeShop, overrides, { regime, horizonMonths: 36, taxRules }),
    [overrides, regime],
  );

  const s = result.summary;
  const steady = result.months[result.months.length - 1];
  const setVal = (key, v) => setValues((prev) => ({ ...prev, [key]: v }));

  return (
    <>
      <div className="nav">
        <span className="logo">Фин<b>Модель</b></span>
        <span className="sp" />
        <a className="on">Ниши</a>
        <a>Юр-форма</a>
        <a>Роадмап</a>
        <span className="cta">Войти</span>
      </div>

      <div className="head">
        <div className="crumb">Ниши · Общепит</div>
        <h1>☕ Кофейня — финансовая модель</h1>
      </div>

      <div className="wrap">
        <div className="panel">
          <p className="pt">Налоговый режим</p>
          <div className="regime">
            {REGIMES.map((r) => (
              <span key={r.key} className={`chip${regime === r.key ? ' on' : ''}`} onClick={() => setRegime(r.key)}>
                {r.label}
              </span>
            ))}
          </div>

          <p className="pt">Допущения</p>
          {coffeeShop.assumptions.map((a) => {
            const d = DISPLAY[a.key];
            return (
              <AssumptionSlider
                key={a.key}
                def={a}
                value={values[a.key]}
                display={{ step: d.step, unit: d.unit, text: d.text(values[a.key]) }}
                onChange={(v) => setVal(a.key, v)}
                hint={a.key === 'checksPerDay' && s.breakEvenUnits ? `Безубыточность ≈ ${s.breakEvenUnits.value} ${s.breakEvenUnits.label}` : null}
              />
            );
          })}
        </div>

        <div className="right">
          <div className="kgrid">
            <div className="kpi"><div className="c">Старт</div><div className="b">{compact(s.initialInvestment)}</div></div>
            <div className="kpi"><div className="c">Прибыль/мес</div><div className="b">{compact(s.steadyStateNetProfit)}</div></div>
            <div className="kpi acc"><div className="c">Окупаемость</div><div className="b">{s.paybackMonth ? `${s.paybackMonth} мес` : '—'}</div></div>
            <div className="kpi"><div className="c">Рентабельность</div><div className="b">{percent(s.steadyStateMargin)}</div></div>
          </div>

          <div className="card">
            <div className="cardh"><span className="t">Накопленный денежный поток</span><span className="l">18 мес · ₸</span></div>
            <CashflowChart months={result.months} paybackMonth={s.paybackMonth} initialInvestment={s.initialInvestment} />
          </div>

          <div className="card">
            <div className="cardh"><span className="t">P&L — устойчивый месяц</span><span className="l">{REGIMES.find((r) => r.key === regime).label}</span></div>
            <div className="pnl">
              <span className="k">Выручка</span><span className="n">{tenge(steady.revenue)}</span>
              <span className="k neg">− Сырьё (фудкост)</span><span className="n neg">−{tenge(steady.opex.cogs)}</span>
              <span className="k neg">− Аренда</span><span className="n neg">−{tenge(steady.opex.rent)}</span>
              <span className="k neg">− ФОТ + взносы</span><span className="n neg">−{tenge(steady.opex.payroll)}</span>
              <span className="k neg">− Коммуналка + маркетинг</span><span className="n neg">−{tenge(steady.opex.utilities + steady.opex.marketing)}</span>
              <span className="k neg">− Налог</span><span className="n neg">−{tenge(steady.tax)}</span>
              <span className="k tot">Чистая прибыль</span><span className="n tot">{tenge(steady.netProfit)}</span>
            </div>
            {s.vat.registrationRequired && (
              <div className="warn">⚠ НДС обязателен при обороте {compact(s.vat.annualRevenue)} ₸/год (порог {compact(s.vat.thresholdTenge)} ₸)</div>
            )}
            <div className="note">
              Это превью на демо-допущениях. Дефолты по чеку и трафику оптимистичны — для своего проекта подставьте реальные цифры.
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
