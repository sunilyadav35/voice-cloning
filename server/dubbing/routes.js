const express = require("express");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { STATUS, createJob, getJob, updateJob, updateSegment, listJobs, toPublicJob } = require("./jobStore");
const { runInitialPipeline, runRenderPipeline, regenerateSegment, describeError } = require("./pipeline");
const { LANGUAGES } = require("./languages");

const ALLOWED_EXTENSIONS = new Set([".mp4", ".mov", ".webm", ".mkv", ".avi"]);
const INITIAL_STAGES = new Set(["media_analysis", "audio_extraction", "transcription", "translation", "voice_sampling", "queued"]);

/**
 * routes.js
 *
 * Mounted at /api/video-dubbing. Every heavy stage runs in the background
 * (fire-and-forget after the response is sent) — the frontend polls
 * GET /jobs/:id rather than waiting on any of these requests.
 */
function createDubbingRouter(backendRouter) {
  const router = express.Router();
  const dubbingUploadsDir = path.join(__dirname, "..", "uploads", "dubbing");
  fs.mkdirSync(dubbingUploadsDir, { recursive: true });

  const upload = multer({
    storage: multer.diskStorage({
      // Re-create the directory on every upload, not just once at server
      // startup — if it's ever cleared out from under a running process
      // (manual cleanup, an external tool, etc.), uploads shouldn't start
      // failing with ENOENT until the next restart.
      destination: (_req, _file, cb) => {
        fs.mkdirSync(dubbingUploadsDir, { recursive: true });
        cb(null, dubbingUploadsDir);
      },
      filename: (_req, file, cb) => cb(null, `incoming-${Date.now()}${path.extname(file.originalname)}`),
    }),
    limits: { fileSize: 2 * 1024 * 1024 * 1024 }, // 2GB
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const looksLikeVideo = file.mimetype.startsWith("video/") || ALLOWED_EXTENSIONS.has(ext);
      if (!looksLikeVideo) {
        return cb(new Error(`Unsupported file type "${file.mimetype || ext}". Supported: MP4, MOV, WebM, MKV, AVI.`));
      }
      cb(null, true);
    },
  });

  function jobOr404(req, res) {
    const job = getJob(req.params.jobId);
    if (!job) {
      res.status(404).json({ error: "Job not found" });
      return null;
    }
    return job;
  }

  router.get("/languages", (_req, res) => {
    res.json(LANGUAGES);
  });

  router.get("/jobs", (_req, res) => {
    res.json(listJobs().map(toPublicJob));
  });

  // -- create a dubbing job from an uploaded video; runs the analysis/
  //    transcription/translation half of the pipeline, then pauses for review
  router.post("/jobs", (req, res) => {
    upload.single("video")(req, res, (uploadErr) => {
      if (uploadErr) {
        const message =
          uploadErr.code === "LIMIT_FILE_SIZE" ? "Video is too large (2GB limit)." : uploadErr.message;
        return res.status(400).json({ error: message });
      }
      handleCreateJob(req, res);
    });
  });

  async function handleCreateJob(req, res) {
    try {
      if (!req.file) return res.status(400).json({ error: "video file is required" });

      const { sourceLanguage = "auto", targetLanguage, voiceMode = "voice", backend, voiceId } = req.body;
      if (!targetLanguage) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: "targetLanguage is required" });
      }
      if (voiceMode === "voice" && !voiceId) {
        fs.unlink(req.file.path, () => {});
        return res.status(400).json({ error: "voiceId is required when voiceMode is \"voice\"" });
      }

      const job = createJob({
        videoPath: req.file.path,
        workDir: path.dirname(req.file.path), // shared dubbingUploadsDir; per-job files are prefixed by job id below
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sourceLanguage,
        targetLanguage,
        voiceMode,
        backend,
        voiceId,
      });

      // Give the job its own working directory now that we have its id.
      const workDir = path.join(dubbingUploadsDir, job.id);
      fs.mkdirSync(workDir, { recursive: true });
      const videoPath = path.join(workDir, `source${path.extname(req.file.originalname)}`);
      await moveFile(req.file.path, videoPath);
      updateJob(job.id, { workDir });
      job.workDir = workDir;
      job.input.videoPath = videoPath;

      res.status(202).json(toPublicJob(job));

      runInitialPipeline(job, backendRouter).catch((err) => {
        updateJob(job.id, { status: STATUS.FAILED, error: { stage: "unknown", code: "PIPELINE_ERROR", message: describeError(err), retryable: true } });
      });
    } catch (err) {
      if (req.file) fs.unlink(req.file.path, () => {});
      res.status(500).json({ error: err.message });
    }
  }

  /**
   * fs.renameSync can throw EPERM on Windows if the just-uploaded file is
   * still momentarily locked (antivirus scan, delayed handle release) —
   * more likely on larger real-world videos than on tiny test clips. Fall
   * back to copy+delete, which doesn't require an exclusive lock to move.
   */
  async function moveFile(src, dest) {
    try {
      await fs.promises.rename(src, dest);
    } catch {
      await fs.promises.copyFile(src, dest);
      await fs.promises.unlink(src);
    }
  }

  router.get("/jobs/:jobId", (req, res) => {
    const job = jobOr404(req, res);
    if (!job) return;
    res.json(toPublicJob(job));
  });

  router.patch("/jobs/:jobId/segments/:segmentId", (req, res) => {
    const job = jobOr404(req, res);
    if (!job) return;
    const { text, translation, speaker, start, end } = req.body;
    const patch = {};
    if (text !== undefined) patch.text = text;
    if (translation !== undefined) patch.translation = translation;
    if (speaker !== undefined) patch.speaker = speaker;
    if (start !== undefined) patch.start = Number(start);
    if (end !== undefined) patch.end = Number(end);

    const segment = updateSegment(job.id, req.params.segmentId, patch);
    if (!segment) return res.status(404).json({ error: "Segment not found" });
    res.json(segment);
  });

  router.post("/jobs/:jobId/segments/:segmentId/regenerate", (req, res) => {
    const job = jobOr404(req, res);
    if (!job) return;
    // Regenerating one segment re-mixes it into the existing final video, so
    // a full render (which produces that video) must have already run.
    // Note: `status` stays PROCESSING while paused at awaiting_review, so
    // checking `!== COMPLETED` here (not `=== PROCESSING`) is what actually
    // distinguishes "already completed once" from "mid-render."
    if (job.status !== STATUS.COMPLETED) {
      return res.status(409).json({ error: "Generate the dub at least once before regenerating a single segment" });
    }

    updateJob(job.id, { status: STATUS.PROCESSING, currentStage: "regenerating_segment", error: null });
    res.status(202).json(toPublicJob(job));

    regenerateSegment(job, backendRouter, req.params.segmentId).catch((err) => {
      updateJob(job.id, {
        status: STATUS.FAILED,
        error: { stage: "voice_generation", code: "SEGMENT_REGENERATE_ERROR", message: describeError(err), retryable: true },
      });
    });
  });

  // -- continue past the review step: voice generation -> alignment -> mixing -> render
  router.post("/jobs/:jobId/render", (req, res) => {
    const job = jobOr404(req, res);
    if (!job) return;
    // `status` stays PROCESSING while paused at awaiting_review (see note in
    // the regenerate handler above), so currentStage is the real gate here:
    // either paused for review, or retrying a render-half failure.
    const failedDuringRender = job.status === STATUS.FAILED && job.error && !INITIAL_STAGES.has(job.error.stage);
    if (job.currentStage !== "awaiting_review" && !failedDuringRender) {
      return res.status(409).json({ error: `Job is not ready to render (currentStage: ${job.currentStage})` });
    }

    updateJob(job.id, { cancelRequested: false, error: null });
    res.status(202).json(toPublicJob(job));

    runRenderPipeline(job, backendRouter).catch((err) => {
      updateJob(job.id, { status: STATUS.FAILED, error: { stage: "unknown", code: "PIPELINE_ERROR", message: describeError(err), retryable: true } });
    });
  });

  router.post("/jobs/:jobId/cancel", (req, res) => {
    const job = jobOr404(req, res);
    if (!job) return;
    if (job.status === STATUS.COMPLETED || job.status === STATUS.FAILED) {
      return res.status(409).json({ error: `Cannot cancel a job that is already ${job.status}` });
    }
    updateJob(job.id, { cancelRequested: true });
    if (job.status === STATUS.QUEUED) updateJob(job.id, { status: STATUS.CANCELLED });
    res.json(toPublicJob(getJob(job.id)));
  });

  router.post("/jobs/:jobId/retry", (req, res) => {
    const job = jobOr404(req, res);
    if (!job) return;
    if (job.status !== STATUS.FAILED && job.status !== STATUS.CANCELLED) {
      return res.status(409).json({ error: "Only failed or cancelled jobs can be retried" });
    }

    const failedStage = job.error?.stage;
    const retryInitial = !failedStage || INITIAL_STAGES.has(failedStage);
    updateJob(job.id, { status: STATUS.PROCESSING, cancelRequested: false, error: null });
    res.status(202).json(toPublicJob(job));

    const run = retryInitial ? runInitialPipeline(job, backendRouter) : runRenderPipeline(job, backendRouter);
    run.catch((err) => {
      updateJob(job.id, { status: STATUS.FAILED, error: { stage: "unknown", code: "PIPELINE_ERROR", message: describeError(err), retryable: true } });
    });
  });

  // -- stream the rendered video inline for the <video> preview player (no attachment header, supports Range)
  router.get("/jobs/:jobId/preview", (req, res) => {
    const job = jobOr404(req, res);
    if (!job) return;
    if (!job.outputVideoPath || !fs.existsSync(job.outputVideoPath)) {
      return res.status(404).json({ error: "This job has no finished video yet" });
    }
    res.sendFile(job.outputVideoPath);
  });

  router.get("/jobs/:jobId/download", (req, res) => {
    const job = jobOr404(req, res);
    if (!job) return;
    if (!job.outputVideoPath || !fs.existsSync(job.outputVideoPath)) {
      return res.status(404).json({ error: "This job has no finished video yet" });
    }
    res.download(job.outputVideoPath, `dubbed-${job.input.targetLanguage}${path.extname(job.outputVideoPath)}`);
  });

  return router;
}

module.exports = { createDubbingRouter };
