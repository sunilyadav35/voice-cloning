import Waveform from "../components/Waveform";

export default function Home({ onNavigate }) {
  return (
    <div className="page">
      <header className="hero">
        <span className="eyebrow">voice studio</span>
        <h1>
          Arise <span className="hero__accent">—</span> speech and video with a grain to it.
        </h1>
        <p className="hero__sub">
          Arise is one studio for generating natural, human-like speech and — soon —
          cloned video takes. It routes across multiple engines automatically and
          falls back gracefully if one isn't configured, so the app is usable the
          moment you open it.
        </p>
        <Waveform active />
      </header>

      <section className="home__grid">
        <article className="home__card">
          <span className="chip">audio</span>
          <h2>Voice Clone</h2>
          <p>
            Write a script, pick an engine and delivery style, and generate speech —
            or clone a voice from ~10 seconds of sample audio and speak in it.
            Arise auto-selects Chatterbox, Kokoro, or Hume for the best fit and
            re-takes on another engine if the first one drops out.
          </p>
          <button className="btn" onClick={() => onNavigate("voice-clone")}>
            Open Voice Clone
          </button>
        </article>

        <article className="home__card">
          <span className="chip">video</span>
          <h2>Video Cloning</h2>
          <p>
            Upload a reference clip of a face and a script, and Arise drives it into
            a new take. This feature is early — the generation engine isn't wired up
            yet, so it currently passes your source clip straight through.
          </p>
          <button className="btn" onClick={() => onNavigate("video-cloning")}>
            Open Video Cloning
          </button>
        </article>
      </section>

      <footer className="foot">
        <span>Arise is original code for an original app — not derived from any single voice tool.</span>
      </footer>
    </div>
  );
}
