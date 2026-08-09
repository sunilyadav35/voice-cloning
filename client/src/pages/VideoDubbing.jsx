import { useEffect, useRef, useState } from "react";
import TopNav from "../components/TopNav";
import { getVoices } from "../api";
import {
  getDubbingLanguages,
  createDubbingJob,
  getDubbingJob,
  updateDubbingSegment,
  regenerateDubbingSegment,
  renderDubbingJob,
  cancelDubbingJob,
  retryDubbingJob,
  getDubbingPreviewUrl,
  getDubbingDownloadUrl,
} from "../api";
import UploadForm from "../components/dubbing/UploadForm";
import StageProgress from "../components/dubbing/StageProgress";
import TranscriptEditor from "../components/dubbing/TranscriptEditor";
import DubResult from "../components/dubbing/DubResult";

const PHASE2_KEYS = new Set(["voice_generation", "alignment", "audio_mixing", "video_rendering", "regenerating_segment"]);
const TERMINAL_STATUSES = new Set(["COMPLETED", "FAILED", "CANCELLED"]);

export default function VideoDubbing({ onNavigate }) {
  const [languages, setLanguages] = useState([]);
  const [voices, setVoices] = useState([]);
  const [job, setJob] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [regeneratingId, setRegeneratingId] = useState(null);
  const [note, setNote] = useState("");
  const jobIdRef = useRef(null);

  useEffect(() => {
    getDubbingLanguages().then(setLanguages).catch(() => {});
    getVoices().then(setVoices).catch(() => {});
  }, []);

  useEffect(() => {
    jobIdRef.current = job?.id || null;
    if (!job || TERMINAL_STATUSES.has(job.status)) return undefined;

    const interval = setInterval(async () => {
      try {
        const updated = await getDubbingJob(jobIdRef.current);
        setJob(updated);
      } catch {
        // transient network hiccup — the next tick retries
      }
    }, 1500);
    return () => clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job?.id, job?.status]);

  async function handleUpload(formValues) {
    setSubmitting(true);
    setNote("");
    try {
      const created = await createDubbingJob(formValues);
      setJob(created);
    } catch (err) {
      setNote(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function handleEditSegment(segmentId, patch) {
    setJob((prev) => ({
      ...prev,
      segments: prev.segments.map((s) => (s.id === segmentId ? { ...s, ...patch } : s)),
    }));
    updateDubbingSegment(jobIdRef.current, segmentId, patch).catch((err) => setNote(err.message));
  }

  async function handleGenerate() {
    setGenerating(true);
    setNote("");
    try {
      const updated = await renderDubbingJob(job.id);
      setJob(updated);
    } catch (err) {
      setNote(err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleRegenerateSegment(segmentId) {
    setRegeneratingId(segmentId);
    setNote("");
    try {
      const updated = await regenerateDubbingSegment(job.id, segmentId);
      setJob(updated);
    } catch (err) {
      setNote(err.message);
    } finally {
      setRegeneratingId(null);
    }
  }

  async function handleRetry() {
    setNote("");
    try {
      const updated = await retryDubbingJob(job.id);
      setJob(updated);
    } catch (err) {
      setNote(err.message);
    }
  }

  async function handleCancel() {
    try {
      const updated = await cancelDubbingJob(job.id);
      setJob(updated);
    } catch (err) {
      setNote(err.message);
    }
  }

  function handleStartOver() {
    setJob(null);
    setNote("");
  }

  function renderBody() {
    if (!job) {
      return <UploadForm languages={languages} voices={voices} onSubmit={handleUpload} submitting={submitting} note={note} />;
    }

    if (job.status === "FAILED") {
      return (
        <div className="dub-panel dub-panel--error">
          <h2 className="section-title">Something went wrong</h2>
          <p className="note note--error">{job.error?.message}</p>
          <div className="actions">
            {job.error?.retryable && (
              <button className="btn btn--primary" onClick={handleRetry}>
                Retry
              </button>
            )}
            <button className="btn" onClick={handleStartOver}>
              Start over
            </button>
          </div>
        </div>
      );
    }

    if (job.status === "CANCELLED") {
      return (
        <div className="dub-panel">
          <h2 className="section-title">Job cancelled</h2>
          <button className="btn btn--primary" onClick={handleStartOver}>
            Start a new dub
          </button>
        </div>
      );
    }

    if (job.currentStage === "awaiting_review") {
      return (
        <>
          <p className="muted">
            Review the transcript and translation below — edit anything that's wrong before generating the dub.
          </p>
          <TranscriptEditor
            job={job}
            onEditSegment={handleEditSegment}
            onRegenerateSegment={handleRegenerateSegment}
            onGenerate={handleGenerate}
            generating={generating}
            regeneratingId={regeneratingId}
          />
          {note && <p className="note note--error">{note}</p>}
          <div className="actions">
            <button className="btn" onClick={handleCancel}>
              Cancel
            </button>
          </div>
        </>
      );
    }

    if (job.status === "COMPLETED") {
      return (
        <>
          <DubResult
            previewUrl={getDubbingPreviewUrl(job.id)}
            downloadUrl={getDubbingDownloadUrl(job.id)}
            onStartOver={handleStartOver}
          />
          <h2 className="section-title dub-editor-heading">Transcript</h2>
          <p className="muted">Edit a line and regenerate just that segment without re-rendering the whole video.</p>
          <TranscriptEditor
            job={job}
            onEditSegment={handleEditSegment}
            onRegenerateSegment={handleRegenerateSegment}
            onGenerate={handleGenerate}
            generating={generating}
            regeneratingId={regeneratingId}
          />
          {note && <p className="note note--error">{note}</p>}
        </>
      );
    }

    const phase = PHASE2_KEYS.has(job.currentStage) ? 2 : 1;
    return (
      <div className="dub-panel">
        <h2 className="section-title">Processing your video…</h2>
        <StageProgress phase={phase} job={job} />
        <div className="actions">
          <button className="btn" onClick={handleCancel}>
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      <TopNav active="video-dubbing" onNavigate={onNavigate} />
      <div className="page">
        <header className="page-head">
          <span className="eyebrow">video dubbing</span>
          <h1 className="page-head__title">Dub any video into another language.</h1>
          <p className="page-head__sub">
            Upload a video, review the transcript and translation, map a voice, and Arise
            renders a dubbed version with timing aligned to the original speech.
          </p>
        </header>

        <main className="deck deck--single">
          <section className="clone" aria-label="video dubbing studio">
            {renderBody()}
          </section>
        </main>
      </div>
    </>
  );
}
