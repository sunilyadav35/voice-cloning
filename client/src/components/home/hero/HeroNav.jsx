import logo from "../../../assets/logo.png";

const NAV_ITEMS = [
  { label: "Technology", action: "scroll", target: 1 },
  { label: "Voice Clone", action: "navigate", target: "voice-clone" },
  { label: "Video Cloning", action: "navigate", target: "video-cloning" },
  { label: "Video Dubbing", action: "navigate", target: "video-dubbing" },
  { label: "About", action: "scroll", target: 5 },
];

export default function HeroNav({ onNavigate, onScrollToSection }) {
  return (
    <header className="cinematic-nav">
      <button type="button" className="cinematic-nav__logo" onClick={() => onScrollToSection(0)} aria-label="Arise home">
        <img src={logo} alt="Arise" />
      </button>

      <nav className="cinematic-nav__links" aria-label="primary">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.label}
            type="button"
            className="cinematic-nav__link"
            onClick={() => (item.action === "navigate" ? onNavigate(item.target) : onScrollToSection(item.target))}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <button type="button" className="cinematic-nav__cta" onClick={() => onScrollToSection(1)}>
        Explore
      </button>
    </header>
  );
}
