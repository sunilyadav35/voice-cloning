import { useEffect, useRef, useState } from "react";
import { getBackends, getVoices, cloneVoice, synthesize } from "./api";

const EMOTIONS = ["neutral", "warm", "excited", "calm", "serious", "sympathetic"];

function ChannelStrip({ engine }) {
  return (
    <div className="strip">
      <div className={`led ${engine.available ? "led--on" : "led--off"}`} />
      <div className="strip__body">
        <div className="strip__row">
          <span className="strip__label">{engine.label}</span>
          <span className="strip__tag">
            {engine.available ? "online" : "offline"}
          </span>
        </div>
        <p className="strip__strengths">{engine.strengths}</p>
        <div className="strip__caps">
          {engine.supportsCloning && <span className="chip">clone</span>}
          {engine.supportsEmotion && <span className="chip">emotion</span>}
        </div>
      </div>
    </div>
  );
}

function Waveform({ active }) {
  const bars = Array.from({ length: 28 });
  return (
    <div className={`waveform ${active ? "waveform--active" : ""}`} aria-hidden="true">
      {bars.map((_, i) => (
        <span key={i} style={{ animationDelay: `${(i % 7) * 70}ms` }} />
      ))}
    </div>
  );
}

export default function App() {
  const [engines, setEngines] = useState([]);
  const [voices, setVoices] = useState([]);
  const [text, setText] = useState(
    "Every voice has a grain to it — the small imperfections are what make it sound human."
  );
  const [backend, setBackend] = useState("auto");
  const [voiceId, setVoiceId] = useState("");
  const [emotion, setEmotion] = useState("neutral");
  const [status, setStatus] = useState("idle"); // idle | generating | playing | error
  const [note, setNote] = useState("");
  const [cloneName, setCloneName] = useState("");
  const [cloneFile, setCloneFile] = useState(null);
  const [cloning, setCloning] = useState(false);
  const [audioUrl, setAudioUrl] = useState(null);
  const [spokenText, setSpokenText] = useState(null);
  const audioRef = useRef(null);

  async function refresh() {
    try {
      const [b, v] = await Promise.all([getBackends(), getVoices()]);
      setEngines(b);
      setVoices(v);
    } catch {
      setNote("Could not reach the voice-studio server. Is it running on :8080?");
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  function speakBrowserFallback(spokenLine) {
    const utter = new SpeechSynthesisUtterance(spokenLine);
    utter.onstart = () => setStatus("playing");
    utter.onend = () => setStatus("idle");
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  }

  async function handleReplay() {
    if (audioUrl && audioRef.current) {
      audioRef.current.currentTime = 0;
      await audioRef.current.play();
    } else if (spokenText) {
      speakBrowserFallback(spokenText);
    }
  }

  async function handleGenerate() {
    setStatus("generating");
    setNote("");
    try {
      const result = await synthesize({
        text,
        backend,
        voiceId: voiceId || undefined,
        emotion: emotion !== "neutral" ? emotion : undefined,
        wantsCloning: voices.find((v) => v.id === voiceId)?.cloned ?? false,
      });

      if (result.kind === "browser-fallback") {
        setNote("No AI backend configured yet — playing a browser voice instead. Add server keys for natural AI speech.");
        setAudioUrl(null);
        setSpokenText(text);
        speakBrowserFallback(text);
        return;
      }

      setNote(`Generated with ${result.usedBackend}.`);
      setSpokenText(null);
      setAudioUrl(result.url);
      if (audioRef.current) {
        audioRef.current.src = result.url;
        audioRef.current.onplay = () => setStatus("playing");
        audioRef.current.onended = () => setStatus("idle");
        await audioRef.current.play();
      }
    } catch (err) {
      setStatus("error");
      setNote(err.message);
    }
  }

  async function handleClone(e) {
    e.preventDefault();
    if (!cloneFile || !cloneName.trim()) return;
    setCloning(true);
    setNote("");
    try {
      const voice = await cloneVoice({ file: cloneFile, name: cloneName.trim(), backend });
      setNote(`Cloned "${voice.name}" via ${voice.backend}.`);
      setCloneName("");
      setCloneFile(null);
      refresh();
    } catch (err) {
      setNote(err.message);
    } finally {
      setCloning(false);
    }
  }

  return (
    <div className="page">
      <header className="hero">
        <span className="eyebrow">voice studio</span>
        <h1>
          Reel <span className="hero__accent">—</span> speech with a grain to it.
        </h1>
        <p className="hero__sub">
          One booth, three engines. Reel auto-selects Chatterbox, Kokoro, or Hume for
          the take — cloned, narrated, or emotional — and re-takes on another engine
          if the first one drops out.
        </p>
        <Waveform active={status === "playing" || status === "generating"} />
      </header>

      <main className="deck">
        <section className="console" aria-label="engine status">
          <h2 className="section-title">Console</h2>
          <div className="strips">
            {engines.length === 0 && <p className="muted">Connecting to the studio…</p>}
            {engines.map((e) => (
              <ChannelStrip key={e.id} engine={e} />
            ))}
          </div>
        </section>

        <section className="booth" aria-label="write and generate">
          <h2 className="section-title">Take</h2>

          <label className="field">
            <span>Script</span>
            <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={5}
              placeholder="Type what the voice should say…"
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span>Engine</span>
              <select value={backend} onChange={(e) => setBackend(e.target.value)}>
                <option value="auto">Auto (best fit)</option>
                {engines.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Voice</span>
              <select value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
                <option value="">Default for engine</option>
                {voices.map((v) => (
                  <option key={`${v.backend}-${v.id}`} value={v.id}>
                    {v.name} · {v.backendLabel}
                    {v.cloned ? " (cloned)" : ""}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>Delivery</span>
              <select value={emotion} onChange={(e) => setEmotion(e.target.value)}>
                {EMOTIONS.map((em) => (
                  <option key={em} value={em}>
                    {em}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="actions">
            <button
              className="btn btn--primary"
              onClick={handleGenerate}
              disabled={status === "generating" || !text.trim()}
            >
              {status === "generating" ? "Cutting the take…" : "Generate speech"}
            </button>

            {(audioUrl || spokenText) && (
              <button
                className="btn"
                onClick={handleReplay}
                disabled={status === "generating"}
              >
                Play again
              </button>
            )}
          </div>

          <audio
            ref={audioRef}
            src={audioUrl || undefined}
            controls={!!audioUrl}
            hidden={!audioUrl}
            className="player"
          />

          {note && <p className={`note ${status === "error" ? "note--error" : ""}`}>{note}</p>}
        </section>

        <section className="clone" aria-label="clone a voice">
          <h2 className="section-title">Clone a voice</h2>
          <p className="muted">
            Upload ~10–15 seconds of clean speech. Chatterbox handles the clone locally;
            Hume works too if only its key is configured.
          </p>
          <form onSubmit={handleClone} className="clone__form">
            <label className="field">
              <span>Voice name</span>
              <input value={cloneName} onChange={(e) => setCloneName(e.target.value)} placeholder="e.g. Narrator" />
            </label>
            <label className="field">
              <span>Sample audio</span>
              <input
                type="file"
                accept="audio/*"
                onChange={(e) => setCloneFile(e.target.files?.[0] ?? null)}
              />
            </label>
            <button className="btn" type="submit" disabled={cloning || !cloneFile || !cloneName.trim()}>
              {cloning ? "Cloning…" : "Clone voice"}
            </button>
          </form>
        </section>
      </main>

      <footer className="foot">
        <span>Reel is original code for an original app — not derived from any single voice tool.</span>
      </footer>
    </div>
  );
}