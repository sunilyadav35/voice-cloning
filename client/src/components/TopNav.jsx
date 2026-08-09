import logo from "../assets/logo.png";

const NAV_ITEMS = [
  { id: "home", label: "Home" },
  { id: "voice-clone", label: "Voice Clone" },
  { id: "video-cloning", label: "Video Cloning" },
  { id: "video-dubbing", label: "Video Dubbing" },
];

export default function TopNav({ active, onNavigate }) {
  return (
    <header className="top-nav">
      <button type="button" className="top-nav__logo" onClick={() => onNavigate("home")} aria-label="Arise home">
        <img src={logo} alt="Arise" />
      </button>

      <nav className="top-nav__links" aria-label="primary">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`top-nav__link ${active === item.id ? "top-nav__link--active" : ""}`}
            onClick={() => onNavigate(item.id)}
            aria-current={active === item.id ? "page" : undefined}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </header>
  );
}
