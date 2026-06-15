// Маленький безопасный вычислитель арифметических выражений.
// Поддерживает: числа, переменные, + - * /, скобки, унарный минус,
// функции min/max. Без eval — токенизатор + рекурсивный спуск.
// Используется для формул в конфигах ниш (доверенные данные), значения
// переменных берутся из scope (числа).

const FUNCTIONS = {
  min: Math.min,
  max: Math.max,
};

function tokenize(input) {
  const tokens = [];
  let i = 0;
  while (i < input.length) {
    const ch = input[i];
    if (ch === ' ' || ch === '\t' || ch === '\n') {
      i++;
      continue;
    }
    if ('+-*/(),'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (i < input.length && /[0-9.]/.test(input[i])) num += input[i++];
      tokens.push({ type: 'num', value: Number(num) });
      continue;
    }
    if (/[A-Za-z_]/.test(ch)) {
      let name = '';
      while (i < input.length && /[A-Za-z0-9_]/.test(input[i])) name += input[i++];
      tokens.push({ type: 'name', value: name });
      continue;
    }
    throw new Error(`Недопустимый символ в формуле: "${ch}" в "${input}"`);
  }
  return tokens;
}

// Грамматика:
//   expr   := term (('+' | '-') term)*
//   term   := factor (('*' | '/') factor)*
//   factor := number | name | name '(' args ')' | '(' expr ')' | '-' factor
//   args   := expr (',' expr)*
function parse(tokens, input) {
  let pos = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];

  function parseExpr() {
    let left = parseTerm();
    while (peek() && peek().type === 'op' && (peek().value === '+' || peek().value === '-')) {
      const op = next().value;
      const right = parseTerm();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  function parseTerm() {
    let left = parseFactor();
    while (peek() && peek().type === 'op' && (peek().value === '*' || peek().value === '/')) {
      const op = next().value;
      const right = parseFactor();
      left = { kind: 'binary', op, left, right };
    }
    return left;
  }

  function parseFactor() {
    const t = peek();
    if (!t) throw new Error(`Неожиданный конец формулы: "${input}"`);
    if (t.type === 'op' && t.value === '-') {
      next();
      return { kind: 'unary', op: '-', operand: parseFactor() };
    }
    if (t.type === 'op' && t.value === '(') {
      next();
      const e = parseExpr();
      expect(')');
      return e;
    }
    if (t.type === 'num') {
      next();
      return { kind: 'num', value: t.value };
    }
    if (t.type === 'name') {
      next();
      if (peek() && peek().type === 'op' && peek().value === '(') {
        next();
        const args = [];
        if (!(peek() && peek().value === ')')) {
          args.push(parseExpr());
          while (peek() && peek().value === ',') {
            next();
            args.push(parseExpr());
          }
        }
        expect(')');
        return { kind: 'call', name: t.value, args };
      }
      return { kind: 'var', name: t.value };
    }
    throw new Error(`Неожиданный токен "${t.value}" в "${input}"`);
  }

  function expect(value) {
    const t = next();
    if (!t || t.value !== value) {
      throw new Error(`Ожидался "${value}" в "${input}"`);
    }
  }

  const ast = parseExpr();
  if (pos !== tokens.length) {
    throw new Error(`Лишние токены в формуле: "${input}"`);
  }
  return ast;
}

function evalNode(node, scope) {
  switch (node.kind) {
    case 'num':
      return node.value;
    case 'var': {
      const v = scope[node.name];
      if (typeof v !== 'number' || Number.isNaN(v)) {
        throw new Error(`Переменная "${node.name}" не задана или не число`);
      }
      return v;
    }
    case 'unary':
      return -evalNode(node.operand, scope);
    case 'binary': {
      const a = evalNode(node.left, scope);
      const b = evalNode(node.right, scope);
      switch (node.op) {
        case '+': return a + b;
        case '-': return a - b;
        case '*': return a * b;
        case '/':
          if (b === 0) throw new Error('Деление на ноль в формуле');
          return a / b;
        default: throw new Error(`Неизвестный оператор ${node.op}`);
      }
    }
    case 'call': {
      const fn = FUNCTIONS[node.name];
      if (!fn) throw new Error(`Неизвестная функция "${node.name}"`);
      return fn(...node.args.map((a) => evalNode(a, scope)));
    }
    default:
      throw new Error(`Неизвестный узел ${node.kind}`);
  }
}

const cache = new Map();

/** Вычислить формулу-строку по словарю переменных scope (значения — числа). */
export function evaluate(formula, scope = {}) {
  if (typeof formula === 'number') return formula;
  let ast = cache.get(formula);
  if (!ast) {
    ast = parse(tokenize(formula), formula);
    cache.set(formula, ast);
  }
  return evalNode(ast, scope);
}
