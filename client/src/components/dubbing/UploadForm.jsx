import { useRef, useState } from "react";

function formatSize(bytes) {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function UploadForm({ languages, voices, onSubmit, submitting, note }) {
  const [file, setFile] = useState(null);
  const [dragOver, setDragOver] = useState(false);
  const [sourceLanguage, setSourceLanguage] = useState("auto");
  const [targetLanguage, setTargetLanguage] = useState("");
  const [voiceMode, setVoiceMode] = useState("preserve");
  const [voiceId, setVoiceId] = useState("");
  const inputRef = useRef(null);

  const target = targetLanguage || languages[0]?.code || "";

  function handleFiles(fileList) {
    const f = fileList?.[0];
    if (f) setFile(f);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (!file || !target) return;
    const selectedVoice = voices.find((v) => v.id === voiceId);
    onSubmit({
      file,
      sourceLanguage,
      targetLanguage: target,
      voiceMode,
      backend: voiceMode === "voice" ? selectedVoice?.backend : undefined,
      voiceId: voiceMode === "voice" ? voiceId : undefined,
    });
  }

  return (
    <form className="dub-upload" onSubmit={handleSubmit}>
      <div
        className={`dub-dropzone ${dragOver ? "dub-dropzone--active" : ""} ${file ? "dub-dropzone--filled" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
      >
        <input
          ref={inputRef}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,video/x-matroska,video/x-msvideo,.mp4,.mov,.webm,.mkv,.avi"
          hidden
          onChange={(e) => handleFiles(e.target.files)}
        />
        {file ? (
          <div className="dub-dropzone__file">
            <strong>{file.name}</strong>
            <span>{formatSize(file.size)}</span>
          </div>
        ) : (
          <>
            <strong>Drag &amp; drop a video</strong>
            <span>or click to browse — MP4, MOV, WebM, MKV, AVI</span>
          </>
        )}
      </div>

      <div className="field-row">
        <label className="field">
          <span>Source language</span>
          <select value={sourceLanguage} onChange={(e) => setSourceLanguage(e.target.value)}>
            <option value="auto">Auto Detect</option>
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>

        <label className="field">
          <span>Target language</span>
          <select value={target} onChange={(e) => setTargetLanguage(e.target.value)}>
            {languages.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="field">
        <span>Voice mode</span>
        <div className="dub-voice-mode">
          <button
            type="button"
            className={`btn ${voiceMode === "preserve" ? "btn--primary" : ""}`}
            onClick={() => setVoiceMode("preserve")}
          >
            Preserve speaker voice
          </button>
          <button
            type="button"
            className={`btn ${voiceMode === "voice" ? "btn--primary" : ""}`}
            onClick={() => setVoiceMode("voice")}
          >
            Choose a voice
          </button>
        </div>
      </div>

      {voiceMode === "voice" && (
        <label className="field">
          <span>Voice</span>
          <select value={voiceId} onChange={(e) => setVoiceId(e.target.value)}>
            <option value="">Select a voice…</option>
            {voices.map((v) => (
              <option key={`${v.backend}-${v.id}`} value={v.id}>
                {v.name} · {v.backendLabel}
              </option>
            ))}
          </select>
        </label>
      )}

      <button
        className="btn btn--primary"
        type="submit"
        disabled={!file || !target || submitting || (voiceMode === "voice" && !voiceId)}
      >
        {submitting ? "Uploading…" : "Continue"}
      </button>

      {note && <p className="note note--error">{note}</p>}
    </form>
  );
}
