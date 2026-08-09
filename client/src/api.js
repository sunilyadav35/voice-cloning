const BASE = "/api";

export async function getBackends() {
  const res = await fetch(`${BASE}/backends`);
  if (!res.ok) throw new Error("Could not load backend status");
  return res.json();
}

export async function getVoices() {
  const res = await fetch(`${BASE}/voices`);
  if (!res.ok) throw new Error("Could not load voices");
  return res.json();
}

export async function cloneVoice({ file, name, backend }) {
  const form = new FormData();
  form.append("sample", file);
  form.append("name", name);
  if (backend) form.append("backend", backend);

  const res = await fetch(`${BASE}/clone`, { method: "POST", body: form });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Cloning failed");
  return data;
}

/**
 * Synthesize speech. Returns either:
 *   { kind: "audio", url }              - real AI-generated audio
 *   { kind: "browser-fallback", reason } - caller should use window.speechSynthesis
 */
export async function synthesize({ text, backend, voiceId, emotion, wantsCloning }) {
  const res = await fetch(`${BASE}/tts`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, backend, voiceId, emotion, wantsCloning }),
  });

  if (res.status === 503) {
    const data = await res.json();
    return { kind: "browser-fallback", reason: data.error };
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Synthesis failed");
  }

  const usedBackend = res.headers.get("X-Used-Backend");
  const blob = await res.blob();
  return { kind: "audio", url: URL.createObjectURL(blob), usedBackend };
}

/**
 * Clone a video avatar from a reference clip and (optionally) drive it with
 * a script. Returns { url, stub } — `stub: true` means no video-generation
 * engine is configured yet and the source clip was handed back unchanged.
 */
export async function generateVideo({ file, name, script }) {
  const form = new FormData();
  form.append("sample", file);
  form.append("name", name);
  if (script) form.append("script", script);

  const res = await fetch(`${BASE}/video-clone`, { method: "POST", body: form });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Video generation failed");
  }

  const stub = res.headers.get("X-Video-Stub") === "true";
  const blob = await res.blob();
  return { url: URL.createObjectURL(blob), stub };
}

// ---------- AI Video Dubbing Studio ----------

const DUB_BASE = `${BASE}/video-dubbing`;

export async function getDubbingLanguages() {
  const res = await fetch(`${DUB_BASE}/languages`);
  if (!res.ok) throw new Error("Could not load languages");
  return res.json();
}

export async function createDubbingJob({ file, sourceLanguage, targetLanguage, voiceMode, backend, voiceId }) {
  const form = new FormData();
  form.append("video", file);
  form.append("sourceLanguage", sourceLanguage);
  form.append("targetLanguage", targetLanguage);
  form.append("voiceMode", voiceMode);
  if (backend) form.append("backend", backend);
  if (voiceId) form.append("voiceId", voiceId);

  const res = await fetch(`${DUB_BASE}/jobs`, { method: "POST", body: form });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not start the dubbing job");
  return data;
}

export async function getDubbingJob(jobId) {
  const res = await fetch(`${DUB_BASE}/jobs/${jobId}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not load job status");
  return data;
}

export async function updateDubbingSegment(jobId, segmentId, patch) {
  const res = await fetch(`${DUB_BASE}/jobs/${jobId}/segments/${segmentId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(patch),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not save segment edit");
  return data;
}

export async function regenerateDubbingSegment(jobId, segmentId) {
  const res = await fetch(`${DUB_BASE}/jobs/${jobId}/segments/${segmentId}/regenerate`, { method: "POST" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not regenerate segment");
  return data;
}

export async function renderDubbingJob(jobId) {
  const res = await fetch(`${DUB_BASE}/jobs/${jobId}/render`, { method: "POST" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not start rendering");
  return data;
}

export async function cancelDubbingJob(jobId) {
  const res = await fetch(`${DUB_BASE}/jobs/${jobId}/cancel`, { method: "POST" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not cancel job");
  return data;
}

export async function retryDubbingJob(jobId) {
  const res = await fetch(`${DUB_BASE}/jobs/${jobId}/retry`, { method: "POST" });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Could not retry job");
  return data;
}

export function getDubbingPreviewUrl(jobId) {
  return `${DUB_BASE}/jobs/${jobId}/preview`;
}

export function getDubbingDownloadUrl(jobId) {
  return `${DUB_BASE}/jobs/${jobId}/download`;
}