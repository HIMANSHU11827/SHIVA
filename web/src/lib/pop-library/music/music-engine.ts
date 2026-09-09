export interface Track {
  id: string;
  title: string;
  artist: string;
  src: string;
  duration: number;
}

export const DEFAULT_TRACKS: Track[] = [
  { id: "t1", title: "Neon Skyline", artist: "SHIVA Collective", src: "", duration: 214 },
  { id: "t2", title: "Midnight Circuit", artist: "SHIVA Collective", src: "", duration: 187 },
  { id: "t3", title: "Solar Drift", artist: "SHIVA Collective", src: "", duration: 243 },
];

export function clampIndex(index: number, length: number): number {
  if (!Number.isInteger(length) || length <= 0) return 0;
  if (!Number.isFinite(index)) return 0;
  if (index < 0) return 0;
  if (index >= length) return length - 1;
  return Math.floor(index);
}

export function nextTrackIndex(index: number, length: number): number {
  if (!Number.isFinite(length) || length <= 0) return 0;
  const safe = clampIndex(index, length);
  return (safe + 1) % length;
}

export function prevTrackIndex(index: number, length: number): number {
  if (!Number.isFinite(length) || length <= 0) return 0;
  const safe = clampIndex(index, length);
  return (safe - 1 + length) % length;
}

export function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

/** Progress ratio 0..1 from an <audio> element's clock; falls back to 0. */
export function progressFromAudio(currentTime: number, duration: number): number {
  if (!Number.isFinite(currentTime) || !Number.isFinite(duration) || duration <= 0) return 0;
  if (currentTime <= 0) return 0;
  if (currentTime >= duration) return 1;
  return currentTime / duration;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function toTrack(value: unknown, fallback: Track): Track {
  if (!isRecord(value)) return fallback;
  const title = typeof value["title"] === "string" && value["title"].length > 0 ? value["title"] : fallback.title;
  const artist = typeof value["artist"] === "string" && value["artist"].length > 0 ? value["artist"] : fallback.artist;
  const src = typeof value["src"] === "string" ? value["src"] : fallback.src;
  const id = typeof value["id"] === "string" && value["id"].length > 0 ? value["id"] : fallback.id;
  const duration =
    typeof value["duration"] === "number" && Number.isFinite(value["duration"]) && value["duration"] >= 0
      ? value["duration"]
      : fallback.duration;
  return { id, title, artist, src, duration };
}

export function readTracks(widgetData: Record<string, unknown> | undefined): Track[] {
  if (!widgetData) return [...DEFAULT_TRACKS];
  const raw = widgetData["tracks"];
  if (!Array.isArray(raw) || raw.length === 0) return [...DEFAULT_TRACKS];
  return raw.map((t: unknown, i: number) => toTrack(t, DEFAULT_TRACKS[i % DEFAULT_TRACKS.length]!));
}

export function readProgress(widgetData: Record<string, unknown> | undefined): number {
  if (!widgetData) return 0;
  const p = widgetData["progress"];
  if (typeof p !== "number" || !Number.isFinite(p)) return 0;
  if (p < 0) return 0;
  if (p > 1) return 1;
  return p;
}
