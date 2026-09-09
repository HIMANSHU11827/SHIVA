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

/** All usable image URLs, deduped, in priority order. */
export function collectChotuImageSources(
  previewUrl?: string,
  widgetData?: Record<string, unknown>,
  previewUrl2?: string,
): string[] {
  const sources: string[] = [];
  if (widgetData) {
    pushSource(sources, widgetData["imageUrl"]);
    pushSource(sources, widgetData["image"]);
    pushSource(sources, widgetData["src"]);
    pushSource(sources, widgetData["url"]);
    pushSource(sources, widgetData["urls"]);
    pushSource(sources, widgetData["screenshot"]);
  }
  pushSource(sources, previewUrl);
  pushSource(sources, previewUrl2);
  return sources;
}

export function resolveChotuImageSrc(
  previewUrl?: string,
  widgetData?: Record<string, unknown>,
  previewUrl2?: string,
): string | null {
  const sources = collectChotuImageSources(
    previewUrl,
    widgetData,
    previewUrl2,
  );
  return sources[0] ?? null;
}

export function hasChotuImage(
  previewUrl?: string,
  widgetData?: Record<string, unknown>,
  previewUrl2?: string,
): boolean {
  return resolveChotuImageSrc(previewUrl, widgetData, previewUrl2) !== null;
}

export function resolveChotuImageAlt(
  title: string,
  widgetData?: Record<string, unknown>,
): string {
  if (widgetData) {
    for (const key of ["alt", "caption", "prompt", "description"]) {
      const cleaned = asCleanString(widgetData[key]);
      if (cleaned !== null) return cleaned;
    }
  }
  return asCleanString(title) ?? "Chotu image";
}

export function resolveChotuImageCaption(
  widgetData?: Record<string, unknown>,
): string | null {
  if (!widgetData) return null;
  for (const key of ["caption", "prompt", "description"]) {
    const cleaned = asCleanString(widgetData[key]);
    if (cleaned !== null) return cleaned;
  }
  return null;
}
