export function formatTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds < 0) return "0:00";
  const m = Math.floor(totalSeconds / 60);
  const s = Math.floor(totalSeconds % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function clampProgress(value: number): number {
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > 1) return 1;
  return value;
}

function firstString(...candidates: unknown[]): string | undefined {
  for (const c of candidates) {
    if (typeof c === "string" && c.length > 0) return c;
  }
  return undefined;
}

function readWidgetString(widgetData: Record<string, unknown> | undefined, key: string): string | undefined {
  if (!widgetData) return undefined;
  const v = widgetData[key];
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

/**
 * Resolve the playable video source. Priority: widgetData.src ->
 * widgetData.url -> previewUrl -> previewUrl2. Trims whitespace and
 * rejects blank strings so the player never mounts an empty src.
 */
export function resolveVideoSource(
  widgetData: Record<string, unknown> | undefined,
  previewUrl?: string,
  previewUrl2?: string,
): string | undefined {
  const fromWidget = firstString(
    readWidgetString(widgetData, "src"),
    readWidgetString(widgetData, "url"),
  );
  const fromProps = firstString(
    typeof previewUrl === "string" ? previewUrl.trim() : undefined,
    typeof previewUrl2 === "string" ? previewUrl2.trim() : undefined,
  );
  return firstString(fromWidget, fromProps);
}

export function resolvePoster(
  widgetData: Record<string, unknown> | undefined,
): string | undefined {
  return readWidgetString(widgetData, "poster");
}

export function progressFromTime(current: number, duration: number): number {
  if (!Number.isFinite(current) || !Number.isFinite(duration) || duration <= 0) return 0;
  return clampProgress(current / duration);
}
