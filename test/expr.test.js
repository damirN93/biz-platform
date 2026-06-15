import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evaluate } from '../src/lib/expr.js';

test('арифметика и приоритеты', () => {
  assert.equal(evaluate('2 + 3 * 4'), 14);
  assert.equal(evaluate('(2 + 3) * 4'), 20);
  assert.equal(evaluate('10 / 4'), 2.5);
  assert.equal(evaluate('-5 + 2'), -3);
});

test('переменные из scope', () => {
  assert.equal(evaluate('a * b + c', { a: 2, b: 3, c: 4 }), 10);
  assert.equal(evaluate('avgCheck * checksPerDay * workDays', {
    avgCheck: 1300, checksPerDay: 100, workDays: 30,
  }), 3900000);
});

test('функции min/max', () => {
  assert.equal(evaluate('min(1, 5)'), 1);
  assert.equal(evaluate('max(m / ramp, 0)', { m: 3, ramp: 5 }), 0.6);
});

test('число на входе возвращается как есть', () => {
  assert.equal(evaluate(80000), 80000);
});

test('ошибки', () => {
  assert.throws(() => evaluate('a + b', { a: 1 }), /не задана/);
  assert.throws(() => evaluate('1 / 0'), /ноль/);
  assert.throws(() => evaluate('2 +'), /конец формулы/);
  assert.throws(() => evaluate('foo(1)'), /функция/);
});
