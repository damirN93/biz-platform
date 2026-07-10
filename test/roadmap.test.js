import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadmap } from '../src/engine/roadmap.js';

const ids = (steps) => steps.map((s) => s.id);

test('кофейня: ИП, общепит, НДС, с сотрудниками', () => {
  const steps = buildRoadmap({
    legalForm: 'ip',
    nicheTags: ['food'],
    vatRequired: true,
    hasEmployees: true,
  });
  const got = ids(steps);
  assert.ok(got.includes('register-ip'));
  assert.ok(!got.includes('register-too'));
  assert.ok(got.includes('food-permits'));
  assert.ok(got.includes('vat-registration'));
  assert.ok(got.includes('hiring'));
  assert.equal(steps.length, 12);
});

test('шаг финансирования: после счёта, со ссылкой на Даму', () => {
  const steps = buildRoadmap({ legalForm: 'ip' });
  const got = ids(steps);
  const fin = steps[got.indexOf('financing')];
  assert.ok(got.indexOf('financing') > got.indexOf('bank-account'));
  assert.ok(fin.links.some((l) => l.url.includes('damu.kz')));
  assert.match(fin.description, /DSCR/);
});

test('ТОО без НДС, без сотрудников, не общепит', () => {
  const steps = buildRoadmap({ legalForm: 'too' });
  const got = ids(steps);
  assert.ok(got.includes('register-too'));
  assert.ok(!got.includes('register-ip'));
  assert.ok(!got.includes('food-permits'));
  assert.ok(!got.includes('vat-registration'));
  assert.ok(!got.includes('hiring'));
  assert.equal(steps.length, 9);
});

test('шаги отсортированы по порядку; первый — выбор ОКЭД', () => {
  const steps = buildRoadmap({ legalForm: 'ip' });
  assert.equal(steps[0].id, 'oked');
});

test('каждый шаг имеет title, estimate и links', () => {
  const steps = buildRoadmap({ legalForm: 'ip' });
  for (const s of steps) {
    assert.ok(s.title && s.estimate);
    assert.ok(Array.isArray(s.links));
  }
});

test('без legalForm — ошибка', () => {
  assert.throws(() => buildRoadmap({}), /legalForm/);
});
