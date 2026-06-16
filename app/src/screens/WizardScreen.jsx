import { useState } from 'react';
import { wizardQuestions } from '../../../src/engine/legalWizard.js';
import { compact } from '../lib/format.js';

const FORM_LABEL = { ip: 'ИП', too: 'ТОО' };
const REGIME_LABEL = { self_employed: 'Самозанятый', simplified: 'Упрощёнка', general: 'ОУР' };

const PRESETS = {
  annualRevenue: [
    { v: 10_000_000, l: '10 млн' },
    { v: 30_000_000, l: '30 млн' },
    { v: 50_000_000, l: '50 млн' },
  ],
  employees: [
    { v: 0, l: 'Нет' },
    { v: 1, l: '1' },
    { v: 2, l: '2' },
    { v: 5, l: '5+' },
  ],
};

export default function WizardScreen({ answers, setAnswers, recommendation, onGoToRoadmap }) {
  const [step, setStep] = useState(0);
  const total = wizardQuestions.length;
  const q = wizardQuestions[step];
  const value = answers[q.key];
  const set = (v) => setAnswers((prev) => ({ ...prev, [q.key]: v }));

  const rec = recommendation;

  return (
    <>
      <div className="head">
        <h1>Какую форму и налог выбрать?</h1>
        <p className="crumb">8 вопросов — рекомендация ИП/ТОО и налогового режима для РК 2026</p>
      </div>

      <div className="wrap wrap-wizard">
        <div className="card">
          <div className="bar"><i style={{ width: `${((step + 1) / total) * 100}%` }} /></div>
          <div className="prog">Вопрос {step + 1} из {total}</div>
          <p className="q">{q.label}</p>
          {q.help && <p className="note" style={{ marginTop: '-6px', marginBottom: 14 }}>{q.help}</p>}

          {q.type === 'boolean' && (
            <>
              <div className={`opt${value === true ? ' sel' : ''}`} onClick={() => set(true)}><span className="rd" />Да</div>
              <div className={`opt${value === false ? ' sel' : ''}`} onClick={() => set(false)}><span className="rd" />Нет</div>
            </>
          )}

          {q.type === 'number' && (
            <>
              <input
                className="num-input"
                type="number"
                value={value}
                min={0}
                onChange={(e) => set(Number(e.target.value) || 0)}
              />
              {PRESETS[q.key] && (
                <div className="presets">
                  {PRESETS[q.key].map((p) => (
                    <span key={p.l} className={`chip${value === p.v ? ' on' : ''}`} onClick={() => set(p.v)}>{p.l}</span>
                  ))}
                </div>
              )}
            </>
          )}

          <div className="foot">
            <button className="btn" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>← Назад</button>
            {step < total - 1 ? (
              <button className="btn pri" onClick={() => setStep((s) => s + 1)}>Далее →</button>
            ) : (
              <button className="btn pri" onClick={onGoToRoadmap}>Показать роадмап →</button>
            )}
          </div>
        </div>

        <div>
          <div className="card steps-card">
            <div className="steps">
              {wizardQuestions.map((w, i) => (
                <div key={w.key} className={`s${i < step ? ' done' : i === step ? ' now' : ''}`} onClick={() => setStep(i)}>
                  <span className="d">{i < step ? '✓' : i + 1}</span>
                  {w.label.replace(/[?].*$/, '').replace(/^(Вы|Будете|Сколько|Планируете|Готовы|Ваш|Есть)\s/i, '').slice(0, 24)}
                </div>
              ))}
            </div>
          </div>

          <div className="card rec">
            <span className="badge">{step === total - 1 ? 'Рекомендация' : 'Предварительно'}</span>
            <h3>{FORM_LABEL[rec.legalForm]} · {REGIME_LABEL[rec.regime]}</h3>
            <div className="rec-tag">обновляется по мере ответов</div>
            <div className="split">
              <div className="box"><div className="k">НДС</div><div className="v">{rec.vatRequired ? 'да' : 'нет'}</div></div>
              <div className="box"><div className="k">Налог/год</div><div className="v">{rec.estimatedAnnualTax !== null ? compact(rec.estimatedAnnualTax) : '—'}</div></div>
            </div>
            <p className="reason">{rec.regimeReason}</p>
            {rec.warnings.map((w, i) => (
              <div key={i} className="warn">⚠ {w}</div>
            ))}
            <p className="muted">{rec.disclaimer}</p>
          </div>
        </div>
      </div>
    </>
  );
}
