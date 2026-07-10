// Живая сцена бизнеса: рисует кофейню из тех же состояний, что считает движок.
// Каждый слой привязан к параметру модели (см. таблицу соответствий в
// ModelScreen.buildScene): нет оборудования — пустая стойка, нет аренды —
// команда на улице у «призрака» помещения, прибыль/убыток — экран кассы.
// Чистый SVG без зависимостей; для новой ниши меняется набор слоёв.

const SKIN = '#F1C9A5';
const WOOD = '#C89B61';
const WOOD_DARK = '#A97C46';

function Person({ x, floor, h = 44, color, face }) {
  const headY = floor - h;
  return (
    <g>
      <circle cx={x} cy={headY} r={9} fill={SKIN} />
      {face === 'smile' && <path d={`M ${x - 4} ${headY + 2} q 4 4 8 0`} stroke="#7C4A1E" strokeWidth="1.5" fill="none" strokeLinecap="round" />}
      {face === 'sad' && <path d={`M ${x - 4} ${headY + 4} q 4 -4 8 0`} stroke="#7C4A1E" strokeWidth="1.5" fill="none" strokeLinecap="round" />}
      <rect x={x - 11} y={headY + 10} width={22} height={h - 12} rx={8} fill={color} />
    </g>
  );
}

export default function BusinessScene({
  room, renovation, equipment, stock, signage, staffCount, trafficLevel, profitable,
}) {
  const staffVisible = Math.min(staffCount, 4);
  const staffX = [400, 445, 490, 535];
  const customerX = [300, 258, 216];
  const customers = room ? Math.min(trafficLevel, customerX.length) : 0;
  const wall = renovation ? '#FFF6EA' : '#EDF1F6';

  return (
    <svg viewBox="0 0 640 290" width="100%" role="img" aria-label="Сцена вашего бизнеса">
      {/* небо и земля */}
      <rect x="0" y="0" width="640" height="252" fill="#F3F7FE" />
      <rect x="0" y="252" width="640" height="38" fill="#E6EBF2" />

      {room ? (
        <>
          {/* помещение */}
          <rect x="110" y="62" width="510" height="190" fill={wall} stroke="#D5DDE8" />
          {!renovation && (
            <g stroke="#C3CDD9" strokeWidth="1.5" fill="none">
              <path d="M 150 90 l 14 18 l -8 14" />
              <path d="M 585 120 l -12 16 l 7 12" />
              <text x="170" y="230" fontSize="11" fill="#94A3B8" fontStyle="italic" stroke="none">без ремонта</text>
            </g>
          )}

          {/* полки с товаром (первая закупка) */}
          {stock && (
            <g>
              <rect x="470" y="106" width="130" height="6" rx="2" fill={WOOD} />
              {[482, 508, 534, 560].map((cx) => (
                <rect key={cx} x={cx} y="92" width="16" height="14" rx="3" fill="#fff" stroke="#CBD5E1" />
              ))}
              <rect x="470" y="140" width="130" height="6" rx="2" fill={WOOD} />
              {[486, 516, 546].map((cx) => (
                <rect key={cx} x={cx} y="122" width="22" height="18" rx="4" fill="#D9A066" stroke="#B98246" />
              ))}
            </g>
          )}

          {/* бариста (за стойкой — ноги скрыты фасадом стойки) */}
          {staffX.slice(0, staffVisible).map((x, i) => (
            <Person key={x} x={x} floor={208} h={52} color="#1453F0" face={i === 0 ? (profitable ? 'smile' : 'sad') : undefined} />
          ))}
          {staffCount > staffVisible && (
            <text x="568" y="180" fontSize="13" fontWeight="700" fill="#0B2E8A">+{staffCount - staffVisible}</text>
          )}

          {/* стойка */}
          <rect x="350" y="186" width="230" height="16" rx="4" fill={WOOD} />
          <rect x="356" y="202" width="218" height="50" fill={WOOD_DARK} />

          {/* касса: экран зелёный при прибыли, красный при убытке */}
          <rect x="362" y="164" width="26" height="22" rx="3" fill="#334155" />
          <rect x="366" y="168" width="18" height="9" rx="2" fill={profitable ? '#4ADE80' : '#F87171'} />

          {/* кофемашина (оборудование) */}
          {equipment ? (
            <g>
              <rect x="472" y="150" width="58" height="36" rx="5" fill="#94A3B8" />
              <rect x="480" y="158" width="42" height="10" rx="2" fill="#64748B" />
              <rect x="490" y="176" width="10" height="8" fill="#475569" />
              <path d="M 500 144 q -5 -8 0 -14" stroke="#CBD5E1" strokeWidth="2" fill="none" strokeLinecap="round" />
              <path d="M 510 146 q 5 -9 0 -16" stroke="#CBD5E1" strokeWidth="2" fill="none" strokeLinecap="round" />
            </g>
          ) : (
            <text x="466" y="178" fontSize="11" fill="#94A3B8" fontStyle="italic">пустая стойка</text>
          )}

          {/* клиенты (трафик) */}
          {customerX.slice(0, customers).map((x, i) => (
            <Person key={x} x={x} floor={252} h={46} color={['#64748B', '#8B9DB6', '#B0BDCD'][i]} />
          ))}
          {customers === 0 && (
            <text x="200" y="230" fontSize="11" fill="#94A3B8" fontStyle="italic">клиентов пока нет</text>
          )}

          {/* маркиза */}
          <g>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
              <rect key={i} x={104 + i * 65.5} y="44" width="65.5" height="24" fill={i % 2 ? '#EAF0FF' : '#1453F0'} />
            ))}
            <rect x="104" y="44" width="524" height="24" fill="none" stroke="#0B2E8A" strokeWidth="1.5" rx="2" />
          </g>

          {/* вывеска (маркетинг / реклама на открытие) */}
          {signage && (
            <g>
              <rect x="270" y="8" width="160" height="30" rx="7" fill="#0B2E8A" />
              <text x="350" y="29" fontSize="16" fontWeight="800" fill="#fff" textAnchor="middle">КОФЕ ☕</text>
            </g>
          )}
        </>
      ) : (
        <>
          {/* нет аренды: призрак помещения, команда на улице */}
          <rect x="110" y="62" width="510" height="190" fill="none" stroke="#B6C2D2" strokeWidth="2" strokeDasharray="8 6" />
          <text x="365" y="150" fontSize="14" fill="#94A3B8" textAnchor="middle" fontStyle="italic">
            здесь могло быть ваше помещение
          </text>
          <text x="365" y="170" fontSize="11" fill="#B0BDCD" textAnchor="middle">заложите аренду и площадь</text>
          {[46, 82].concat(staffVisible > 2 ? [64] : []).slice(0, Math.max(1, staffVisible)).map((x, i) => (
            <Person key={x} x={x} floor={252} h={48} color="#1453F0" face={i === 0 ? 'sad' : undefined} />
          ))}
        </>
      )}
    </svg>
  );
}
