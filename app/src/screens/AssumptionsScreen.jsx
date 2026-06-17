import { coffeeShop } from '../../../src/niches/coffeeShop.js';
import taxRules from '../../../data/tax-rules-2026.json';
import { num, tenge } from '../lib/format.js';

const CONF = {
  high: { label: 'высокая', cls: 'conf-high' },
  medium: { label: 'средняя', cls: 'conf-med' },
  low: { label: 'низкая', cls: 'conf-low' },
};

function fmtVal(unit, v) {
  switch (unit) {
    case 'tenge': return tenge(v);
    case 'sqm': return `${v} м²`;
    case 'rate': return `${Math.round(v * 100)}%`;
    case 'months': return `${v} мес`;
    default: return String(v);
  }
}

const pct = (r) => `${(r * 100).toFixed(1).replace(/[.,]0$/, '')}%`;

export default function AssumptionsScreen() {
  const m = taxRules._meta;
  const r = taxRules.regimes;
  const p = taxRules.payroll;

  const taxRows = [
    ['МРП (расчётный показатель)', tenge(taxRules.baseUnits.mrp.value), '—'],
    ['МЗП (минимальная зарплата)', tenge(taxRules.baseUnits.mzp.value), 'нижняя граница зарплаты'],
    ['Упрощёнка', pct(r.simplified.rate), 'с оборота (выручки)'],
    ['Самозанятый', pct(r.self_employed.rate), 'с оборота, лимит 300 МРП/мес'],
    ['ОУР — КПН', pct(r.general.kpn.base), 'с прибыли (ТОО)'],
    ['НДС', pct(taxRules.vat.rate), `порог учёта ${tenge(taxRules.vat.registrationThresholdTenge)}`],
    ['ОПВ (из зарплаты)', pct(p.fromEmployee.opv.rate), 'пенсионные взносы работника'],
    ['ВОСМС (из зарплаты)', pct(p.fromEmployee.vosms.rate), 'медстрахование работника'],
    ['ИПН (из зарплаты)', pct(p.fromEmployee.ipn.rate), `после вычета ${p.deductions.standardDeductionMrp} МРП`],
    ['ОПВР (работодатель)', pct(p.fromEmployer.opvr.rate), 'сверх зарплаты'],
    ['СО (работодатель)', pct(p.fromEmployer.so.rate), 'сверх зарплаты'],
    ['ООСМС (работодатель)', pct(p.fromEmployer.oosms.rate), 'сверх зарплаты'],
    ['Соцналог (работодатель)', pct(p.fromEmployer.sn.rate), 'только на ОУР; на упрощёнке не платится'],
  ];

  return (
    <>
      <div className="head">
        <div className="crumb">Кофейня · прозрачность модели</div>
        <h1>Допущения модели</h1>
        <p className="crumb">Откуда взялись значения по умолчанию и границы. Любой параметр можно изменить на экране модели.</p>
      </div>

      <div className="wrap-single">
        <div className="card">
          <p className="pt">Параметры расчёта</p>
          <table className="atable">
            <thead>
              <tr><th>Параметр</th><th>По умолчанию</th><th>Диапазон</th><th>Источник / обоснование</th><th>Уверенность</th></tr>
            </thead>
            <tbody>
              {coffeeShop.assumptions.map((a) => (
                <tr key={a.key}>
                  <td className="nm">{a.label.replace(/,.*$/, '')}</td>
                  <td className="tn">{fmtVal(a.unit, a.default)}</td>
                  <td className="tn rng">{fmtVal(a.unit, a.min)} – {fmtVal(a.unit, a.max)}</td>
                  <td className="src">{a.source}</td>
                  <td><span className={`conf ${CONF[a.confidence].cls}`}>{CONF[a.confidence].label}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <p className="pt">Стартовые вложения (CAPEX)</p>
          <table className="atable">
            <thead><tr><th>Статья</th><th>Сумма</th><th>Источник</th></tr></thead>
            <tbody>
              {coffeeShop.capex.map((c) => (
                <tr key={c.key}>
                  <td className="nm">{c.label}</td>
                  <td className="tn">{tenge(c.default)}</td>
                  <td className="src">{c.source}</td>
                </tr>
              ))}
              <tr>
                <td className="nm">Резерв на непредвиденное</td>
                <td className="tn">+{Math.round(coffeeShop.reserveRate * 100)}%</td>
                <td className="src">Рекомендация бизнес-планов — закладывать запас к смете</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="card">
          <p className="pt">Налоговые параметры — Казахстан, {taxRules._meta.year}</p>
          <table className="atable">
            <thead><tr><th>Показатель</th><th>Значение</th><th>Примечание</th></tr></thead>
            <tbody>
              {taxRows.map((row) => (
                <tr key={row[0]}>
                  <td className="nm">{row[0]}</td>
                  <td className="tn">{row[1]}</td>
                  <td className="src">{row[2]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="meta-block">
            <p><b>Правовая основа:</b> {m.legalBasis}</p>
            <p><b>Действует с:</b> {m.validFrom} · <b>данные собраны:</b> {m.researchedOn}</p>
            <p><b>Источники:</b></p>
            <ul>
              {m.sources.map((s) => (
                <li key={s}><a href={s} target="_blank" rel="noreferrer">{s.replace(/^https?:\/\//, '').split('/')[0]}</a></li>
              ))}
            </ul>
            <p className="disc">{m.disclaimer}</p>
          </div>
        </div>
      </div>
    </>
  );
}
