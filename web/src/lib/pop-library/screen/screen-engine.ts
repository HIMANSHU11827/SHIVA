function asCleanString(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function pushSource(into: string[], value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) pushSource(into, item);
    return;
  }
  const cleaned = asCleanString(value);
  if (cleaned !== null && !into.includes(cleaned)) into.push(cleaned);
}

/** All usable image sources, deduped, in priority order. */
export function collectScreenSources(
  previewUrl?: string,
  widgetData?: Record<string, unknown>,
  previewUrl2?: string,
): string[] {
  const sources: string[] = [];
  if (widgetData) {
    pushSource(sources, widgetData["screenshot"]);
    pushSource(sources, widgetData["imageUrl"]);
    pushSource(sources, widgetData["url"]);
    pushSource(sources, widgetData["urls"]);
    pushSource(sources, widgetData["src"]);
  }
  pushSource(sources, previewUrl);
  pushSource(sources, previewUrl2);
  return sources;
}

export function resolveScreenSrc(
  previewUrl?: string,
  widgetData?: Record<string, unknown>,
  previewUrl2?: string,
): string | null {
  const sources = collectScreenSources(previewUrl, widgetData, previewUrl2);
  return sources[0] ?? null;
}

export function hasScreenImage(
  previewUrl?: string,
  widgetData?: Record<string, unknown>,
  previewUrl2?: string,
): boolean {
  return resolveScreenSrc(previewUrl, widgetData, previewUrl2) !== null;
}

export function resolveScreenCaption(
  title: string,
  widgetData?: Record<string, unknown>,
): string | null {
  if (widgetData) {
    for (const key of ["caption", "subtitle", "page", "site"]) {
      const cleaned = asCleanString(widgetData[key]);
      if (cleaned !== null) return cleaned;
    }
  }
  const fallback = asCleanString(title);
  return fallback;
}
