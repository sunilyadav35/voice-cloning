function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function TranscriptEditor({ job, onEditSegment, onRegenerateSegment, onGenerate, generating, regeneratingId }) {
  const canRegenerate = job.status === "COMPLETED";

  return (
    <div className="dub-editor">
      <div className="dub-table-wrap">
        <table className="dub-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Speaker</th>
              <th>Original</th>
              <th>Translation</th>
              {canRegenerate && <th></th>}
            </tr>
          </thead>
          <tbody>
            {job.segments.map((seg) => (
              <tr key={seg.id}>
                <td className="dub-table__time">
                  {formatTime(seg.start)} – {formatTime(seg.end)}
                </td>
                <td>
                  <input
                    className="dub-table__input"
                    value={seg.speaker}
                    onChange={(e) => onEditSegment(seg.id, { speaker: e.target.value })}
                  />
                </td>
                <td>
                  <textarea
                    className="dub-table__textarea"
                    value={seg.text}
                    rows={2}
                    onChange={(e) => onEditSegment(seg.id, { text: e.target.value })}
                  />
                </td>
                <td>
                  <textarea
                    className="dub-table__textarea"
                    value={seg.translation}
                    rows={2}
                    onChange={(e) => onEditSegment(seg.id, { translation: e.target.value })}
                  />
                </td>
                {canRegenerate && (
                  <td>
                    <button
                      type="button"
                      className="btn"
                      onClick={() => onRegenerateSegment(seg.id)}
                      disabled={Boolean(regeneratingId)}
                    >
                      {regeneratingId === seg.id ? "Regenerating…" : "Regenerate"}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {!canRegenerate && (
        <button className="btn btn--primary" type="button" onClick={onGenerate} disabled={generating}>
          {generating ? "Generating…" : "Generate Dub"}
        </button>
      )}
    </div>
  );
}
