export default function CircularNav({ onPrev, onNext }) {
  return (
    <div className="cinematic-circular-nav">
      <button type="button" className="cinematic-circular-nav__btn" aria-label="Previous section" onClick={onPrev}>
        ↑
      </button>
      <button type="button" className="cinematic-circular-nav__btn" aria-label="Next section" onClick={onNext}>
        ↓
      </button>
    </div>
  );
}
