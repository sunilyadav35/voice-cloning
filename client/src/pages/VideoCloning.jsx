import { useState } from "react";
import { generateVideo } from "../api";
import TopNav from "../components/TopNav";

export default function VideoCloning({ onNavigate }) {
  const [name, setName] = useState("");
  const [script, setScript] = useState("");
  const [videoFile, setVideoFile] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [resultUrl, setResultUrl] = useState(null);
  const [note, setNote] = useState("");

  async function handleGenerate(e) {
    e.preventDefault();
    if (!videoFile || !name.trim()) return;
    setGenerating(true);
    setNote("");
    try {
      const result = await generateVideo({ file: videoFile, name: name.trim(), script });
      setResultUrl(result.url);
      setNote(
        result.stub
          ? "No video-generation engine configured yet — playing your source clip back unchanged. Wire one up in server/backends/videoBackend.js."
          : "Generated."
      );
    } catch (err) {
      setNote(err.message);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <>
      <TopNav active="video-cloning" onNavigate={onNavigate} />
      <div className="page">
      <header className="page-head">
        <span className="eyebrow">video cloning</span>
        <h1 className="page-head__title">A face, a script, a take.</h1>
        <p className="page-head__sub">
          Upload a reference clip of a face, give it a script, and Arise drives it into a
          new take. This is early — no video-generation engine is wired up yet, so
          conversions currently pass the source clip straight through.
        </p>
      </header>

      <main className="deck deck--single">
        <section className="clone" aria-label="clone a video avatar">
          <h2 className="section-title">Clone a video</h2>
          <p className="muted">
            Upload a short clip of the face you want to drive, name it, and optionally give
            it a script to speak.
          </p>
          <form onSubmit={handleGenerate} className="clone__form">
            <label className="field">
              <span>Avatar name</span>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Presenter" />
            </label>
            <label className="field">
              <span>Reference video</span>
              <input
                type="file"
                accept="video/*"
                onChange={(e) => setVideoFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <label className="field">
              <span>Script (optional)</span>
              <textarea
                value={script}
                onChange={(e) => setScript(e.target.value)}
                rows={4}
                placeholder="What should the avatar say?"
              />
            </label>
            <button className="btn" type="submit" disabled={generating || !videoFile || !name.trim()}>
              {generating ? "Generating…" : "Generate video"}
            </button>
          </form>

          {resultUrl && <video src={resultUrl} controls className="player" />}
          {note && <p className="note">{note}</p>}
        </section>
      </main>
      </div>
    </>
  );
}
