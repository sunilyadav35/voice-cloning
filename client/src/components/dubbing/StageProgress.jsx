// Progress boundaries mirror the exact percentages pipeline.js reports for
// each stage (server/dubbing/pipeline.js `setStage` calls), so each row's
// bar reflects real progress rather than a guess.
const PHASE1_STAGES = [
  { key: "media_analysis", label: "Analyzing video", start: 0 },
  { key: "audio_extraction", label: "Extracting audio", start: 5 },
  { key: "transcription", label: "Transcribing speech", start: 15 },
  { key: "speaker_detection", label: "Detecting speakers", start: 30 },
  { key: "translation", label: "Translating", start: 45 },
  { key: "voice_sampling", label: "Sampling speaker voice", start: 55 },
];
const PHASE1_END = 70;

const PHASE2_STAGES = [
  { key: "voice_generation", label: "Generating voices", start: 72 },
  { key: "alignment", label: "Aligning timing", start: 87 },
  { key: "audio_mixing", label: "Mixing audio", start: 88 },
  { key: "video_rendering", label: "Rendering video", start: 92 },
];
const PHASE2_END = 100;

export default function StageProgress({ phase, job }) {
  const stages = phase === 1 ? PHASE1_STAGES : PHASE2_STAGES;
  const endPct = phase === 1 ? PHASE1_END : PHASE2_END;
  const currentIndex = stages.findIndex((s) => s.key === job.currentStage);

  return (
    <div className="stage-progress">
      {stages.map((stage, i) => {
        const next = stages[i + 1]?.start ?? endPct;
        const isDone = currentIndex > i || job.status === "COMPLETED";
        const isActive = i === currentIndex && job.status !== "COMPLETED";
        const isFailed = isActive && job.status === "FAILED";
        const localPct = isDone
          ? 100
          : isActive
            ? Math.max(0, Math.min(100, ((job.progress - stage.start) / (next - stage.start)) * 100))
            : 0;

        return (
          <div key={stage.key} className={`stage-row ${isDone ? "stage-row--done" : ""} ${isFailed ? "stage-row--failed" : ""}`}>
            <span className="stage-row__label">{stage.label}</span>
            <div className="stage-row__bar">
              <div className="stage-row__bar-fill" style={{ width: `${isDone ? 100 : localPct}%` }} />
            </div>
            <span className="stage-row__pct">{isDone ? "✓" : isFailed ? "!" : `${Math.round(localPct)}%`}</span>
          </div>
        );
      })}
    </div>
  );
}
