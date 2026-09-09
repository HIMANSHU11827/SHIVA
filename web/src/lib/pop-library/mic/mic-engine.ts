export function clampLevel(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

/** RMS level of byte time-domain samples (0..255, centered on 128), normalized to 0..1. */
export function computeLevelFromBytes(samples: Uint8Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = (samples[i]! - 128) / 128;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / samples.length);
  return clampLevel(rms * 2);
}

/** RMS level of float time-domain samples (-1..1), normalized to 0..1. */
export function computeLevelFromFloat(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) {
    const v = samples[i]!;
    sum += v * v;
  }
  const rms = Math.sqrt(sum / samples.length);
  return clampLevel(rms * 2);
}

export function levelToPercent(level: number): number {
  return Math.round(clampLevel(level) * 100);
}

const CANDIDATE_MIME_TYPES: readonly string[] = [
  "audio/webm;codecs=opus",
  "audio/webm",
  "audio/mp4",
  "audio/ogg;codecs=opus",
];

/**
 * Pick the first MediaRecorder MIME type the browser supports.
 * Pure function of the (injectable) support probe so it stays testable
 * without touching Web APIs at import time.
 */
export function pickSupportedMimeType(
  isSupported: (mime: string) => boolean = (mime) =>
    typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(mime),
): string | undefined {
  for (const mime of CANDIDATE_MIME_TYPES) {
    try {
      if (isSupported(mime)) return mime;
    } catch {
      continue;
    }
  }
  return undefined;
}
