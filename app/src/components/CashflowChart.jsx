import { compact } from '../lib/format.js';

// Накопленный денежный поток: месяц 0 = −стартовые инвестиции, далее
// нарастающий итог. Зоны «возврат вложений» / «прибыль» и маркер окупаемости.
export default function CashflowChart({ months, paybackMonth, initialInvestment, displayMonths = 18 }) {
  const W = 640, H = 240, padL = 46, padR = 20, padT = 16, padB = 28;
  const slice = months.slice(0, displayMonths);
  const points = [{ m: 0, v: -initialInvestment }, ...slice.map((x) => ({ m: x.month, v: x.cumulativeCashFlow }))];
  const lastM = displayMonths;

  const vals = points.map((p) => p.v);
  let minV = Math.min(0, ...vals);
  let maxV = Math.max(0, ...vals);
  const pad = (maxV - minV) * 0.08 || 1;
  minV -= pad; maxV += pad;

  const x = (m) => padL + (m / lastM) * (W - padL - padR);
  const y = (v) => padT + (1 - (v - minV) / (maxV - minV)) * (H - padT - padB);

  const zeroY = y(0);
  const poly = points.map((p) => `${x(p.m).toFixed(0)},${y(p.v).toFixed(0)}`).join(' ');
  const hasPayback = Number.isInteger(paybackMonth) && paybackMonth <= lastM;
  const payX = hasPayback ? x(paybackMonth) : null;

  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Накопленный денежный поток">
      {hasPayback && <rect x={padL} y={padT} width={payX - padL} height={H - padT - padB} fill="#FEF2F2" />}
      <rect x={hasPayback ? payX : padL} y={padT} width={W - padR - (hasPayback ? payX : padL)} height={H - padT - padB} fill={hasPayback ? '#ECFDF3' : '#FEF2F2'} />

      <line x1={padL} y1={zeroY} x2={W - padR} y2={zeroY} stroke="#CBD5E1" />
      <text x={padL - 6} y={zeroY + 3} fontSize="10" fill="#94A3B8" textAnchor="end">0</text>

      {hasPayback && (
        <>
          <line x1={payX} y1={padT} x2={payX} y2={H - padB} stroke="#1453F0" strokeWidth="1.5" strokeDasharray="4 3" />
          <circle cx={payX} cy={y(0)} r="4.5" fill="#1453F0" stroke="#fff" strokeWidth="2" />
          <text x={payX} y={H - 8} fontSize="10" fill="#1453F0" textAnchor="middle" fontWeight="700">окупаемость · {paybackMonth} мес</text>
        </>
      )}

      <polyline fill="none" stroke="#1453F0" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" points={poly} />

      <text x={padL} y={H - 8} fontSize="10" fill="#94A3B8">старт</text>
      <text x={W - padR} y={H - 8} fontSize="10" fill="#94A3B8" textAnchor="end">{lastM} мес</text>
      <text x={W - padR} y={padT + 10} fontSize="10" fill="#16A34A" textAnchor="end">{compact(points[points.length - 1].v)} ₸</text>
    </svg>
  );
}
