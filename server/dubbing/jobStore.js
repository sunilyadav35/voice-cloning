const crypto = require("crypto");

/**
 * jobStore.js
 *
 * In-memory job tracking — no database exists anywhere else in this
 * project, so this matches the app's existing style rather than
 * introducing one just for this feature. Jobs (and their working files
 * under server/uploads/dubbing/<jobId>/) are lost on server restart; that's
 * an accepted tradeoff for this pass, not an oversight.
 */

const STATUS = {
  QUEUED: "QUEUED",
  PROCESSING: "PROCESSING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
};

const jobs = new Map();

function createJob({ videoPath, workDir, originalName, mimeType, sourceLanguage, targetLanguage, voiceMode, backend, voiceId }) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const job = {
    id,
    status: STATUS.QUEUED,
    progress: 0,
    currentStage: "queued",
    error: null,
    cancelRequested: false,
    createdAt: now,
    updatedAt: now,
    workDir,
    input: { videoPath, originalName, mimeType, sourceLanguage, targetLanguage, voiceMode, backend, voiceId },
    media: null,
    detectedSourceLanguage: null,
    segments: [],
    clonedVoice: null,
    voicePreservationWarning: null,
    extractedAudioPath: null,
    dubbedAudioPath: null,
    outputVideoPath: null,
  };
  jobs.set(id, job);
  return job;
}

function getJob(id) {
  return jobs.get(id) || null;
}

function updateJob(id, patch) {
  const job = jobs.get(id);
  if (!job) return null;
  Object.assign(job, patch, { updatedAt: new Date().toISOString() });
  return job;
}

function updateSegment(jobId, segmentId, patch) {
  const job = jobs.get(jobId);
  if (!job) return null;
  const seg = job.segments.find((s) => s.id === segmentId);
  if (!seg) return null;
  Object.assign(seg, patch);
  job.updatedAt = new Date().toISOString();
  return seg;
}

function listJobs() {
  return Array.from(jobs.values());
}

/** Strip absolute server-side file paths before a job goes out over the API. */
function toPublicJob(job) {
  const { input, segments, workDir, extractedAudioPath, dubbedAudioPath, outputVideoPath, ...rest } = job;
  return {
    ...rest,
    originalName: input.originalName,
    sourceLanguage: input.sourceLanguage,
    targetLanguage: input.targetLanguage,
    voiceMode: input.voiceMode,
    segments: segments.map(({ audioPath, ...s }) => s),
    hasOutput: Boolean(outputVideoPath),
  };
}

module.exports = { STATUS, createJob, getJob, updateJob, updateSegment, listJobs, toPublicJob };
