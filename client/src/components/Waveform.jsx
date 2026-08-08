export default function Waveform({ active }) {
  const bars = Array.from({ length: 28 });
  return (
    <div className={`waveform ${active ? "waveform--active" : ""}`} aria-hidden="true">
      {bars.map((_, i) => (
        <span key={i} style={{ animationDelay: `${(i % 7) * 70}ms` }} />
      ))}
    </div>
  );
}
