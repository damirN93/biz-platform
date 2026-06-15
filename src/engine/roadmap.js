// Сборка персонального роадмапа запуска: фильтрация шагов по контексту
// (юрформа, теги ниши, НДС, наличие сотрудников) и сортировка по порядку.
// Чистая функция; данные шагов — в src/data/roadmapSteps.js.

import { roadmapSteps as defaultSteps } from '../data/roadmapSteps.js';

function stepApplies(step, ctx) {
  if (step.legalForm && !step.legalForm.includes(ctx.legalForm)) return false;
  if (step.nicheTags && !step.nicheTags.some((t) => ctx.nicheTags.includes(t))) return false;
  if (step.requiresVat && !ctx.vatRequired) return false;
  if (step.requiresEmployees && !ctx.hasEmployees) return false;
  return true;
}

/**
 * @param {object} context  { legalForm, nicheTags?, vatRequired?, hasEmployees? }
 * @param {Array}  steps    список шагов (по умолчанию — общий справочник)
 * @returns {Array} отфильтрованные и упорядоченные шаги
 */
export function buildRoadmap(context, steps = defaultSteps) {
  if (!context || !context.legalForm) {
    throw new Error('Не задан контекст роадмапа (нужна как минимум legalForm)');
  }
  const ctx = {
    nicheTags: [],
    vatRequired: false,
    hasEmployees: false,
    ...context,
  };
  return steps
    .filter((s) => stepApplies(s, ctx))
    .sort((a, b) => a.order - b.order)
    .map((s) => ({
      id: s.id,
      title: s.title,
      description: s.description,
      estimate: s.estimate,
      links: s.links ?? [],
    }));
}
