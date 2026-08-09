export default function DubResult({ previewUrl, downloadUrl, onStartOver }) {
  return (
    <div className="dub-result">
      <video src={previewUrl} controls className="player" />
      <div className="actions">
        <a className="btn btn--primary" href={downloadUrl} download>
          Download dubbed video
        </a>
        <button type="button" className="btn" onClick={onStartOver}>
          Start a new dub
        </button>
      </div>
    </div>
  );
}
