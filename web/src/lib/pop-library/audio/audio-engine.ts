export function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

export function resolveAudioSource(
  widgetData: Record<string, unknown> | undefined,
  previewUrl?: string,
): string | undefined {
  const fromWidget = widgetData !== undefined ? widgetData["src"] : undefined;
  if (typeof fromWidget === "string" && fromWidget.trim().length > 0) return fromWidget;
  const fromWidgetUrl = widgetData !== undefined ? widgetData["url"] : undefined;
  if (typeof fromWidgetUrl === "string" && fromWidgetUrl.trim().length > 0) return fromWidgetUrl;
  if (typeof previewUrl === "string" && previewUrl.trim().length > 0) return previewUrl;
  return undefined;
}

export function readDuration(widgetData: Record<string, unknown> | undefined): number {
  if (!widgetData) return 0;
  const d = widgetData["duration"];
  if (typeof d !== "number" || !Number.isFinite(d) || d < 0) return 0;
  return d;
}

/**
 * Deterministic pseudo-random waveform bars in 0..1 from a seed string
 * (FNV-1a hash + per-bar LCG). Same seed always yields the same bars,
 * so the waveform is stable across re-renders without any network I/O.
 */
export function buildWaveform(seed: string, bars = 32): number[] {
  const count = Number.isFinite(bars) && bars > 0 ? Math.floor(bars) : 32;
  let h = 2166136261;
  const input = seed.length > 0 ? seed : "audio";
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    h = Math.imul(h ^ (i + 1), 16777619);
    const v = ((h >>> 0) % 1000) / 1000;
    out.push(0.15 + v * 0.85);
  }
  return out;
}
