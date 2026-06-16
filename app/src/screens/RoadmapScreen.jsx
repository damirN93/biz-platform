import { useMemo, useState } from 'react';
import { buildRoadmap } from '../../../src/engine/roadmap.js';
import { coffeeShop } from '../../../src/niches/coffeeShop.js';

const FORM_LABEL = { ip: 'ИП', too: 'ТОО' };
const REGIME_LABEL = { self_employed: 'Самозанятый', simplified: 'Упрощёнка', general: 'ОУР' };

export default function RoadmapScreen({ recommendation, answers }) {
  const hasEmployees = (answers.employees || 0) > 0;
  const steps = useMemo(
    () =>
      buildRoadmap({
        legalForm: recommendation.legalForm,
        nicheTags: coffeeShop.tags,
        vatRequired: recommendation.vatRequired,
        hasEmployees,
      }),
    [recommendation, hasEmployees],
  );

  const [done, setDone] = useState(() => new Set());
  const toggle = (id) =>
    setDone((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  return (
    <>
      <div className="head">
        <h1>Роадмап запуска — кофейня</h1>
        <p className="crumb">Персональный план под вашу нишу и юридическую форму</p>
      </div>

      <div className="wrap wrap-roadmap">
        <div className="card">
          <div className="prgline">
            <div className="prgbar"><i style={{ width: `${(done.size / steps.length) * 100}%` }} /></div>
            <span className="prgtxt">{done.size} из {steps.length} готово</span>
          </div>

          {steps.map((st, i) => {
            const isDone = done.has(st.id);
            return (
              <div key={st.id} className={`step${isDone ? ' done' : ''}`} onClick={() => toggle(st.id)}>
                <div className="num">{isDone ? '✓' : i + 1}</div>
                <div className="st">
                  {st.title}
                  <span className="est">{st.estimate}</span>
                </div>
                <div className="dsc">
                  {st.description}
                  {st.links.length > 0 && (
                    <> {st.links.map((l) => (
                      <a key={l.url} href={l.url} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}> {l.label}</a>
                    ))}</>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="card aside">
          <p className="pt">Ваши параметры</p>
          <div className="kv"><span>Форма</span><b>{FORM_LABEL[recommendation.legalForm]}</b></div>
          <div className="kv"><span>Режим</span><b>{REGIME_LABEL[recommendation.regime]}</b></div>
          <div className="kv"><span>НДС</span><b>{recommendation.vatRequired ? 'обязателен' : 'не требуется'}</b></div>
          <div className="kv"><span>Сотрудники</span><b>{answers.employees || 0}</b></div>
          <div className="tags">
            {coffeeShop.tags.includes('food') && <span className="tag">общепит</span>}
            {recommendation.vatRequired && <span className="tag">НДС</span>}
            {hasEmployees && <span className="tag">найм</span>}
          </div>
          <button className="dl">Скачать чеклист (PDF)</button>
        </div>
      </div>
    </>
  );
}
