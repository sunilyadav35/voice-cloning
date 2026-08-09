export default function ScrollHint({ visible }) {
  return (
    <div className={`cinematic-scroll-hint ${visible ? "" : "cinematic-scroll-hint--hidden"}`} aria-hidden={!visible}>
      Scroll to explore
    </div>
  );
}
