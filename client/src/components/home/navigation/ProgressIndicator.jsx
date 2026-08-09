const STEPS = [1, 2, 3, 4];

export default function ProgressIndicator({ activeSection, onJump }) {
  return (
    <div className="cinematic-progress" aria-label="section progress">
      <ul className="cinematic-progress__list">
        {STEPS.map((step) => (
          <li key={step}>
            <button
              type="button"
              className={`cinematic-progress__step ${
                activeSection === step ? "cinematic-progress__step--active" : ""
              }`}
              onClick={() => onJump(step)}
              aria-current={activeSection === step ? "true" : undefined}
            >
              {String(step).padStart(2, "0")}
            </button>
          </li>
        ))}
      </ul>
      <div className="cinematic-progress__line" aria-hidden="true" />
    </div>
  );
}
