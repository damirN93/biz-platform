const LINKS = [
  { key: 'model', label: 'Финмодель' },
  { key: 'wizard', label: 'Юр-форма' },
  { key: 'roadmap', label: 'Роадмап' },
  { key: 'assumptions', label: 'Допущения' },
];

export default function NavBar({ view, onNavigate }) {
  return (
    <div className="nav">
      <span className="logo" onClick={() => onNavigate('model')} style={{ cursor: 'pointer' }}>
        Фин<b>Модель</b>
      </span>
      <span className="sp" />
      {LINKS.map((l) => (
        <a key={l.key} className={view === l.key ? 'on' : ''} onClick={() => onNavigate(l.key)}>
          {l.label}
        </a>
      ))}
      <span className="cta">Войти</span>
    </div>
  );
}
