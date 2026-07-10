// Модуль финансирования: аннуитетный кредит поверх результата runModel.
// Чистые функции, движок ниш не трогают. Методология и источники ставок —
// docs/financing.md. Банковские метрики (DSCR) — ориентир для заявки на
// кредит, не гарантия решения банка.

function round(n) {
  return Math.round(n);
}

/**
 * График аннуитетного кредита.
 * @param {object} p { principal, annualRate (доля, напр. 0.21), termMonths }
 * @returns {{ payment, totalInterest, totalPaid, schedule }}
 *   schedule: [{ month, payment, interest, principal, balance }]
 */
export function buildLoanSchedule({ principal, annualRate, termMonths }) {
  if (!(principal > 0)) throw new Error('Сумма кредита должна быть больше нуля');
  if (annualRate < 0) throw new Error('Ставка не может быть отрицательной');
  if (!Number.isInteger(termMonths) || termMonths < 1) {
    throw new Error('Срок кредита — целое число месяцев, минимум 1');
  }

  const i = annualRate / 12;
  const payment =
    i === 0 ? principal / termMonths : (principal * i) / (1 - Math.pow(1 + i, -termMonths));

  const schedule = [];
  let balance = principal;
  for (let m = 1; m <= termMonths; m++) {
    const interest = balance * i;
    // последний платёж закрывает остаток точно, без хвоста от округлений
    const principalPart = m === termMonths ? balance : payment - interest;
    balance -= principalPart;
    schedule.push({
      month: m,
      payment: round(interest + principalPart),
      interest: round(interest),
      principal: round(principalPart),
      balance: round(balance),
    });
  }

  const totalPaid = schedule.reduce((s, r) => s + r.payment, 0);
  return {
    payment: round(payment),
    totalInterest: totalPaid - round(principal),
    totalPaid,
    schedule,
  };
}

/**
 * Накладывает кредит на результат runModel: часть стартовых вложений
 * закрывается займом, из месячной прибыли вычитается платёж.
 *
 * @param {object} result результат runModel
 * @param {object} loanParams { principal, annualRate, termMonths }
 * @returns {{ loan, ownFunds, dscr, paybackMonth, months }}
 *   dscr — покрытие платежа чистой прибылью устойчивого месяца
 *   months: [{ month, debtService, cashFlow, cumulativeCashFlow }]
 */
export function applyFinancing(result, loanParams) {
  const loan = buildLoanSchedule(loanParams);
  const initialInvestment = result.capex.initialInvestment;
  const ownFunds = Math.max(0, initialInvestment - loanParams.principal);

  const months = [];
  let cumulative = -ownFunds;
  let paybackMonth = null;
  for (const m of result.months) {
    const debtService = m.month <= loanParams.termMonths ? loan.payment : 0;
    const cashFlow = m.netProfit - debtService;
    cumulative += cashFlow;
    if (paybackMonth === null && cumulative >= 0) paybackMonth = m.month;
    months.push({
      month: m.month,
      debtService,
      cashFlow: round(cashFlow),
      cumulativeCashFlow: round(cumulative),
    });
  }

  const steady = result.months[result.months.length - 1];
  const dscr = loan.payment > 0 ? Math.round((steady.netProfit / loan.payment) * 100) / 100 : null;

  return { loan, ownFunds, dscr, paybackMonth, months };
}
