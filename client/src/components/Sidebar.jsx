const NAV_ITEMS = [
  { id: "home", label: "Home" },
  { id: "voice-clone", label: "Voice Clone" },
  { id: "video-cloning", label: "Video Cloning" },
];

export default function Sidebar({ active, onSelect }) {
  return (
    <nav className="sidebar" aria-label="main navigation">
      <div className="sidebar__brand">
        <span className="eyebrow">voice studio</span>
        <h1 className="sidebar__title">Reel</h1>
      </div>

      <ul className="sidebar__nav">
        {NAV_ITEMS.map((item) => (
          <li key={item.id}>
            <button
              type="button"
              className={`sidebar__link ${active === item.id ? "sidebar__link--active" : ""}`}
              onClick={() => onSelect(item.id)}
              aria-current={active === item.id ? "page" : undefined}
            >
              {item.label}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export { NAV_ITEMS };
