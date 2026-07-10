import { tenge, percent } from '../lib/format.js';
import { FORM_LABEL, REGIME_LABEL } from '../../../src/lib/labels.js';

// Печатная форма «Бизнес-план для банка»: скрыта на экране, показывается при
// печати (Ctrl+P / кнопка на экране модели) — браузер сохраняет её в PDF.
// Числа и структура — ровно из результата движка, без собственных расчётов;
// единственная агрегация — суммы по годам из помесячного прогноза.

function aggregateYears(result, financing) {
  const cumSource = financing ? financing.months : result.months;
  const years = [];
  for (let y = 0; y * 12 < result.months.length; y++) {
    const chunk = result.months.slice(y * 12, (y + 1) * 12);
    years.push({
      year: y + 1,
      revenue: chunk.reduce((s, m) => s + m.revenue, 0),
      netProfit: chunk.reduce((s, m) => s + m.netProfit, 0),
      debtService: financing
        ? cumSource.slice(y * 12, (y + 1) * 12).reduce((s, m) => s + m.debtService, 0)
        : 0,
      cumulative: cumSource[Math.min((y + 1) * 12, cumSource.length) - 1].cumulativeCashFlow,
    });
  }
  return years;
}

export default function BankPlan({ niche, result, financing, taxRules, regime, legalForm }) {
  const s = result.summary;
  const steady = result.months[result.months.length - 1];
  const years = aggregateYears(result, financing);
  const today = new Date().toISOString().slice(0, 10);
  const m = taxRules._meta;

  return (
    <div className="bp">
      <div className="bp-head">
        <h1>Бизнес-план: {niche.name}</h1>
        <p className="bp-meta">
          {FORM_LABEL[legalForm]} · налоговый режим «{REGIME_LABEL[regime]}» · горизонт {result.inputs.horizonMonths} мес · подготовлено {today}
        </p>
      </div>

      <section>
        <h2>1. Резюме проекта</h2>
        <table>
          <tbody>
            <tr><td>Стартовые вложения (с резервом {Math.round((niche.reserveRate ?? 0) * 100)}%)</td><td>{tenge(s.initialInvestment)}</td></tr>
            {financing && (
              <>
                <tr><td>— собственные средства</td><td>{tenge(financing.ownFunds)}</td></tr>
                <tr><td>— заёмные средства (кредит)</td><td>{tenge(financing.params.principal)}</td></tr>
              </>
            )}
            <tr><td>Плановая выручка</td><td>{tenge(s.plannedMonthlyRevenue)} / мес</td></tr>
            <tr><td>Чистая прибыль (устойчивый месяц)</td><td>{tenge(s.steadyStateNetProfit)} / мес</td></tr>
            <tr><td>Рентабельность по чистой прибыли</td><td>{percent(s.steadyStateMargin)}</td></tr>
            <tr><td>Срок окупаемости {financing ? 'собственных средств' : 'вложений'}</td><td>{(financing ? financing.paybackMonth : s.paybackMonth) ?? 'не окупается на горизонте'} мес</td></tr>
            {s.breakEvenRevenueMonthly !== null && (
              <tr><td>Точка безубыточности</td><td>{tenge(s.breakEvenRevenueMonthly)} / мес{s.breakEvenUnits ? ` (≈ ${String(s.breakEvenUnits.value).replace('.', ',')} ${s.breakEvenUnits.label})` : ''}</td></tr>
            )}
            {financing && financing.dscr !== null && (
              <tr><td>Покрытие платежа по кредиту прибылью (DSCR)</td><td>{String(financing.dscr).replace('.', ',')}×</td></tr>
            )}
          </tbody>
        </table>
      </section>

      <section>
        <h2>2. Инвестиционный план</h2>
        <table>
          <thead><tr><th>Статья</th><th>Сумма</th></tr></thead>
          <tbody>
            {result.capex.breakdown.map((c) => (
              <tr key={c.key}><td>{c.label}</td><td>{tenge(c.amount)}</td></tr>
            ))}
            <tr><td>Резерв на непредвиденные расходы</td><td>{tenge(result.capex.reserve)}</td></tr>
            <tr className="bp-total"><td>Итого</td><td>{tenge(s.initialInvestment)}</td></tr>
          </tbody>
        </table>
      </section>

      <section>
        <h2>3. Операционная модель (устойчивый месяц)</h2>
        <table>
          <tbody>
            <tr><td>Выручка</td><td>{tenge(steady.revenue)}</td></tr>
            {niche.opex.map((o) => (
              <tr key={o.key}><td>{o.label}</td><td>{tenge(-steady.opex[o.key])}</td></tr>
            ))}
            <tr><td>Налог ({REGIME_LABEL[regime]})</td><td>{tenge(-steady.tax)}</td></tr>
            <tr className="bp-total"><td>Чистая прибыль</td><td>{tenge(steady.netProfit)}</td></tr>
          </tbody>
        </table>
      </section>

      {financing && (
        <section>
          <h2>4. Финансирование</h2>
          <table>
            <tbody>
              <tr><td>Сумма кредита</td><td>{tenge(financing.params.principal)}</td></tr>
              <tr><td>Ставка</td><td>{percent(financing.params.annualRate)} годовых</td></tr>
              <tr><td>Срок</td><td>{financing.params.termMonths} мес (аннуитет)</td></tr>
              <tr><td>Платёж</td><td>{tenge(financing.loan.payment)} / мес</td></tr>
              <tr><td>Переплата за срок</td><td>{tenge(financing.loan.totalInterest)}</td></tr>
              <tr><td>DSCR (прибыль / платёж)</td><td>{financing.dscr === null ? '—' : `${String(financing.dscr).replace('.', ',')}×`}</td></tr>
            </tbody>
          </table>
          <p className="bp-note">Полный график платежей — в Excel-приложении, лист «Финансирование».</p>
        </section>
      )}

      <section>
        <h2>{financing ? '5' : '4'}. Прогноз денежного потока по годам</h2>
        <table className="bp-years">
          <thead>
            <tr><th>Год</th><th>Выручка</th><th>Чистая прибыль</th>{financing ? <th>Платежи по кредиту</th> : null}<th>Накопленный поток, конец года</th></tr>
          </thead>
          <tbody>
            {years.map((y) => (
              <tr key={y.year}>
                <td>{y.year}</td>
                <td>{tenge(y.revenue)}</td>
                <td>{tenge(y.netProfit)}</td>
                {financing ? <td>{tenge(y.debtService)}</td> : null}
                <td>{tenge(y.cumulative)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="bp-note">
          Первый год учитывает выход на плановую выручку за {result.inputs.assumptions.rampUpMonths} мес.
          {s.vat.registrationRequired && ' Плановый оборот превышает порог постановки на учёт по НДС.'}
        </p>
      </section>

      <section>
        <h2>{financing ? '6' : '5'}. Основания расчёта</h2>
        <p className="bp-note">
          Налоговые параметры — {m.legalBasis} (действует с {m.validFrom}, данные проверены {m.researchedOn}).
          Рыночные допущения (средний чек, аренда, зарплаты, фудкост) основаны на открытых данных РК 2026
          с указанием источников — полный перечень в Excel-приложении, лист «Допущения».
        </p>
        <p className="bp-disc">{m.disclaimer}</p>
        <p className="bp-footer">Сформировано на платформе ФинМодель · {today}</p>
      </section>
    </div>
  );
}
