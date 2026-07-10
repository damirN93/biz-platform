import { useMemo, useState } from 'react';
import { runModel } from '../../../src/engine/model.js';
import { payrollBreakdown } from '../../../src/engine/tax.js';
import { applyFinancing } from '../../../src/engine/financing.js';
import { buildExcelSpec } from '../../../src/export/excelSpec.js';
import { coffeeShop } from '../../../src/niches/coffeeShop.js';
import taxRules from '../../../data/tax-rules-2026.json';
import AssumptionSlider from '../components/AssumptionSlider.jsx';
import NumberField from '../components/NumberField.jsx';
import CashflowChart from '../components/CashflowChart.jsx';
import BankPlan from '../components/BankPlan.jsx';
import BusinessScene from '../components/BusinessScene.jsx';
import { tenge, percent } from '../lib/format.js';
import { FORMS, REGIMES, REGIME_LABEL } from '../../../src/lib/labels.js';

const DISPLAY = {
  avgCheck: { step: 50, unit: '₸' },
  checksPerDay: { step: 1 },
  workDays: { step: 1, unit: 'дн' },
  areaSqm: { step: 1, unit: 'м²' },
  rentPerSqm: { step: 500, unit: '₸/м²' },
  staffCount: { step: 1 },
  salaryGross: { step: 5000, unit: '₸' },
  foodcostRate: { step: 0.01, unit: '%', toInput: (v) => Math.round(v * 100), fromInput: (n) => n / 100 },
  utilities: { step: 5000, unit: '₸' },
  marketing: { step: 5000, unit: '₸' },
  rampUpMonths: { step: 1, unit: 'мес' },
};

const SECTIONS = [
  { title: 'Доход', keys: ['avgCheck', 'checksPerDay', 'workDays'] },
  { title: 'Помещение', keys: ['areaSqm', 'rentPerSqm'] },
  { title: 'Персонал', keys: ['staffCount', 'salaryGross'] },
  { title: 'Текущие расходы', keys: ['foodcostRate', 'utilities', 'marketing'] },
];

const defaults = Object.fromEntries(coffeeShop.assumptions.map((a) => [a.key, a.default]));
const capexDefaults = Object.fromEntries(coffeeShop.capex.map((c) => [c.key, c.default]));
const byKey = Object.fromEntries(coffeeShop.assumptions.map((a) => [a.key, a]));

function monthsWord(n) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return 'месяц';
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'месяца';
  return 'месяцев';
}

export default function ModelScreen() {
  const [regime, setRegime] = useState('simplified');
  const [legalForm, setLegalForm] = useState('ip');
  const [values, setValues] = useState(defaults);
  const [capex, setCapex] = useState(capexDefaults);
  // Кредит: дефолты — ~70% старта, рыночная ставка 21% (база НБ РК 17% + 4 п.п.,
  // источники в docs/financing.md), срок 36 мес
  const [finOn, setFinOn] = useState(false);
  const [loanPrincipal, setLoanPrincipal] = useState(6_000_000);
  const [loanRate, setLoanRate] = useState(0.21);
  const [loanTerm, setLoanTerm] = useState(36);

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

  const financing = useMemo(() => {
    if (!finOn || loanPrincipal <= 0 || loanTerm < 1) return null;
    const params = { principal: loanPrincipal, annualRate: loanRate, termMonths: loanTerm };
    return { params, ...applyFinancing(result, params) };
  }, [finOn, loanPrincipal, loanRate, loanTerm, result]);

  // Сцена «бизнес вживую»: привязка слоёв к параметрам модели (для новой ниши
  // здесь меняется маппинг, сам компонент сцены переиспользуется)
  const scene = {
    room: values.areaSqm > 0 && values.rentPerSqm > 0,
    renovation: capex.renovation > 0,
    equipment: capex.equipment > 0,
    stock: capex.initStock > 0,
    signage: values.marketing > 0 || capex.launchAds > 0,
    staffCount: values.staffCount,
    trafficLevel: values.checksPerDay <= 0 ? 0 : values.checksPerDay < 60 ? 1 : values.checksPerDay < 150 ? 2 : 3,
    profitable: steady.netProfit > 0,
  };
  const sceneHints = [
    !scene.room && 'нет помещения — заложите аренду и площадь',
    scene.room && !scene.renovation && 'без ремонта',
    scene.room && !scene.equipment && 'нет оборудования',
    scene.room && !scene.stock && 'нет первой закупки — нечего продавать',
    !scene.signage && 'нет вывески — заложите маркетинг',
    scene.staffCount <= 0 && 'некому работать — добавьте сотрудников',
    !scene.profitable && 'при этих параметрах бизнес убыточен',
  ].filter(Boolean);

  // exceljs тяжёлый (~900 КБ) — грузим его отдельным чанком только при выгрузке
  const onExport = async () => {
    const { downloadExcel } = await import('../lib/exportExcel.js');
    await downloadExcel(buildExcelSpec(coffeeShop, result, taxRules, { financing }));
  };

  // Вердикт: окупается / прибыльна, но не окупается / убыточна
  const verdict = s.paybackMonth
    ? {
        cls: 'ok',
        icon: '✓',
        title: `Окупается за ${s.paybackMonth} ${monthsWord(s.paybackMonth)}`,
        sub: s.breakEvenUnits
          ? `безубыточность ≈ ${String(s.breakEvenUnits.value).replace('.', ',')} ${s.breakEvenUnits.label} · выход на план за ${values.rampUpMonths} мес`
          : `выход на план за ${values.rampUpMonths} мес`,
      }
    : s.steadyStateNetProfit > 0
      ? {
          cls: 'bad',
          icon: '!',
          title: 'Не окупается за 36 месяцев',
          sub: 'прибыль есть, но она не покрывает стартовые вложения на горизонте расчёта',
        }
      : {
          cls: 'bad',
          icon: '!',
          title: 'Убыточна при этих параметрах',
          sub: 'месячные расходы и налоги выше выручки — измените допущения',
        };

  const hints = {
    salaryGross: `На руки ≈ ${tenge(bd.net)} · бизнесу ≈ ${tenge(bd.totalCost)}`,
    foodcostRate: `Зёрна, молоко, стаканы: ≈ ${tenge(foodcostAmount)}/мес`,
  };

  const renderField = (key) => (
    <AssumptionSlider
      key={key}
      def={byKey[key]}
      value={values[key]}
      display={DISPLAY[key]}
      onChange={(v) => setVal(key, v)}
      hint={hints[key]}
    />
  );

  return (
    <>
      <div className="head model-head">
        <div>
          <div className="crumb">Ниши · Общепит</div>
          <h1>☕ Кофейня — финансовая модель</h1>
        </div>
        <div className="seg">
          <span className="lbl">Форма</span>
          {FORMS.map((f) => (
            <span key={f.key} className={`chip${legalForm === f.key ? ' on' : ''}`} onClick={() => setLegalForm(f.key)}>
              {f.label}
            </span>
          ))}
          <span className="lbl seg-gap">Режим</span>
          {REGIMES.map((r) => (
            <span key={r.key} className={`chip${regime === r.key ? ' on' : ''}`} onClick={() => setRegime(r.key)}>
              {r.label}
            </span>
          ))}
        </div>
      </div>

      <div className="model-body">
        <div className={`hero ${verdict.cls}`}>
          <div className="vb">{verdict.icon}</div>
          <div>
            <div className="htitle">{verdict.title}</div>
            <div className="hsub">{verdict.sub}</div>
          </div>
          <div className="metrics">
            <div className="metric"><div className="c">Старт</div><div className="b">{tenge(s.initialInvestment)}</div></div>
            <div className="metric"><div className="c">Прибыль/мес</div><div className="b">{tenge(s.steadyStateNetProfit)}</div></div>
            <div className="metric"><div className="c">Рентабельность</div><div className="b">{percent(s.steadyStateMargin)}</div></div>
            <div className="metric">
              <div className="c">НДС</div>
              <div className={`b${s.vat.registrationRequired ? ' warn' : ' calm'}`}>
                {s.vat.registrationRequired ? 'обязателен' : 'не требуется'}
              </div>
            </div>
          </div>
        </div>

        <div className="cols">
          <div className="card">
            <p className="pt">Параметры</p>
            {SECTIONS.map((sec, i) => (
              <div key={sec.title}>
                <div className="sec-h"><span className="i">{i + 1}</span>{sec.title}</div>
                <div className="grid2">{sec.keys.map(renderField)}</div>
              </div>
            ))}
            <div className="sec-h"><span className="i">{SECTIONS.length + 1}</span>Стартовые вложения</div>
            <div className="capex-block">
              {coffeeShop.capex.map((c) => (
                <div className="capex-row" key={c.key}>
                  <label>{c.label}</label>
                  <NumberField className="capex-input" value={capex[c.key]} onChange={(v) => setCap(c.key, v)} />
                </div>
              ))}
              <div className="capex-total"><span>Итого вложений (+резерв 30%)</span><span>{tenge(s.initialInvestment)}</span></div>
            </div>
            <div className="grid2" style={{ marginTop: 14 }}>{renderField('rampUpMonths')}</div>

            <div className="sec-h"><span className="i">{SECTIONS.length + 2}</span>Финансирование</div>
            <div className="fin-toggle">
              <span className={`chip${!finOn ? ' on' : ''}`} onClick={() => setFinOn(false)}>Свои деньги</span>
              <span className={`chip${finOn ? ' on' : ''}`} onClick={() => setFinOn(true)}>С кредитом</span>
            </div>
            {finOn && (
              <>
                <div className="grid2" style={{ marginTop: 12 }}>
                  <div className="f-h"><span className="f-l">Сумма кредита</span><span className="f-in"><NumberField value={loanPrincipal} onChange={setLoanPrincipal} /><span className="u">₸</span></span></div>
                  <div className="f-h"><span className="f-l">Ставка</span><span className="f-in"><NumberField value={Math.round(loanRate * 100)} onChange={(n) => setLoanRate(n / 100)} /><span className="u">% год</span></span></div>
                  <div className="f-h"><span className="f-l">Срок</span><span className="f-in"><NumberField value={loanTerm} onChange={setLoanTerm} /><span className="u">мес</span></span></div>
                </div>
                {financing ? (
                  <>
                    <div className="fin-out">
                      <div className="kv2"><span>Платёж по кредиту</span><b>{tenge(financing.loan.payment)}/мес</b></div>
                      <div className="kv2"><span>Своих денег на старт</span><b>{tenge(financing.ownFunds)}</b></div>
                      <div className="kv2"><span>Переплата за {loanTerm} мес</span><b>{tenge(financing.loan.totalInterest)}</b></div>
                      <div className="kv2">
                        <span>Покрытие платежа прибылью (DSCR)</span>
                        <b className={financing.dscr >= 1.2 ? 'good' : 'risk'}>{String(financing.dscr).replace('.', ',')}×</b>
                      </div>
                    </div>
                    <div className="hint">
                      Банки обычно ждут DSCR ≥ 1,2. Ставка 21% ≈ базовая НБ РК (17%, июнь 2026) + маржа; с господдержкой Даму — от 7%.
                      График платежей попадёт в Excel отдельным листом.
                    </div>
                  </>
                ) : (
                  <div className="hint">Укажите сумму кредита и срок в месяцах.</div>
                )}
              </>
            )}
          </div>

          <div className="right">
            <div className="card">
              <div className="cardh"><span className="t">Ваш бизнес — вживую</span><span className="l">сцена меняется вместе с параметрами</span></div>
              <BusinessScene {...scene} />
              <div className="scene-hints">
                {sceneHints.length === 0 ? (
                  <span className="shint ok">✓ всё на месте — бизнес работает</span>
                ) : (
                  sceneHints.map((h) => <span key={h} className="shint">{h}</span>)
                )}
              </div>
            </div>

            <div className="card">
              <div className="cardh"><span className="t">Накопленный денежный поток</span><span className="l">18 мес · ₸</span></div>
              <CashflowChart months={result.months} paybackMonth={s.paybackMonth} initialInvestment={s.initialInvestment} />

              <div className="cardh pnl-h"><span className="t">P&L — устойчивый месяц</span><span className="l">{REGIME_LABEL[regime]}</span></div>
              <div className="pnl">
                <span className="k">Выручка</span><span className="n">{tenge(steady.revenue)}</span>
                <span className="k neg">Сырьё (фудкост)</span><span className="n neg">{tenge(-steady.opex.cogs)}</span>
                <span className="k neg">Аренда</span><span className="n neg">{tenge(-steady.opex.rent)}</span>
                <span className="k neg">ФОТ + взносы</span><span className="n neg">{tenge(-steady.opex.payroll)}</span>
                <span className="k neg">Коммуналка + маркетинг</span><span className="n neg">{tenge(-(steady.opex.utilities + steady.opex.marketing))}</span>
                <span className="k neg">Налог</span><span className="n neg">{tenge(-steady.tax)}</span>
                <span className="k tot">Чистая прибыль</span><span className="n tot">{tenge(steady.netProfit)}</span>
              </div>

              {regime === 'general' && (
                <div className="hint" style={{ marginTop: 10 }}>
                  На ОУР {legalForm === 'ip' ? 'ИП платит ИПН 10% с прибыли' : 'ТОО платит КПН 20% с прибыли'}. На упрощёнке форма на налог не влияет.
                </div>
              )}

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
              {financing
                ? '5 листов: сводка, P&L на 36 месяцев, инвестиции, график кредита с DSCR, допущения с источниками'
                : '4 листа: сводка, P&L на 36 месяцев, инвестиции, допущения с источниками'}
            </div>
            <button className="print-btn" onClick={() => window.print()}>
              🖨 Бизнес-план для банка (PDF)
            </button>
            <div className="note" style={{ textAlign: 'center' }}>
              печатная форма для заявки в банк или Даму — сохраните как PDF в диалоге печати
            </div>
          </div>
        </div>
      </div>

      <div className="print-only">
        <BankPlan
          niche={coffeeShop}
          result={result}
          financing={financing}
          taxRules={taxRules}
          regime={regime}
          legalForm={legalForm}
        />
      </div>
    </>
  );
}
