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
